// Feature flags. Flip a value here to switch a feature on or off for everyone.
// For a quick local test, add ?flags=+puzzles,-kingOfTheHill to the URL.
// SPDX-License-Identifier: GPL-3.0-or-later
import type { FeatureFlags } from '../application/deps';

export const DEFAULT_FLAGS: FeatureFlags = {
  kingOfTheHill: true,
  twoTabPlay: true,
  puzzles: false,
  onlinePlay: false,
};

export function readFlags(search: string): FeatureFlags {
  const flags: Record<string, boolean> = { ...DEFAULT_FLAGS };
  const param = new URLSearchParams(search).get('flags');
  for (const part of (param ?? '').split(',')) {
    const name = part.replace(/^[+-]/, '');
    if (name in flags) flags[name] = !part.startsWith('-');
  }
  return flags as unknown as FeatureFlags;
}
