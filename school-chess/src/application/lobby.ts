// Two-tab play: one tab hosts, another tab on the same computer joins. Messages go through
// a GameTransport (BroadcastChannel today; a server transport later).
// SPDX-License-Identifier: GPL-3.0-or-later
import type { Game, PlayerRef, TimeControl, VariantKey } from '../domain/game/types';
import type { GameTransport } from '../domain/ports';
import { type Color, opposite } from '../domain/shared';
import type { AppDeps } from './deps';
import { startGame } from './games';

export interface OpenGame {
  readonly gameId: string;
  readonly host: PlayerRef;
  readonly hostColor: Color;
  readonly variant: VariantKey;
  readonly timeControl: TimeControl;
}

export interface HostedLobby {
  readonly gameId: string;
  cancel(): void;
}

/** Announces an open game and starts it when a friend joins from another tab. */
export function hostGame(
  deps: AppDeps,
  transport: GameTransport,
  offer: Omit<OpenGame, 'gameId'>,
  onStart: (game: Game) => void,
): HostedLobby {
  const gameId = deps.ids.next('g');
  let done = false;
  const announce = () => transport.send({ type: 'announce', gameId, ...offer });
  const unsubscribe = transport.subscribe((m) => {
    if (done) return;
    if (m.type === 'lobby-query') announce();
    if (m.type === 'join' && m.gameId === gameId) {
      done = true;
      unsubscribe();
      const guest = m.guest;
      void startGame(deps, {
        id: gameId,
        mode: 'two-tab',
        white: offer.hostColor === 'white' ? offer.host : guest,
        black: offer.hostColor === 'black' ? offer.host : guest,
        variant: offer.variant,
        timeControl: offer.timeControl,
      }).then((game) => {
        transport.send({ type: 'state', game });
        onStart(game);
      });
    }
  });
  announce();
  return {
    gameId,
    cancel: () => {
      if (done) return;
      done = true;
      transport.send({ type: 'leave', gameId });
      unsubscribe();
    },
  };
}

export interface LobbyBrowser {
  join(gameId: string, guest: PlayerRef): void;
  stop(): void;
}

/** Lists open games in other tabs; calls onStart when the host has created the game. */
export function browseGames(
  transport: GameTransport,
  onList: (games: OpenGame[]) => void,
  onStart: (game: Game, myColor: Color) => void,
): LobbyBrowser {
  const open = new Map<string, OpenGame>();
  let joining: string | null = null;
  let myColor: Color = 'black';
  const unsubscribe = transport.subscribe((m) => {
    if (m.type === 'announce') {
      open.set(m.gameId, { gameId: m.gameId, host: m.host, hostColor: m.hostColor, variant: m.variant, timeControl: m.timeControl });
      onList([...open.values()]);
    } else if (m.type === 'leave') {
      open.delete(m.gameId);
      onList([...open.values()]);
    } else if (m.type === 'state' && joining && m.game.id === joining) {
      joining = null;
      onStart(m.game, myColor);
    }
  });
  transport.send({ type: 'lobby-query' });
  return {
    join(gameId, guest) {
      const g = open.get(gameId);
      if (!g) return;
      joining = gameId;
      myColor = opposite(g.hostColor);
      transport.send({ type: 'join', gameId, guest });
    },
    stop: unsubscribe,
  };
}
