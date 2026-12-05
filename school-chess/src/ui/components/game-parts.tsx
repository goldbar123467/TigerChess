// Pieces of the game screen: clock, player bar, move list, caption, promotion picker.
// SPDX-License-Identifier: GPL-3.0-or-later
import { formatClock, isLowTime, lowTimeThreshold, remaining } from '../../domain/game/clock';
import type { Caption as CaptionModel } from '../../domain/game/describe';
import type { ClockState, Game, PlayerRef } from '../../domain/game/types';
import type { Color, PromotionRole } from '../../domain/shared';
import { Dialog } from './kit';
import { RefAvatar } from './icons';

const ROLE_ORDER = ['queen', 'rook', 'bishop', 'knight', 'pawn'];

export function Clock({ clock, color, now, running }: { clock: ClockState; color: Color; now: number; running: boolean }) {
  const ms = remaining(clock, color, now);
  const low = isLowTime(clock, color, now) && ms < clock.initialMs;
  return (
    <div className="field" style={{ gap: 2 }}>
      <div
        className={`clock${running ? ' running' : ''}${low ? ' low' : ''}`}
        role="timer"
        aria-label={`${color === 'white' ? 'White' : 'Black'} clock: ${formatClock(ms)}${low ? ', low time' : ''}`}
      >
        {formatClock(ms)}
      </div>
      {low && <div className="clock-note">Low time{ms <= lowTimeThreshold(clock) / 2 ? '!' : ''}</div>}
    </div>
  );
}

export function PlayerBar(props: {
  player: PlayerRef;
  color: Color;
  game: Game;
  now: number;
  captured: string[];
  toMove: boolean;
  thinking?: boolean;
}) {
  const { player, color, game } = props;
  const theirColor = color === 'white' ? 'black' : 'white';
  const sorted = [...props.captured].sort((a, b) => ROLE_ORDER.indexOf(a) - ROLE_ORDER.indexOf(b));
  return (
    <div className="player-bar">
      <RefAvatar player={player} />
      <div className="who">
        <div className="name">
          {player.name}
          <span className="muted small" style={{ fontWeight: 400 }}>
            {' '}
            · {color === 'white' ? 'White' : 'Black'}
            {props.thinking ? ' · thinking…' : props.toMove && game.status === 'playing' ? ' · to move' : ''}
          </span>
        </div>
        <div className="captured" aria-label={sorted.length ? `Captured: ${sorted.join(', ')}` : 'No captures yet'}>
          {sorted.map((role, i) => (
            <span key={`${role}${i}`} className={`piece-icon xs ${role} ${theirColor}`} aria-hidden="true" />
          ))}
        </div>
      </div>
      {game.clock && (
        <Clock clock={game.clock} color={color} now={props.now} running={game.clock.running === color && game.status === 'playing'} />
      )}
    </div>
  );
}

export function MoveList({ game }: { game: Game }) {
  const rows: { no: number; white?: string; black?: string }[] = [];
  const blackFirst = game.initialFen.split(' ')[1] === 'b';
  game.moves.forEach((m, i) => {
    const ply = i + (blackFirst ? 1 : 0);
    const no = Math.floor(ply / 2) + 1;
    if (ply % 2 === 0) rows.push({ no, white: m.san });
    else {
      const last = rows[rows.length - 1];
      if (last && last.no === no) last.black = m.san;
      else rows.push({ no, black: m.san });
    }
  });
  const lastIdx = game.moves.length - 1 + (blackFirst ? 1 : 0);
  return (
    <div className="moves" tabIndex={0} aria-label="Moves">
      {rows.length === 0 ? (
        <p className="empty">No moves yet. White moves first.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th scope="col">
                <span className="visually-hidden">Move number</span>#
              </th>
              <th scope="col">White</th>
              <th scope="col">Black</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.no}>
                <td className="no mono">{r.no}.</td>
                <td className={(r.no - 1) * 2 === lastIdx ? 'cur' : ''}>{r.white ?? '…'}</td>
                <td className={(r.no - 1) * 2 + 1 === lastIdx ? 'cur' : ''}>{r.black ?? ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export function Caption({ caption, lastSan }: { caption: CaptionModel; lastSan?: string | undefined }) {
  return (
    <div className={`caption ${caption.tone}`} aria-live="polite">
      <span className="caption-text" key={caption.tone === 'over' ? 'over' : 'live'}>
        {caption.text}
      </span>
      {lastSan && caption.tone !== 'over' && (
        <span className="small muted" style={{ marginLeft: 'auto', fontWeight: 400 }}>
          Last move: <span className="mono">{lastSan}</span>
        </span>
      )}
    </div>
  );
}

export function PromotionDialog(props: {
  open: boolean;
  color: Color;
  onPick: (role: PromotionRole) => void;
  onCancel: () => void;
}) {
  const roles: PromotionRole[] = ['queen', 'rook', 'bishop', 'knight'];
  return (
    <Dialog
      open={props.open}
      onOpenChange={(o) => !o && props.onCancel()}
      title="Your pawn reached the end!"
      description={<p>Pick the piece it turns into.</p>}
      actions={
        <button type="button" className="btn btn-quiet" onClick={props.onCancel}>
          Cancel the move
        </button>
      }
    >
      <div className="promo-grid" style={{ marginTop: 16 }}>
        {roles.map((r) => (
          <button key={r} type="button" onClick={() => props.onPick(r)} aria-label={r[0]?.toUpperCase() + r.slice(1)}>
            <span className={`piece-icon ${r} ${props.color}`} aria-hidden="true" />
            <span style={{ textTransform: 'capitalize' }}>{r}</span>
          </button>
        ))}
      </div>
    </Dialog>
  );
}
