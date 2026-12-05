// Guest profiles and their ratings.
// SPDX-License-Identifier: GPL-3.0-or-later
import { whiteScore } from '../domain/game/game';
import { type PlayerIcon, type PlayerProfile, checkName, createProfile, normalizeName } from '../domain/players';
import { type RatedResult, type RatingLine, computeRatings } from '../domain/rating/elo';
import { type Result, err, ok } from '../domain/shared';
import type { AppDeps } from './deps';

export interface PlayerSummary extends RatingLine {
  readonly profile: PlayerProfile;
}

export async function createGuest(deps: AppDeps, name: string, icon: PlayerIcon): Promise<Result<PlayerProfile>> {
  const existing = await deps.repos.profiles.list();
  const problem = checkName(name, existing.map((p) => p.name));
  if (problem) return err(problem);
  const profile = createProfile({ id: deps.ids.next('p'), name, icon, now: deps.clock.now() });
  await deps.repos.profiles.save(profile);
  return ok(profile);
}

export async function updateGuest(
  deps: AppDeps,
  id: string,
  changes: { name?: string; icon?: PlayerIcon },
): Promise<Result<PlayerProfile>> {
  const profile = await deps.repos.profiles.get(id);
  if (!profile) return err('That player is gone.');
  const others = (await deps.repos.profiles.list()).filter((p) => p.id !== id);
  if (changes.name !== undefined) {
    const problem = checkName(changes.name, others.map((p) => p.name));
    if (problem) return err(problem);
  }
  const next: PlayerProfile = {
    ...profile,
    ...(changes.name !== undefined ? { name: normalizeName(changes.name) } : {}),
    ...(changes.icon ? { icon: changes.icon } : {}),
  };
  await deps.repos.profiles.save(next);
  return ok(next);
}

export async function deleteGuest(deps: AppDeps, id: string): Promise<Result<true>> {
  const tournaments = await deps.repos.tournaments.list();
  if (tournaments.some((t) => t.entrants.some((e) => e.profileId === id))) {
    return err('This player is in a tournament. Delete the tournament first.');
  }
  await deps.repos.profiles.remove(id);
  if (deps.identity.current()?.profileId === id) deps.identity.signOut();
  return ok(true);
}

/** Every rated result on this device: finished guest-vs-guest games and hand-entered tournament games. */
export async function ratedResults(deps: AppDeps): Promise<RatedResult[]> {
  const out: RatedResult[] = [];
  for (const g of await deps.repos.games.list()) {
    const score = whiteScore(g);
    if (!g.rated || g.status !== 'over' || score === undefined) continue;
    if (g.white.kind !== 'guest' || g.black.kind !== 'guest') continue;
    out.push({ at: g.endedAt ?? g.createdAt, white: g.white.profileId, black: g.black.profileId, whiteScore: score });
  }
  for (const t of await deps.repos.tournaments.list()) {
    for (const e of t.events) {
      if (e.kind !== 'game' || e.source !== 'manual') continue;
      out.push({
        at: e.at,
        white: e.white,
        black: e.black,
        whiteScore: e.result === '1-0' ? 1 : e.result === '0-1' ? 0 : 0.5,
      });
    }
  }
  return out;
}

export async function listPlayers(deps: AppDeps): Promise<PlayerSummary[]> {
  const profiles = await deps.repos.profiles.list();
  const starts = Object.fromEntries(profiles.map((p) => [p.id, p.startRating]));
  const lines = computeRatings(starts, await ratedResults(deps));
  return profiles
    .map((profile) => ({
      profile,
      ...(lines[profile.id] ?? { rating: profile.startRating, games: 0, wins: 0, draws: 0, losses: 0 }),
    }))
    .sort((a, b) => a.profile.name.localeCompare(b.profile.name));
}
