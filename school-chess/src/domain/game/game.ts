// The game reducer: every change to a game is a pure function (game, input, now) -> game.
// Legal moves come from the Variant port; everything else (clocks, endings, draws,
// resign, abort, takeback) is decided here.
// SPDX-License-Identifier: GPL-3.0-or-later
import type { Variant } from '../ports';
import { type Color, type Id, type Result, type Uci, err, ok, opposite } from '../shared';
import { createClock, isFlagged, press, remaining, stop } from './clock';
import {
  GAME_SCHEMA_VERSION,
  type Game,
  type GameMode,
  type GameResult,
  type MoveRecord,
  type PlayerRef,
  type Termination,
  type TimeControl,
  type TournamentGameRef,
} from './types';

export const ABORT_PLY_LIMIT = 2;

export interface NewGame {
  readonly id: Id;
  readonly variant: Variant;
  readonly mode: GameMode;
  readonly white: PlayerRef;
  readonly black: PlayerRef;
  readonly timeControl: TimeControl;
  readonly now: number;
  readonly fen?: string;
  readonly tournament?: TournamentGameRef;
}

export function createGame(p: NewGame): Game {
  const fen = p.fen ?? p.variant.initialFen;
  const info = p.variant.info(fen);
  const rated = p.white.kind === 'guest' && p.black.kind === 'guest';
  return {
    schemaVersion: GAME_SCHEMA_VERSION,
    id: p.id,
    variant: p.variant.key,
    mode: p.mode,
    initialFen: fen,
    initialKey: info.key,
    white: p.white,
    black: p.black,
    moves: [],
    clock: p.timeControl ? createClock(p.timeControl) : null,
    status: 'playing',
    result: '*',
    createdAt: p.now,
    rated,
    takebacks: 0,
    hints: 0,
    ...(p.tournament ? { tournament: p.tournament } : {}),
  };
}

export const currentFen = (g: Game): string => g.moves[g.moves.length - 1]?.fenAfter ?? g.initialFen;

export const turnOf = (g: Game): Color => (g.moves.length % 2 === 0 ? startingTurn(g) : opposite(startingTurn(g)));

function startingTurn(g: Game): Color {
  return g.initialFen.split(' ')[1] === 'b' ? 'black' : 'white';
}

export const playerOf = (g: Game, color: Color): PlayerRef => (color === 'white' ? g.white : g.black);

export function colorOfBot(g: Game): Color | null {
  if (g.white.kind === 'bot') return 'white';
  if (g.black.kind === 'bot') return 'black';
  return null;
}

function finish(g: Game, now: number, termination: Termination, winner?: Color): Game {
  const result: GameResult = winner === 'white' ? '1-0' : winner === 'black' ? '0-1' : termination === 'aborted' ? '*' : '1/2-1/2';
  const { drawOfferBy: _dropped, ...rest } = g;
  return {
    ...rest,
    status: 'over',
    result,
    termination,
    ...(winner ? { winner } : {}),
    endedAt: now,
    clock: g.clock ? stop(g.clock, now) : null,
    rated: g.rated && termination !== 'aborted',
  };
}

/**
 * Ends the game on time if the side to move has run out. When the flagged side's opponent
 * cannot possibly win, it is a draw (FIDE rule).
 */
export function checkFlag(g: Game, variant: Variant, now: number): Game {
  if (g.status !== 'playing' || !g.clock) return g;
  const side = turnOf(g);
  if (!isFlagged(g.clock, side, now)) return g;
  const flagged = { ...g, clock: { ...g.clock, [side === 'white' ? 'whiteMs' : 'blackMs']: 0 } };
  const opponent = opposite(side);
  return variant.canWin(currentFen(g), opponent)
    ? finish(flagged, now, 'timeout', opponent)
    : finish(flagged, now, 'timeout-draw');
}

export type MoveError = 'game-over' | 'illegal' | 'flagged';

/** Plays a move for the side to move. */
export function applyMove(g: Game, variant: Variant, uci: Uci, now: number): Result<Game, MoveError> {
  if (g.status !== 'playing') return err('game-over');
  const timed = checkFlag(g, variant, now);
  if (timed.status !== 'playing') return err('flagged');
  const fen = currentFen(g);
  const mover = turnOf(g);
  const played = variant.play(fen, uci);
  if (!played) return err('illegal');

  const clock = g.clock ? press(g.clock, mover, now) : null;
  const record: MoveRecord = {
    uci: played.uci,
    san: played.san,
    fenAfter: played.after.fen,
    key: played.after.key,
    at: now,
    ...(clock ? { clockMs: remaining(clock, mover, now) } : {}),
    ...(played.captured ? { captured: played.captured } : {}),
  };
  const { drawOfferBy: _offer, ...rest } = g;
  const next: Game = { ...rest, moves: [...g.moves, record], clock };

  const end = played.after.end;
  if (end) {
    const termination: Termination =
      end.kind === 'checkmate'
        ? 'checkmate'
        : end.kind === 'stalemate'
          ? 'stalemate'
          : end.kind === 'insufficient-material'
            ? 'insufficient-material'
            : 'variant-win';
    const over = finish(next, now, termination, end.winner);
    return ok(termination === 'variant-win' && variant.winWords ? { ...over, endWords: variant.winWords } : over);
  }
  if (repetitions(next, played.after.key) >= 3) return ok(finish(next, now, 'threefold-repetition'));
  if (played.after.halfmoves >= 100) return ok(finish(next, now, 'fifty-move-rule'));
  return ok(next);
}

/** How many times the position with this key has occurred, including the start. */
export function repetitions(g: Game, key: string): number {
  let count = g.initialKey === key ? 1 : 0;
  for (const m of g.moves) if (m.key === key) count++;
  return count;
}

export function resign(g: Game, color: Color, now: number): Game {
  if (g.status !== 'playing') return g;
  return finish(g, now, 'resignation', opposite(color));
}

export const canAbort = (g: Game): boolean => g.status === 'playing' && g.moves.length < ABORT_PLY_LIMIT;

export function abort(g: Game, now: number): Game {
  return canAbort(g) ? finish(g, now, 'aborted') : g;
}

export function offerDraw(g: Game, color: Color): Game {
  if (g.status !== 'playing' || g.drawOfferBy) return g;
  return { ...g, drawOfferBy: color };
}

export function answerDraw(g: Game, accept: boolean, now: number): Game {
  if (g.status !== 'playing' || !g.drawOfferBy) return g;
  if (accept) return finish(g, now, 'draw-agreed');
  const { drawOfferBy: _dropped, ...rest } = g;
  return rest;
}

/**
 * Takes back the last `plies` moves (bot games only; the caller checks the mode).
 * Clocks go back to the times recorded with the remaining moves.
 */
export function takeback(g: Game, plies: number, now: number): Game {
  if (g.status !== 'playing' || plies <= 0 || plies > g.moves.length) return g;
  const moves = g.moves.slice(0, g.moves.length - plies);
  let clock = g.clock;
  if (clock) {
    const lastFor = (c: Color): number | undefined => {
      for (let i = moves.length - 1; i >= 0; i--) {
        const moverIsWhite = (i % 2 === 0) === (startingTurn(g) === 'white');
        if ((c === 'white') === moverIsWhite) return moves[i]?.clockMs;
      }
      return undefined;
    };
    const next = moves.length % 2 === 0 ? startingTurn(g) : opposite(startingTurn(g));
    clock = {
      ...clock,
      whiteMs: lastFor('white') ?? clock.initialMs,
      blackMs: lastFor('black') ?? clock.initialMs,
      running: moves.length === 0 ? null : next,
      since: moves.length === 0 ? null : now,
    };
  }
  const { drawOfferBy: _dropped, ...rest } = g;
  return { ...rest, moves, clock, takebacks: g.takebacks + 1 };
}

export const countHint = (g: Game): Game => ({ ...g, hints: g.hints + 1 });

/** Points for White: 1, 0.5 or 0. Undefined while playing or after an abort. */
export function whiteScore(g: Game): 1 | 0.5 | 0 | undefined {
  switch (g.result) {
    case '1-0':
      return 1;
    case '0-1':
      return 0;
    case '1/2-1/2':
      return 0.5;
    default:
      return undefined;
  }
}

/** Captured pieces, grouped by who captured them. */
export function capturedPieces(g: Game): Record<Color, string[]> {
  const out: Record<Color, string[]> = { white: [], black: [] };
  g.moves.forEach((m, i) => {
    if (!m.captured) return;
    const moverIsWhite = (i % 2 === 0) === (startingTurn(g) === 'white');
    out[moverIsWhite ? 'white' : 'black'].push(m.captured);
  });
  return out;
}
