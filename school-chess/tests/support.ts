// Test wiring: the real use cases and adapters, with an in-memory store, a fake clock and
// counting ids. Not a test file itself.
// SPDX-License-Identifier: GPL-3.0-or-later
import { memoryStore } from '../src/adapters/storage/localRepository';
import type { AppDeps } from '../src/application/deps';
import { createDeps } from '../src/composition/container';
import { DEFAULT_FLAGS } from '../src/composition/flags';
import type { Clock, EnginePort } from '../src/domain/ports';

export function fakeClock(start = 1_700_000_000_000): Clock & { advance(ms: number): void; set(ms: number): void } {
  let now = start;
  return {
    now: () => now,
    delay: async () => undefined,
    advance: (ms) => void (now += ms),
    set: (ms) => void (now = ms),
  };
}

const noEngine: EnginePort = {
  name: 'none',
  ready: () => Promise.reject(new Error('no engine in tests')),
  bestMove: async () => null,
  newGame: () => undefined,
  dispose: () => undefined,
};

export function testDeps(): AppDeps & { clock: ReturnType<typeof fakeClock> } {
  let n = 0;
  const clock = fakeClock();
  const deps = createDeps({
    store: memoryStore(),
    flags: DEFAULT_FLAGS,
    clock,
    ids: { next: (prefix) => `${prefix}${++n}` },
    random: () => 0.42,
    stockfish: noEngine,
    broadcast: false,
  });
  return { ...deps, clock };
}
