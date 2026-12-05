// New tournament, in four steps: players, seeding, match rules, check & create.
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, GripVertical, Shuffle, Trophy } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import type { PlayerSummary } from '../../application/services';
import { TIME_CONTROLS, timeControlLabel } from '../../domain/game/types';
import { bracketSize, checkEntrantCount, orderSeeds, seedsWithByes } from '../../domain/tournament/seeding';
import { type BestOf, DRAW_RULES, type DrawRule, MAX_ENTRANTS, type SeedingMethod } from '../../domain/tournament/types';
import { Avatar } from '../components/icons';
import { Choice, ErrorText, Switch } from '../components/kit';
import { AddPlayerForm } from '../components/players';
import { usePlayers, useServices } from '../context';
import { href, navigate } from '../router';

const STEPS = ['Name & players', 'Seeding', 'Match rules', 'Check & create'] as const;

const newSeed = () => Math.floor(Math.random() * 2 ** 31);

export function TournamentWizard() {
  const s = useServices();
  const players = usePlayers();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [seeding, setSeeding] = useState<SeedingMethod>('rating');
  const [randomSeed, setRandomSeed] = useState(newSeed);
  const [manual, setManual] = useState<string[]>([]);
  const [bestOf, setBestOf] = useState<BestOf>(1);
  const [drawRule, setDrawRule] = useState<DrawRule>('replay-then-armageddon');
  const [clock, setClock] = useState('10+5');
  const [reset, setReset] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);

  const byId = useMemo(() => new Map((players ?? []).map((p) => [p.profile.id, p])), [players]);
  const chosen = picked.map((id) => byId.get(id)).filter((p): p is PlayerSummary => p !== undefined);

  const ratingOrder = () =>
    orderSeeds(
      chosen.map((p) => ({ profileId: p.profile.id, name: p.profile.name, rating: p.rating })),
      'rating',
      0,
    ).map((c) => c.profileId);

  const seeds: PlayerSummary[] = useMemo(() => {
    if (seeding === 'manual') return manual.map((id) => byId.get(id)).filter((p): p is PlayerSummary => p !== undefined);
    return orderSeeds(
      chosen.map((p) => ({ profileId: p.profile.id, name: p.profile.name, rating: p.rating })),
      seeding,
      randomSeed,
    )
      .map((c) => byId.get(c.profileId))
      .filter((p): p is PlayerSummary => p !== undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seeding, manual, picked, randomSeed, byId]);

  const validate = (i: number): string | null => {
    if (i === 0) {
      if (!name.trim()) return 'Give the tournament a name.';
      if (name.trim().length > 40) return 'Use 40 letters or fewer for the name.';
      return checkEntrantCount(picked.length);
    }
    return null;
  };

  const next = () => {
    const problem = validate(step);
    setError(problem);
    if (problem) return;
    if (step === 0 && seeding === 'manual') {
      // Keep the manual order for players still picked; add new ones at the end.
      const kept = manual.filter((id) => picked.includes(id));
      setManual([...kept, ...ratingOrder().filter((id) => !kept.includes(id))]);
    }
    setStep((n) => Math.min(STEPS.length - 1, n + 1));
  };

  const create = async () => {
    setBusy(true);
    const r = await s.tournaments.create({
      name,
      profileIds: seeds.map((p) => p.profile.id),
      settings: {
        bestOf,
        drawRule,
        grandFinalReset: reset,
        seeding,
        randomSeed,
        timeControl: TIME_CONTROLS.find((t) => t.id === clock)?.tc ?? null,
      },
    });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    navigate(`/tournaments/${r.value.id}`);
  };

  const togglePick = (id: string) =>
    setPicked((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : cur.length >= MAX_ENTRANTS ? cur : [...cur, id]));

  const sorted = [...(players ?? [])].sort((a, b) => a.profile.name.localeCompare(b.profile.name));
  const byeSeeds = seedsWithByes(seeds.length);

  return (
    <div className="stack-lg" style={{ maxWidth: 960 }}>
      <div className="page-head">
        <div>
          <p className="small muted">
            <a href={href('/tournaments')}>Tournaments</a> / New
          </p>
          <h1>New tournament</h1>
        </div>
      </div>

      <ol className="wizard-steps" aria-label="Steps">
        {STEPS.map((label, i) => (
          <li key={label} aria-current={i === step ? 'step' : undefined}>
            <span className="num">{i < step ? <Check size={16} aria-label="done" /> : `${i + 1}.`}</span>
            {label}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <section className="stack-lg" aria-label={STEPS[0]}>
          <div className="field" style={{ maxWidth: 480 }}>
            <label htmlFor="t-name" className="field-label">
              Tournament name
            </label>
            <input
              id="t-name"
              className="input"
              value={name}
              maxLength={45}
              onChange={(e) => setName(e.target.value)}
              placeholder="Friday Club Cup"
              autoComplete="off"
            />
          </div>
          <div className="stack">
            <div className="row">
              <h2>Players</h2>
              <span className="tag" aria-live="polite">
                {picked.length} picked
              </span>
              <span className="spacer" />
              <button type="button" className="btn btn-sm" onClick={() => setPicked(sorted.slice(0, MAX_ENTRANTS).map((p) => p.profile.id))}>
                Pick everyone
              </button>
              <button type="button" className="btn btn-sm btn-quiet" onClick={() => setPicked([])} disabled={picked.length === 0}>
                Clear
              </button>
            </div>
            <p className="field-help">Pick 3 to 64 players. Byes fill the bracket up to 4, 8, 16, 32 or 64.</p>
            {players === undefined ? (
              <p className="muted">Loading…</p>
            ) : (
              <div className="pick-grid" role="group" aria-label="Players to include">
                {sorted.map((p) => (
                  <label key={p.profile.id} className="pick">
                    <input type="checkbox" checked={picked.includes(p.profile.id)} onChange={() => togglePick(p.profile.id)} />
                    <Avatar icon={p.profile.icon} size="sm" />
                    <span style={{ flex: 1, fontWeight: 700 }}>{p.profile.name}</span>
                    <span className="mono small muted">{p.rating}</span>
                  </label>
                ))}
              </div>
            )}
            {adding ? (
              <div className="panel" style={{ maxWidth: 560 }}>
                <AddPlayerForm
                  submitLabel="Add and pick"
                  onDone={(id) => {
                    setPicked((cur) => [...cur, id]);
                    setAdding(false);
                  }}
                />
              </div>
            ) : (
              <div>
                <button type="button" className="btn" onClick={() => setAdding(true)}>
                  Add a new player
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {step === 1 && (
        <section className="stack-lg" aria-label={STEPS[1]}>
          <Choice
            legend="How to seed"
            value={seeding}
            onChange={(v) => {
              if (v === 'manual') setManual(seeds.map((p) => p.profile.id));
              setSeeding(v);
            }}
            help="Seed 1 is the strongest. Top seeds get the byes and meet the lowest seeds first."
            options={[
              { value: 'rating', label: 'By rating', sub: 'Highest rating is seed 1' },
              { value: 'random', label: 'Random', sub: 'A fair draw' },
              { value: 'manual', label: 'My order', sub: 'Drag to arrange' },
            ]}
          />
          {seeding === 'random' && (
            <div>
              <button type="button" className="btn" onClick={() => setRandomSeed(newSeed())}>
                <Shuffle size={20} aria-hidden="true" />
                Draw again
              </button>
            </div>
          )}
          <SeedList
            seeds={seeds}
            byeSeeds={byeSeeds}
            sortable={seeding === 'manual'}
            onReorder={(ids) => setManual(ids)}
          />
        </section>
      )}

      {step === 2 && (
        <section className="stack-lg" aria-label={STEPS[2]}>
          <Choice
            legend="Each match is"
            value={String(bestOf)}
            onChange={(v) => setBestOf(Number(v) as BestOf)}
            help="Colors alternate. The higher seed has White in game 1."
            options={[
              { value: '1', label: 'One game' },
              { value: '3', label: 'Best of 3', sub: 'First to 2 points' },
              { value: '5', label: 'Best of 5', sub: 'First to 3 points' },
            ]}
          />
          <Choice
            legend="If the match is tied"
            value={drawRule}
            onChange={setDrawRule}
            cards
            options={DRAW_RULES.map((d) => ({ value: d.id, label: d.label, sub: d.help }))}
          />
          <Choice
            legend="Clock"
            value={clock}
            onChange={setClock}
            help="Used when a match is played on this site."
            options={TIME_CONTROLS.map((t) => ({ value: t.id, label: t.label }))}
          />
          <Switch
            label="Grand final reset"
            checked={reset}
            onChange={setReset}
            help="If the player from the losers bracket wins the grand final, both have one loss, so they play once more."
          />
        </section>
      )}

      {step === 3 && (
        <section className="stack-lg" aria-label={STEPS[3]}>
          <div className="panel stack">
            <h2 className="row">
              <Trophy size={24} aria-hidden="true" />
              {name.trim()}
            </h2>
            <table className="table" style={{ maxWidth: 640 }}>
              <tbody>
                <tr>
                  <th scope="row">Players</th>
                  <td>
                    {seeds.length} in a bracket of {bracketSize(seeds.length)}
                  </td>
                </tr>
                <tr>
                  <th scope="row">Seeding</th>
                  <td>{seeding === 'rating' ? 'By rating' : seeding === 'random' ? 'Random draw' : 'Your order'}</td>
                </tr>
                <tr>
                  <th scope="row">Matches</th>
                  <td>{bestOf === 1 ? 'One game' : `Best of ${bestOf}`}</td>
                </tr>
                <tr>
                  <th scope="row">Ties</th>
                  <td>{DRAW_RULES.find((d) => d.id === drawRule)?.label}</td>
                </tr>
                <tr>
                  <th scope="row">Clock</th>
                  <td>{timeControlLabel(TIME_CONTROLS.find((t) => t.id === clock)?.tc ?? null)}</td>
                </tr>
                <tr>
                  <th scope="row">Grand final reset</th>
                  <td>{reset ? 'Yes' : 'No'}</td>
                </tr>
                <tr>
                  <th scope="row">Byes</th>
                  <td>
                    {byeSeeds.length === 0
                      ? 'None: the bracket is full.'
                      : `${byeSeeds.map((n) => seeds[n - 1]?.profile.name ?? `Seed ${n}`).join(', ')} ${
                          byeSeeds.length === 1 ? 'skips' : 'skip'
                        } round 1.`}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <SeedList seeds={seeds} byeSeeds={byeSeeds} sortable={false} onReorder={() => undefined} compact />
        </section>
      )}

      <ErrorText>{error}</ErrorText>
      <div className="row">
        {step > 0 && (
          <button
            type="button"
            className="btn btn-lg"
            onClick={() => {
              setError(null);
              setStep((n) => n - 1);
            }}
          >
            <ArrowLeft size={20} aria-hidden="true" />
            Back
          </button>
        )}
        {step < STEPS.length - 1 ? (
          <button type="button" className="btn btn-primary btn-lg" onClick={next}>
            Next: {STEPS[step + 1]}
            <ArrowRight size={20} aria-hidden="true" />
          </button>
        ) : (
          <button type="button" className="btn btn-primary btn-lg" onClick={() => void create()} disabled={busy}>
            <Trophy size={20} aria-hidden="true" />
            Create tournament
          </button>
        )}
      </div>
    </div>
  );
}

function SeedList(props: {
  seeds: readonly PlayerSummary[];
  byeSeeds: readonly number[];
  sortable: boolean;
  onReorder: (ids: string[]) => void;
  compact?: boolean;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = props.seeds.map((p) => p.profile.id);
  const move = (from: number, to: number) => {
    if (to < 0 || to >= ids.length) return;
    props.onReorder(arrayMove(ids, from, to));
  };
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    move(ids.indexOf(String(e.active.id)), ids.indexOf(String(e.over.id)));
  };
  const list = (
    <ol className="seed-list" aria-label="Seeds">
      {props.seeds.map((p, i) => (
        <SeedRow
          key={p.profile.id}
          player={p}
          seed={i + 1}
          bye={props.byeSeeds.includes(i + 1)}
          sortable={props.sortable}
          onUp={i > 0 ? () => move(i, i - 1) : undefined}
          onDown={i < ids.length - 1 ? () => move(i, i + 1) : undefined}
        />
      ))}
    </ol>
  );
  if (!props.sortable) return list;
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {list}
      </SortableContext>
    </DndContext>
  );
}

function SeedRow(props: {
  player: PlayerSummary;
  seed: number;
  bye: boolean;
  sortable: boolean;
  onUp: (() => void) | undefined;
  onDown: (() => void) | undefined;
}) {
  const p = props.player;
  const content = (
    <>
      <span className="seed" aria-label={`Seed ${props.seed}`}>
        {props.seed}
      </span>
      <Avatar icon={p.profile.icon} size="sm" />
      <span style={{ flex: 1, fontWeight: 700 }}>{p.profile.name}</span>
      {props.bye && <span className="tag">Bye in round 1</span>}
      <span className="mono small muted">{p.rating}</span>
    </>
  );
  if (!props.sortable) return <li className="seed-item">{content}</li>;
  return <SortableSeedRow {...props}>{content}</SortableSeedRow>;
}

function SortableSeedRow(props: {
  player: PlayerSummary;
  seed: number;
  onUp: (() => void) | undefined;
  onDown: (() => void) | undefined;
  children: ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: props.player.profile.id });
  const name = props.player.profile.name;
  return (
    <li
      ref={setNodeRef}
      className={`seed-item${isDragging ? ' dragging' : ''}`}
      style={{ transform: CSS.Transform.toString(transform), transition, position: 'relative', zIndex: isDragging ? 2 : undefined }}
    >
      <button type="button" className="grip" {...attributes} {...listeners} aria-label={`Move ${name}, seed ${props.seed}. Press space, then the arrow keys.`}>
        <GripVertical size={20} aria-hidden="true" />
      </button>
      {props.children}
      <button type="button" className="btn btn-quiet btn-sm icon-btn" onClick={props.onUp} disabled={!props.onUp} aria-label={`Move ${name} up`}>
        <ArrowUp size={18} aria-hidden="true" />
      </button>
      <button type="button" className="btn btn-quiet btn-sm icon-btn" onClick={props.onDown} disabled={!props.onDown} aria-label={`Move ${name} down`}>
        <ArrowDown size={18} aria-hidden="true" />
      </button>
    </li>
  );
}
