// Past games on this computer: continue the ones in progress, review the rest.
// SPDX-License-Identifier: GPL-3.0-or-later
import { GameRow } from '../components/games';
import { useLive, useServices } from '../context';
import { href } from '../router';

export function Games() {
  const s = useServices();
  const { data: games } = useLive(() => s.games.list(), s.games.subscribe, []);
  const live = (games ?? []).filter((g) => g.status === 'playing');
  const done = (games ?? []).filter((g) => g.status === 'over' && g.termination !== 'aborted');
  return (
    <div className="stack-lg" style={{ maxWidth: 880 }}>
      <div className="page-head">
        <div>
          <h1>Games</h1>
          <p className="muted">Every game played on this computer. Aborted games are not kept in the list.</p>
        </div>
      </div>
      {games === undefined ? (
        <p className="muted">Loading…</p>
      ) : games.length === 0 ? (
        <p>
          No games yet. <a href={href('/play/computer')}>Play the computer</a> to start one.
        </p>
      ) : (
        <>
          {live.length > 0 && (
            <section aria-labelledby="live-games" className="stack">
              <h2 id="live-games">In progress</h2>
              <ul className="list">
                {live.map((g) => (
                  <GameRow key={g.id} game={g} />
                ))}
              </ul>
            </section>
          )}
          <section aria-labelledby="done-games" className="stack">
            <h2 id="done-games">Finished</h2>
            {done.length === 0 ? (
              <p className="muted">No finished games yet.</p>
            ) : (
              <ul className="list">
                {done.map((g) => (
                  <GameRow key={g.id} game={g} />
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
