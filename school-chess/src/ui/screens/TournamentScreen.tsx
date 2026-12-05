// One tournament: Matches (cards), Bracket (zoom and pan), Results (placements and history).
// SPDX-License-Identifier: GPL-3.0-or-later
import { Download, Eye, Monitor, Pencil, Play, Printer, Trash2, Trophy, Undo2, UserMinus } from 'lucide-react';
import { Tabs } from 'radix-ui';
import { useState } from 'react';
import type { MatchView, TournamentView } from '../../application/services';
import { timeControlLabel } from '../../domain/game/types';
import type { Id } from '../../domain/shared';
import { DRAW_RULES, type Entrant, type GameScore, type TournamentEvent } from '../../domain/tournament/types';
import { Bracket } from '../bracket/Bracket';
import { Avatar } from '../components/icons';
import { Choice, Confirm, Dialog, ErrorText, SampleTag } from '../components/kit';
import { useLive, useServices } from '../context';
import { href, navigate } from '../router';

const STATUS_WORDS = { 'not-started': 'Not started', 'in-progress': 'In progress', finished: 'Finished' } as const;
type Tab = 'matches' | 'bracket' | 'results';

type Ask =
  | { kind: 'result'; match: MatchView }
  | { kind: 'no-show'; match: MatchView }
  | { kind: 'match'; match: MatchView }
  | { kind: 'undo'; event: TournamentEvent }
  | { kind: 'change'; event: Extract<TournamentEvent, { kind: 'game' }> }
  | { kind: 'withdraw' }
  | { kind: 'delete' }
  | null;

export function TournamentScreen({ id, tab }: { id: string; tab?: string }) {
  const s = useServices();
  const { data: view, reload } = useLive(() => s.tournaments.load(id).then((v) => v ?? null), s.tournaments.subscribe, [id]);
  const [ask, setAsk] = useState<Ask>(null);
  const [error, setError] = useState<string | null>(null);
  const current: Tab = tab === 'bracket' || tab === 'results' ? tab : 'matches';

  if (view === undefined) return <p className="muted">Loading…</p>;
  if (view === null)
    return (
      <div className="stack">
        <h1>That tournament is not on this computer</h1>
        <p>
          <a href={href('/tournaments')}>See all tournaments</a>
        </p>
      </div>
    );

  const t = view.tournament;
  const nameOf = (pid: Id) => t.entrants.find((e) => e.profileId === pid)?.name ?? 'A deleted player';
  const run = async (p: Promise<{ ok: boolean; error?: string } | { ok: true; value: unknown }>) => {
    const r = (await p) as { ok: boolean; error?: string };
    setError(r.ok ? null : (r.error ?? 'That did not work.'));
    reload();
    return r.ok;
  };
  const actions: MatchActions = {
    play: async (m) => {
      const r = await s.tournaments.startMatchGame(t.id, m.key);
      if (!r.ok) return setError(r.error);
      navigate(`/game/${r.value.id}`);
    },
    enter: (m) => setAsk({ kind: 'result', match: m }),
    noShow: (m) => setAsk({ kind: 'no-show', match: m }),
    undoLast: (m) => {
      const last = [...m.events].reverse().find((e) => e.kind !== 'withdraw');
      if (last) setAsk({ kind: 'undo', event: last });
    },
  };

  const exportJson = () => {
    const url = URL.createObjectURL(new Blob([s.tournaments.exportJson(view)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${t.name.replace(/[^\w-]+/g, '_')}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const ready = view.matches.filter((m) => m.status === 'ready' || m.status === 'playing');
  const waiting = view.matches.filter((m) => m.status === 'waiting');
  const finished = view.matches.filter((m) => m.status === 'completed').reverse();
  const active = t.entrants.filter((e) => !view.withdrawn.has(e.profileId));

  return (
    <div className="stack-lg">
      <div className="page-head">
        <div>
          <p className="small muted">
            <a href={href('/tournaments')}>Tournaments</a> / {t.name}
          </p>
          <h1 className="row" style={{ gap: 12 }}>
            {t.name}
            <span className={view.status === 'finished' ? 'tag ok' : view.status === 'in-progress' ? 'tag warn' : 'tag'}>
              {STATUS_WORDS[view.status]}
            </span>
            {t.sample && <SampleTag />}
          </h1>
          <p className="muted">
            {t.entrants.length} players · {t.settings.bestOf === 1 ? 'one game per match' : `best of ${t.settings.bestOf}`} · ties:{' '}
            {DRAW_RULES.find((d) => d.id === t.settings.drawRule)?.label.toLowerCase()} · {timeControlLabel(t.settings.timeControl)}
            {t.settings.grandFinalReset ? ' · grand final reset' : ''}
          </p>
        </div>
        <div className="row no-print">
          <a className="btn" href={href(`/tournaments/${t.id}/projector`)}>
            <Monitor size={20} aria-hidden="true" />
            Projector
          </a>
          <button type="button" className="btn btn-quiet" onClick={() => setAsk({ kind: 'delete' })}>
            <Trash2 size={20} aria-hidden="true" />
            Delete
          </button>
        </div>
      </div>

      {view.champion && (
        <div className="champion" role="status">
          <Trophy size={40} aria-hidden="true" />
          <Avatar icon={view.champion.icon} size="lg" />
          <div>
            <div className="small" style={{ opacity: 0.9 }}>
              Champion
            </div>
            <div className="big">{view.champion.name}</div>
          </div>
        </div>
      )}

      <ErrorText>{error}</ErrorText>
      {view.orphans.length > 0 && (
        <div className="notice info stack" role="status">
          <p>
            <strong>
              {view.orphans.length === 1 ? 'One result no longer fits' : `${view.orphans.length} results no longer fit`} the
              bracket,
            </strong>{' '}
            usually because an earlier result was changed. They are not counted. Remove them, or put the earlier result back.
          </p>
          <ul className="list">
            {view.orphans.map((e) => (
              <li key={e.id} className="row">
                <span style={{ flex: 1 }}>{describeEvent(e, nameOf, view)}</span>
                <button type="button" className="btn btn-sm" onClick={() => void run(s.tournaments.undo(t.id, e.id))}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Tabs.Root value={current} onValueChange={(v) => navigate(`/tournaments/${t.id}${v === 'matches' ? '' : `/${v}`}`, true)}>
        <Tabs.List className="tabs-list no-print" aria-label="Tournament views">
          <Tabs.Trigger value="matches">Matches{ready.length ? ` (${ready.length} ready)` : ''}</Tabs.Trigger>
          <Tabs.Trigger value="bracket">Bracket</Tabs.Trigger>
          <Tabs.Trigger value="results">Results</Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="matches" className="stack-lg">
          <MatchSection title="Ready to play" empty={view.status === 'finished' ? 'Every match is played.' : 'No match is ready. Finish the ones being played.'} matches={ready} actions={actions} />
          {waiting.length > 0 && <MatchSection title="Waiting for earlier matches" matches={waiting} actions={actions} />}
          {finished.length > 0 && <MatchSection title="Played" matches={finished} actions={actions} />}
          {view.status !== 'finished' && active.length > 1 && (
            <div className="no-print">
              <button type="button" className="btn" onClick={() => setAsk({ kind: 'withdraw' })}>
                <UserMinus size={20} aria-hidden="true" />
                A player has to leave
              </button>
            </div>
          )}
        </Tabs.Content>

        <Tabs.Content value="bracket">
          {current === 'bracket' && (
            <Bracket
              drawing={view.drawing}
              label={`${t.name} bracket`}
              onMatchClick={(key) => {
                const m = view.matches.find((x) => x.key === key);
                if (m && m.status !== 'bye' && m.status !== 'not-needed') setAsk({ kind: 'match', match: m });
              }}
            />
          )}
        </Tabs.Content>

        <Tabs.Content value="results" className="stack-lg">
          <section className="stack" aria-labelledby="placements">
            <div className="row">
              <h2 id="placements">Final placements</h2>
              <span className="spacer" />
              <button type="button" className="btn no-print" onClick={() => window.print()} disabled={view.placements.length === 0}>
                <Printer size={20} aria-hidden="true" />
                Print
              </button>
              <button type="button" className="btn no-print" onClick={exportJson}>
                <Download size={20} aria-hidden="true" />
                Export JSON
              </button>
            </div>
            {view.placements.length === 0 ? (
              <p className="muted">Placements appear here when the grand final is played.</p>
            ) : (
              <table className="table placements">
                <thead>
                  <tr>
                    <th scope="col">Place</th>
                    <th scope="col">Player</th>
                    <th scope="col">Seed</th>
                  </tr>
                </thead>
                <tbody>
                  {view.placements.map((p) => (
                    <tr key={p.entrant.profileId}>
                      <td className="rank">{ordinal(p.rank)}</td>
                      <td>
                        <span className="row" style={{ gap: 10 }}>
                          <Avatar icon={p.entrant.icon} size="sm" />
                          <strong>{p.entrant.name}</strong>
                        </span>
                      </td>
                      <td className="mono">{p.entrant.seed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section className="stack" aria-labelledby="history">
            <h2 id="history">History</h2>
            <p className="small muted">
              Every result in the order it was entered. Undo or change any of them: the bracket is rebuilt from this list.
            </p>
            {t.events.length === 0 ? (
              <p className="muted">No results yet.</p>
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">#</th>
                    <th scope="col">What happened</th>
                    <th scope="col">Entered</th>
                    <th scope="col" className="no-print">
                      <span className="visually-hidden">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {t.events.map((e, i) => (
                    <tr key={e.id}>
                      <td className="mono">{i + 1}</td>
                      <td>{describeEvent(e, nameOf, view)}</td>
                      <td className="small muted">{e.kind === 'game' ? (e.source === 'site' ? 'Played here' : 'By hand') : 'By hand'}</td>
                      <td className="no-print">
                        <span className="row" style={{ gap: 4, justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                          {e.kind === 'game' && e.gameId && (
                            <a className="btn btn-quiet btn-sm icon-btn" href={href(`/review/${e.gameId}`)} aria-label={`Review game ${i + 1}`}>
                              <Eye size={18} aria-hidden="true" />
                            </a>
                          )}
                          {e.kind === 'game' && (
                            <button
                              type="button"
                              className="btn btn-quiet btn-sm icon-btn"
                              onClick={() => setAsk({ kind: 'change', event: e })}
                              aria-label={`Change result ${i + 1}`}
                            >
                              <Pencil size={18} aria-hidden="true" />
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-quiet btn-sm icon-btn"
                            onClick={() => setAsk({ kind: 'undo', event: e })}
                            aria-label={`Undo result ${i + 1}`}
                          >
                            <Undo2 size={18} aria-hidden="true" />
                          </button>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </Tabs.Content>
      </Tabs.Root>

      {/* ---- dialogs ---- */}
      {ask?.kind === 'match' && (
        <Dialog open onOpenChange={(o) => !o && setAsk(null)} title={ask.match.label}>
          <div style={{ marginTop: 16 }}>
            <MatchCard
              match={view.matches.find((m) => m.key === ask.match.key) ?? ask.match}
              actions={{
                ...actions,
                enter: (m) => setAsk({ kind: 'result', match: m }),
                noShow: (m) => setAsk({ kind: 'no-show', match: m }),
              }}
              bare
            />
          </div>
        </Dialog>
      )}
      {ask?.kind === 'result' && (
        <EnterResult
          match={ask.match}
          nameOf={nameOf}
          onClose={() => setAsk(null)}
          onSave={async (white, black, result) => {
            const ok = await run(s.tournaments.report(t.id, ask.match.key, { white, black, result, source: 'manual' }));
            if (ok) setAsk(null);
          }}
        />
      )}
      {ask?.kind === 'no-show' && ask.match.p1 && ask.match.p2 && (
        <Dialog
          open
          onOpenChange={(o) => !o && setAsk(null)}
          title="Who did not come?"
          description={<p>That player loses this match. In double elimination, a second loss puts them out.</p>}
          actions={
            <button type="button" className="btn" onClick={() => setAsk(null)}>
              Cancel
            </button>
          }
        >
          <div className="row" style={{ marginTop: 16 }}>
            {[ask.match.p1, ask.match.p2].map((p) => (
              <button
                key={p.profileId}
                type="button"
                className="btn btn-lg"
                onClick={async () => {
                  if (await run(s.tournaments.forfeit(t.id, ask.match.key, p.profileId))) setAsk(null);
                }}
              >
                <Avatar icon={p.icon} size="sm" />
                {p.name} did not come
              </button>
            ))}
          </div>
        </Dialog>
      )}
      {ask?.kind === 'withdraw' && (
        <WithdrawDialog
          players={active}
          onClose={() => setAsk(null)}
          onPick={async (pid) => {
            if (await run(s.tournaments.withdraw(t.id, pid))) setAsk(null);
          }}
        />
      )}
      {ask?.kind === 'change' && (
        <EnterResult
          title="Change this result"
          white={ask.event.white}
          black={ask.event.black}
          initial={ask.event.result}
          nameOf={nameOf}
          onClose={() => setAsk(null)}
          onSave={async (_w, _b, result) => {
            if (await run(s.tournaments.override(t.id, ask.event.id, result))) setAsk(null);
          }}
        />
      )}
      <Confirm
        open={ask?.kind === 'undo'}
        onOpenChange={(o) => !o && setAsk(null)}
        title="Undo this result?"
        body={
          <p>
            {ask?.kind === 'undo' ? describeEvent(ask.event, nameOf, view) : ''}. The bracket is rebuilt without it. Later results
            that depended on it are kept but not counted until they fit again.
          </p>
        }
        confirmLabel="Undo result"
        destructive
        onConfirm={() => {
          if (ask?.kind === 'undo') void run(s.tournaments.undo(t.id, ask.event.id));
        }}
      />
      <Confirm
        open={ask?.kind === 'delete'}
        onOpenChange={(o) => !o && setAsk(null)}
        title={`Delete ${t.name}?`}
        body={<p>The bracket and its history are deleted. Games played in it stay in the game list.</p>}
        confirmLabel="Delete tournament"
        destructive
        onConfirm={() => {
          void s.tournaments.remove(t.id).then(() => navigate('/tournaments'));
        }}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------

interface MatchActions {
  play: (m: MatchView) => void;
  enter: (m: MatchView) => void;
  noShow: (m: MatchView) => void;
  undoLast: (m: MatchView) => void;
}

function MatchSection(props: { title: string; matches: readonly MatchView[]; actions: MatchActions; empty?: string }) {
  const id = `ms-${props.title.replace(/\W+/g, '-').toLowerCase()}`;
  return (
    <section aria-labelledby={id} className="stack">
      <h2 id={id}>{props.title}</h2>
      {props.matches.length === 0 ? (
        <p className="muted">{props.empty}</p>
      ) : (
        <div className="match-grid">
          {props.matches.map((m) => (
            <MatchCard key={m.key} match={m} actions={props.actions} />
          ))}
        </div>
      )}
    </section>
  );
}

function Side({ entrant, slot, score, won, withdrawn }: { entrant?: Entrant | undefined; slot: MatchView['slot1']; score?: number | undefined; won: boolean; withdrawn?: boolean }) {
  return (
    <div className={`match-side${won ? ' won' : ''}`}>
      <span className="seed">{entrant ? entrant.seed : ''}</span>
      {entrant ? <Avatar icon={entrant.icon} size="sm" /> : <span className="avatar sm" aria-hidden="true" />}
      <span className={`nm${entrant ? '' : ' muted'}`}>
        {entrant ? entrant.name : slot === 'bye' ? 'Bye' : 'To be decided'}
        {withdrawn ? ' (left)' : ''}
      </span>
      {score !== undefined && <span className="score">{score}</span>}
    </div>
  );
}

function MatchCard({ match: m, actions, bare }: { match: MatchView; actions: MatchActions; bare?: boolean }) {
  const live = m.status === 'ready' || m.status === 'playing';
  const siteGames = m.events.filter((e): e is Extract<TournamentEvent, { kind: 'game' }> => e.kind === 'game' && Boolean(e.gameId));
  const next = m.next;
  const whiteName = next ? (next.white === m.p1?.profileId ? m.p1?.name : m.p2?.name) : undefined;
  const blackName = next ? (next.black === m.p1?.profileId ? m.p1?.name : m.p2?.name) : undefined;
  const statusWord = { ready: 'Ready', playing: 'Being played', waiting: 'Waiting', completed: 'Played', bye: 'Bye', 'not-needed': 'Not needed' }[m.status];
  return (
    <article className={`match-card ${m.status}`} style={bare ? { border: 0, padding: 0 } : undefined} aria-label={m.label}>
      <div className="label">
        <span>{m.label}</span>
        <span>{statusWord}</span>
      </div>
      <div className="vs">
        <Side entrant={m.p1} slot={m.slot1} score={m.score1} won={m.winner !== undefined && m.winner.profileId === m.p1?.profileId} />
        <Side entrant={m.p2} slot={m.slot2} score={m.score2} won={m.winner !== undefined && m.winner.profileId === m.p2?.profileId} />
      </div>
      {live && next && (
        <p className="small">
          Game {next.gameNo}: <span className="color-pill">White</span> {whiteName} · <span className="color-pill black">Black</span>{' '}
          {blackName}
          {next.armageddon ? '. Armageddon: a draw counts as a win for Black.' : next.phase === 'replay' ? '. Tie-break game.' : ''}
        </p>
      )}
      {m.status === 'completed' && m.forfeit && <p className="small muted">Decided by a no-show.</p>}
      {(live || siteGames.length > 0 || m.status === 'completed') && (
        <div className="actions no-print">
          {live && (
            <>
              <button type="button" className="btn btn-primary" onClick={() => actions.play(m)}>
                <Play size={18} aria-hidden="true" />
                {m.status === 'playing' ? 'Continue game' : 'Play on site'}
              </button>
              <button type="button" className="btn" onClick={() => actions.enter(m)}>
                Enter result
              </button>
              <button type="button" className="btn btn-quiet" onClick={() => actions.noShow(m)}>
                No-show
              </button>
            </>
          )}
          {siteGames.map((g, i) => (
            <a key={g.id} className="btn btn-quiet" href={href(`/review/${g.gameId}`)}>
              <Eye size={18} aria-hidden="true" />
              Review game{siteGames.length > 1 ? ` ${i + 1}` : ''}
            </a>
          ))}
          {m.events.some((e) => e.kind !== 'withdraw') && (
            <button type="button" className="btn btn-quiet" onClick={() => actions.undoLast(m)}>
              <Undo2 size={18} aria-hidden="true" />
              Undo
            </button>
          )}
        </div>
      )}
    </article>
  );
}

function EnterResult(props: {
  match?: MatchView;
  white?: Id;
  black?: Id;
  initial?: GameScore;
  title?: string;
  nameOf: (id: Id) => string;
  onClose: () => void;
  onSave: (white: Id, black: Id, result: GameScore) => Promise<void>;
}) {
  const next = props.match?.next;
  const white = props.white ?? next?.white;
  const black = props.black ?? next?.black;
  const [result, setResult] = useState<GameScore | null>(props.initial ?? null);
  if (!white || !black) return null;
  const options: { value: GameScore; label: string }[] = [
    { value: '1-0', label: `${props.nameOf(white)} won` },
    { value: '1/2-1/2', label: 'Draw' },
    { value: '0-1', label: `${props.nameOf(black)} won` },
  ];
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && props.onClose()}
      title={props.title ?? `Enter result: ${props.match?.label ?? ''}`}
      description={
        <p>
          {next ? `Game ${next.gameNo}. ` : ''}
          <span className="color-pill">White</span> {props.nameOf(white)} · <span className="color-pill black">Black</span>{' '}
          {props.nameOf(black)}
          {next?.armageddon ? '. Armageddon: a draw counts as a win for Black.' : '.'}
        </p>
      }
      actions={
        <>
          <button type="button" className="btn" onClick={props.onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" disabled={!result} onClick={() => result && void props.onSave(white, black, result)}>
            Save result
          </button>
        </>
      }
    >
      <div style={{ marginTop: 16 }}>
        <Choice<GameScore | ''>
          legend="Result"
          hideLegend
          cards
          value={result ?? ''}
          onChange={(v) => setResult(v === '' ? null : v)}
          options={options}
        />
      </div>
    </Dialog>
  );
}

function WithdrawDialog({ players, onClose, onPick }: { players: readonly Entrant[]; onClose: () => void; onPick: (id: Id) => void }) {
  const [picked, setPicked] = useState<Entrant | null>(null);
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Who has to leave?"
      description={<p>They lose their current match and any later ones. Undo it in History if it was a mistake.</p>}
      actions={
        <>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-danger solid" disabled={!picked} onClick={() => picked && onPick(picked.profileId)}>
            {picked ? `${picked.name} leaves` : 'Pick a player'}
          </button>
        </>
      }
    >
      <ul className="list" style={{ marginTop: 16, maxHeight: '40vh', overflow: 'auto' }}>
        {players.map((p) => (
          <li key={p.profileId}>
            <button type="button" className="list-row" aria-pressed={picked?.profileId === p.profileId} onClick={() => setPicked(p)}>
              <span className="seed">{p.seed}</span>
              <Avatar icon={p.icon} size="sm" />
              <span style={{ flex: 1 }}>{p.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}

function describeEvent(e: TournamentEvent, nameOf: (id: Id) => string, view: TournamentView): string {
  const where = (key: string) => view.matches.find((m) => m.key === key)?.label ?? key;
  if (e.kind === 'withdraw') return `${nameOf(e.profileId)} left the tournament`;
  if (e.kind === 'forfeit') return `${where(e.matchKey)}: ${nameOf(e.loser)} did not come`;
  const w = nameOf(e.white);
  const b = nameOf(e.black);
  const what = e.result === '1-0' ? `${w} (White) beat ${b}` : e.result === '0-1' ? `${b} (Black) beat ${w}` : `${w} and ${b} drew`;
  return `${where(e.matchKey)}: ${what}`;
}

function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}
