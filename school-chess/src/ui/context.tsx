// React glue: the services object, and small hooks that subscribe to it.
// SPDX-License-Identifier: GPL-3.0-or-later
import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { AppServices, PlayerSummary } from '../application/services';
import type { Identity } from '../domain/ports';
import { DEFAULT_SETTINGS, type Settings } from '../domain/settings';

export const ServicesContext = createContext<AppServices | null>(null);

export function useServices(): AppServices {
  const s = useContext(ServicesContext);
  if (!s) throw new Error('ServicesContext is missing');
  return s;
}

/** Runs an async loader, re-running it when `subscribe` fires or deps change. */
export function useLive<T>(
  load: () => Promise<T>,
  subscribe: ((fn: () => void) => () => void) | null,
  deps: unknown[],
): { data: T | undefined; reload: () => void } {
  const [data, setData] = useState<T>();
  const loadRef = useRef(load);
  loadRef.current = load;
  const seq = useRef(0);
  const reload = useCallback(() => {
    const n = ++seq.current;
    void loadRef.current().then((v) => {
      if (n === seq.current) setData(v);
    });
  }, []);
  useEffect(() => {
    reload();
    return subscribe ? subscribe(reload) : undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return { data, reload };
}

export function useSettings(): [Settings, (next: Partial<Settings>) => void] {
  const s = useServices();
  const { data } = useLive(() => s.settings.get(), s.settings.subscribe, []);
  const settings = data ?? DEFAULT_SETTINGS;
  const update = useCallback(
    (next: Partial<Settings>) => void s.settings.save({ ...settings, ...next }),
    [s, settings],
  );
  return [settings, update];
}

export function usePlayers(): PlayerSummary[] | undefined {
  const s = useServices();
  return useLive(() => s.players.list(), s.players.subscribe, []).data;
}

export function useIdentity(): Identity | null {
  const s = useServices();
  return useSyncExternalStore(
    (fn) => s.identity.subscribe(() => fn()),
    () => s.identity.current(),
  );
}

export function useCurrentPlayer(): PlayerSummary | undefined {
  const players = usePlayers();
  const identity = useIdentity();
  return players?.find((p) => p.profile.id === identity?.profileId);
}

/** Respects the user's reduced-motion setting. */
export function useReducedMotion(): boolean {
  const query = '(prefers-reduced-motion: reduce)';
  return useSyncExternalStore(
    (fn) => {
      const m = window.matchMedia(query);
      m.addEventListener('change', fn);
      return () => m.removeEventListener('change', fn);
    },
    () => window.matchMedia(query).matches,
  );
}
