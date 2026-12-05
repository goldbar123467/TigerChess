// Real time and ids for the browser.
// SPDX-License-Identifier: GPL-3.0-or-later
import type { Clock, IdSource } from '../../domain/ports';

export const systemClock: Clock = {
  now: () => Date.now(),
  delay: (ms, signal) =>
    new Promise<void>((resolve) => {
      if (signal?.aborted) return resolve();
      const t = setTimeout(resolve, Math.max(0, ms));
      signal?.addEventListener('abort', () => (clearTimeout(t), resolve()), { once: true });
    }),
};

/** Ids like "g-lq3k9x-4f2a": time-ordered and unique enough for one device. */
export function randomIds(random: () => number = Math.random): IdSource {
  let counter = 0;
  return {
    next: (prefix) =>
      `${prefix}-${Date.now().toString(36)}-${(counter++).toString(36)}${Math.floor(random() * 36 ** 4)
        .toString(36)
        .padStart(4, '0')}`,
  };
}
