// Game vocabulary. Pure data types.
// SPDX-License-Identifier: GPL-3.0-or-later
import type { PlayerIcon } from '../players';
import type { Color, Id, PromotionRole, Role, Square, Uci, Versioned } from '../shared';

export type VariantKey = string;

/** null means "no clock" (untimed). */
export type TimeControl = { readonly initialMs: number; readonly incrementMs: number } | null;

export const TIME_CONTROLS: readonly { readonly id: string; readonly label: string; readonly tc: TimeControl }[] = [
  { id: 'none', label: 'No clock', tc: null },
  { id: '3+2', label: '3 min + 2 s', tc: { initialMs: 3 * 60_000, incrementMs: 2_000 } },
  { id: '5+3', label: '5 min + 3 s', tc: { initialMs: 5 * 60_000, incrementMs: 3_000 } },
  { id: '10+5', label: '10 min + 5 s', tc: { initialMs: 10 * 60_000, incrementMs: 5_000 } },
  { id: '15+10', label: '15 min + 10 s', tc: { initialMs: 15 * 60_000, incrementMs: 10_000 } },
  { id: '30+0', label: '30 min', tc: { initialMs: 30 * 60_000, incrementMs: 0 } },
];

export function timeControlLabel(tc: TimeControl): string {
  if (!tc) return 'No clock';
  const known = TIME_CONTROLS.find(
    (t) => t.tc && t.tc.initialMs === tc.initialMs && t.tc.incrementMs === tc.incrementMs,
  );
  if (known) return known.label;
  const min = Math.round(tc.initialMs / 60_000);
  const inc = Math.round(tc.incrementMs / 1000);
  return inc ? `${min} min + ${inc} s` : `${min} min`;
}

export type PlayerRef =
  | { readonly kind: 'guest'; readonly profileId: Id; readonly name: string; readonly icon: PlayerIcon }
  | { readonly kind: 'bot'; readonly botId: string; readonly name: string };

export type GameMode = 'computer' | 'local' | 'two-tab' | 'tournament';

export type Termination =
  | 'checkmate'
  | 'stalemate'
  | 'insufficient-material'
  | 'threefold-repetition'
  | 'fifty-move-rule'
  | 'timeout'
  | 'timeout-draw'
  | 'resignation'
  | 'draw-agreed'
  | 'aborted'
  | 'variant-win';

export type GameResult = '1-0' | '0-1' | '1/2-1/2' | '*';

export interface MoveRecord {
  readonly uci: Uci;
  readonly san: string;
  readonly fenAfter: string;
  /** Repetition key of the position after the move (FEN without move counters). */
  readonly key: string;
  readonly at: number;
  /** Mover's remaining clock time after the move, when there is a clock. */
  readonly clockMs?: number;
  readonly captured?: Role;
}

export interface ClockState {
  readonly initialMs: number;
  readonly incrementMs: number;
  readonly whiteMs: number;
  readonly blackMs: number;
  /** Whose time is running; null before the first move and after the game. */
  readonly running: Color | null;
  readonly since: number | null;
}

export interface TournamentGameRef {
  readonly tournamentId: Id;
  readonly matchKey: string;
  readonly gameNo: number;
  readonly armageddon: boolean;
}

export const GAME_SCHEMA_VERSION = 1;

export interface Game extends Versioned {
  readonly schemaVersion: typeof GAME_SCHEMA_VERSION;
  readonly id: Id;
  readonly variant: VariantKey;
  readonly mode: GameMode;
  readonly initialFen: string;
  readonly initialKey: string;
  readonly white: PlayerRef;
  readonly black: PlayerRef;
  readonly moves: readonly MoveRecord[];
  readonly clock: ClockState | null;
  readonly status: 'playing' | 'over';
  readonly result: GameResult;
  readonly termination?: Termination;
  /** For a 'variant-win': the variant's own words for it (copied from Variant.winWords). */
  readonly endWords?: string;
  readonly winner?: Color;
  readonly drawOfferBy?: Color;
  readonly createdAt: number;
  readonly endedAt?: number;
  readonly rated: boolean;
  readonly tournament?: TournamentGameRef;
  readonly takebacks: number;
  readonly hints: number;
}

/** What the rules say about one position. Produced by a Variant. */
export interface PositionInfo {
  readonly fen: string;
  readonly turn: Color;
  /** Legal destinations in the board's format (includes both castling forms). */
  readonly dests: ReadonlyMap<Square, readonly Square[]>;
  readonly check: boolean;
  readonly end?: { readonly kind: 'checkmate' | 'stalemate' | 'insufficient-material' | 'variant-win'; readonly winner?: Color };
  /** FEN without the move counters, used to detect repetition. */
  readonly key: string;
  readonly halfmoves: number;
}

export interface PlayedMove {
  readonly uci: Uci;
  readonly san: string;
  readonly from: Square;
  readonly to: Square;
  readonly captured?: Role;
  readonly promotion?: PromotionRole;
  readonly after: PositionInfo;
}
