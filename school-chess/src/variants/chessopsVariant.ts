// One adapter turns any chessops rule set into our Variant port. This is the only place
// (with its siblings in variants/) that knows chessops exists.
// SPDX-License-Identifier: GPL-3.0-or-later
import { castlingSide, normalizeMove, type Position } from 'chessops/chess';
import { chessgroundDests } from 'chessops/compat';
import { makeFen, parseFen } from 'chessops/fen';
import { makeSan, parseSan } from 'chessops/san';
import type { Move, NormalMove, Rules } from 'chessops/types';
import { kingCastlesTo, makeUci, parseSquare, parseUci } from 'chessops/util';
import { defaultPosition, setupPosition } from 'chessops/variant';
import type { PlayedMove, PositionInfo } from '../domain/game/types';
import type { Variant } from '../domain/ports';
import type { Color, PromotionRole, Role } from '../domain/shared';

export interface VariantSpec {
  readonly key: string;
  readonly rules: Rules;
  readonly name: string;
  readonly description: string;
  readonly stockfish: boolean;
  readonly winWords?: string;
}

export function chessopsVariant(spec: VariantSpec): Variant {
  const initialFen = makeFen(defaultPosition(spec.rules).toSetup());
  const cache = new Map<string, Position>();

  const position = (fen: string): Position => {
    const hit = cache.get(fen);
    if (hit) return hit.clone();
    const setup = parseFen(fen).unwrap();
    const pos = setupPosition(spec.rules, setup).unwrap();
    if (cache.size > 64) cache.clear();
    cache.set(fen, pos.clone());
    return pos;
  };

  const info = (pos: Position): PositionInfo => {
    const ctx = pos.ctx();
    const fen = makeFen(pos.toSetup());
    let end: PositionInfo['end'];
    if (pos.isVariantEnd()) {
      const o = pos.variantOutcome(ctx);
      end = o?.winner ? { kind: 'variant-win', winner: o.winner } : { kind: 'variant-win' };
    } else if (pos.isCheckmate(ctx)) {
      end = { kind: 'checkmate', winner: pos.turn === 'white' ? 'black' : 'white' };
    } else if (pos.isStalemate(ctx)) {
      end = { kind: 'stalemate' };
    } else if (pos.isInsufficientMaterial()) {
      end = { kind: 'insufficient-material' };
    }
    return {
      fen,
      turn: pos.turn,
      dests: chessgroundDests(pos),
      check: pos.isCheck(),
      ...(end ? { end } : {}),
      key: fen.split(' ').slice(0, 4).join(' '),
      halfmoves: pos.halfmoves,
    };
  };

  /** Standard UCI: castling as the king's two-square move (e1g1), not chessops' king-takes-rook. */
  const standardUci = (pos: Position, move: Move): string => {
    if ('from' in move) {
      const side = castlingSide(pos, move);
      if (side) return makeUci({ from: move.from, to: kingCastlesTo(pos.turn, side) });
    }
    return makeUci(move);
  };

  const legalMove = (pos: Position, uci: string): NormalMove | undefined => {
    const parsed = parseUci(uci);
    if (!parsed || !('from' in parsed)) return undefined;
    const move = normalizeMove(pos, parsed) as NormalMove;
    return pos.isLegal(move) ? move : undefined;
  };

  return {
    key: spec.key,
    name: spec.name,
    description: spec.description,
    stockfish: spec.stockfish,
    ...(spec.winWords ? { winWords: spec.winWords } : {}),
    initialFen,
    info: (fen) => info(position(fen)),
    play(fen, uci): PlayedMove | null {
      const pos = position(fen);
      const move = legalMove(pos, uci);
      if (!move) return null;
      const san = makeSan(pos, move);
      const std = standardUci(pos, move);
      const target = pos.board.get(move.to);
      const isCastle = castlingSide(pos, move) !== undefined;
      let captured: Role | undefined = target && target.color !== pos.turn && !isCastle ? target.role : undefined;
      // En passant: a pawn moving diagonally onto an empty square.
      const mover = pos.board.get(move.from);
      if (!captured && mover?.role === 'pawn' && (move.from & 7) !== (move.to & 7)) captured = 'pawn';
      pos.play(move);
      return {
        uci: std,
        san,
        from: std.slice(0, 2),
        to: std.slice(2, 4),
        ...(captured ? { captured } : {}),
        ...(move.promotion ? { promotion: move.promotion as PromotionRole } : {}),
        after: info(pos),
      };
    },
    isPromotion(fen, from, to) {
      const pos = position(fen);
      const f = parseSquare(from);
      const t = parseSquare(to);
      if (f === undefined || t === undefined) return false;
      const piece = pos.board.get(f);
      if (!piece || piece.role !== 'pawn') return false;
      const lastRank = piece.color === 'white' ? 7 : 0;
      if (t >> 3 !== lastRank) return false;
      return pos.isLegal({ from: f, to: t, promotion: 'queen' });
    },
    parseSan(fen, san) {
      const pos = position(fen);
      const cleaned = san.replace(/[!?+#]+$/g, '').replace(/^0-0-0$/, 'O-O-O').replace(/^0-0$/, 'O-O');
      const move = parseSan(pos, cleaned) ?? parseSan(pos, cleaned.charAt(0).toUpperCase() + cleaned.slice(1));
      if (!move) {
        const uciMove = legalMove(pos, cleaned.toLowerCase());
        return uciMove ? standardUci(pos, uciMove) : null;
      }
      return standardUci(pos, move);
    },
    legalMoves(fen) {
      const pos = position(fen);
      const out: string[] = [];
      for (const [from, tos] of pos.allDests()) {
        for (const to of tos) {
          const piece = pos.board.get(from);
          const promo = piece?.role === 'pawn' && (to >> 3 === 7 || to >> 3 === 0);
          const base: NormalMove = { from, to };
          if (promo) for (const r of ['queen', 'rook', 'bishop', 'knight'] as const) out.push(makeUci({ from, to, promotion: r }));
          else out.push(standardUci(pos, base));
        }
      }
      return [...new Set(out)];
    },
    capturedBy(fen, uci) {
      const pos = position(fen);
      const move = legalMove(pos, uci);
      if (!move) return undefined;
      if (castlingSide(pos, move)) return undefined;
      const target = pos.board.get(move.to);
      if (target && target.color !== pos.turn) return target.role;
      const mover = pos.board.get(move.from);
      if (mover?.role === 'pawn' && (move.from & 7) !== (move.to & 7)) return 'pawn';
      return undefined;
    },
    canWin(fen, color: Color) {
      return !position(fen).hasInsufficientMaterial(color);
    },
  };
}
