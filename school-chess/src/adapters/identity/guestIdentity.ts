// The only identity adapter for now: pick a local guest profile, no password.
// A real account adapter would implement the same IdentityPort (see ARCHITECTURE.md).
// SPDX-License-Identifier: GPL-3.0-or-later
import type { Identity, IdentityPort } from '../../domain/ports';
import type { Id } from '../../domain/shared';
import { KEY_PREFIX, type KeyValueStore, safeSet } from '../storage/localRepository';

const KEY = `${KEY_PREFIX}identity`;

export function createGuestIdentity(
  store: KeyValueStore,
  profileExists: (id: Id) => Promise<boolean>,
): IdentityPort {
  const listeners = new Set<(i: Identity | null) => void>();
  const read = (): Identity | null => {
    try {
      const raw = JSON.parse(store.getItem(KEY) ?? 'null') as { schemaVersion?: number; profileId?: string } | null;
      return raw?.profileId ? { profileId: raw.profileId, kind: 'guest' } : null;
    } catch {
      return null;
    }
  };
  let current = read();
  const emit = () => {
    for (const l of [...listeners]) l(current);
  };
  return {
    kind: 'guest',
    current: () => current,
    async signIn(profileId) {
      if (!(await profileExists(profileId))) throw new Error('That player is gone.');
      current = { profileId, kind: 'guest' };
      safeSet(store, KEY, JSON.stringify({ schemaVersion: 1, profileId }));
      emit();
      return current;
    },
    signOut() {
      current = null;
      store.removeItem(KEY);
      emit();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
