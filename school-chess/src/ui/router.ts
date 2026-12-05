// A tiny hash router: #/play/computer, #/game/<id>, ... Works on any static host.
// SPDX-License-Identifier: GPL-3.0-or-later
import { useSyncExternalStore } from 'react';

export type Route =
  | { name: 'home' }
  | { name: 'play-computer' }
  | { name: 'play-friend' }
  | { name: 'game'; id: string }
  | { name: 'review'; id: string }
  | { name: 'games' }
  | { name: 'players' }
  | { name: 'tournaments' }
  | { name: 'tournament-new' }
  | { name: 'tournament'; id: string; tab?: string }
  | { name: 'projector'; id: string }
  | { name: 'settings' }
  | { name: 'styleguide' }
  | { name: 'about' }
  | { name: 'not-found' };

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, '').replace(/\?.*$/, '') || '/';
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  const [a, b, c] = parts;
  if (!a) return { name: 'home' };
  if (a === 'play' && b === 'computer') return { name: 'play-computer' };
  if (a === 'play' && b === 'friend') return { name: 'play-friend' };
  if (a === 'game' && b) return { name: 'game', id: b };
  if (a === 'review' && b) return { name: 'review', id: b };
  if (a === 'games') return { name: 'games' };
  if (a === 'players') return { name: 'players' };
  if (a === 'tournaments' && !b) return { name: 'tournaments' };
  if (a === 'tournaments' && b === 'new') return { name: 'tournament-new' };
  if (a === 'tournaments' && b && c === 'projector') return { name: 'projector', id: b };
  if (a === 'tournaments' && b) return c ? { name: 'tournament', id: b, tab: c } : { name: 'tournament', id: b };
  if (a === 'settings') return { name: 'settings' };
  if (a === 'styleguide') return { name: 'styleguide' };
  if (a === 'about') return { name: 'about' };
  return { name: 'not-found' };
}

export function navigate(path: string, replace = false): void {
  const hash = `#${path.startsWith('/') ? path : `/${path}`}`;
  if (replace) history.replaceState(null, '', hash);
  else location.hash = hash;
  if (replace) window.dispatchEvent(new HashChangeEvent('hashchange'));
}

export const href = (path: string): string => `#${path}`;

export function useRoute(): Route {
  const hash = useSyncExternalStore(
    (fn) => {
      window.addEventListener('hashchange', fn);
      return () => window.removeEventListener('hashchange', fn);
    },
    () => location.hash,
  );
  return parseRoute(hash);
}
