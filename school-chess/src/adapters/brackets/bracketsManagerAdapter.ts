// BracketPort implemented with brackets-manager (MIT). One in-memory database per
// tournament, saved to localStorage as a cache tagged with the event log it was built from.
// SPDX-License-Identifier: GPL-3.0-or-later
import { BracketsManager } from 'brackets-manager';
import { type Database, type Match, type Participant, Status } from 'brackets-model';
import type { BracketDrawing, BracketMatch, BracketOutcome, BracketPort, BracketSlot, BracketSpec } from '../../domain/ports';
import type { Id } from '../../domain/shared';
import { KEY_PREFIX, type KeyValueStore, safeSet } from '../storage/localRepository';
import { CrudStore } from './crudStore';

const CACHE_SCHEMA_VERSION = 1;

interface Entry {
  store: CrudStore;
  manager: BracketsManager;
  stageId: number;
  /** participant id -> our profile id */
  profileOf: Map<number, Id>;
  grandFinalReset: boolean;
  /** The event-log tag this bracket was built from, once saved. */
  tag?: string;
}

interface CacheRecord {
  schemaVersion: number;
  tag: string;
  stageId: number;
  profileOf: [number, Id][];
  grandFinalReset: boolean;
  data: Database;
}

const GROUP_BY_NUMBER: Record<number, BracketMatch['group']> = { 1: 'winners', 2: 'losers', 3: 'final' };

export function createBracketsAdapter(store: KeyValueStore): BracketPort {
  const entries = new Map<Id, Entry>();
  const cacheKey = (tid: Id) => `${KEY_PREFIX}brackets:${tid}`;

  const entry = (tid: Id): Entry => {
    const e = entries.get(tid);
    if (!e) throw new Error('This bracket has not been built yet.');
    return e;
  };

  const roundInfo = (e: Entry) => {
    const groups = new Map(e.store.data.group.map((g) => [g.id, Number(g.number)]));
    const rounds = new Map(e.store.data.round.map((r) => [r.id, { number: Number(r.number), group: groups.get(r.group_id) ?? 1 }]));
    const roundCount = new Map<number, number>();
    for (const r of rounds.values()) roundCount.set(r.group, Math.max(roundCount.get(r.group) ?? 0, r.number));
    return { groups, rounds, roundCount };
  };

  const keyOf = (group: number, round: number, number: number): string =>
    group === 3 ? `GF${round}` : `${group === 1 ? 'W' : 'L'}${round}-${number}`;

  const slot = (e: Entry, o: Match['opponent1']): BracketSlot => {
    if (o === null) return { kind: 'bye' };
    if (o.id === null || o.id === undefined) return { kind: 'tbd' };
    const id = e.profileOf.get(Number(o.id));
    return id ? { kind: 'player', id } : { kind: 'tbd' };
  };

  const describe = (e: Entry): (BracketMatch & { id: number })[] => {
    const { rounds, roundCount } = roundInfo(e);
    const gf = e.store.data.match.filter((m) => rounds.get(m.round_id)?.group === 3);
    const gf1 = gf.find((m) => rounds.get(m.round_id)?.number === 1);
    const resetNotNeeded = e.grandFinalReset && gf1 !== undefined && gf1.opponent1?.result === 'win';
    return e.store.data.match.map((m) => {
      const r = rounds.get(m.round_id) ?? { number: 1, group: 1 };
      const o1 = slot(e, m.opponent1);
      const o2 = slot(e, m.opponent2);
      const key = keyOf(r.group, r.number, Number(m.number));
      const done = m.status === Status.Completed || m.status === Status.Archived;
      let status: BracketMatch['status'];
      if (r.group === 3 && r.number === 2 && resetNotNeeded) status = 'not-needed';
      else if (o1.kind === 'bye' || o2.kind === 'bye') status = 'bye';
      else if (done) status = 'completed';
      else if ((m.status === Status.Ready || m.status === Status.Running) && o1.kind === 'player' && o2.kind === 'player') status = 'ready';
      else status = 'waiting';
      const winner = m.opponent1?.result === 'win' ? 1 : m.opponent2?.result === 'win' ? 2 : undefined;
      const forfeit = m.opponent1?.forfeit ? 1 : m.opponent2?.forfeit ? 2 : undefined;
      return {
        id: Number(m.id),
        key,
        group: GROUP_BY_NUMBER[r.group] ?? 'winners',
        round: r.number,
        number: Number(m.number),
        roundCount: roundCount.get(r.group) ?? 1,
        opponent1: o1,
        opponent2: o2,
        status,
        ...(winner ? { winner } : {}),
        ...(typeof m.opponent1?.score === 'number' ? { score1: m.opponent1.score } : {}),
        ...(typeof m.opponent2?.score === 'number' ? { score2: m.opponent2.score } : {}),
        ...(forfeit ? { forfeit } : {}),
      } as BracketMatch & { id: number };
    });
  };

  const isComplete = (e: Entry): boolean => {
    const ms = describe(e);
    const gf1 = ms.find((m) => m.key === 'GF1');
    const gf2 = ms.find((m) => m.key === 'GF2');
    if (!gf1 || gf1.status !== 'completed') return false;
    if (!gf2 || gf2.status === 'not-needed') return true;
    return gf2.status === 'completed';
  };

  return {
    async create(spec: BracketSpec) {
      const crud = new CrudStore();
      const manager = new BracketsManager(crud);
      const tournamentId = 0;
      const ids = spec.slots.filter((s): s is Id => s !== null);
      await crud.insert(
        'participant',
        ids.map((id) => ({ tournament_id: tournamentId, name: spec.names[id] ?? '?' })) as Omit<Participant, 'id'>[],
      );
      const profileOf = new Map<number, Id>(ids.map((id, i) => [i, id]));
      let next = 0;
      const seedingIds = spec.slots.map((s) => (s === null ? null : next++));
      await manager.create.stage({
        tournamentId,
        name: spec.name,
        type: 'double_elimination',
        seedingIds,
        settings: {
          size: spec.slots.length,
          seedOrdering: ['inner_outer'],
          grandFinal: spec.grandFinalReset ? 'double' : 'simple',
        },
      });
      const stageId = Number(crud.data.stage[0]?.id ?? 0);
      entries.set(spec.tournamentId, { store: crud, manager, stageId, profileOf, grandFinalReset: spec.grandFinalReset });
    },

    async matches(tid) {
      return describe(entry(tid)).map(({ id: _id, ...m }) => m);
    },

    async report(tid, key, outcome: BracketOutcome) {
      const e = entry(tid);
      const m = describe(e).find((x) => x.key === key);
      if (!m) throw new Error(`No match ${key}.`);
      if (outcome.forfeit) {
        await e.manager.update.match({
          id: m.id,
          opponent1: outcome.forfeit === 1 ? { forfeit: true } : {},
          opponent2: outcome.forfeit === 2 ? { forfeit: true } : {},
        });
        return;
      }
      await e.manager.update.match({
        id: m.id,
        opponent1: { score: outcome.score1, result: outcome.winner === 1 ? 'win' : 'loss' },
        opponent2: { score: outcome.score2, result: outcome.winner === 2 ? 'win' : 'loss' },
      });
    },

    async standings(tid) {
      const e = entry(tid);
      if (!isComplete(e)) return [];
      const items = await e.manager.get.finalStandings(e.stageId);
      return items
        .map((it) => ({ id: e.profileOf.get(Number(it.id)), rank: it.rank }))
        .filter((x): x is { id: Id; rank: number } => x.id !== undefined);
    },

    async drawing(tid): Promise<BracketDrawing> {
      const e = entry(tid);
      const data = structuredClone(e.store.data);
      const described = describe(e);
      // A grand-final reset that is not needed is shown empty rather than as a live match.
      for (const m of described) {
        if (m.status !== 'not-needed') continue;
        const row = data.match.find((x) => Number(x.id) === m.id);
        if (row) {
          row.opponent1 = { id: null };
          row.opponent2 = { id: null };
          row.status = Status.Locked;
        }
      }
      return {
        kind: 'bracket-drawing',
        data: {
          stages: data.stage,
          matches: data.match,
          matchGames: data.match_game,
          participants: data.participant,
          keys: Object.fromEntries(described.map((m) => [m.id, m.key])),
        },
      };
    },

    async save(tid, tag) {
      const e = entry(tid);
      e.tag = tag;
      const record: CacheRecord = {
        schemaVersion: CACHE_SCHEMA_VERSION,
        tag,
        stageId: e.stageId,
        profileOf: [...e.profileOf.entries()],
        grandFinalReset: e.grandFinalReset,
        data: e.store.data,
      };
      try {
        safeSet(store, cacheKey(tid), JSON.stringify(record));
      } catch {
        // The cache is optional: the bracket can always be rebuilt from the event log.
      }
    },

    async load(tid, tag) {
      if (entries.get(tid)?.tag === tag) return true;
      const text = store.getItem(cacheKey(tid));
      if (!text) return false;
      try {
        const rec = JSON.parse(text) as CacheRecord;
        if (rec.schemaVersion !== CACHE_SCHEMA_VERSION || rec.tag !== tag) return false;
        const crud = new CrudStore(rec.data);
        const e: Entry = {
          store: crud,
          manager: new BracketsManager(crud),
          stageId: rec.stageId,
          profileOf: new Map(rec.profileOf),
          grandFinalReset: rec.grandFinalReset,
          tag,
        };
        entries.set(tid, e);
        return true;
      } catch {
        return false;
      }
    },

    async remove(tid) {
      entries.delete(tid);
      store.removeItem(cacheKey(tid));
    },
  };
}
