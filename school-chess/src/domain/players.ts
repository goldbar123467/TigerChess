// Local guest profiles: a first name and a preset icon. No email, no free text beyond the name.
// SPDX-License-Identifier: GPL-3.0-or-later
import type { Id, Versioned } from './shared';

/** Preset icons. The UI maps each id to a drawn icon; nothing is ever loaded from the web. */
export const PLAYER_ICONS = [
  'cat',
  'dog',
  'bird',
  'fish',
  'rabbit',
  'turtle',
  'squirrel',
  'snail',
  'bug',
  'rocket',
  'star',
  'sun',
  'moon',
  'flower',
  'leaf',
  'anchor',
] as const;
export type PlayerIcon = (typeof PLAYER_ICONS)[number];

export const PROFILE_SCHEMA_VERSION = 1;
export const DEFAULT_RATING = 1000;
export const NAME_MAX_LENGTH = 20;

export interface PlayerProfile extends Versioned {
  readonly schemaVersion: typeof PROFILE_SCHEMA_VERSION;
  readonly id: Id;
  readonly name: string;
  readonly icon: PlayerIcon;
  /** The rating this profile started from. The live rating is computed from rated games. */
  readonly startRating: number;
  readonly createdAt: number;
  /** True for the invented players that ship as sample data. */
  readonly sample?: boolean;
}

export function isPlayerIcon(value: string): value is PlayerIcon {
  return (PLAYER_ICONS as readonly string[]).includes(value);
}

/** Returns an error message a child can read, or null if the name is fine. */
export function checkName(raw: string, taken: readonly string[] = []): string | null {
  const name = normalizeName(raw);
  if (name.length === 0) return 'Type a name.';
  if (name.length > NAME_MAX_LENGTH) return `Use ${NAME_MAX_LENGTH} letters or fewer.`;
  if (!/^[\p{L}\p{M}0-9 .'-]+$/u.test(name)) return 'Use letters, numbers, spaces, dots, dashes or apostrophes.';
  if (taken.some((t) => t.toLocaleLowerCase() === name.toLocaleLowerCase())) return 'Someone already has that name.';
  return null;
}

export function normalizeName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

export function createProfile(params: {
  id: Id;
  name: string;
  icon: PlayerIcon;
  now: number;
  startRating?: number;
  sample?: boolean;
}): PlayerProfile {
  return {
    schemaVersion: PROFILE_SCHEMA_VERSION,
    id: params.id,
    name: normalizeName(params.name),
    icon: params.icon,
    startRating: params.startRating ?? DEFAULT_RATING,
    createdAt: params.now,
    ...(params.sample ? { sample: true } : {}),
  };
}
