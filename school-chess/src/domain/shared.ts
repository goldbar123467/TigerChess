// Shared vocabulary for the whole domain. Pure TypeScript, no imports.
// SPDX-License-Identifier: GPL-3.0-or-later

export type Id = string;
export type Color = 'white' | 'black';
/** A square name such as "e4". */
export type Square = string;
/** A move in standard UCI notation such as "e2e4", "e7e8q" or "e1g1" (castling). */
export type Uci = string;
export type Role = 'pawn' | 'knight' | 'bishop' | 'rook' | 'queen' | 'king';
export type PromotionRole = 'queen' | 'rook' | 'bishop' | 'knight';

export const COLORS: readonly Color[] = ['white', 'black'];

export const opposite = (c: Color): Color => (c === 'white' ? 'black' : 'white');

export const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** Every saved record carries its schema version so it can be migrated later. */
export interface Versioned {
  readonly schemaVersion: number;
}

/** A small seeded random generator (mulberry32). Deterministic for a given seed. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher–Yates shuffle with an injected random source. Returns a new array. */
export function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const tmp = out[i] as T;
    out[i] = out[j] as T;
    out[j] = tmp;
  }
  return out;
}

export type Result<T, E = string> = { ok: true; value: T } | { ok: false; error: E };
export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
export const err = <E>(error: E): Result<never, E> => ({ ok: false, error });
