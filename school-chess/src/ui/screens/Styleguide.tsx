// The living style guide: tokens and components as they really render. See DESIGN.md.
// SPDX-License-Identifier: GPL-3.0-or-later
import { Flag, Play, Plus } from 'lucide-react';
import { type CSSProperties, useState } from 'react';
import type { Game } from '../../domain/game/types';
import { Board } from '../board/Board';
import { Caption, Clock, MoveList } from '../components/game-parts';
import { Avatar } from '../components/icons';
import { Choice, Confirm, ErrorText, SampleTag, Switch } from '../components/kit';
import { useSettings } from '../context';

const COLORS: { token: string; value: string; use: string; ratio: string }[] = [
  { token: '--ink', value: '#0E2A52', use: 'Text, header, frames, focus ring', ratio: '13.9:1' },
  { token: '--ink-muted', value: '#4A5B73', use: 'Secondary text', ratio: '6.7:1' },
  { token: '--blue', value: '#1F5FAE', use: 'Links, selected tabs', ratio: '6.2:1' },
  { token: '--blue-tint', value: '#D6E4F5', use: 'Selected rows', ratio: 'ink on it 11.1:1' },
  { token: '--orange', value: '#F28C28', use: 'One primary button per view; last move', ratio: 'navy on it 5.8:1' },
  { token: '--orange-ink', value: '#B54E00', use: 'Orange text on paper', ratio: '5.0:1' },
  { token: '--paper', value: '#FBFCFE', use: 'Page', ratio: '–' },
  { token: '--panel', value: '#EEF3FA', use: 'Panels, table heads', ratio: 'ink 12.8:1' },
  { token: '--rule', value: '#C9D5E6', use: 'Dividers (decorative)', ratio: '–' },
  { token: '--rule-strong', value: '#6B7F99', use: 'Control borders', ratio: '4.0:1' },
  { token: '--success', value: '#1E7A46', use: 'Won, finished', ratio: '5.2:1' },
  { token: '--danger', value: '#B3261E', use: 'Low time, destructive', ratio: '6.4:1' },
];

const TYPE: { name: string; size: string; sample: string; style: CSSProperties }[] = [
  { name: 'Display', size: '40/48 · 800', sample: 'Ready for a game?', style: { fontSize: 'var(--fs-display)', fontWeight: 800, lineHeight: 1.2 } },
  { name: 'H1', size: '30/38 · 700', sample: 'Fall Club Night', style: { fontSize: 'var(--fs-h1)', fontWeight: 700 } },
  { name: 'H2', size: '22/30 · 700', sample: 'Ready to play', style: { fontSize: 'var(--fs-h2)', fontWeight: 700 } },
  { name: 'Caption', size: '24/32 · 700', sample: 'White to move', style: { fontSize: 'var(--fs-caption)', fontWeight: 700 } },
  { name: 'Body', size: '17/26 · 400', sample: 'Pick your name before you play.', style: { fontSize: 'var(--fs-body)' } },
  { name: 'Small', size: '15/22 · 400', sample: 'Players are saved on this computer only.', style: { fontSize: 'var(--fs-small)' } },
  { name: 'Mono', size: '40/44 · 600', sample: '4:59', style: { fontFamily: 'var(--font-mono)', fontSize: 'var(--fs-clock)', fontWeight: 600 } },
];

const DEMO_GAME: Game = {
  schemaVersion: 1,
  id: 'styleguide',
  variant: 'standard',
  mode: 'local',
  initialFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  initialKey: 'start',
  white: { kind: 'guest', profileId: 'a', name: 'Ava', icon: 'cat' },
  black: { kind: 'guest', profileId: 'b', name: 'Ben', icon: 'rocket' },
  moves: [
    { uci: 'e2e4', san: 'e4', fenAfter: '', key: '', at: 0 },
    { uci: 'e7e5', san: 'e5', fenAfter: '', key: '', at: 0 },
    { uci: 'g1f3', san: 'Nf3', fenAfter: '', key: '', at: 0 },
  ],
  clock: null,
  status: 'playing',
  result: '*',
  createdAt: 0,
  rated: false,
  takebacks: 0,
  hints: 0,
};

export function Styleguide() {
  const [settings] = useSettings();
  const [choice, setChoice] = useState('b');
  const [on, setOn] = useState(true);
  const [confirm, setConfirm] = useState(false);
  const clock = { initialMs: 300000, incrementMs: 3000, whiteMs: 287000, blackMs: 9300, running: null, since: null } as const;

  return (
    <div className="stack-lg">
      <div className="page-head">
        <div>
          <h1>Style guide</h1>
          <p className="muted">"The puzzle-book diagram": navy ink, an orange highlighter, plain words. See DESIGN.md.</p>
        </div>
      </div>

      <section className="stack" aria-labelledby="sg-color">
        <h2 id="sg-color">Color</h2>
        <div className="swatches">
          {COLORS.map((c) => (
            <div key={c.token} className="swatch">
              <div className="chip" style={{ background: c.value }} />
              <div className="meta">
                <div className="mono" style={{ fontWeight: 700 }}>
                  {c.token}
                </div>
                <div className="mono">{c.value}</div>
                <div>{c.use}</div>
                <div className="muted">{c.ratio}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="stack" aria-labelledby="sg-type">
        <h2 id="sg-type">Type: Atkinson Hyperlegible Next and Mono</h2>
        <table className="table">
          <tbody>
            {TYPE.map((t) => (
              <tr key={t.name}>
                <th scope="row" style={{ width: 160 }}>
                  {t.name}
                  <div className="small muted mono">{t.size}</div>
                </th>
                <td style={t.style}>{t.sample}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="stack" aria-labelledby="sg-buttons">
        <h2 id="sg-buttons">Buttons</h2>
        <div className="row">
          <button type="button" className="btn btn-primary btn-lg">
            <Play size={22} aria-hidden="true" />
            Primary (one per view)
          </button>
          <button type="button" className="btn">
            <Plus size={20} aria-hidden="true" />
            Secondary
          </button>
          <button type="button" className="btn btn-quiet">
            Quiet
          </button>
          <button type="button" className="btn btn-danger" onClick={() => setConfirm(true)}>
            <Flag size={20} aria-hidden="true" />
            Destructive (asks first)
          </button>
          <button type="button" className="btn" disabled>
            Disabled
          </button>
        </div>
      </section>

      <section className="stack" aria-labelledby="sg-forms">
        <h2 id="sg-forms">Choices and switches</h2>
        <Choice
          legend="Segmented choice"
          value={choice}
          onChange={setChoice}
          options={[
            { value: 'a', label: 'White' },
            { value: 'b', label: 'Random', sub: 'A coin flip' },
            { value: 'c', label: 'Black' },
          ]}
        />
        <Switch label="A switch" checked={on} onChange={setOn} help="Says on or off in words, not only by color." />
        <div className="field" style={{ maxWidth: 360 }}>
          <label htmlFor="sg-input" className="field-label">
            Text field
          </label>
          <input id="sg-input" className="input" defaultValue="Ava" />
          <span className="field-help">Help text sits under the field.</span>
        </div>
        <ErrorText>Errors say what to do next.</ErrorText>
      </section>

      <section className="stack" aria-labelledby="sg-tags">
        <h2 id="sg-tags">Players, tags, notices</h2>
        <div className="row">
          <Avatar icon="cat" size="lg" />
          <Avatar icon="rocket" />
          <Avatar icon="leaf" size="sm" />
          <Avatar bot />
          <span className="tag">Tag</span>
          <span className="tag ok">Finished</span>
          <span className="tag warn">In progress</span>
          <SampleTag />
        </div>
        <p className="notice info">A notice: something to know, never an alarm.</p>
      </section>

      <section className="stack" aria-labelledby="sg-game">
        <h2 id="sg-game">The diagram</h2>
        <div className="row" style={{ alignItems: 'flex-start', gap: 32 }}>
          <div className={`pieces-${settings.pieceSet}`} style={{ width: 360 }}>
            <Board
              fen="rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2"
              orientation="white"
              lastMove={['g1', 'f3']}
              theme={settings.boardTheme}
              pieces={settings.pieceSet}
              label="Sample board"
              movable={null}
            />
            <Caption caption={{ text: 'Black to move', tone: 'neutral' }} lastSan="Nf3" />
          </div>
          <div className="stack" style={{ width: 300 }}>
            <Clock clock={clock} color="white" now={0} running />
            <Clock clock={clock} color="black" now={0} running={false} />
            <MoveList game={DEMO_GAME} />
          </div>
        </div>
      </section>

      <Confirm
        open={confirm}
        onOpenChange={setConfirm}
        title="Resign this game?"
        body={<p>You give up and lose this game.</p>}
        confirmLabel="Resign"
        destructive
        onConfirm={() => undefined}
      />
    </div>
  );
}
