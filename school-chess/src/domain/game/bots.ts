// Our own bot level table. Studied Lichess's mapping (fishnet), wrote our own; see RESEARCH.md §4.
// Ratings are rough guesses on a scholastic scale, not measurements.
// SPDX-License-Identifier: GPL-3.0-or-later

export type BotEngine = 'simple' | 'stockfish';

export interface BotLevel {
  readonly id: string;
  readonly name: string;
  /** Rough playing strength, shown as "about N". */
  readonly approxRating: number;
  /** One short line for the level picker. */
  readonly blurb: string;
  readonly engine: BotEngine;
  readonly style?: 'random' | 'captures-first';
  readonly skill?: number;
  readonly depth?: number;
  readonly movetimeMs?: number;
}

export const BOT_LEVELS: readonly BotLevel[] = [
  { id: 'wanderer', name: 'Wanderer', approxRating: 100, blurb: 'Moves anywhere. Great for learning how pieces move.', engine: 'simple', style: 'random' },
  { id: 'grabber', name: 'Grabber', approxRating: 300, blurb: 'Grabs any piece it can. Watch your pieces!', engine: 'simple', style: 'captures-first' },
  { id: 'pawn', name: 'Pawn', approxRating: 600, blurb: 'Just starting out. Makes lots of mistakes.', engine: 'stockfish', skill: 0, depth: 1, movetimeMs: 50 },
  { id: 'knight', name: 'Knight', approxRating: 850, blurb: 'Knows the basics. Still leaves pieces hanging.', engine: 'stockfish', skill: 3, depth: 2, movetimeMs: 100 },
  { id: 'bishop', name: 'Bishop', approxRating: 1100, blurb: 'Sees simple tricks. A good club challenge.', engine: 'stockfish', skill: 6, depth: 4, movetimeMs: 150 },
  { id: 'rook', name: 'Rook', approxRating: 1450, blurb: 'Plays solid chess. Punishes blunders.', engine: 'stockfish', skill: 10, depth: 7, movetimeMs: 300 },
  { id: 'queen', name: 'Queen', approxRating: 1850, blurb: 'Strong. Tournament players only.', engine: 'stockfish', skill: 15, depth: 11, movetimeMs: 500 },
  { id: 'king', name: 'King', approxRating: 2300, blurb: 'Very strong. Good luck!', engine: 'stockfish', skill: 20, depth: 18, movetimeMs: 1000 },
];

/** Settings for the hint arrow: a short, decent search. */
export const HINT_SEARCH = { skill: 20, depth: 10, movetimeMs: 400 } as const;

/** The bot used when Stockfish cannot load. */
export const FALLBACK_BOT_ID = 'grabber';

export function botById(id: string): BotLevel | undefined {
  return BOT_LEVELS.find((b) => b.id === id);
}
