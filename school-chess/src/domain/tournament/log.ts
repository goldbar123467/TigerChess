// The append-only event log and the pure helpers that read it.
// SPDX-License-Identifier: GPL-3.0-or-later
import type { Id } from '../shared';
import type { SeriesGame } from './series';
import type { Tournament, TournamentEvent } from './types';

export function appendEvent(t: Tournament, event: TournamentEvent): Tournament {
  if (t.events.some((e) => e.id === event.id)) return t;
  return { ...t, events: [...t.events, event] };
}

/** Undo: remove an event. The bracket must then be rebuilt from the remaining log. */
export function removeEvent(t: Tournament, eventId: Id): Tournament {
  return { ...t, events: t.events.filter((e) => e.id !== eventId) };
}

/** Override: replace an event in place, keeping its position in the log. */
export function replaceEvent(t: Tournament, eventId: Id, next: TournamentEvent): Tournament {
  return { ...t, events: t.events.map((e) => (e.id === eventId ? next : e)) };
}

export function gamesFor(events: readonly TournamentEvent[], matchKey: string): SeriesGame[] {
  const out: SeriesGame[] = [];
  for (const e of events) if (e.kind === 'game' && e.matchKey === matchKey) out.push(e);
  return out;
}

export function eventsFor(events: readonly TournamentEvent[], matchKey: string): TournamentEvent[] {
  return events.filter((e) => e.kind !== 'withdraw' && e.matchKey === matchKey);
}

export function withdrawn(events: readonly TournamentEvent[]): Set<Id> {
  const out = new Set<Id>();
  for (const e of events) if (e.kind === 'withdraw') out.add(e.profileId);
  return out;
}

/** A tag that changes whenever the log changes; used to know when a cached bracket is stale. */
export function logTag(t: Tournament): string {
  const last = t.events[t.events.length - 1];
  let hash = 0;
  for (const e of t.events) {
    for (const ch of e.id) hash = (Math.imul(hash, 31) + ch.charCodeAt(0)) | 0;
  }
  return `v1:${t.entrants.length}:${t.events.length}:${last?.id ?? '-'}:${(hash >>> 0).toString(36)}`;
}

const GROUP_ORDER: Record<string, number> = { W: 0, L: 1, G: 2 };

/** Sort key for match keys: winners bracket, then losers, then the grand final; by round, then number. */
export function compareMatchKeys(a: string, b: string): number {
  const pa = parseKey(a);
  const pb = parseKey(b);
  return pa.group - pb.group || pa.round - pb.round || pa.number - pb.number;
}

function parseKey(key: string): { group: number; round: number; number: number } {
  if (key.startsWith('GF')) return { group: GROUP_ORDER.G ?? 2, round: Number(key.slice(2)) || 1, number: 1 };
  const [r, n] = key.slice(1).split('-');
  return { group: GROUP_ORDER[key[0] ?? 'W'] ?? 0, round: Number(r) || 0, number: Number(n) || 0 };
}

/** "Winners round 1, match 3", "Losers round 2, match 1", "Grand final", "Grand final reset". */
export function matchLabel(key: string, winnersRounds?: number, losersRounds?: number): string {
  if (key === 'GF1') return 'Grand final';
  if (key === 'GF2') return 'Grand final reset';
  const p = parseKey(key);
  const side = key[0] === 'W' ? 'Winners' : 'Losers';
  const total = key[0] === 'W' ? winnersRounds : losersRounds;
  const roundName = total && p.round === total ? `${side} final` : `${side} round ${p.round}`;
  return `${roundName}, match ${p.number}`;
}
