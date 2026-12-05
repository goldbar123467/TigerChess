// Ports: the only ways the inner rings talk to the outside world.
// Adapters implement these; composition/ wires them together.
// SPDX-License-Identifier: GPL-3.0-or-later
import type { Game, PlayedMove, PlayerRef, PositionInfo, TimeControl, VariantKey } from './game/types';
import type { Color, Id, Role, Square, Uci } from './shared';

// ---------------------------------------------------------------------------------------
// Variant: the rules of one kind of chess.
// ---------------------------------------------------------------------------------------
export interface Variant {
  readonly key: VariantKey;
  readonly name: string;
  /** One plain sentence a child can read. */
  readonly description: string;
  /** Whether the Stockfish build we ship can play this variant. */
  readonly stockfish: boolean;
  /** How a win by this variant's own rule is told, e.g. "King reached the center". */
  readonly winWords?: string;
  readonly initialFen: string;
  info(fen: string): PositionInfo;
  /** Plays a move given in UCI (either castling form). Returns null when it is illegal. */
  play(fen: string, uci: Uci): PlayedMove | null;
  /** True when moving from → to is a pawn reaching the last rank (a promotion must be chosen). */
  isPromotion(fen: string, from: Square, to: Square): boolean;
  /** Parses typed algebraic notation such as "Nf3" or "e4". Returns standard UCI or null. */
  parseSan(fen: string, san: string): Uci | null;
  legalMoves(fen: string): Uci[];
  /** The piece standing on the target square of a move, if any. */
  capturedBy(fen: string, uci: Uci): Role | undefined;
  /** Whether `color` still has enough material to possibly win (used when a clock runs out). */
  canWin(fen: string, color: Color): boolean;
}

/** The list of playable rule sets. Built in variants/registry.ts. */
export interface VariantRegistry {
  get(key: VariantKey): Variant | undefined;
  /** Variants that are switched on (feature flags). */
  list(): Variant[];
  readonly standard: Variant;
}

// ---------------------------------------------------------------------------------------
// EnginePort: a computer opponent. Stockfish in a worker, or our simple bots.
// ---------------------------------------------------------------------------------------
export interface EngineSearch {
  readonly fen: string;
  readonly variant: VariantKey;
  /** Stockfish "Skill Level" 0–20. Ignored by the simple bots. */
  readonly skill?: number;
  readonly depth?: number;
  readonly movetimeMs?: number;
  /** For the simple bots: 'random' or 'captures-first'. */
  readonly style?: 'random' | 'captures-first';
}

export interface EnginePort {
  readonly name: string;
  /** Resolves when the engine is ready; rejects if it cannot load. */
  ready(): Promise<void>;
  /** Finds a move. Resolves null if cancelled through the signal or if there is no move. */
  bestMove(search: EngineSearch, signal?: AbortSignal): Promise<Uci | null>;
  newGame(): void;
  dispose(): void;
}

// ---------------------------------------------------------------------------------------
// GameTransport: every move and game action passes through here, local or not.
// ---------------------------------------------------------------------------------------
export type TransportMessage =
  | { readonly type: 'move'; readonly gameId: Id; readonly ply: number; readonly uci: Uci; readonly at: number }
  | { readonly type: 'resign'; readonly gameId: Id; readonly color: Color; readonly at: number }
  | { readonly type: 'draw-offer'; readonly gameId: Id; readonly color: Color }
  | { readonly type: 'draw-answer'; readonly gameId: Id; readonly accept: boolean; readonly at: number }
  | { readonly type: 'abort'; readonly gameId: Id; readonly at: number }
  | { readonly type: 'flag'; readonly gameId: Id; readonly at: number }
  | { readonly type: 'takeback'; readonly gameId: Id; readonly plies: number; readonly at: number }
  | {
      readonly type: 'announce';
      readonly gameId: Id;
      readonly host: PlayerRef;
      readonly hostColor: Color;
      readonly variant: VariantKey;
      readonly timeControl: TimeControl;
    }
  | { readonly type: 'lobby-query' }
  | { readonly type: 'join'; readonly gameId: Id; readonly guest: PlayerRef }
  | { readonly type: 'state'; readonly game: Game }
  | { readonly type: 'leave'; readonly gameId: Id };

export interface GameTransport {
  readonly kind: 'local' | 'broadcast';
  /** Sends a message to every participant, including this one. */
  send(message: TransportMessage): void;
  subscribe(handler: (message: TransportMessage) => void): () => void;
  close(): void;
}

// ---------------------------------------------------------------------------------------
// BracketPort: double-elimination bookkeeping (brackets-manager behind an adapter).
// ---------------------------------------------------------------------------------------
export type BracketSlot =
  | { readonly kind: 'player'; readonly id: Id }
  | { readonly kind: 'bye' }
  | { readonly kind: 'tbd' };

export type BracketGroup = 'winners' | 'losers' | 'final';

export interface BracketMatch {
  /** Our own stable key: "W1-3", "L2-1", "GF1", "GF2". */
  readonly key: string;
  readonly group: BracketGroup;
  readonly round: number;
  readonly number: number;
  readonly roundCount: number;
  readonly opponent1: BracketSlot;
  readonly opponent2: BracketSlot;
  readonly status: 'waiting' | 'ready' | 'completed' | 'bye' | 'not-needed';
  readonly winner?: 1 | 2;
  readonly score1?: number;
  readonly score2?: number;
  readonly forfeit?: 1 | 2;
}

export interface BracketOutcome {
  readonly winner: 1 | 2;
  readonly score1: number;
  readonly score2: number;
  /** Side that forfeited, if the match was decided by forfeit. */
  readonly forfeit?: 1 | 2;
}

/** Opaque data for the bracket drawing. Only the UI's <Bracket> knows its shape. */
export interface BracketDrawing {
  readonly kind: 'bracket-drawing';
  readonly data: unknown;
}

export interface BracketSpec {
  readonly tournamentId: Id;
  readonly name: string;
  /** Seed order, padded with null (a bye) to a power of two. */
  readonly slots: readonly (Id | null)[];
  readonly names: Readonly<Record<Id, string>>;
  readonly grandFinalReset: boolean;
}

export interface BracketPort {
  /** Throws away any bracket for this tournament and creates a fresh one. */
  create(spec: BracketSpec): Promise<void>;
  matches(tournamentId: Id): Promise<BracketMatch[]>;
  report(tournamentId: Id, key: string, outcome: BracketOutcome): Promise<void>;
  /** Final ranks (1 = champion). Empty until the bracket is complete. */
  standings(tournamentId: Id): Promise<{ id: Id; rank: number }[]>;
  drawing(tournamentId: Id): Promise<BracketDrawing>;
  /** Saves the built bracket under a tag; load() returns true if a bracket with that tag exists. */
  save(tournamentId: Id, tag: string): Promise<void>;
  load(tournamentId: Id, tag: string): Promise<boolean>;
  remove(tournamentId: Id): Promise<void>;
}

// ---------------------------------------------------------------------------------------
// Repository: saved records. Every record carries schemaVersion; adapters migrate.
// ---------------------------------------------------------------------------------------
export interface Repository<T extends { readonly id: Id }> {
  get(id: Id): Promise<T | undefined>;
  list(): Promise<T[]>;
  save(item: T): Promise<void>;
  remove(id: Id): Promise<void>;
  subscribe(listener: () => void): () => void;
}

// ---------------------------------------------------------------------------------------
// IdentityPort: who is using this device. Ships with GuestIdentity only.
// ---------------------------------------------------------------------------------------
export interface Identity {
  readonly profileId: Id;
  readonly kind: 'guest' | 'account';
}

export interface IdentityPort {
  readonly kind: 'guest' | 'account';
  current(): Identity | null;
  /** Guests need no secret. An account adapter would check one. */
  signIn(profileId: Id, secret?: string): Promise<Identity>;
  signOut(): void;
  subscribe(listener: (identity: Identity | null) => void): () => void;
}

// ---------------------------------------------------------------------------------------
// Clock and ids: time and randomness come from outside so the core stays testable.
// ---------------------------------------------------------------------------------------
export interface Clock {
  now(): number;
  /** Waits; resolves early (without error) if the signal aborts. */
  delay(ms: number, signal?: AbortSignal): Promise<void>;
}

export interface IdSource {
  next(prefix: string): Id;
}

// ---------------------------------------------------------------------------------------
// Sound: fire-and-forget feedback.
// ---------------------------------------------------------------------------------------
export type SoundCue = 'move' | 'capture' | 'check' | 'game-end' | 'low-time' | 'notify';
export interface SoundPort {
  play(cue: SoundCue): void;
  setEnabled(enabled: boolean): void;
}
