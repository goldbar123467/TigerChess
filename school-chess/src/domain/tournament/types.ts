// Tournament vocabulary. The event log is the source of truth; the bracket is a projection.
// SPDX-License-Identifier: GPL-3.0-or-later
import type { TimeControl } from '../game/types';
import type { PlayerIcon } from '../players';
import type { Id, Versioned } from '../shared';

export const MIN_ENTRANTS = 3;
export const MAX_ENTRANTS = 64;
export const TOURNAMENT_SCHEMA_VERSION = 1;

export type SeedingMethod = 'rating' | 'random' | 'manual';
export type DrawRule = 'replay' | 'armageddon' | 'higher-seed' | 'replay-then-armageddon';
export type BestOf = 1 | 3 | 5;

export const DRAW_RULES: readonly { id: DrawRule; label: string; help: string }[] = [
  { id: 'replay-then-armageddon', label: 'Replay, then armageddon', help: 'Play again with colors swapped. If that is a draw too, play armageddon: a draw counts as a win for Black.' },
  { id: 'replay', label: 'Replay until someone wins', help: 'Play again with colors swapped, as many times as needed.' },
  { id: 'armageddon', label: 'Armageddon', help: 'One more game. A draw counts as a win for Black.' },
  { id: 'higher-seed', label: 'Higher seed advances', help: 'No extra game. The player with the better seed goes through.' },
];

export interface TournamentSettings {
  readonly bestOf: BestOf;
  readonly drawRule: DrawRule;
  readonly grandFinalReset: boolean;
  readonly seeding: SeedingMethod;
  /** Seed for random seeding, kept so a rebuild draws the same bracket. */
  readonly randomSeed: number;
  readonly timeControl: TimeControl;
}

export interface Entrant {
  readonly profileId: Id;
  readonly name: string;
  readonly icon: PlayerIcon;
  /** 1 = top seed. */
  readonly seed: number;
  readonly ratingAtStart: number;
}

export type GameScore = '1-0' | '0-1' | '1/2-1/2';

interface EventBase {
  readonly id: Id;
  readonly at: number;
}

export type TournamentEvent =
  | (EventBase & {
      readonly kind: 'game';
      readonly matchKey: string;
      readonly white: Id;
      readonly black: Id;
      readonly result: GameScore;
      readonly source: 'site' | 'manual';
      readonly gameId?: Id;
    })
  | (EventBase & { readonly kind: 'forfeit'; readonly matchKey: string; readonly loser: Id })
  | (EventBase & { readonly kind: 'withdraw'; readonly profileId: Id });

export interface Tournament extends Versioned {
  readonly schemaVersion: typeof TOURNAMENT_SCHEMA_VERSION;
  readonly id: Id;
  readonly name: string;
  readonly createdAt: number;
  readonly settings: TournamentSettings;
  /** In seed order: entrants[0] is seed 1. */
  readonly entrants: readonly Entrant[];
  /** Append-only. Undo removes an event; override replaces one. Then the bracket is rebuilt. */
  readonly events: readonly TournamentEvent[];
  readonly sample?: boolean;
}
