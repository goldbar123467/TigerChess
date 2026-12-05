// Removing the sample data (players, games and tournaments marked `sample`).
// SPDX-License-Identifier: GPL-3.0-or-later
import type { AppDeps } from './deps';

export async function hasSampleData(deps: AppDeps): Promise<boolean> {
  return (await deps.repos.profiles.list()).some((p) => p.sample);
}

export async function removeSampleData(deps: AppDeps): Promise<void> {
  for (const t of await deps.repos.tournaments.list()) {
    if (!t.sample) continue;
    await deps.repos.tournaments.remove(t.id);
    await deps.bracket.remove(t.id);
  }
  const sampleIds = new Set((await deps.repos.profiles.list()).filter((p) => p.sample).map((p) => p.id));
  for (const g of await deps.repos.games.list()) {
    if ([g.white, g.black].some((p) => p.kind === 'guest' && sampleIds.has(p.profileId))) await deps.repos.games.remove(g.id);
  }
  for (const id of sampleIds) await deps.repos.profiles.remove(id);
  const current = deps.identity.current();
  if (current && sampleIds.has(current.profileId)) deps.identity.signOut();
}
