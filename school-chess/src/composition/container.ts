// The composition root: the only place that knows which adapter fills which port.
// To add a server later, swap an adapter here (see ARCHITECTURE.md) and nothing else changes.
// SPDX-License-Identifier: GPL-3.0-or-later
import { createBracketsAdapter } from '../adapters/brackets/bracketsManagerAdapter';
import { randomIds, systemClock } from '../adapters/clock/systemClock';
import { createSimpleBot } from '../adapters/engine/simpleBot';
import { createStockfishEngine } from '../adapters/engine/stockfishEngine';
import { createGuestIdentity } from '../adapters/identity/guestIdentity';
import { createSynthSound } from '../adapters/sound/synthSound';
import { type KeyValueStore, browserStore, createLocalRepository } from '../adapters/storage/localRepository';
import { migrateGame, migrateProfile, migrateSettings, migrateTournament } from '../adapters/storage/migrations';
import { createBroadcastChannelTransport } from '../adapters/transport/broadcastChannelTransport';
import { createLocalTransport } from '../adapters/transport/localTransport';
import type { AppDeps, FeatureFlags } from '../application/deps';
import { type AppServices, createServices } from '../application/services';
import { GAME_SCHEMA_VERSION, type Game } from '../domain/game/types';
import { PROFILE_SCHEMA_VERSION, type PlayerProfile } from '../domain/players';
import type { Clock, EnginePort, IdSource } from '../domain/ports';
import { DEFAULT_SETTINGS, SETTINGS_SCHEMA_VERSION, type Settings } from '../domain/settings';
import { TOURNAMENT_SCHEMA_VERSION, type Tournament } from '../domain/tournament/types';
import { createVariantRegistry } from '../variants/registry';
import { seededRandom } from '../domain/shared';
import { DEFAULT_FLAGS, readFlags } from './flags';
import { seedSampleData } from './sampleData';

export interface Environment {
  readonly store: KeyValueStore;
  readonly flags: FeatureFlags;
  readonly clock?: Clock;
  readonly ids?: IdSource;
  readonly random?: () => number;
  /** Randomness for the simple bots only. Seeded by ?seed=N for repeatable demos and e2e tests. */
  readonly botRandom?: () => number;
  readonly stockfish?: EnginePort;
  readonly watchExternal?: (onChange: (key: string | null) => void) => void;
  readonly broadcast?: boolean;
}

export function createDeps(env: Environment): AppDeps {
  const variants = createVariantRegistry({ kingOfTheHill: env.flags.kingOfTheHill });
  const repo = <T extends { id: string; schemaVersion: number }>(
    namespace: string,
    schemaVersion: number,
    migrate: (raw: Record<string, unknown>, from: number) => T | null,
  ) =>
    createLocalRepository<T>({
      store: env.store,
      namespace,
      schemaVersion,
      migrate,
      ...(env.watchExternal ? { watchExternal: env.watchExternal } : {}),
    });
  const profiles = repo<PlayerProfile>('profiles', PROFILE_SCHEMA_VERSION, migrateProfile);
  const settingsRaw = env.store.getItem('imsa-chess:settings:device');
  const soundOn = settingsRaw ? Boolean((JSON.parse(settingsRaw) as Partial<Settings>).sound) : DEFAULT_SETTINGS.sound;

  return {
    clock: env.clock ?? systemClock,
    ids: env.ids ?? randomIds(env.random),
    variants,
    engines: {
      stockfish: env.stockfish ?? createStockfishEngine({ url: `${import.meta.env.BASE_URL}engine/stockfish-19-lite-single.js` }),
      simple: createSimpleBot((key) => variants.get(key), env.botRandom ?? env.random),
    },
    transports: {
      local: createLocalTransport,
      broadcast: () => (env.flags.twoTabPlay && env.broadcast !== false ? createBroadcastChannelTransport() : null),
    },
    bracket: createBracketsAdapter(env.store),
    repos: {
      games: repo<Game>('games', GAME_SCHEMA_VERSION, migrateGame),
      profiles,
      tournaments: repo<Tournament>('tournaments', TOURNAMENT_SCHEMA_VERSION, migrateTournament),
      settings: repo<Settings>('settings', SETTINGS_SCHEMA_VERSION, migrateSettings),
    },
    identity: createGuestIdentity(env.store, async (id) => (await profiles.get(id)) !== undefined),
    sound: createSynthSound(soundOn),
    flags: env.flags,
  };
}

/** Builds the app for the browser: localStorage, the real clock, Stockfish in a worker. */
export async function createBrowserApp(): Promise<{ services: AppServices; deps: AppDeps }> {
  const flags = typeof location !== 'undefined' ? readFlags(location.search) : DEFAULT_FLAGS;
  const seed = new URLSearchParams(location.search).get('seed');
  const deps = createDeps({
    store: browserStore(window.localStorage),
    flags,
    ...(seed !== null && /^\d+$/.test(seed) ? { botRandom: seededRandom(Number(seed)) } : {}),
    watchExternal: (onChange) => window.addEventListener('storage', (e) => onChange(e.key)),
  });
  await seedSampleData(deps);
  return { services: createServices(deps), deps };
}
