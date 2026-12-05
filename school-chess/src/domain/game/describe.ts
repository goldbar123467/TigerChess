// Plain words about a game: the diagram caption under every board, and the PGN export.
// SPDX-License-Identifier: GPL-3.0-or-later
import { type Color, capitalize, opposite } from '../shared';
import { turnOf } from './game';
import type { Game, Termination } from './types';

export interface Caption {
  /** Short, large text under the board. */
  readonly text: string;
  readonly tone: 'neutral' | 'check' | 'over';
}

const TERMINATION_WORDS: Record<Termination, string> = {
  checkmate: 'Checkmate',
  stalemate: 'Stalemate',
  'insufficient-material': 'Not enough pieces to checkmate',
  'threefold-repetition': 'Same position three times',
  'fifty-move-rule': 'Fifty moves without a capture or pawn move',
  timeout: 'Out of time',
  'timeout-draw': 'Out of time, but no checkmate was possible',
  resignation: 'Resigned',
  'draw-agreed': 'Draw agreed',
  aborted: 'Game aborted',
  'variant-win': 'Won by the special rule',
};

export function terminationWords(t: Termination, loser?: Color, endWords?: string): string {
  if (t === 'variant-win' && endWords) return endWords;
  if (t === 'resignation' && loser) return `${capitalize(loser)} resigned`;
  if (t === 'timeout' && loser) return `${capitalize(loser)} ran out of time`;
  return TERMINATION_WORDS[t];
}

export function outcomeWords(g: Game): string {
  if (g.termination === 'aborted') return 'Nobody wins.';
  if (g.winner) return `${capitalize(g.winner)} wins.`;
  return "It's a draw.";
}

/** The caption under the board: "White to move", "Black is in check", "Checkmate. White wins." */
export function caption(g: Game, inCheck: boolean): Caption {
  if (g.status === 'over' && g.termination) {
    const loser = g.winner ? opposite(g.winner) : undefined;
    return { text: `${terminationWords(g.termination, loser, g.endWords)}. ${outcomeWords(g)}`, tone: 'over' };
  }
  const side = turnOf(g);
  if (inCheck) return { text: `${capitalize(side)} is in check`, tone: 'check' };
  return { text: `${capitalize(side)} to move`, tone: 'neutral' };
}

const pgnEscape = (s: string): string => s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

const pgnDate = (ms: number): string => {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}.${p(d.getUTCMonth() + 1)}.${p(d.getUTCDate())}`;
};

/** PGN text for review and export. Only our own data; nothing identifying beyond first names. */
export function toPgn(g: Game, event = 'IMSA West Chess'): string {
  const headers: [string, string][] = [
    ['Event', event],
    ['Site', 'IMSA West Chess'],
    ['Date', pgnDate(g.createdAt)],
    ['White', g.white.name],
    ['Black', g.black.name],
    ['Result', g.result],
  ];
  if (g.variant !== 'standard') headers.push(['Variant', g.variant === 'kingOfTheHill' ? 'King of the Hill' : g.variant]);
  if (g.clock) headers.push(['TimeControl', `${Math.round(g.clock.initialMs / 1000)}+${Math.round(g.clock.incrementMs / 1000)}`]);
  if (g.initialFen.split(' ')[0] !== 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR') {
    headers.push(['SetUp', '1'], ['FEN', g.initialFen]);
  }
  if (g.termination) headers.push(['Termination', TERMINATION_WORDS[g.termination]]);

  const blackStarts = g.initialFen.split(' ')[1] === 'b';
  const startNo = Number(g.initialFen.split(' ')[5] ?? '1') || 1;
  const parts: string[] = [];
  g.moves.forEach((m, i) => {
    const ply = i + (blackStarts ? 1 : 0);
    const moveNo = startNo + Math.floor(ply / 2);
    if (ply % 2 === 0) parts.push(`${moveNo}.`);
    else if (i === 0) parts.push(`${moveNo}...`);
    parts.push(m.san);
  });
  parts.push(g.result);
  const head = headers.map(([k, v]) => `[${k} "${pgnEscape(v)}"]`).join('\n');
  return `${head}\n\n${wrap(parts.join(' '), 80)}\n`;
}

function wrap(text: string, width: number): string {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    if (line && line.length + word.length + 1 > width) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines.join('\n');
}

export { turnOf };
