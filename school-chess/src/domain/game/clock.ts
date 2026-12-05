// Chess clock rules. Pure functions of (state, now).
// SPDX-License-Identifier: GPL-3.0-or-later
import { type Color, opposite } from '../shared';
import type { ClockState, TimeControl } from './types';

export const LOW_TIME_MS = 20_000;

export function createClock(tc: NonNullable<TimeControl>): ClockState {
  return {
    initialMs: tc.initialMs,
    incrementMs: tc.incrementMs,
    whiteMs: tc.initialMs,
    blackMs: tc.initialMs,
    running: null,
    since: null,
  };
}

/** Time left for `color` at `now`, never below zero. */
export function remaining(clock: ClockState, color: Color, now: number): number {
  const stored = color === 'white' ? clock.whiteMs : clock.blackMs;
  if (clock.running !== color || clock.since === null) return Math.max(0, stored);
  return Math.max(0, stored - (now - clock.since));
}

/**
 * The mover presses the clock. Before the clock starts (White's first move) nothing is
 * deducted and no increment is added; after that the mover pays the elapsed time and
 * gains the increment, and the opponent's time starts running.
 */
export function press(clock: ClockState, mover: Color, now: number): ClockState {
  const started = clock.running !== null;
  const left = remaining(clock, mover, now);
  const after = started ? left + clock.incrementMs : left;
  return {
    ...clock,
    whiteMs: mover === 'white' ? after : clock.whiteMs,
    blackMs: mover === 'black' ? after : clock.blackMs,
    running: opposite(mover),
    since: now,
  };
}

/** Stops the clock (game over or paused), freezing both times. */
export function stop(clock: ClockState, now: number): ClockState {
  if (clock.running === null) return clock;
  const running = clock.running;
  const left = remaining(clock, running, now);
  return {
    ...clock,
    whiteMs: running === 'white' ? left : clock.whiteMs,
    blackMs: running === 'black' ? left : clock.blackMs,
    running: null,
    since: null,
  };
}

export function isFlagged(clock: ClockState, color: Color, now: number): boolean {
  return clock.running === color && remaining(clock, color, now) <= 0;
}

/** Low time: 20 seconds, or a quarter of the starting time if that is shorter. */
export function lowTimeThreshold(clock: ClockState): number {
  return Math.min(LOW_TIME_MS, clock.initialMs / 4);
}

export function isLowTime(clock: ClockState, color: Color, now: number): boolean {
  return remaining(clock, color, now) <= lowTimeThreshold(clock);
}

/** "4:05", "0:09.3" under ten seconds, "1:02:00" over an hour. */
export function formatClock(ms: number): string {
  const clamped = Math.max(0, ms);
  if (clamped < 10_000) {
    const tenths = Math.floor(clamped / 100);
    return `0:0${Math.floor(tenths / 10)}.${tenths % 10}`;
  }
  const total = Math.ceil(clamped / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}
