// Two tabs in the same browser on the same computer. BroadcastChannel never leaves the device.
// SPDX-License-Identifier: GPL-3.0-or-later
import type { GameTransport, TransportMessage } from '../../domain/ports';

export const CHANNEL_NAME = 'imsa-west-chess';

export function createBroadcastChannelTransport(name = CHANNEL_NAME): GameTransport | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  const channel = new BroadcastChannel(name);
  const handlers = new Set<(m: TransportMessage) => void>();
  let closed = false;
  const deliver = (m: TransportMessage) => {
    if (!closed) for (const h of [...handlers]) h(m);
  };
  channel.onmessage = (ev: MessageEvent<TransportMessage>) => {
    if (ev.data && typeof ev.data === 'object' && 'type' in ev.data) deliver(ev.data);
  };
  return {
    kind: 'broadcast',
    send(message) {
      if (closed) return;
      channel.postMessage(message);
      queueMicrotask(() => deliver(message)); // this tab hears its own message too
    },
    subscribe(handler) {
      handlers.add(handler);
      return () => handlers.delete(handler);
    },
    close() {
      if (closed) return;
      closed = true;
      handlers.clear();
      channel.close();
    },
  };
}
