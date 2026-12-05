// Pass-and-play and bot games: a loopback. Every message comes straight back to this device.
// SPDX-License-Identifier: GPL-3.0-or-later
import type { GameTransport, TransportMessage } from '../../domain/ports';

export function createLocalTransport(): GameTransport {
  const handlers = new Set<(m: TransportMessage) => void>();
  let closed = false;
  return {
    kind: 'local',
    send(message) {
      if (closed) return;
      queueMicrotask(() => {
        if (!closed) for (const h of [...handlers]) h(message);
      });
    },
    subscribe(handler) {
      handlers.add(handler);
      return () => handlers.delete(handler);
    },
    close() {
      closed = true;
      handlers.clear();
    },
  };
}
