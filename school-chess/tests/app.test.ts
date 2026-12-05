// The seams: saved data with schemaVersion + migrate(), a bot game through GameSession, and
// a two-tab game where two sessions only meet through a GameTransport.
// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { memoryStore } from '../src/adapters/storage/localRepository';
import { GameSession } from '../src/application/gameSession';
import { startComputerGame } from '../src/application/games';
import { browseGames, hostGame } from '../src/application/lobby';
import { createGuest } from '../src/application/players';
import { createDeps } from '../src/composition/container';
import { DEFAULT_FLAGS } from '../src/composition/flags';
import type { Game, PlayerRef } from '../src/domain/game/types';
import type { GameTransport, TransportMessage } from '../src/domain/ports';
import type { Color } from '../src/domain/shared';
import { fakeClock, testDeps } from './support';

const settle = async (rounds = 20) => {
  for (let i = 0; i < rounds; i++) await new Promise((r) => setTimeout(r, 0));
};

async function until(check: () => boolean, what: string): Promise<void> {
  for (let i = 0; i < 200; i++) {
    if (check()) return;
    await settle(1);
  }
  throw new Error(`timed out waiting for ${what}`);
}

describe('saved data: schemaVersion and migrate()', () => {
  const KEY = 'imsa-chess:profiles:old1';
  const cases = [
    {
      name: 'a version-0 profile is migrated and written back',
      raw: { id: 'old1', name: 'Old Timer', icon: 'cat', rating: 1234, createdAt: 5 },
      expected: { schemaVersion: 1, id: 'old1', name: 'Old Timer', icon: 'cat', startRating: 1234 },
    },
    {
      name: 'an unknown icon falls back to the star',
      raw: { id: 'old1', name: 'Old Timer', icon: 'dragon' },
      expected: { schemaVersion: 1, icon: 'star', startRating: 1000 },
    },
    { name: 'a record from a newer app version is left alone', raw: { schemaVersion: 99, id: 'old1', name: 'Future' }, expected: undefined },
    { name: 'a broken record is skipped', raw: '{not json', expected: undefined },
  ];

  it.each(cases)('$name', async ({ raw, expected }) => {
    const store = memoryStore();
    store.setItem(KEY, typeof raw === 'string' ? raw : JSON.stringify(raw));
    const deps = createDeps({ store, flags: DEFAULT_FLAGS, clock: fakeClock(), broadcast: false });
    const got = await deps.repos.profiles.get('old1');
    if (expected === undefined) {
      expect(got).toBeUndefined();
      expect(store.getItem(KEY)).toBe(typeof raw === 'string' ? raw : JSON.stringify(raw));
    } else {
      expect(got).toMatchObject(expected);
      expect(JSON.parse(store.getItem(KEY) ?? '{}')).toMatchObject({ schemaVersion: 1 });
    }
  });
});

describe('a game against the computer', () => {
  async function botGame(botId: string, color: Color = 'white') {
    const deps = testDeps();
    const p = await createGuest(deps, 'Ava', 'cat');
    if (!p.ok) throw new Error(p.error);
    const game = await startComputerGame(deps, { human: p.value, botId, color, variant: 'standard', timeControl: null });
    const session = new GameSession(deps, game, deps.transports.local(), [color]);
    return { deps, session };
  }

  it('the computer answers, take back returns to before my move, and it is saved', async () => {
    const { deps, session } = await botGame('grabber');
    expect(session.move('e2', 'e4')).toBe('sent');
    await until(() => session.getView().game.moves.length === 2, 'the computer to reply');
    expect(session.getView().canTakeback).toBe(true);
    session.takeback();
    await until(() => session.getView().game.moves.length === 0, 'the takeback');
    const saved = await deps.repos.games.get(session.id);
    expect(saved?.moves).toHaveLength(0);
    expect(saved?.takebacks).toBe(1);
    session.dispose();
  });

  it('the computer moves first when I take Black', async () => {
    const { session } = await botGame('wanderer', 'black');
    await until(() => session.getView().game.moves.length === 1, 'the first move');
    expect(session.move('e2', 'e4')).toBe('illegal'); // White's pawns are the computer's
    expect(session.move('e7', 'e5')).toBe('sent');
    session.dispose();
  });

  it('when Stockfish cannot start, Grabber plays and the player is told', async () => {
    const { session } = await botGame('rook');
    session.move('e2', 'e4');
    await until(() => session.getView().game.moves.length === 2, 'the fallback bot');
    expect(session.getView().notice).toMatch(/Grabber is playing instead/);
    session.dispose();
  });

  it('refuses moves that are not legal or need a promotion piece', async () => {
    const { session } = await botGame('grabber');
    expect(session.move('e2', 'e5')).toBe('illegal');
    expect(session.moveTyped('Nf3')).toBe('sent');
    session.dispose();
  });

  it('the computer declines a draw offer', async () => {
    const { session } = await botGame('grabber');
    session.move('e2', 'e4');
    await until(() => session.getView().game.moves.length === 2, 'the reply');
    session.move('d2', 'd4');
    await until(() => session.getView().game.moves.length === 4, 'the reply');
    session.offerDraw();
    await until(() => session.getView().notice !== undefined, 'the answer');
    expect(session.getView().game.drawOfferBy).toBeUndefined();
    expect(session.getView().game.status).toBe('playing');
    session.dispose();
  });
});

/** A message bus standing in for BroadcastChannel: every transport hears every message. */
function bus(): () => GameTransport {
  const all = new Set<(m: TransportMessage) => void>();
  return () => {
    const mine = new Set<(m: TransportMessage) => void>();
    return {
      kind: 'broadcast',
      send: (m) => queueMicrotask(() => [...all].forEach((h) => h(structuredClone(m)))),
      subscribe: (h) => {
        all.add(h);
        mine.add(h);
        return () => (all.delete(h), mine.delete(h));
      },
      close: () => mine.forEach((h) => all.delete(h)),
    };
  };
}

describe('two tabs, one game', () => {
  it('host and guest find each other, then every move reaches both', async () => {
    const deps = testDeps();
    const transport = bus();
    const ava = await createGuest(deps, 'Ava', 'cat');
    const ben = await createGuest(deps, 'Ben', 'rocket');
    if (!ava.ok || !ben.ok) throw new Error('players');
    const ref = (p: typeof ava.value): PlayerRef => ({ kind: 'guest', profileId: p.id, name: p.name, icon: p.icon });

    let hostGameStarted: Game | undefined;
    let guestStart: { game: Game; color: Color } | undefined;
    let open: { id: string; host: string }[] = [];
    hostGame(deps, transport(), { host: ref(ava.value), hostColor: 'white', variant: 'standard', timeControl: null }, (g) => (hostGameStarted = g));
    const browser = browseGames(
      transport(),
      (list) => (open = list.map((o) => ({ id: o.gameId, host: o.host.name }))),
      (game, color) => (guestStart = { game, color }),
    );
    await until(() => open.some((o) => o.host === 'Ava'), 'the open game to be listed');
    browser.join(open[0]?.id ?? '', ref(ben.value));
    await until(() => hostGameStarted !== undefined && guestStart !== undefined, 'both tabs to start');
    expect(guestStart?.color).toBe('black');
    expect(guestStart?.game.id).toBe(hostGameStarted?.id);

    const white = new GameSession(deps, hostGameStarted as Game, transport(), ['white']);
    const black = new GameSession(deps, guestStart?.game as Game, transport(), ['black']);
    expect(black.move('e7', 'e5')).toBe('not-your-turn');
    expect(white.move('e2', 'e4')).toBe('sent');
    await until(() => black.getView().game.moves.length === 1, 'the move to reach Black');
    expect(black.move('e7', 'e5')).toBe('sent');
    await until(() => white.getView().game.moves.length === 2, 'the move to reach White');
    expect(white.getView().game.moves.map((m) => m.san)).toEqual(['e4', 'e5']);

    black.resign();
    await until(() => white.getView().game.status === 'over', 'the resignation to reach White');
    expect(white.getView().game.result).toBe('1-0');
    white.dispose();
    black.dispose();
  });
});
