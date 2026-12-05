// What the use cases need from the outside world. Every field is a port; composition/ fills it in.
// SPDX-License-Identifier: GPL-3.0-or-later
import type { Game } from '../domain/game/types';
import type { PlayerProfile } from '../domain/players';
import type {
  BracketPort,
  Clock,
  EnginePort,
  GameTransport,
  IdSource,
  IdentityPort,
  Repository,
  SoundPort,
  VariantRegistry,
} from '../domain/ports';
import type { Settings } from '../domain/settings';
import type { Tournament } from '../domain/tournament/types';

/** Simple on/off switches for unfinished or optional features. */
export interface FeatureFlags {
  /** King of the Hill in "Play a Friend" and with the learning bots. */
  readonly kingOfTheHill: boolean;
  /** Two-tab play over BroadcastChannel. */
  readonly twoTabPlay: boolean;
  /** Not built yet: puzzles from the Lichess CC0 puzzle database. */
  readonly puzzles: boolean;
  /** Not built yet: online play through a server. */
  readonly onlinePlay: boolean;
}

export interface AppDeps {
  readonly clock: Clock;
  readonly ids: IdSource;
  readonly variants: VariantRegistry;
  readonly engines: { readonly stockfish: EnginePort; readonly simple: EnginePort };
  readonly transports: {
    readonly local: () => GameTransport;
    /** null when two-tab play is unavailable (no BroadcastChannel, or the flag is off). */
    readonly broadcast: () => GameTransport | null;
  };
  readonly bracket: BracketPort;
  readonly repos: {
    readonly games: Repository<Game>;
    readonly profiles: Repository<PlayerProfile>;
    readonly tournaments: Repository<Tournament>;
    readonly settings: Repository<Settings>;
  };
  readonly identity: IdentityPort;
  readonly sound: SoundPort;
  readonly flags: FeatureFlags;
}
