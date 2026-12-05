// migrate() for every saved record type. Version 1 is the first release, so these only
// handle records written before versioning (version 0) by filling in safe defaults.
// When a schema changes, bump its version in the domain and add a step here.
// SPDX-License-Identifier: GPL-3.0-or-later
import { GAME_SCHEMA_VERSION, type Game } from '../../domain/game/types';
import { type PlayerProfile, PROFILE_SCHEMA_VERSION, DEFAULT_RATING, isPlayerIcon } from '../../domain/players';
import { DEFAULT_SETTINGS, type Settings, SETTINGS_SCHEMA_VERSION } from '../../domain/settings';
import { TOURNAMENT_SCHEMA_VERSION, type Tournament } from '../../domain/tournament/types';

type Raw = Record<string, unknown>;
const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

export function migrateProfile(raw: Raw, from: number): PlayerProfile | null {
  if (from === 0) {
    const id = str(raw.id);
    const name = str(raw.name);
    if (!id || !name) return null;
    const icon = str(raw.icon);
    return {
      schemaVersion: PROFILE_SCHEMA_VERSION,
      id,
      name,
      icon: icon && isPlayerIcon(icon) ? icon : 'star',
      startRating: num(raw.startRating) ?? num(raw.rating) ?? DEFAULT_RATING,
      createdAt: num(raw.createdAt) ?? 0,
    };
  }
  return null;
}

export function migrateGame(raw: Raw, from: number): Game | null {
  if (from === 0 && str(raw.id) && Array.isArray(raw.moves)) {
    return { takebacks: 0, hints: 0, rated: false, ...(raw as object), schemaVersion: GAME_SCHEMA_VERSION } as unknown as Game;
  }
  return null;
}

export function migrateTournament(raw: Raw, from: number): Tournament | null {
  if (from === 0 && str(raw.id) && Array.isArray(raw.entrants)) {
    return { events: [], ...(raw as object), schemaVersion: TOURNAMENT_SCHEMA_VERSION } as unknown as Tournament;
  }
  return null;
}

export function migrateSettings(raw: Raw, from: number): Settings | null {
  if (from === 0) return { ...DEFAULT_SETTINGS, ...(raw as Partial<Settings>), schemaVersion: SETTINGS_SCHEMA_VERSION, id: 'device' };
  return null;
}
