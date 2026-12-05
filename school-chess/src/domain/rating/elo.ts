// Elo ratings. Ratings are never stored as truth: they are recomputed by replaying every
// rated result in time order, so undoing a tournament result also undoes its rating change.
// SPDX-License-Identifier: GPL-3.0-or-later
import type { Id } from '../shared';

export interface RatedResult {
  readonly at: number;
  readonly white: Id;
  readonly black: Id;
  /** Points for White: 1, 0.5 or 0. */
  readonly whiteScore: 1 | 0.5 | 0;
}

export interface RatingLine {
  readonly rating: number;
  readonly games: number;
  readonly wins: number;
  readonly draws: number;
  readonly losses: number;
}

/** Probability-like expected score of A against B. */
export function expectedScore(ratingA: number, ratingB: number): number {
  return 1 / (1 + 10 ** ((ratingB - ratingA) / 400));
}

/** FIDE's junior rule: K = 40 below 2300, otherwise 20. */
export function kFactor(rating: number): number {
  return rating < 2300 ? 40 : 20;
}

/** New ratings after one game. Each player's change uses their own K. Rounded to integers. */
export function rateGame(white: number, black: number, whiteScore: 1 | 0.5 | 0): { white: number; black: number } {
  const ew = expectedScore(white, black);
  const eb = 1 - ew;
  return {
    white: Math.round(white + kFactor(white) * (whiteScore - ew)),
    black: Math.round(black + kFactor(black) * (1 - whiteScore - eb)),
  };
}

/**
 * Replays results in order (ties broken by input order) starting from each player's start
 * rating. Players missing from `startRatings` start at `fallback`.
 */
export function computeRatings(
  startRatings: Readonly<Record<Id, number>>,
  results: readonly RatedResult[],
  fallback = 1000,
): Record<Id, RatingLine> {
  const lines: Record<Id, RatingLine> = {};
  const line = (id: Id): RatingLine =>
    (lines[id] ??= { rating: startRatings[id] ?? fallback, games: 0, wins: 0, draws: 0, losses: 0 });
  for (const id of Object.keys(startRatings)) line(id);

  const ordered = results.map((r, i) => ({ r, i })).sort((a, b) => a.r.at - b.r.at || a.i - b.i);
  for (const { r } of ordered) {
    if (r.white === r.black) continue;
    const w = line(r.white);
    const b = line(r.black);
    const next = rateGame(w.rating, b.rating, r.whiteScore);
    lines[r.white] = tally(w, next.white, r.whiteScore);
    lines[r.black] = tally(b, next.black, (1 - r.whiteScore) as 1 | 0.5 | 0);
  }
  return lines;
}

function tally(l: RatingLine, rating: number, score: 1 | 0.5 | 0): RatingLine {
  return {
    rating,
    games: l.games + 1,
    wins: l.wins + (score === 1 ? 1 : 0),
    draws: l.draws + (score === 0.5 ? 1 : 0),
    losses: l.losses + (score === 0 ? 1 : 0),
  };
}
