// The tournament list.
// SPDX-License-Identifier: GPL-3.0-or-later
import { ChevronRight, Plus, Trophy } from 'lucide-react';
import { DRAW_RULES } from '../../domain/tournament/types';
import { timeControlLabel } from '../../domain/game/types';
import { shortDate } from '../components/games';
import { SampleTag } from '../components/kit';
import { useLive, useServices } from '../context';
import { href } from '../router';

const STATUS_WORDS = { 'not-started': 'Not started', 'in-progress': 'In progress', finished: 'Finished' } as const;

export function Tournaments() {
  const s = useServices();
  const { data: views } = useLive(
    async () => {
      const list = await s.tournaments.list();
      const loaded = await Promise.all(list.map((t) => s.tournaments.load(t.id)));
      return loaded.filter((v) => v !== undefined).sort((a, b) => b.tournament.createdAt - a.tournament.createdAt);
    },
    s.tournaments.subscribe,
    [],
  );

  return (
    <div className="stack-lg" style={{ maxWidth: 960 }}>
      <div className="page-head">
        <div>
          <h1>Tournaments</h1>
          <p className="muted">Double elimination: you are out after your second loss.</p>
        </div>
        <a className="btn btn-primary btn-lg" href={href('/tournaments/new')}>
          <Plus size={22} aria-hidden="true" />
          New tournament
        </a>
      </div>
      {views === undefined ? (
        <p className="muted">Loading…</p>
      ) : views.length === 0 ? (
        <div className="panel stack">
          <h2>No tournaments yet</h2>
          <p>Make one in four short steps: pick the players, the seeding, and the match rules.</p>
        </div>
      ) : (
        <ul className="list">
          {views.map((v) => {
            const t = v.tournament;
            const done = v.matches.filter((m) => m.status === 'completed').length;
            const total = v.matches.filter((m) => m.status !== 'bye' && m.status !== 'not-needed').length;
            return (
              <li key={t.id}>
                <a className="list-row" href={href(`/tournaments/${t.id}`)}>
                  <Trophy size={28} aria-hidden="true" />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span className="row" style={{ gap: 8 }}>
                      <strong style={{ fontSize: '1.125rem' }}>{t.name}</strong>
                      {t.sample && <SampleTag />}
                    </span>
                    <span className="small muted" style={{ display: 'block' }}>
                      {t.entrants.length} players · best of {t.settings.bestOf} ·{' '}
                      {DRAW_RULES.find((d) => d.id === t.settings.drawRule)?.label ?? ''} · {timeControlLabel(t.settings.timeControl)}{' '}
                      · {shortDate(t.createdAt)}
                    </span>
                    {v.champion && (
                      <span className="small" style={{ display: 'block', fontWeight: 700 }}>
                        Champion: {v.champion.name}
                      </span>
                    )}
                  </span>
                  <span className="stack" style={{ textAlign: 'right' }}>
                    <span className={v.status === 'finished' ? 'tag ok' : v.status === 'in-progress' ? 'tag warn' : 'tag'}>
                      {STATUS_WORDS[v.status]}
                    </span>
                    <span className="small muted mono" style={{ display: 'block', marginTop: 4 }}>
                      {done}/{total} matches
                    </span>
                  </span>
                  <ChevronRight size={20} aria-hidden="true" />
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
