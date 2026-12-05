// Seeding and bracket size. Byes go to the top seeds: the empty slots are padded at the
// end of the seed list, and the bracket's inner-outer placement pairs them with seeds 1, 2, ...
// SPDX-License-Identifier: GPL-3.0-or-later
import { type Id, type Result, err, ok, seededRandom, shuffled } from '../shared';
import { type Entrant, MAX_ENTRANTS, MIN_ENTRANTS, type SeedingMethod } from './types';

export interface SeedCandidate {
  readonly profileId: Id;
  readonly name: string;
  readonly rating: number;
}

export function bracketSize(entrants: number): number {
  let size = 2;
  while (size < entrants) size *= 2;
  return size;
}

export function byeCount(entrants: number): number {
  return bracketSize(entrants) - entrants;
}

export function checkEntrantCount(n: number): string | null {
  if (n < MIN_ENTRANTS) return `Add at least ${MIN_ENTRANTS} players.`;
  if (n > MAX_ENTRANTS) return `A bracket can have at most ${MAX_ENTRANTS} players.`;
  return null;
}

/**
 * Orders players into seeds. Rating: highest first, ties by name A–Z (deterministic).
 * Random: shuffled with the stored seed. Manual: the order given.
 */
export function orderSeeds(
  players: readonly SeedCandidate[],
  method: SeedingMethod,
  randomSeed: number,
): SeedCandidate[] {
  switch (method) {
    case 'rating':
      return players
        .slice()
        .sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name) || a.profileId.localeCompare(b.profileId));
    case 'random':
      return shuffled(
        players.slice().sort((a, b) => a.profileId.localeCompare(b.profileId)),
        seededRandom(randomSeed),
      );
    case 'manual':
      return players.slice();
  }
}

/** The slot list for the bracket: seed order, padded with null (bye) to a power of two. */
export function bracketSlots(entrants: readonly Entrant[]): Result<(Id | null)[]> {
  const problem = checkEntrantCount(entrants.length);
  if (problem) return err(problem);
  const ordered = entrants.slice().sort((a, b) => a.seed - b.seed);
  const slots: (Id | null)[] = ordered.map((e) => e.profileId);
  while (slots.length < bracketSize(entrants.length)) slots.push(null);
  return ok(slots);
}

/**
 * First-round pairings in seed numbers for the standard inner-outer placement
 * (1 v N, N/2 v N/2+1, ...). Used to explain the bracket and to check byes.
 */
export function innerOuterPairs(size: number): [number, number][] {
  let order = [1, 2];
  while (order.length < size) {
    const n = order.length * 2;
    order = order.flatMap((s) => [s, n + 1 - s]);
  }
  const pairs: [number, number][] = [];
  for (let i = 0; i < order.length; i += 2) pairs.push([order[i] as number, order[i + 1] as number]);
  return pairs;
}

/** Seeds (1-based) that receive a first-round bye. */
export function seedsWithByes(entrants: number): number[] {
  return Array.from({ length: byeCount(entrants) }, (_, i) => i + 1);
}
