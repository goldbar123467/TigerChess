// Stockfish 19 lite (single-threaded WASM) in a Web Worker, speaking UCI over postMessage.
// Searches run one at a time; cancelling sends "stop" and the late "bestmove" is ignored.
// SPDX-License-Identifier: GPL-3.0-or-later
import type { EnginePort, EngineSearch } from '../../domain/ports';

export interface StockfishOptions {
  /** URL of stockfish-19-lite-single.js on our own origin. Its .wasm must sit beside it. */
  readonly url: string;
  readonly createWorker?: (url: string) => Worker;
  readonly loadTimeoutMs?: number;
}

type LineListener = (line: string) => void;

export function createStockfishEngine(opts: StockfishOptions): EnginePort {
  const makeWorker = opts.createWorker ?? ((url: string) => new Worker(url));
  let worker: Worker | null = null;
  let readyPromise: Promise<void> | null = null;
  let failed: Error | null = null;
  const listeners = new Set<LineListener>();
  let queue: Promise<unknown> = Promise.resolve();

  const post = (cmd: string) => worker?.postMessage(cmd);

  const waitFor = (test: (line: string) => boolean, timeoutMs: number): Promise<string> =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        listeners.delete(listener);
        reject(new Error('Stockfish did not answer in time.'));
      }, timeoutMs);
      const listener: LineListener = (line) => {
        if (!test(line)) return;
        clearTimeout(timer);
        listeners.delete(listener);
        resolve(line);
      };
      listeners.add(listener);
    });

  const reset = (err: Error) => {
    failed = err;
    worker?.terminate();
    worker = null;
    readyPromise = null;
  };

  const ready = (): Promise<void> => {
    if (failed) return Promise.reject(failed);
    if (readyPromise) return readyPromise;
    readyPromise = (async () => {
      try {
        worker = makeWorker(opts.url);
      } catch (e) {
        throw new Error(`Could not start Stockfish: ${String(e)}`);
      }
      worker.onmessage = (ev: MessageEvent) => {
        const text = typeof ev.data === 'string' ? ev.data : String(ev.data);
        for (const line of text.split('\n')) for (const l of [...listeners]) l(line.trim());
      };
      worker.onerror = (ev) => {
        ev.preventDefault?.();
        reset(new Error('Stockfish stopped working.'));
        for (const l of [...listeners]) l('bestmove (none)');
      };
      const uciok = waitFor((l) => l === 'uciok', opts.loadTimeoutMs ?? 20_000);
      post('uci');
      await uciok;
      const readyok = waitFor((l) => l === 'readyok', opts.loadTimeoutMs ?? 20_000);
      post('isready');
      await readyok;
    })().catch((e: unknown) => {
      const err = e instanceof Error ? e : new Error(String(e));
      reset(err);
      throw err;
    });
    return readyPromise;
  };

  const search = async (s: EngineSearch, signal?: AbortSignal): Promise<string | null> => {
    if (signal?.aborted) return null;
    await ready();
    if (signal?.aborted) return null;
    const skill = Math.max(0, Math.min(20, Math.round(s.skill ?? 20)));
    post(`setoption name Skill Level value ${skill}`);
    post(`position fen ${s.fen}`);
    const parts = ['go'];
    if (s.depth) parts.push('depth', String(s.depth));
    parts.push('movetime', String(s.movetimeMs ?? 1000));
    const done = waitFor((l) => l.startsWith('bestmove'), (s.movetimeMs ?? 1000) + 15_000);
    const onAbort = () => post('stop');
    signal?.addEventListener('abort', onAbort, { once: true });
    post(parts.join(' '));
    try {
      const line = await done;
      if (signal?.aborted) return null;
      const move = line.split(/\s+/)[1];
      return move && move !== '(none)' ? move : null;
    } catch (e) {
      reset(e instanceof Error ? e : new Error(String(e)));
      throw e;
    } finally {
      signal?.removeEventListener('abort', onAbort);
    }
  };

  return {
    name: 'Stockfish 19 lite',
    ready,
    bestMove(s, signal) {
      // One search at a time: UCI needs a "bestmove" before the next "go".
      const run = queue.then(
        () => search(s, signal),
        () => search(s, signal),
      );
      queue = run.catch(() => undefined);
      return run;
    },
    newGame() {
      if (worker) {
        queue = queue.then(() => {
          post('ucinewgame');
          post('isready');
        });
      }
    },
    dispose() {
      worker?.terminate();
      worker = null;
      readyPromise = null;
      listeners.clear();
    },
  };
}
