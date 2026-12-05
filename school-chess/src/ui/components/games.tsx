// A row in a list of games: who played, how it ended, and the way back in.
// SPDX-License-Identifier: GPL-3.0-or-later
import { ChevronRight } from 'lucide-react';
import { outcomeWords, terminationWords } from '../../domain/game/describe';
import type { Game, GameMode } from '../../domain/game/types';
import { opposite } from '../../domain/shared';
import { href } from '../router';
import { RefAvatar } from './icons';

export const MODE_WORDS: Record<GameMode, string> = {
  computer: 'Against the computer',
  local: 'Pass and play',
  'two-tab': 'Two tabs',
  tournament: 'Tournament',
};

export function shortDate(ms: number): string {
  return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function gameSummary(g: Game): string {
  if (g.status === 'playing') return `In progress · move ${Math.floor(g.moves.length / 2) + 1}`;
  const how = g.termination ? terminationWords(g.termination, g.winner ? opposite(g.winner) : undefined, g.endWords) : '';
  return `${outcomeWords(g)} ${how}.`;
}

export function GameRow({ game }: { game: Game }) {
  const live = game.status === 'playing';
  const to = live ? `/game/${game.id}` : `/review/${game.id}`;
  return (
    <li>
      <a className="list-row" href={href(to)}>
        <span className="row" style={{ gap: 4, flexWrap: 'nowrap' }} aria-hidden="true">
          <RefAvatar player={game.white} size="sm" />
          <RefAvatar player={game.black} size="sm" />
        </span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ fontWeight: 700 }}>
            {game.white.name} <span className="muted">vs</span> {game.black.name}
          </span>
          <span className="small muted" style={{ display: 'block' }}>
            {MODE_WORDS[game.mode]} · {shortDate(game.createdAt)} · {gameSummary(game)}
          </span>
        </span>
        <span className={live ? 'tag warn' : 'tag'}>{live ? 'Continue' : 'Review'}</span>
        <ChevronRight size={20} aria-hidden="true" />
      </a>
    </li>
  );
}
