// One bracket match as a series of games: best of N, alternating colors, and each draw rule.
// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { type SeriesGame, bracketScore, seriesState } from '../src/domain/tournament/series';
import type { BestOf, DrawRule, GameScore } from '../src/domain/tournament/types';

const H = 'higher';
const L = 'lower';

/** Results in playing order; colors alternate starting with the higher seed as White. */
function games(results: readonly GameScore[]): SeriesGame[] {
  return results.map((result, i) => (i % 2 === 0 ? { white: H, black: L, result } : { white: L, black: H, result }));
}

const D: GameScore = '1/2-1/2';

interface Case {
  name: string;
  bestOf: BestOf;
  rule: DrawRule;
  results: GameScore[];
  winner?: string;
  by?: string;
  next?: { gameNo: number; white: string; phase: string };
}

const CASES: Case[] = [
  { name: 'one game, White (higher) wins', bestOf: 1, rule: 'replay-then-armageddon', results: ['1-0'], winner: H, by: 'games' },
  { name: 'one game, Black (lower) wins', bestOf: 1, rule: 'replay-then-armageddon', results: ['0-1'], winner: L, by: 'games' },
  { name: 'no games yet: higher seed has White', bestOf: 1, rule: 'replay', results: [], next: { gameNo: 1, white: H, phase: 'regular' } },
  { name: 'draw, then a replay with colors swapped', bestOf: 1, rule: 'replay-then-armageddon', results: [D], next: { gameNo: 2, white: L, phase: 'replay' } },
  { name: 'replay drawn too: armageddon next', bestOf: 1, rule: 'replay-then-armageddon', results: [D, D], next: { gameNo: 3, white: H, phase: 'armageddon' } },
  { name: 'armageddon drawn: Black goes through', bestOf: 1, rule: 'replay-then-armageddon', results: [D, D, D], winner: L, by: 'armageddon' },
  { name: 'armageddon won by White', bestOf: 1, rule: 'replay-then-armageddon', results: [D, D, '1-0'], winner: H, by: 'armageddon' },
  { name: 'replay won', bestOf: 1, rule: 'replay-then-armageddon', results: [D, '1-0'], winner: L, by: 'tiebreak-game' },
  { name: 'higher seed advances on a draw', bestOf: 1, rule: 'higher-seed', results: [D], winner: H, by: 'higher-seed' },
  { name: 'straight to armageddon: draw favors Black (the higher seed here)', bestOf: 1, rule: 'armageddon', results: [D, D], winner: H, by: 'armageddon' },
  { name: 'replay until someone wins', bestOf: 1, rule: 'replay', results: [D, D, D, D], next: { gameNo: 5, white: H, phase: 'replay' } },
  { name: 'replay until someone wins: game 5 decides', bestOf: 1, rule: 'replay', results: [D, D, D, D, '0-1'], winner: L, by: 'tiebreak-game' },
  { name: 'best of 3: 2–0 ends early', bestOf: 3, rule: 'replay', results: ['1-0', '0-1'], winner: H, by: 'games' },
  { name: 'best of 3: 1–1 goes to game 3', bestOf: 3, rule: 'replay', results: ['1-0', '1-0'], next: { gameNo: 3, white: H, phase: 'regular' } },
  { name: 'best of 3: 1.5–1.5 goes to the draw rule', bestOf: 3, rule: 'higher-seed', results: ['1-0', '1-0', D], winner: H, by: 'higher-seed' },
  { name: 'best of 3: 2.5–0.5', bestOf: 3, rule: 'replay', results: [D, '0-1', '1-0'], winner: H, by: 'games' },
  { name: 'best of 5: 3–0 ends early', bestOf: 5, rule: 'replay', results: ['1-0', '0-1', '1-0'], winner: H, by: 'games' },
  { name: 'best of 5: 2–2 needs game 5', bestOf: 5, rule: 'replay', results: ['1-0', '1-0', '0-1', '0-1'], next: { gameNo: 5, white: H, phase: 'regular' } },
];

describe('seriesState', () => {
  it.each(CASES)('$name', (c) => {
    const s = seriesState({ bestOf: c.bestOf, drawRule: c.rule, higher: H, lower: L, games: games(c.results) });
    if (c.winner) {
      expect(s.decided).toBe(true);
      expect(s.winner).toBe(c.winner);
      expect(s.loser).toBe(c.winner === H ? L : H);
      expect(s.decidedBy).toBe(c.by);
      expect(s.next).toBeUndefined();
    } else {
      expect(s.decided).toBe(false);
      expect(s.next).toMatchObject({ gameNo: c.next?.gameNo, white: c.next?.white, phase: c.next?.phase });
      expect(s.next?.black).toBe(c.next?.white === H ? L : H);
      expect(s.next?.armageddon).toBe(c.next?.phase === 'armageddon');
    }
  });

  it('ignores games between other players (after an undo upstream)', () => {
    const stray: SeriesGame = { white: 'someone', black: L, result: '1-0' };
    const s = seriesState({ bestOf: 1, drawRule: 'replay', higher: H, lower: L, games: [stray, ...games(['0-1'])] });
    expect(s.ignored).toBe(1);
    expect(s.winner).toBe(L);
  });

  it('bracket score gives the tiebreak winner the extra point', () => {
    const input = { bestOf: 1 as BestOf, drawRule: 'replay-then-armageddon' as DrawRule, higher: H, lower: L, games: games([D, D, D]) };
    const s = seriesState(input);
    const score = bracketScore(s, input);
    expect(score.score2).toBeGreaterThan(score.score1);
  });
});
