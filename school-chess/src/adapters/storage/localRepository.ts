// Repositories over localStorage (or any key-value store). Each record is saved as its own
// key with its schemaVersion; reading an older version runs migrate() and saves the result.
// SPDX-License-Identifier: GPL-3.0-or-later
import type { Repository } from '../../domain/ports';

export const KEY_PREFIX = 'imsa-chess:';

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  keys(): string[];
}

export function browserStore(storage: Storage): KeyValueStore {
  return {
    getItem: (k) => storage.getItem(k),
    setItem: (k, v) => storage.setItem(k, v),
    removeItem: (k) => storage.removeItem(k),
    keys: () => Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter((k): k is string => k !== null),
  };
}

export function memoryStore(): KeyValueStore {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
    keys: () => [...map.keys()],
  };
}

/** Writes a value; if storage is full, drops rebuildable caches (bracket snapshots) and tries once more. */
export function safeSet(store: KeyValueStore, key: string, value: string): void {
  try {
    store.setItem(key, value);
  } catch {
    for (const k of store.keys()) if (k.startsWith(`${KEY_PREFIX}brackets:`)) store.removeItem(k);
    store.setItem(key, value);
  }
}

export interface RepositoryOptions<T> {
  readonly store: KeyValueStore;
  readonly namespace: string;
  readonly schemaVersion: number;
  /** Turns an older (or unversioned) record into the current shape; null drops it. */
  readonly migrate: (raw: Record<string, unknown>, fromVersion: number) => T | null;
  /** Called with a callback that fires when another tab changes storage. */
  readonly watchExternal?: (onChange: (key: string | null) => void) => void;
}

export function createLocalRepository<T extends { readonly id: string; readonly schemaVersion: number }>(
  opts: RepositoryOptions<T>,
): Repository<T> {
  const prefix = `${KEY_PREFIX}${opts.namespace}:`;
  const listeners = new Set<() => void>();
  const notify = () => {
    for (const l of [...listeners]) l();
  };
  opts.watchExternal?.((key) => {
    if (key === null || key.startsWith(prefix)) notify();
  });

  const read = (key: string): T | undefined => {
    const text = opts.store.getItem(key);
    if (!text) return undefined;
    let raw: Record<string, unknown>;
    try {
      raw = JSON.parse(text) as Record<string, unknown>;
    } catch {
      return undefined;
    }
    const version = typeof raw.schemaVersion === 'number' ? raw.schemaVersion : 0;
    if (version === opts.schemaVersion) return raw as unknown as T;
    if (version > opts.schemaVersion) return undefined; // saved by a newer version of the app
    const migrated = opts.migrate(raw, version);
    if (migrated) safeSet(opts.store, key, JSON.stringify(migrated));
    return migrated ?? undefined;
  };

  return {
    get: async (id) => read(prefix + id),
    list: async () =>
      opts.store
        .keys()
        .filter((k) => k.startsWith(prefix))
        .map(read)
        .filter((x): x is T => x !== undefined),
    save: async (item) => {
      safeSet(opts.store, prefix + item.id, JSON.stringify(item));
      notify();
    },
    remove: async (id) => {
      opts.store.removeItem(prefix + id);
      notify();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
