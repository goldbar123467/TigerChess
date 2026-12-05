// Home: three big choices, who's playing, and recent games.
// SPDX-License-Identifier: GPL-3.0-or-later
import { Bot, ChevronRight, Trophy, Users } from 'lucide-react';
import { GameRow } from '../components/games';
import { Avatar, BrandMark } from '../components/icons';
import { PlayerPickerButton } from '../components/players';
import { useCurrentPlayer, useLive, useServices } from '../context';
import { href } from '../router';

export function Home() {
  const s = useServices();
  const current = useCurrentPlayer();
  const { data: games } = useLive(() => s.games.list(), s.games.subscribe, []);
  const recent = (games ?? []).filter((g) => g.termination !== 'aborted').slice(0, 5);

  return (
    <div className="home">
      <section aria-labelledby="home-title">
        <div className="hero">
          <BrandMark size="lg" label="Indiana Math and Science Academy West" />
          <div>
            <p className="eyebrow">IMSA West · Chess club</p>
            <h1 id="home-title" className="display">
              Ready for a game{current ? `, ${current.profile.name}` : ''}?
            </h1>
          </div>
        </div>
        <div className="choices">
          <a className="choice choice-primary" href={href('/play/computer')}>
            <span className="choice-icon">
              <Bot aria-hidden="true" />
            </span>
            <span>
              <span className="choice-title" style={{ display: 'block' }}>
                Play the Computer
              </span>
              <span className="choice-help" style={{ display: 'block' }}>
                Eight levels, from Wanderer to King. Take backs and hints are on.
              </span>
            </span>
            <ChevronRight className="choice-arrow" aria-hidden="true" />
          </a>
          <a className="choice" href={href('/play/friend')}>
            <span className="choice-icon">
              <Users aria-hidden="true" />
            </span>
            <span>
              <span className="choice-title" style={{ display: 'block' }}>
                Play a Friend
              </span>
              <span className="choice-help muted" style={{ display: 'block' }}>
                Share this computer, or play from two tabs.
              </span>
            </span>
            <ChevronRight className="choice-arrow" aria-hidden="true" />
          </a>
          <a className="choice" href={href('/tournaments')}>
            <span className="choice-icon">
              <Trophy aria-hidden="true" />
            </span>
            <span>
              <span className="choice-title" style={{ display: 'block' }}>
                Tournaments
              </span>
              <span className="choice-help muted" style={{ display: 'block' }}>
                Double elimination brackets for the club, 3 to 64 players.
              </span>
            </span>
            <ChevronRight className="choice-arrow" aria-hidden="true" />
          </a>
        </div>
      </section>

      <aside className="stack-lg" aria-label="You and your games">
        <section className="panel" aria-labelledby="who-title">
          <h2 id="who-title">Who's playing?</h2>
          {current ? (
            <div className="row" style={{ marginTop: 12 }}>
              <Avatar icon={current.profile.icon} size="lg" />
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 800, fontSize: '1.25rem' }}>{current.profile.name}</div>
                <div className="small muted">
                  Rating <span className="mono">{current.rating}</span> · {current.games} rated{' '}
                  {current.games === 1 ? 'game' : 'games'}
                </div>
              </div>
              <PlayerPickerButton label="Not you?" />
            </div>
          ) : (
            <div className="stack" style={{ marginTop: 12 }}>
              <p className="muted">Pick your name before you play, so your games and rating are yours.</p>
              <PlayerPickerButton label="Pick your name" />
            </div>
          )}
        </section>

        <section aria-labelledby="recent-title">
          <div className="row" style={{ marginBottom: 8 }}>
            <h2 id="recent-title">Recent games</h2>
            <span className="spacer" />
            <a className="tap-link" href={href('/games')}>
              All games
            </a>
          </div>
          {recent.length === 0 ? (
            <p className="muted">No games yet. Your games show up here.</p>
          ) : (
            <ul className="list">
              {recent.map((g) => (
                <GameRow key={g.id} game={g} />
              ))}
            </ul>
          )}
        </section>
      </aside>
    </div>
  );
}
