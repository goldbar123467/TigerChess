// Tournament use cases. The event log in the Tournament record is the truth; the bracket is
// rebuilt from it deterministically whenever it changes (see RESEARCH.md §3).
// SPDX-License-Identifier: GPL-3.0-or-later
import type { Game } from '../domain/game/types';
import type { BracketDrawing, BracketMatch, BracketOutcome } from '../domain/ports';
import { type Id, type Result, err, ok, seededRandom } from '../domain/shared';
import {
  appendEvent,
  compareMatchKeys,
  eventsFor,
  gamesFor,
  logTag,
  matchLabel,
  removeEvent,
  replaceEvent,
  withdrawn,
} from '../domain/tournament/log';
import { type SeedCandidate, bracketSlots, checkEntrantCount, orderSeeds } from '../domain/tournament/seeding';
import { type NextGame, type SeriesInput, type SeriesState, bracketScore, seriesState } from '../domain/tournament/series';
import {
  type Entrant,
  type GameScore,
  TOURNAMENT_SCHEMA_VERSION,
  type Tournament,
  type TournamentEvent,
  type TournamentSettings,
} from '../domain/tournament/types';
import type { AppDeps } from './deps';
import { guestRef, startGame } from './games';
import { listPlayers } from './players';

export type MatchStatus = 'waiting' | 'ready' | 'playing' | 'completed' | 'bye' | 'not-needed';

export interface MatchView {
  readonly key: string;
  readonly label: string;
  readonly group: BracketMatch['group'];
  readonly round: number;
  readonly number: number;
  readonly p1?: Entrant;
  readonly p2?: Entrant;
  readonly slot1: 'player' | 'bye' | 'tbd';
  readonly slot2: 'player' | 'bye' | 'tbd';
  readonly status: MatchStatus;
  readonly series?: SeriesState;
  readonly next?: NextGame;
  readonly score1?: number;
  readonly score2?: number;
  readonly winner?: Entrant;
  readonly forfeit?: 1 | 2;
  readonly events: readonly TournamentEvent[];
  readonly activeGameId?: Id;
}

export interface Placement {
  readonly entrant: Entrant;
  readonly rank: number;
}

export interface TournamentView {
  readonly tournament: Tournament;
  readonly matches: readonly MatchView[];
  readonly drawing: BracketDrawing;
  readonly placements: readonly Placement[];
  readonly champion?: Entrant;
  readonly status: 'not-started' | 'in-progress' | 'finished';
  readonly withdrawn: ReadonlySet<Id>;
  /** Results that no longer fit the bracket, usually after an earlier result was changed. */
  readonly orphans: readonly TournamentEvent[];
}

export interface CreateTournament {
  readonly name: string;
  /** Players in the order chosen; that order is the seeding when seeding is 'manual'. */
  readonly profileIds: readonly Id[];
  readonly settings: Omit<TournamentSettings, 'randomSeed'> & { readonly randomSeed?: number };
  readonly sample?: boolean;
}

// ----- create ------------------------------------------------------------------------------

export async function createTournament(deps: AppDeps, input: CreateTournament): Promise<Result<Tournament>> {
  const name = input.name.replace(/\s+/g, ' ').trim();
  if (!name) return err('Give the tournament a name.');
  if (name.length > 40) return err('Use 40 letters or fewer for the name.');
  const countProblem = checkEntrantCount(new Set(input.profileIds).size);
  if (countProblem) return err(countProblem);

  const players = await listPlayers(deps);
  const byId = new Map(players.map((p) => [p.profile.id, p]));
  const candidates: SeedCandidate[] = [];
  for (const id of new Set(input.profileIds)) {
    const p = byId.get(id);
    if (!p) return err('One of the players is gone. Go back and pick again.');
    candidates.push({ profileId: id, name: p.profile.name, rating: p.rating });
  }
  const randomSeed = input.settings.randomSeed ?? Math.floor(seededRandom(deps.clock.now())() * 2 ** 31);
  const settings: TournamentSettings = { ...input.settings, randomSeed };
  const ordered = orderSeeds(candidates, settings.seeding, randomSeed);
  const entrants: Entrant[] = ordered.map((c, i) => {
    const p = byId.get(c.profileId)!;
    return { profileId: c.profileId, name: p.profile.name, icon: p.profile.icon, seed: i + 1, ratingAtStart: p.rating };
  });
  const t: Tournament = {
    schemaVersion: TOURNAMENT_SCHEMA_VERSION,
    id: deps.ids.next('t'),
    name,
    createdAt: deps.clock.now(),
    settings,
    entrants,
    events: [],
    ...(input.sample ? { sample: true } : {}),
  };
  await deps.repos.tournaments.save(t);
  await project(deps, t);
  return ok(t);
}

// ----- the projection -------------------------------------------------------------------------

/** Rebuilds the bracket from scratch by replaying the event log. Deterministic. */
export async function project(deps: AppDeps, t: Tournament): Promise<void> {
  const slots = bracketSlots(t.entrants);
  if (!slots.ok) throw new Error(slots.error);
  await deps.bracket.create({
    tournamentId: t.id,
    name: t.name,
    slots: slots.value,
    names: Object.fromEntries(t.entrants.map((e) => [e.profileId, e.name])),
    grandFinalReset: t.settings.grandFinalReset,
  });
  const out = withdrawn(t.events);
  const forfeits = new Map<string, Id>();
  for (const e of t.events) if (e.kind === 'forfeit') forfeits.set(e.matchKey, e.loser);

  for (let pass = 0; pass < 512; pass++) {
    const ready = (await deps.bracket.matches(t.id))
      .filter((m) => m.status === 'ready')
      .sort((a, b) => compareMatchKeys(a.key, b.key));
    let changed = false;
    for (const m of ready) {
      const outcome = decide(t, m, forfeits, out);
      if (!outcome) continue;
      await deps.bracket.report(t.id, m.key, outcome);
      changed = true;
    }
    if (!changed) break;
  }
  await deps.bracket.save(t.id, logTag(t));
}

function seedOf(t: Tournament, id: Id): number {
  return t.entrants.find((e) => e.profileId === id)?.seed ?? Number.MAX_SAFE_INTEGER;
}

/** Series input for a match: the better seed counts as "higher" (White in game 1, wins a higher-seed tiebreak). */
function seriesInput(t: Tournament, a: Id, b: Id, key: string): SeriesInput {
  const aHigher = seedOf(t, a) < seedOf(t, b);
  return {
    bestOf: t.settings.bestOf,
    drawRule: t.settings.drawRule,
    higher: aHigher ? a : b,
    lower: aHigher ? b : a,
    games: gamesFor(t.events, key),
  };
}

function decide(t: Tournament, m: BracketMatch, forfeits: Map<string, Id>, out: Set<Id>): BracketOutcome | null {
  if (m.opponent1.kind !== 'player' || m.opponent2.kind !== 'player') return null;
  const a = m.opponent1.id;
  const b = m.opponent2.id;
  const lost = forfeits.get(m.key);
  if (lost === a) return { winner: 2, score1: 0, score2: 0, forfeit: 1 };
  if (lost === b) return { winner: 1, score1: 0, score2: 0, forfeit: 2 };
  const input = seriesInput(t, a, b, m.key);
  const state = seriesState(input);
  if (state.decided && state.winner) {
    const s = bracketScore(state, input);
    const aIsHigher = input.higher === a;
    return {
      winner: state.winner === a ? 1 : 2,
      score1: aIsHigher ? s.score1 : s.score2,
      score2: aIsHigher ? s.score2 : s.score1,
    };
  }
  if (out.has(a)) return { winner: 2, score1: 0, score2: 0, forfeit: 1 };
  if (out.has(b)) return { winner: 1, score1: 0, score2: 0, forfeit: 2 };
  return null;
}

// ----- reading ---------------------------------------------------------------------------------

export async function listTournaments(deps: AppDeps): Promise<Tournament[]> {
  return (await deps.repos.tournaments.list()).sort((a, b) => b.createdAt - a.createdAt);
}

export async function loadTournament(deps: AppDeps, id: Id): Promise<TournamentView | undefined> {
  const t = await deps.repos.tournaments.get(id);
  if (!t) return undefined;
  if (!(await deps.bracket.load(t.id, logTag(t)))) await project(deps, t);
  return buildView(deps, t);
}

async function buildView(deps: AppDeps, t: Tournament): Promise<TournamentView> {
  const raw = (await deps.bracket.matches(t.id)).sort((a, b) => compareMatchKeys(a.key, b.key));
  const entrant = new Map(t.entrants.map((e) => [e.profileId, e]));
  const out = withdrawn(t.events);
  const activeGames = (await deps.repos.games.list()).filter(
    (g) => g.status === 'playing' && g.tournament?.tournamentId === t.id,
  );
  const roundsOf = (group: BracketMatch['group']) => Math.max(0, ...raw.filter((m) => m.group === group).map((m) => m.round));
  const wRounds = roundsOf('winners');
  const lRounds = roundsOf('losers');
  const usedEvents = new Set<Id>();

  const matches: MatchView[] = raw.map((m) => {
    const p1 = m.opponent1.kind === 'player' ? entrant.get(m.opponent1.id) : undefined;
    const p2 = m.opponent2.kind === 'player' ? entrant.get(m.opponent2.id) : undefined;
    const events = eventsFor(t.events, m.key);
    let series: SeriesState | undefined;
    if (p1 && p2) {
      series = seriesState(seriesInput(t, p1.profileId, p2.profileId, m.key));
      for (const e of events) {
        if (e.kind === 'game' && [p1.profileId, p2.profileId].includes(e.white) && [p1.profileId, p2.profileId].includes(e.black)) usedEvents.add(e.id);
        if (e.kind === 'forfeit' && [p1.profileId, p2.profileId].includes(e.loser)) usedEvents.add(e.id);
      }
    }
    const active = activeGames.find((g) => g.tournament?.matchKey === m.key);
    let status: MatchStatus =
      m.status === 'completed' ? 'completed' : m.status === 'bye' ? 'bye' : m.status === 'not-needed' ? 'not-needed' : m.status === 'ready' ? 'ready' : 'waiting';
    if (status === 'ready' && active) status = 'playing';
    const winnerId = m.winner === 1 ? p1?.profileId : m.winner === 2 ? p2?.profileId : undefined;
    return {
      key: m.key,
      label: matchLabel(m.key, wRounds, lRounds),
      group: m.group,
      round: m.round,
      number: m.number,
      ...(p1 ? { p1 } : {}),
      ...(p2 ? { p2 } : {}),
      slot1: m.opponent1.kind,
      slot2: m.opponent2.kind,
      status,
      ...(series ? { series } : {}),
      ...(series?.next && (status === 'ready' || status === 'playing') ? { next: series.next } : {}),
      ...(m.score1 !== undefined ? { score1: m.score1 } : {}),
      ...(m.score2 !== undefined ? { score2: m.score2 } : {}),
      ...(winnerId ? { winner: entrant.get(winnerId) as Entrant } : {}),
      ...(m.forfeit ? { forfeit: m.forfeit } : {}),
      events,
      ...(active ? { activeGameId: active.id } : {}),
    };
  });

  const ranks = await deps.bracket.standings(t.id);
  const placements = ranks
    .map((r) => ({ entrant: entrant.get(r.id) as Entrant, rank: r.rank }))
    .filter((p) => p.entrant)
    .sort((a, b) => a.rank - b.rank || a.entrant.seed - b.entrant.seed);
  const champion = placements.find((p) => p.rank === 1)?.entrant;
  const orphans = t.events.filter((e) => e.kind !== 'withdraw' && !usedEvents.has(e.id));
  return {
    tournament: t,
    matches,
    drawing: await deps.bracket.drawing(t.id),
    placements,
    ...(champion ? { champion } : {}),
    status: champion ? 'finished' : t.events.length === 0 ? 'not-started' : 'in-progress',
    withdrawn: out,
    orphans,
  };
}

// ----- changing results --------------------------------------------------------------------------

async function commit(deps: AppDeps, t: Tournament): Promise<TournamentView> {
  await deps.repos.tournaments.save(t);
  await project(deps, t);
  return buildView(deps, t);
}

async function readyMatch(deps: AppDeps, tid: Id, key: string): Promise<Result<{ t: Tournament; m: MatchView }>> {
  const view = await loadTournament(deps, tid);
  if (!view) return err('That tournament is gone.');
  const m = view.matches.find((x) => x.key === key);
  if (!m) return err('That match is not in this bracket.');
  if (m.status !== 'ready' && m.status !== 'playing') return err('This match is not waiting for a result.');
  return ok({ t: view.tournament, m });
}

/** A finished game for a match, played on the site or entered by hand. */
export async function reportMatchResult(
  deps: AppDeps,
  tid: Id,
  key: string,
  game: { white: Id; black: Id; result: GameScore; source: 'site' | 'manual'; gameId?: Id },
): Promise<Result<TournamentView>> {
  const r = await readyMatch(deps, tid, key);
  if (!r.ok) return r;
  const { t, m } = r.value;
  const ids = [m.p1?.profileId, m.p2?.profileId];
  if (!ids.includes(game.white) || !ids.includes(game.black) || game.white === game.black) {
    return err('Those players are not in this match.');
  }
  if (game.gameId && t.events.some((e) => e.kind === 'game' && e.gameId === game.gameId)) {
    return err('That game is already recorded.');
  }
  const event: TournamentEvent = {
    id: deps.ids.next('e'),
    at: deps.clock.now(),
    kind: 'game',
    matchKey: key,
    white: game.white,
    black: game.black,
    result: game.result,
    source: game.source,
    ...(game.gameId ? { gameId: game.gameId } : {}),
  };
  return ok(await commit(deps, appendEvent(t, event)));
}

/** A no-show: the player loses this one match. */
export async function recordForfeit(deps: AppDeps, tid: Id, key: string, loser: Id): Promise<Result<TournamentView>> {
  const r = await readyMatch(deps, tid, key);
  if (!r.ok) return r;
  const { t, m } = r.value;
  if (loser !== m.p1?.profileId && loser !== m.p2?.profileId) return err('That player is not in this match.');
  return ok(await commit(deps, appendEvent(t, { id: deps.ids.next('e'), at: deps.clock.now(), kind: 'forfeit', matchKey: key, loser })));
}

/** A withdrawal: the player forfeits this match and every later one. */
export async function withdrawPlayer(deps: AppDeps, tid: Id, profileId: Id): Promise<Result<TournamentView>> {
  const t = await deps.repos.tournaments.get(tid);
  if (!t) return err('That tournament is gone.');
  if (!t.entrants.some((e) => e.profileId === profileId)) return err('That player is not in this tournament.');
  if (withdrawn(t.events).has(profileId)) return err('That player has already withdrawn.');
  return ok(await commit(deps, appendEvent(t, { id: deps.ids.next('e'), at: deps.clock.now(), kind: 'withdraw', profileId })));
}

/** Undo: remove one event from the log and rebuild. */
export async function undoMatchResult(deps: AppDeps, tid: Id, eventId: Id): Promise<Result<TournamentView>> {
  const t = await deps.repos.tournaments.get(tid);
  if (!t) return err('That tournament is gone.');
  if (!t.events.some((e) => e.id === eventId)) return err('That result is already gone.');
  return ok(await commit(deps, removeEvent(t, eventId)));
}

/** Override: change the result of a recorded game and rebuild. */
export async function overrideMatchResult(deps: AppDeps, tid: Id, eventId: Id, result: GameScore): Promise<Result<TournamentView>> {
  const t = await deps.repos.tournaments.get(tid);
  if (!t) return err('That tournament is gone.');
  const e = t.events.find((x) => x.id === eventId);
  if (!e || e.kind !== 'game') return err('Only game results can be changed.');
  return ok(await commit(deps, replaceEvent(t, eventId, { ...e, result, source: 'manual', at: e.at })));
}

export async function deleteTournament(deps: AppDeps, tid: Id): Promise<void> {
  await deps.repos.tournaments.remove(tid);
  await deps.bracket.remove(tid);
}

// ----- playing a match on the site -----------------------------------------------------------------

export async function startMatchGame(deps: AppDeps, tid: Id, key: string): Promise<Result<Game>> {
  const r = await readyMatch(deps, tid, key);
  if (!r.ok) return r;
  const { t, m } = r.value;
  if (m.activeGameId) {
    const g = await deps.repos.games.get(m.activeGameId);
    if (g) return ok(g);
  }
  const next = m.next;
  if (!next) return err('This match has no game to play.');
  const profiles = await deps.repos.profiles.list();
  const white = profiles.find((p) => p.id === next.white);
  const black = profiles.find((p) => p.id === next.black);
  if (!white || !black) return err('A player in this match was deleted.');
  return ok(
    await startGame(deps, {
      mode: 'tournament',
      white: guestRef(white),
      black: guestRef(black),
      variant: 'standard',
      timeControl: t.settings.timeControl,
      tournament: { tournamentId: t.id, matchKey: key, gameNo: next.gameNo, armageddon: next.armageddon },
    }),
  );
}

/** Called when a tournament game played on the site ends. Aborted games record nothing. */
export async function recordSiteGame(deps: AppDeps, game: Game): Promise<Result<TournamentView> | null> {
  const ref = game.tournament;
  if (!ref || game.status !== 'over' || game.result === '*') return null;
  if (game.white.kind !== 'guest' || game.black.kind !== 'guest') return null;
  return reportMatchResult(deps, ref.tournamentId, ref.matchKey, {
    white: game.white.profileId,
    black: game.black.profileId,
    result: game.result,
    source: 'site',
    gameId: game.id,
  });
}

// ----- export -----------------------------------------------------------------------------------------

export function exportTournament(view: TournamentView): string {
  const t = view.tournament;
  return JSON.stringify(
    {
      format: 'imsa-west-chess/tournament',
      formatVersion: 1,
      exportedFrom: 'IMSA West Chess',
      tournament: t,
      placements: view.placements.map((p) => ({ rank: p.rank, name: p.entrant.name, seed: p.entrant.seed })),
      matches: view.matches.map((m) => ({
        key: m.key,
        label: m.label,
        player1: m.p1?.name ?? (m.slot1 === 'bye' ? 'Bye' : null),
        player2: m.p2?.name ?? (m.slot2 === 'bye' ? 'Bye' : null),
        score1: m.score1 ?? null,
        score2: m.score2 ?? null,
        winner: m.winner?.name ?? null,
        status: m.status,
      })),
    },
    null,
    2,
  );
}
