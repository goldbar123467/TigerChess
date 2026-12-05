// Sample data so the site is not empty on first visit: 16 invented guests, 2 finished games
// and three tournaments (5, 8 and 13 players) at different stages. Every record is marked
// `sample` and labeled "Sample" in the UI. Players can remove it all in one click.
// SPDX-License-Identifier: GPL-3.0-or-later
import type { AppDeps } from '../application/deps';
import { startGame, guestRef, submitMove } from '../application/games';
import { loadTournament, createTournament, reportMatchResult } from '../application/tournaments';
import { resign } from '../domain/game/game';
import { TIME_CONTROLS } from '../domain/game/types';
import { createProfile, type PlayerIcon, type PlayerProfile } from '../domain/players';
import { seededRandom } from '../domain/shared';
import type { DrawRule } from '../domain/tournament/types';

const SEEDED_KEY = 'imsa-chess:meta:sample-seeded';

const SAMPLE_PLAYERS: [string, PlayerIcon, number][] = [
  ['Ava', 'cat', 1180],
  ['Ben', 'rocket', 960],
  ['Chloe', 'star', 1320],
  ['Diego', 'turtle', 870],
  ['Ella', 'flower', 1050],
  ['Felix', 'fish', 1240],
  ['Grace', 'bird', 760],
  ['Hiro', 'moon', 1410],
  ['Isla', 'leaf', 990],
  ['Jamal', 'anchor', 1120],
  ['Kai', 'sun', 690],
  ['Lena', 'rabbit', 1090],
  ['Mateo', 'dog', 920],
  ['Nora', 'snail', 820],
  ['Omar', 'squirrel', 1270],
  ['Priya', 'bug', 1150],
];

/** The game PGN on the review screen; a real short game. */
const SAMPLE_GAMES: { white: number; black: number; moves: string[]; resignBy?: 'white' | 'black' }[] = [
  { white: 0, black: 1, moves: ['e2e4', 'e7e5', 'd1h5', 'b8c6', 'f1c4', 'g8f6', 'h5f7'] },
  {
    white: 2,
    black: 7,
    moves: ['d2d4', 'd7d5', 'c2c4', 'e7e6', 'b1c3', 'g8f6', 'c1g5', 'f8e7', 'e2e3', 'e8g8', 'g1f3', 'b8d7', 'a1c1', 'c7c6', 'f1d3', 'd5c4', 'd3c4', 'f6d5', 'g5e7', 'd8e7', 'e1g1', 'd5c3', 'c1c3', 'e6e5'],
    resignBy: 'white',
  },
];

interface SampleTournament {
  name: string;
  players: number[];
  /** How many match results to enter (Infinity = play to the end). */
  results: number;
  bestOf: 1 | 3;
  drawRule: DrawRule;
}

const SAMPLE_TOURNAMENTS: SampleTournament[] = [
  { name: 'Fall Club Night', players: [0, 1, 2, 3, 4], results: Infinity, bestOf: 1, drawRule: 'replay-then-armageddon' },
  { name: 'Winter Ladder', players: [5, 6, 7, 8, 9, 10, 11, 12], results: 7, bestOf: 1, drawRule: 'replay-then-armageddon' },
  { name: 'Spring Open', players: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], results: 0, bestOf: 3, drawRule: 'higher-seed' },
];

/** Adds the sample data once per browser, and only if there are no players yet. */
export async function seedSampleData(deps: AppDeps, force = false): Promise<void> {
  if (!force) {
    if (typeof localStorage !== 'undefined' && localStorage.getItem(SEEDED_KEY)) return;
    if ((await deps.repos.profiles.list()).length > 0) return;
  }
  const random = seededRandom(20261205);
  const base = deps.clock.now() - 14 * 24 * 3600_000;
  const profiles: PlayerProfile[] = SAMPLE_PLAYERS.map(([name, icon, rating], i) =>
    createProfile({ id: `sample-p${i + 1}`, name, icon, startRating: rating, now: base + i, sample: true }),
  );
  for (const p of profiles) await deps.repos.profiles.save(p);

  for (const [n, s] of SAMPLE_GAMES.entries()) {
    const white = profiles[s.white] as PlayerProfile;
    const black = profiles[s.black] as PlayerProfile;
    let game = await startGame(deps, {
      id: `sample-g${n + 1}`,
      mode: 'local',
      white: guestRef(white),
      black: guestRef(black),
      variant: 'standard',
      timeControl: TIME_CONTROLS.find((t) => t.id === '10+5')?.tc ?? null,
    });
    let at = base + 3600_000 * (n + 1);
    for (const uci of s.moves) {
      at += 4000;
      const r = submitMove(deps, game, uci, at);
      if (!r.ok) break;
      game = r.value;
    }
    if (s.resignBy) game = resign(game, s.resignBy, at + 2000);
    await deps.repos.games.save(game);
  }

  for (const st of SAMPLE_TOURNAMENTS) {
    const created = await createTournament(deps, {
      name: st.name,
      profileIds: st.players.map((i) => (profiles[i] as PlayerProfile).id),
      settings: {
        bestOf: st.bestOf,
        drawRule: st.drawRule,
        grandFinalReset: true,
        seeding: 'rating',
        randomSeed: 7,
        timeControl: TIME_CONTROLS.find((t) => t.id === '10+5')?.tc ?? null,
      },
      sample: true,
    });
    if (!created.ok) continue;
    const t = created.value;
    let entered = 0;
    while (entered < st.results) {
      const view = await loadTournament(deps, t.id);
      const match = view?.matches.find((m) => m.status === 'ready' && m.next && m.p1 && m.p2);
      if (!view || !match || !match.next || !match.p1 || !match.p2) break;
      const whiteE = view.tournament.entrants.find((e) => e.profileId === match.next!.white)!;
      const blackE = view.tournament.entrants.find((e) => e.profileId === match.next!.black)!;
      // Mostly the higher-rated player wins; sometimes an upset or a draw.
      const roll = random();
      const favoriteIsWhite = whiteE.ratingAtStart >= blackE.ratingAtStart;
      const result = roll < 0.1 ? '1/2-1/2' : (roll < 0.78) === favoriteIsWhite ? '1-0' : '0-1';
      const r = await reportMatchResult(deps, t.id, match.key, {
        white: whiteE.profileId,
        black: blackE.profileId,
        result,
        source: 'manual',
      });
      if (!r.ok) break;
      entered++;
    }
  }
  if (typeof localStorage !== 'undefined') localStorage.setItem(SEEDED_KEY, String(deps.clock.now()));
}
