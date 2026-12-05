// Our own sounds, made with the Web Audio API. No audio files are shipped (lila's sounds are
// not GPL-compatible; see THIRD_PARTY.md). Off by default for shared classrooms.
// SPDX-License-Identifier: GPL-3.0-or-later
import type { SoundCue, SoundPort } from '../../domain/ports';

type Tone = { freq: number; dur: number; type: OscillatorType; gain: number; delay?: number };

const CUES: Record<SoundCue, Tone[]> = {
  move: [{ freq: 520, dur: 0.05, type: 'triangle', gain: 0.25 }],
  capture: [
    { freq: 320, dur: 0.06, type: 'square', gain: 0.12 },
    { freq: 240, dur: 0.08, type: 'triangle', gain: 0.2, delay: 0.03 },
  ],
  check: [
    { freq: 880, dur: 0.08, type: 'sine', gain: 0.2 },
    { freq: 660, dur: 0.1, type: 'sine', gain: 0.18, delay: 0.09 },
  ],
  'game-end': [
    { freq: 523, dur: 0.14, type: 'sine', gain: 0.2 },
    { freq: 659, dur: 0.14, type: 'sine', gain: 0.2, delay: 0.14 },
    { freq: 784, dur: 0.24, type: 'sine', gain: 0.2, delay: 0.28 },
  ],
  'low-time': [{ freq: 990, dur: 0.06, type: 'sine', gain: 0.15 }],
  notify: [{ freq: 740, dur: 0.1, type: 'sine', gain: 0.15 }],
};

export function createSynthSound(initiallyEnabled: boolean): SoundPort {
  let enabled = initiallyEnabled;
  let ctx: AudioContext | null = null;
  return {
    setEnabled(on) {
      enabled = on;
    },
    play(cue) {
      if (!enabled || typeof AudioContext === 'undefined') return;
      try {
        ctx ??= new AudioContext();
        if (ctx.state === 'suspended') void ctx.resume();
        const start = ctx.currentTime;
        for (const t of CUES[cue]) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          const at = start + (t.delay ?? 0);
          osc.type = t.type;
          osc.frequency.setValueAtTime(t.freq, at);
          gain.gain.setValueAtTime(0.0001, at);
          gain.gain.exponentialRampToValueAtTime(t.gain, at + 0.008);
          gain.gain.exponentialRampToValueAtTime(0.0001, at + t.dur);
          osc.connect(gain).connect(ctx.destination);
          osc.start(at);
          osc.stop(at + t.dur + 0.02);
        }
      } catch {
        // Sound is a nicety; never let it break a game.
      }
    },
  };
}
