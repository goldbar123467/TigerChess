// Review a game: step through the moves with pgn-viewer.
// SPDX-License-Identifier: GPL-3.0-or-later
import { Download, RotateCcw } from 'lucide-react';
import { useMemo } from 'react';
import { toPgn } from '../../domain/game/describe';
import type { Game } from '../../domain/game/types';
import { MODE_WORDS, gameSummary, shortDate } from '../components/games';
import { RefAvatar } from '../components/icons';
import { useCurrentPlayer, useLive, useServices, useSettings } from '../context';
import { GameReview } from '../review/GameReview';
import { href } from '../router';

function myColor(g: Game, me: string | undefined) {
  if (g.white.kind === 'guest' && g.white.profileId === me) return 'white';
  if (g.black.kind === 'guest' && g.black.profileId === me) return 'black';
  if (g.mode === 'computer') return g.white.kind === 'bot' ? 'black' : 'white';
  return 'white';
}

export function Review({ id }: { id: string }) {
  const s = useServices();
  const [settings] = useSettings();
  const me = useCurrentPlayer();
  const { data: game } = useLive(() => s.games.get(id).then((g) => g ?? null), s.games.subscribe, [id]);
  const pgn = useMemo(() => (game ? toPgn(game) : ''), [game]);

  if (game === undefined) return <p className="muted">Loading…</p>;
  if (game === null)
    return (
      <div className="stack">
        <h1>That game is not on this computer</h1>
        <p>
          <a href={href('/games')}>See all games</a>
        </p>
      </div>
    );

  const download = () => {
    const url = URL.createObjectURL(new Blob([pgn], { type: 'application/x-chess-pgn' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${game.white.name}-vs-${game.black.name}.pgn`.replace(/\s+/g, '_');
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const again =
    game.tournament !== undefined
      ? { to: `/tournaments/${game.tournament.tournamentId}`, label: 'Back to the tournament' }
      : game.mode === 'computer'
        ? { to: '/play/computer', label: 'Play the computer again' }
        : { to: '/play/friend', label: 'Play a friend again' };

  return (
    <div className="stack-lg">
      <div className="page-head">
        <div>
          <h1 className="row" style={{ gap: 12 }}>
            <RefAvatar player={game.white} />
            {game.white.name} <span className="muted">vs</span> {game.black.name}
            <RefAvatar player={game.black} />
          </h1>
          <p className="muted">
            {MODE_WORDS[game.mode]} · {shortDate(game.createdAt)} · {gameSummary(game)}
          </p>
        </div>
        <div className="row">
          {game.status === 'playing' && (
            <a className="btn" href={href(`/game/${game.id}`)}>
              Continue the game
            </a>
          )}
          <button type="button" className="btn" onClick={download}>
            <Download size={20} aria-hidden="true" />
            Download PGN
          </button>
          <a className="btn btn-primary" href={href(again.to)}>
            <RotateCcw size={20} aria-hidden="true" />
            {again.label}
          </a>
        </div>
      </div>
      {game.moves.length === 0 ? (
        <p className="muted">No moves were played in this game.</p>
      ) : (
        <GameReview
          pgn={pgn}
          orientation={myColor(game, me?.profile.id)}
          theme={settings.boardTheme}
          pieces={settings.pieceSet}
          fileName={`${game.white.name}-vs-${game.black.name}`}
        />
      )}
      <p className="small muted">
        Use the arrow keys or the buttons under the board to step through the moves.
      </p>
    </div>
  );
}
