// Projector mode: the whole bracket in big type, who plays next, and the champion.
// It updates by itself when results are entered in another tab. Esc leaves.
// SPDX-License-Identifier: GPL-3.0-or-later
import { Trophy, X } from 'lucide-react';
import { useEffect } from 'react';
import { BrandMark } from '../components/icons';
import { useLive, useServices } from '../context';
import { Bracket } from '../bracket/Bracket';
import { href, navigate } from '../router';

export function Projector({ id }: { id: string }) {
  const s = useServices();
  const { data: view } = useLive(() => s.tournaments.load(id).then((v) => v ?? null), s.tournaments.subscribe, [id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') navigate(`/tournaments/${id}/bracket`);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [id]);

  if (view === undefined) return <div className="projector" />;
  if (view === null) {
    return (
      <div className="projector">
        <p style={{ padding: 32 }}>
          That tournament is not on this computer. <a href={href('/tournaments')}>Back to tournaments</a>
        </p>
      </div>
    );
  }

  const t = view.tournament;
  const next = view.matches.filter((m) => m.status === 'ready' || m.status === 'playing').slice(0, 4);
  const nameOf = (pid: string) => t.entrants.find((e) => e.profileId === pid)?.name ?? '';

  return (
    <div className="projector">
      <header className="projector-head">
        <BrandMark />
        <h1>{t.name}</h1>
        {view.champion && (
          <span className="row" style={{ fontSize: '1.75rem', fontWeight: 800 }}>
            <Trophy size={36} aria-hidden="true" style={{ color: 'var(--orange)' }} />
            Champion: {view.champion.name}
          </span>
        )}
        <span className="spacer" />
        <a className="btn on-ink" href={href(`/tournaments/${id}/bracket`)}>
          <X size={20} aria-hidden="true" />
          Leave (Esc)
        </a>
      </header>
      <div style={{ minHeight: 0, padding: 16 }}>
        <Bracket drawing={view.drawing} projector label={`${t.name} bracket`} />
      </div>
      <footer className="projector-next" aria-live="polite">
        {view.champion ? (
          <span className="nx">Congratulations, {view.champion.name}!</span>
        ) : next.length === 0 ? (
          <span className="nx">Waiting for results…</span>
        ) : (
          <>
            <strong style={{ color: 'var(--orange-ink)' }}>Next up</strong>
            {next.map((m) => (
              <span key={m.key}>
                <span className="small muted" style={{ display: 'block' }}>
                  {m.label}
                  {m.status === 'playing' ? ' · playing now' : ''}
                </span>
                <span className="nx">
                  {m.next ? `${nameOf(m.next.white)} vs ${nameOf(m.next.black)}` : `${m.p1?.name ?? ''} vs ${m.p2?.name ?? ''}`}
                </span>
              </span>
            ))}
          </>
        )}
      </footer>
    </div>
  );
}
