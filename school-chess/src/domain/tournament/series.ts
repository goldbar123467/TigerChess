// One bracket match as a series of chess games: best of N, alternating colors, and the
// draw rule for ties. Pure: (settings, games so far) -> state.
// SPDX-License-Identifier: GPL-3.0-or-later
import type { Id } from '../shared';
import type { BestOf, DrawRule, GameScore } from './types';

export interface SeriesGame {
  readonly white: Id;
  readonly black: Id;
  readonly result: GameScore;
}

export interface SeriesInput {
  readonly bestOf: BestOf;
  readonly drawRule: DrawRule;
  /** opponent1 in the bracket: the higher seed (or the winners-bracket side). Has White in game 1. */
  readonly higher: Id;
  readonly lower: Id;
  readonly games: readonly SeriesGame[];
}

export type SeriesPhase = 'regular' | 'replay' | 'armageddon';

export interface NextGame {
  readonly gameNo: number;
  readonly white: Id;
  readonly black: Id;
  readonly phase: SeriesPhase;
  readonly armageddon: boolean;
}

export interface SeriesState {
  readonly points: Readonly<Record<Id, number>>;
  readonly played: number;
  readonly decided: boolean;
  readonly winner?: Id;
  readonly loser?: Id;
  readonly decidedBy?: 'games' | 'tiebreak-game' | 'armageddon' | 'higher-seed';
  readonly next?: NextGame;
  /** Games that do not fit this pairing (for example after an earlier result was undone). */
  readonly ignored: number;
}

const pointsFor = (g: SeriesGame, id: Id): number => {
  if (g.result === '1/2-1/2') return 0.5;
  const whiteWon = g.result === '1-0';
  return (g.white === id) === whiteWon ? 1 : 0;
};

const winnerOf = (g: SeriesGame): Id | undefined =>
  g.result === '1-0' ? g.white : g.result === '0-1' ? g.black : undefined;

export function seriesState(input: SeriesInput): SeriesState {
  const { higher, lower, bestOf, drawRule } = input;
  const valid = input.games.filter(
    (g) => (g.white === higher && g.black === lower) || (g.white === lower && g.black === higher),
  );
  const ignored = input.games.length - valid.length;
  const points: Record<Id, number> = { [higher]: 0, [lower]: 0 };
  const other = (id: Id): Id => (id === higher ? lower : higher);

  // Colors: game 1 higher seed has White; afterwards the previous game's Black takes White.
  const nextColors = (): { white: Id; black: Id } => {
    const last = valid[valid.length - 1];
    return last ? { white: last.black, black: last.white } : { white: higher, black: lower };
  };

  const decide = (winner: Id, decidedBy: SeriesState['decidedBy']): SeriesState => ({
    points,
    played: valid.length,
    decided: true,
    winner,
    loser: other(winner),
    decidedBy,
    ignored,
  });

  // Regular games.
  let i = 0;
  for (; i < valid.length && i < bestOf; i++) {
    const g = valid[i] as SeriesGame;
    points[higher] = (points[higher] ?? 0) + pointsFor(g, higher);
    points[lower] = (points[lower] ?? 0) + pointsFor(g, lower);
    const remaining = bestOf - (i + 1);
    const lead = (points[higher] ?? 0) - (points[lower] ?? 0);
    if (Math.abs(lead) > remaining) return decide(lead > 0 ? higher : lower, 'games');
  }

  if (i < bestOf) {
    return {
      points,
      played: valid.length,
      decided: false,
      next: { gameNo: valid.length + 1, ...nextColors(), phase: 'regular', armageddon: false },
      ignored,
    };
  }

  // Tied after the regular games: the draw rule decides.
  if (drawRule === 'higher-seed') return decide(higher, 'higher-seed');

  const tiebreaks = valid.slice(bestOf);
  for (let t = 0; t < tiebreaks.length; t++) {
    const g = tiebreaks[t] as SeriesGame;
    const phase = tiebreakPhase(drawRule, t);
    if (phase === 'armageddon') {
      // Draw odds for Black: White must win.
      return decide(g.result === '1-0' ? g.white : g.black, 'armageddon');
    }
    const w = winnerOf(g);
    if (w) return decide(w, 'tiebreak-game');
  }
  const phase = tiebreakPhase(drawRule, tiebreaks.length);
  return {
    points,
    played: valid.length,
    decided: false,
    next: { gameNo: valid.length + 1, ...nextColors(), phase, armageddon: phase === 'armageddon' },
    ignored,
  };
}

function tiebreakPhase(rule: DrawRule, index: number): SeriesPhase {
  switch (rule) {
    case 'armageddon':
      return 'armageddon';
    case 'replay':
      return 'replay';
    case 'replay-then-armageddon':
      return index === 0 ? 'replay' : 'armageddon';
    case 'higher-seed':
      return 'regular';
  }
}

/** Score shown in the bracket, e.g. 2 – 1 or 1.5 – 0.5. Tiebreak games count as a point. */
export function bracketScore(state: SeriesState, input: SeriesInput): { score1: number; score2: number } {
  if (!state.decided || !state.winner) {
    return { score1: state.points[input.higher] ?? 0, score2: state.points[input.lower] ?? 0 };
  }
  let s1 = state.points[input.higher] ?? 0;
  let s2 = state.points[input.lower] ?? 0;
  // When the tiebreak decided it, the regular score is level; give the winner the tiebreak point.
  if (s1 === s2) {
    if (state.winner === input.higher) s1 += 1;
    else s2 += 1;
  }
  return { score1: s1, score2: s2 };
}
