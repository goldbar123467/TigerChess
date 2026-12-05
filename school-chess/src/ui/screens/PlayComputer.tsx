// Play the Computer: good defaults are already chosen, so one press of Play starts a game.
// SPDX-License-Identifier: GPL-3.0-or-later
import { Play } from 'lucide-react';
import { useState } from 'react';
import { BOT_LEVELS } from '../../domain/game/bots';
import { TIME_CONTROLS } from '../../domain/game/types';
import type { Color } from '../../domain/shared';
import { Choice } from '../components/kit';
import { PlayerSelect } from '../components/players';
import { useCurrentPlayer, useServices } from '../context';
import { navigate } from '../router';

export function PlayComputer() {
  const s = useServices();
  const current = useCurrentPlayer();
  const [pickedId, setPickedId] = useState<string | null>(null);
  const playerId = pickedId ?? current?.profile.id ?? null;
  const [botId, setBotId] = useState('grabber');
  const [color, setColor] = useState<Color | 'random'>('random');
  const [clock, setClock] = useState('none');
  const [variantKey, setVariantKey] = useState('standard');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const variants = s.variants();
  const variant = s.variant(variantKey);
  const level = BOT_LEVELS.find((b) => b.id === botId);
  const levelWorks = (engine: string) => engine === 'simple' || variant.stockfish;

  const start = async () => {
    if (!playerId) return setError('Pick who is playing first.');
    const players = await s.players.list();
    const human = players.find((p) => p.profile.id === playerId)?.profile;
    if (!human) return setError('That player is gone. Pick another.');
    setBusy(true);
    if (!current || current.profile.id !== human.id) await s.identity.signIn(human.id);
    const tc = TIME_CONTROLS.find((t) => t.id === clock)?.tc ?? null;
    const game = await s.games.startComputer({
      human,
      botId: level && levelWorks(level.engine) ? botId : 'grabber',
      color,
      variant: variantKey,
      timeControl: tc,
    });
    navigate(`/game/${game.id}`);
  };

  return (
    <div className="stack-lg" style={{ maxWidth: 880 }}>
      <div className="page-head">
        <div>
          <h1>Play the Computer</h1>
          <p className="muted">Everything is already set. Press Play, or change what you like first.</p>
        </div>
        <button type="button" className="btn btn-primary btn-lg" onClick={() => void start()} disabled={busy}>
          <Play size={22} aria-hidden="true" />
          Play
        </button>
      </div>

      <div style={{ maxWidth: 420 }}>
        <PlayerSelect id="pc-player" label="Who's playing?" value={playerId} onChange={setPickedId} />
      </div>

      <Choice
        legend="Computer level"
        value={botId}
        onChange={setBotId}
        cards
        help={
          variant.stockfish
            ? 'Ratings are rough guesses. Start low and move up when you win.'
            : `Only Wanderer and Grabber know ${variant.name}. The stronger levels play standard chess only.`
        }
        options={BOT_LEVELS.map((b) => ({
          value: b.id,
          label: b.name,
          sub: (
            <>
              <span style={{ display: 'block', fontWeight: 700 }}>About {b.approxRating}</span>
              {b.blurb}
            </>
          ),
          disabled: !levelWorks(b.engine),
        }))}
      />

      <Choice
        legend="Your color"
        value={color}
        onChange={setColor}
        options={[
          { value: 'white', label: 'White', sub: 'You move first' },
          { value: 'random', label: 'Random', sub: 'A coin flip' },
          { value: 'black', label: 'Black', sub: 'The computer moves first' },
        ]}
      />

      <Choice
        legend="Clock"
        value={clock}
        onChange={setClock}
        help="Minutes each, plus seconds added after every move."
        options={TIME_CONTROLS.map((t) => ({ value: t.id, label: t.label }))}
      />

      {variants.length > 1 && (
        <Choice
          legend="Rules"
          value={variantKey}
          onChange={(v) => {
            setVariantKey(v);
            const next = s.variant(v);
            if (!next.stockfish && level?.engine === 'stockfish') setBotId('grabber');
          }}
          options={variants.map((v) => ({ value: v.key, label: v.name, sub: v.description }))}
        />
      )}

      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
      <div>
        <button type="button" className="btn btn-primary btn-lg" onClick={() => void start()} disabled={busy}>
          <Play size={22} aria-hidden="true" />
          Play {level ? `against ${level.name}` : ''}
        </button>
      </div>
    </div>
  );
}
