// Elo by replay, seeding order, and ratings following tournament undo.
// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { createGuest, listPlayers } from '../src/application/players';
import { createTournament, loadTournament, reportMatchResult, undoMatchResult } from '../src/application/tournaments';
import { computeRatings, kFactor, rateGame } from '../src/domain/rating/elo';
import { orderSeeds } from '../src/domain/tournament/seeding';
import { testDeps } from './support';

describe('rateGame', () => {
  it.each([
    { white: 1000, black: 1000, score: 1 as const, expected: { white: 1020, black: 980 } },
    { white: 1000, black: 1000, score: 0.5 as const, expected: { white: 1000, black: 1000 } },
    { white: 1000, black: 1000, score: 0 as const, expected: { white: 980, black: 1020 } },
    { white: 1200, black: 1000, score: 1 as const, expected: { white: 1210, black: 990 } },
    { white: 1200, black: 1000, score: 0 as const, expected: { white: 1170, black: 1030 } },
    { white: 2400, black: 2400, score: 1 as const, expected: { white: 2410, black: 2390 } },
  ])('$white vs $black, White scores $score', ({ white, black, score, expected }) => {
    expect(rateGame(white, black, score)).toEqual(expected);
  });

  it.each([
    [800, 40],
    [2299, 40],
    [2300, 20],
  ])('K for %i is %i', (rating, k) => expect(kFactor(rating)).toBe(k));
});

describe('computeRatings', () => {
  const starts = { a: 1000, b: 1000, c: 1200 };

  it('replays results in time order, whatever order they are listed in', () => {
    const r1 = { at: 1, white: 'a', black: 'b', whiteScore: 1 as const };
    const r2 = { at: 2, white: 'c', black: 'a', whiteScore: 0 as const };
    expect(computeRatings(starts, [r2, r1])).toEqual(computeRatings(starts, [r1, r2]));
    const lines = computeRatings(starts, [r1, r2]);
    expect(lines.a).toMatchObject({ games: 2, wins: 2, draws: 0, losses: 0 });
    expect(lines.c).toMatchObject({ games: 1, losses: 1 });
  });

  it('with no results everyone keeps their start rating', () => {
    expect(computeRatings(starts, []).c).toEqual({ rating: 1200, games: 0, wins: 0, draws: 0, losses: 0 });
  });

  it('players not in the start list begin at the fallback', () => {
    expect(computeRatings({}, [{ at: 1, white: 'x', black: 'y', whiteScore: 0.5 }], 900).x?.rating).toBe(900);
  });
});

describe('orderSeeds', () => {
  const players = [
    { profileId: 'p1', name: 'Cara', rating: 900 },
    { profileId: 'p2', name: 'Abe', rating: 1100 },
    { profileId: 'p3', name: 'Bea', rating: 900 },
    { profileId: 'p4', name: 'Dov', rating: 1000 },
  ];

  it('by rating: highest first, ties by name', () => {
    expect(orderSeeds(players, 'rating', 0).map((p) => p.name)).toEqual(['Abe', 'Dov', 'Bea', 'Cara']);
  });

  it('random: the same seed always draws the same order, whatever the input order', () => {
    const a = orderSeeds(players, 'random', 1234).map((p) => p.profileId);
    const b = orderSeeds([...players].reverse(), 'random', 1234).map((p) => p.profileId);
    expect(a).toEqual(b);
    expect([...a].sort()).toEqual(['p1', 'p2', 'p3', 'p4']);
  });

  it('manual keeps the order given', () => {
    expect(orderSeeds(players, 'manual', 0).map((p) => p.profileId)).toEqual(['p1', 'p2', 'p3', 'p4']);
  });
});

describe('ratings follow tournament results, including undo', () => {
  it('a hand-entered result changes ratings, and undoing it changes them back', async () => {
    const deps = testDeps();
    const ids: string[] = [];
    for (const name of ['Ava', 'Ben', 'Cy']) {
      const p = await createGuest(deps, name, 'star');
      if (!p.ok) throw new Error(p.error);
      ids.push(p.value.id);
    }
    const before = Object.fromEntries((await listPlayers(deps)).map((p) => [p.profile.id, p.rating]));
    const t = await createTournament(deps, {
      name: 'Ratings',
      profileIds: ids,
      settings: { bestOf: 1, drawRule: 'replay', grandFinalReset: false, seeding: 'manual', timeControl: null },
    });
    if (!t.ok) throw new Error(t.error);
    const view = await loadTournament(deps, t.value.id);
    const m = view?.matches.find((x) => x.status === 'ready');
    if (!m?.next) throw new Error('no ready match');
    deps.clock.advance(1000);
    const r = await reportMatchResult(deps, t.value.id, m.key, { white: m.next.white, black: m.next.black, result: '1-0', source: 'manual' });
    if (!r.ok) throw new Error(r.error);

    const after = Object.fromEntries((await listPlayers(deps)).map((p) => [p.profile.id, p.rating]));
    expect(after[m.next.white]).toBe((before[m.next.white] ?? 0) + 20);
    expect(after[m.next.black]).toBe((before[m.next.black] ?? 0) - 20);

    const eventId = r.value.tournament.events[0]?.id as string;
    await undoMatchResult(deps, t.value.id, eventId);
    const undone = Object.fromEntries((await listPlayers(deps)).map((p) => [p.profile.id, p.rating]));
    expect(undone).toEqual(before);
  });
});
