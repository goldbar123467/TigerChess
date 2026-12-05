// Settings for this computer: board, pieces, sounds, move dots, auto-flip.
// SPDX-License-Identifier: GPL-3.0-or-later
import { Volume2 } from 'lucide-react';
import { BOARD_THEMES, PIECE_SETS } from '../../domain/settings';
import { Board } from '../board/Board';
import { Choice, Switch } from '../components/kit';
import { useServices, useSettings } from '../context';
import { href } from '../router';

const PREVIEW_FEN = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
const PREVIEW_DESTS = new Map<string, string[]>([['f1', ['e2', 'd3', 'c4', 'b5', 'a6']]]);

export function SettingsScreen() {
  const s = useServices();
  const [settings, save] = useSettings();
  return (
    <div className="stack-lg">
      <div className="page-head">
        <div>
          <h1>Settings</h1>
          <p className="muted">These are saved on this computer, for everyone who uses it.</p>
        </div>
      </div>
      <div className="split">
        <div className="stack-lg">
          <Choice
            legend="Board"
            value={settings.boardTheme}
            onChange={(v) => save({ boardTheme: v })}
            options={BOARD_THEMES.map((t) => ({ value: t.id, label: t.label }))}
          />
          <Choice
            legend="Pieces"
            value={settings.pieceSet}
            onChange={(v) => save({ pieceSet: v })}
            options={PIECE_SETS.map((p) => ({
              value: p.id,
              label: p.label,
              icon: (
                <span className={`pieces-${p.id}`} aria-hidden="true" style={{ display: 'inline-flex' }}>
                  <span className="piece-icon knight white" />
                </span>
              ),
            }))}
          />
          <Switch
            label="Show where a piece can move"
            checked={settings.showDests}
            onChange={(v) => save({ showDests: v })}
            help="Dots on the squares a picked-up piece can go to."
          />
          <Switch
            label="Turn the board after each move"
            checked={settings.autoFlip}
            onChange={(v) => save({ autoFlip: v })}
            help="For pass and play on one computer: the player to move sees their pieces at the bottom."
          />
          <div className="stack">
            <Switch
              label="Sounds"
              checked={settings.sound}
              onChange={(v) => save({ sound: v })}
              help="Soft clicks for moves and captures, made by the browser. Off by default for classrooms."
            />
            {settings.sound && (
              <div>
                <button type="button" className="btn btn-sm" onClick={() => s.sound.play('move')}>
                  <Volume2 size={18} aria-hidden="true" />
                  Test sound
                </button>
              </div>
            )}
          </div>
          <p className="small muted">
            Developers: the <a href={href('/styleguide')}>style guide</a> shows every color and component.
          </p>
        </div>
        <aside aria-label="Preview">
          <h2 style={{ marginBottom: 12 }}>Preview</h2>
          <div className={`pieces-${settings.pieceSet}`}>
            <Board
              fen={PREVIEW_FEN}
              orientation="white"
              turnColor="white"
              lastMove={['b8', 'c6']}
              dests={PREVIEW_DESTS}
              theme={settings.boardTheme}
              pieces={settings.pieceSet}
              showDests={settings.showDests}
              label="Preview of the chosen board and pieces"
              movable={null}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}
