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
  { token: '--logo-blue', value: '#0033A1', use: 'Selected fills, running clock, glows', ratio: 'white on it 10.6:1' },
  { token: '--logo-periwinkle', value: '#95ABD6', use: 'Accent: selected edges, eyebrows', ratio: '8.5:1' },
  { token: '--logo-orange', value: '#FF6C0E', use: 'Primary button, focus ring, last move', ratio: '7.0:1; dark text on it 7.0:1' },
  { token: '--background', value: '#060A17', use: 'Page', ratio: '–' },
  { token: '--card', value: '#0C1224', use: 'Cards, panels, moves', ratio: 'text 16.5:1' },
  { token: '--card-raised', value: '#111933', use: 'Dialogs, active tab', ratio: 'text 15.3:1' },
  { token: '--muted', value: '#141C36', use: 'Tracks, muted fills', ratio: 'muted text 6.5:1' },
  { token: '--foreground', value: '#EDF1FB', use: 'Text', ratio: '17.5:1' },
  { token: '--muted-foreground', value: '#93A0C4', use: 'Secondary text, coordinates', ratio: '7.6:1' },
  { token: '--link', value: '#B4C6F2', use: 'Links', ratio: '11.6:1' },
  { token: '--border', value: '#1D2747', use: 'Dividers, card edges (decorative)', ratio: '–' },
  { token: '--input', value: '#5464A0', use: 'Control borders', ratio: '3.5:1' },
  { token: '--success', value: '#4ADE80', use: 'Won, finished', ratio: '10.7:1' },
  { token: '--destructive', value: '#FF6B6B', use: 'Errors, check', ratio: '7.1:1' },
  { token: '--destructive-solid', value: '#D92D2D', use: 'Low time, delete', ratio: 'white on it 4.8:1' },
];

const TYPE: { name: string; size: string; sample: string; style: CSSProperties }[] = [
  { name: 'Display', size: '44/49 · 800', sample: 'Ready for a game?', style: { fontSize: 'var(--fs-display)', fontWeight: 800, lineHeight: 1.12, letterSpacing: '-0.03em' } },
  { name: 'H1', size: '30/38 · 800', sample: 'Fall Club Night', style: { fontSize: 'var(--fs-h1)', fontWeight: 800, letterSpacing: '-0.02em' } },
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
          <p className="muted">"Night club": the school logo's blue, periwinkle and orange on a dark page, in shadcn's token style. See DESIGN.md.</p>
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
