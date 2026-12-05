// The in-house learning bots: "Wanderer" (a random legal move) and "Grabber" (captures
// first, biggest piece first). They work for every variant through the Variant port.
// SPDX-License-Identifier: GPL-3.0-or-later
import type { EnginePort, EngineSearch, Variant } from '../../domain/ports';
import type { Role } from '../../domain/shared';

const VALUE: Record<Role, number> = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9, king: 100 };

export function createSimpleBot(getVariant: (key: string) => Variant | undefined, random: () => number = Math.random): EnginePort {
  const pick = <T>(items: readonly T[]): T | undefined => items[Math.floor(random() * items.length)];

  return {
    name: 'Simple bot',
    ready: () => Promise.resolve(),
    newGame: () => undefined,
    dispose: () => undefined,
    async bestMove(search: EngineSearch, signal?: AbortSignal) {
      if (signal?.aborted) return null;
      const variant = getVariant(search.variant);
      if (!variant) return null;
      // Promotions: these bots always choose a queen.
      const moves = variant.legalMoves(search.fen).filter((m) => m.length === 4 || m.endsWith('q'));
      if (moves.length === 0) return null;
      if (search.style === 'captures-first') {
        let best = -1;
        let choices: string[] = [];
        for (const m of moves) {
          const captured = variant.capturedBy(search.fen, m);
          if (!captured) continue;
          const v = VALUE[captured];
          if (v > best) {
            best = v;
            choices = [m];
          } else if (v === best) choices.push(m);
        }
        if (choices.length) return pick(choices) ?? null;
      }
      return pick(moves) ?? null;
    },
  };
}
