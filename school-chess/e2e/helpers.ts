// Shared e2e helpers: collect console errors, and a tiny mate-seeking player for the bot game.
// chessops is only used here to choose our moves; the app under test decides what is legal.
// SPDX-License-Identifier: GPL-3.0-or-later
import type { Page } from '@playwright/test';
import { Chess } from 'chessops/chess';
import { parseFen } from 'chessops/fen';
import { makeSan } from 'chessops/san';
import type { Move, NormalMove } from 'chessops/types';

/** Every console error, warning and uncaught exception on the page. */
export function watchConsole(page: Page): string[] {
  const problems: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  return problems;
}

const VALUE: Record<string, number> = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9, king: 0 };
const MATE = 10_000;

function material(pos: Chess): number {
  let score = 0;
  for (const sq of pos.board.occupied) {
    const p = pos.board.get(sq);
    if (p) score += (p.color === pos.turn ? 1 : -1) * (VALUE[p.role] ?? 0);
  }
  return score;
}

function moves(pos: Chess): NormalMove[] {
  const out: NormalMove[] = [];
  for (const [from, dests] of pos.allDests()) {
    for (const to of dests) {
      const piece = pos.board.get(from);
      const promo = piece?.role === 'pawn' && (to >> 3 === 7 || to >> 3 === 0);
      out.push(promo ? { from, to, promotion: 'queen' } : { from, to });
    }
  }
  return out;
}

function negamax(pos: Chess, depth: number, alpha: number, beta: number): number {
  if (pos.isCheckmate()) return -MATE - depth;
  if (pos.isStalemate() || pos.isInsufficientMaterial()) return 0;
  if (depth === 0) return material(pos);
  let best = -Infinity;
  for (const m of moves(pos)) {
    const next = pos.clone();
    next.play(m);
    best = Math.max(best, -negamax(next, depth - 1, -beta, -alpha));
    alpha = Math.max(alpha, best);
    if (alpha >= beta) break;
  }
  return best;
}

/** A short search: finds mate in two, otherwise wins material. Returns the move in SAN. */
export function chooseMove(fen: string): string {
  const pos = Chess.fromSetup(parseFen(fen).unwrap()).unwrap();
  let best: Move | undefined;
  let bestScore = -Infinity;
  for (const m of moves(pos)) {
    const next = pos.clone();
    next.play(m);
    const score = -negamax(next, 2, -Infinity, Infinity);
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  if (!best) throw new Error(`no legal move in ${fen}`);
  return makeSan(pos, best);
}
