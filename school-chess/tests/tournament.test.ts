// Our tournament rules on top of the bracket adapter: byes, grand-final reset, forfeits,
// withdrawals, and undo by removing an event and rebuilding.
// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { createGuest } from '../src/application/players';
import {
  type TournamentView,
  createTournament,
  loadTournament,
  recordForfeit,
  reportMatchResult,
  undoMatchResult,
  withdrawPlayer,
} from '../src/application/tournaments';
import type { AppDeps } from '../src/application/deps';
import { bracketSize, innerOuterPairs, seedsWithByes } from '../src/domain/tournament/seeding';
import type { BestOf, DrawRule } from '../src/domain/tournament/types';
import { testDeps } from './support';

async function setup(n: number, opts: { reset?: boolean; bestOf?: BestOf; drawRule?: DrawRule } = {}) {
  const deps = testDeps();
  const ids: string[] = [];
  for (let i = 0; i < n; i++) {
    const p = await createGuest(deps, `Player ${String.fromCharCode(65 + (i % 26))}${i >= 26 ? i : ''}`, 'star');
    if (!p.ok) throw new Error(p.error);
    // Give each a distinct start rating so "rating" seeding is predictable: player 0 is seed 1.
    await deps.repos.profiles.save({ ...p.value, startRating: 2000 - i * 10 });
    ids.push(p.value.id);
  }
  const t = await createTournament(deps, {
    name: `Test ${n}`,
    profileIds: ids,
    settings: {
      bestOf: opts.bestOf ?? 1,
      drawRule: opts.drawRule ?? 'replay-then-armageddon',
      grandFinalReset: opts.reset ?? true,
      seeding: 'rating',
      timeControl: null,
    },
  });
  if (!t.ok) throw new Error(t.error);
  return { deps, t: t.value, ids };
}

const view = async (deps: AppDeps, id: string) => (await loadTournament(deps, id)) as TournamentView;

/** Plays the next game of a ready match; `winner` is 'higher' (better seed) or 'lower'. */
async function play(deps: AppDeps, v: TournamentView, key: string, winner: 'higher' | 'lower' | 'draw') {
  const m = v.matches.find((x) => x.key === key)!;
  const next = m.next!;
  const higher = (m.p1!.seed < m.p2!.seed ? m.p1 : m.p2)!.profileId;
  const result = winner === 'draw' ? '1/2-1/2' : (winner === 'higher') === (next.white === higher) ? '1-0' : '0-1';
  const r = await reportMatchResult(deps, v.tournament.id, key, { white: next.white, black: next.black, result, source: 'manual' });
  if (!r.ok) throw new Error(`${key}: ${r.error}`);
  return r.value;
}

/** Plays every ready match (higher seed wins) until the tournament is finished. */
async function playOut(
  deps: AppDeps,
  id: string,
  pick: (key: string) => 'higher' | 'lower' = () => 'higher',
  stopBefore?: string,
) {
  let v = await view(deps, id);
  for (let guard = 0; guard < 300 && v.status !== 'finished'; guard++) {
    const m = v.matches.find((x) => x.status === 'ready');
    if (!m || m.key === stopBefore) break;
    v = await play(deps, v, m.key, pick(m.key));
  }
  return v;
}

describe('bracket shape and byes', () => {
  it.each([
    [3, 4, [1]],
    [5, 8, [1, 2, 3]],
    [8, 8, []],
    [13, 16, [1, 2, 3]],
    [33, 64, Array.from({ length: 31 }, (_, i) => i + 1)],
  ])('%i entrants: bracket of %i, byes for seeds %j', (n, size, byes) => {
    expect(bracketSize(n)).toBe(size);
    expect(seedsWithByes(n)).toEqual(byes);
    // Inner-outer placement never pairs two empty slots.
    for (const [a, b] of innerOuterPairs(size)) expect(a > n && b > n).toBe(false);
  });

  it.each([5, 13])('%i entrants: round 1 gives the byes to the top seeds and never bye vs bye', async (n) => {
    const { deps, t } = await setup(n);
    const v = await view(deps, t.id);
    const r1 = v.matches.filter((m) => m.group === 'winners' && m.round === 1);
    expect(r1).toHaveLength(bracketSize(n) / 2);
    const byeMatches = r1.filter((m) => m.slot1 === 'bye' || m.slot2 === 'bye');
    expect(byeMatches.every((m) => !(m.slot1 === 'bye' && m.slot2 === 'bye'))).toBe(true);
    const seedsWithBye = byeMatches.map((m) => (m.p1 ?? m.p2)!.seed).sort((a, b) => a - b);
    expect(seedsWithBye).toEqual(seedsWithByes(n));
    // The top seed meets the bottom real seed or a bye; seed 1 is opponent 1 of the first match.
    expect(r1[0]?.p1?.seed).toBe(1);
  });
});

describe('playing to a champion', () => {
  it.each([5, 13])('%i entrants: the higher seed always wins -> seed 1 champion, no reset needed', async (n) => {
    const { deps, t } = await setup(n);
    const v = await playOut(deps, t.id);
    expect(v.status).toBe('finished');
    expect(v.champion?.seed).toBe(1);
    expect(v.matches.find((m) => m.key === 'GF2')?.status).toBe('not-needed');
    expect(v.placements.map((p) => p.entrant.seed).slice(0, 2)).toEqual([1, 2]);
    expect(v.placements).toHaveLength(n);
  });

  it('grand-final reset: when the losers-bracket winner wins GF1, GF2 is played', async () => {
    const { deps, t } = await setup(5);
    let v = await playOut(deps, t.id, (key) => (key === 'GF1' ? 'lower' : 'higher'), 'GF2');
    expect(v.status).toBe('in-progress');
    const gf2 = v.matches.find((m) => m.key === 'GF2')!;
    expect(gf2.status).toBe('ready');
    v = await play(deps, v, 'GF2', 'higher');
    expect(v.status).toBe('finished');
    expect(v.champion?.seed).toBe(gf2.p1!.seed < gf2.p2!.seed ? gf2.p1!.seed : gf2.p2!.seed);
  });

  it('without the reset there is a single grand final', async () => {
    const { deps, t } = await setup(5, { reset: false });
    const v = await playOut(deps, t.id, (key) => (key === 'GF1' ? 'lower' : 'higher'));
    expect(v.matches.some((m) => m.key === 'GF2')).toBe(false);
    expect(v.status).toBe('finished');
    expect(v.champion?.seed).not.toBe(1);
  });
});

describe('undo and rebuild', () => {
  it('removing an event rebuilds the same bracket as never having entered it', async () => {
    const { deps, t } = await setup(13);
    let v = await view(deps, t.id);
    const before = JSON.stringify(v.matches.map((m) => [m.key, m.status, m.p1?.seed, m.p2?.seed]));
    const first = v.matches.find((m) => m.status === 'ready')!;
    v = await play(deps, v, first.key, 'lower');
    expect(v.matches.find((m) => m.key === first.key)?.status).toBe('completed');
    const event = v.tournament.events[0]!;
    const undone = await undoMatchResult(deps, t.id, event.id);
    expect(undone.ok).toBe(true);
    if (!undone.ok) return;
    expect(JSON.stringify(undone.value.matches.map((m) => [m.key, m.status, m.p1?.seed, m.p2?.seed]))).toBe(before);
  });

  it('undoing an early result three rounds later still works, and later results that no longer fit become orphans', async () => {
    const { deps, t } = await setup(8);
    let v = await view(deps, t.id);
    // Play winners round 1 and 2 with the higher seed winning.
    for (const key of ['W1-1', 'W1-2', 'W1-3', 'W1-4', 'W2-1', 'W2-2']) v = await play(deps, v, key, 'higher');
    const w11 = v.tournament.events.find((e) => e.kind === 'game' && e.matchKey === 'W1-1')!;
    // Fix W1-1: the lower seed actually won.
    const r = await undoMatchResult(deps, t.id, w11.id);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    v = await play(deps, r.value, 'W1-1', 'lower');
    const w21 = v.matches.find((m) => m.key === 'W2-1')!;
    // W2-1 now has a different player, so its old result no longer counts.
    expect(w21.status).toBe('ready');
    expect(v.orphans.some((e) => e.kind === 'game' && e.matchKey === 'W2-1')).toBe(true);
  });

  it('a rebuild from the stored log is deterministic', async () => {
    const { deps, t } = await setup(13);
    let v = await view(deps, t.id);
    for (let i = 0; i < 9; i++) v = await play(deps, v, v.matches.find((m) => m.status === 'ready')!.key, i % 3 ? 'higher' : 'lower');
    await deps.bracket.remove(t.id); // throw the cache away
    const rebuilt = await view(deps, t.id);
    const shape = (x: TournamentView) => JSON.stringify(x.matches.map((m) => [m.key, m.status, m.p1?.seed, m.p2?.seed, m.score1, m.score2]));
    expect(shape(rebuilt)).toBe(shape(v));
  });
});

describe('forfeits and withdrawals', () => {
  it('a no-show loses one match by forfeit', async () => {
    const { deps, t } = await setup(5);
    const v = await view(deps, t.id);
    const m = v.matches.find((x) => x.status === 'ready')!;
    const r = await recordForfeit(deps, t.id, m.key, m.p2!.profileId);
    expect(r.ok && r.value.matches.find((x) => x.key === m.key)?.winner?.profileId).toBe(m.p1!.profileId);
  });

  it('a withdrawn player forfeits every later match automatically', async () => {
    const { deps, t, ids } = await setup(5);
    const r = await withdrawPlayer(deps, t.id, ids[0]!);
    expect(r.ok).toBe(true);
    const v = await playOut(deps, t.id);
    expect(v.status).toBe('finished');
    expect(v.champion?.profileId).not.toBe(ids[0]);
    const lost = v.matches.filter((m) => (m.p1?.profileId === ids[0] || m.p2?.profileId === ids[0]) && m.status === 'completed');
    expect(lost.every((m) => m.forfeit !== undefined || m.winner?.profileId !== ids[0])).toBe(true);
  });

  it('rejects a result for players who are not in the match', async () => {
    const { deps, t, ids } = await setup(5);
    const v = await view(deps, t.id);
    const m = v.matches.find((x) => x.status === 'ready')!;
    const outsider = ids.find((id) => id !== m.p1!.profileId && id !== m.p2!.profileId)!;
    const r = await reportMatchResult(deps, t.id, m.key, { white: outsider, black: m.p2!.profileId, result: '1-0', source: 'manual' });
    expect(r.ok).toBe(false);
  });
});
