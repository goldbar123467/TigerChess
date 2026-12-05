// Play a Friend: pass and play on this computer, or two tabs on the same computer.
// SPDX-License-Identifier: GPL-3.0-or-later
import { ArrowLeftRight, Play, Radio } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { OpenGame } from '../../application/services';
import type { PlayerRef } from '../../domain/game/types';
import { TIME_CONTROLS, timeControlLabel } from '../../domain/game/types';
import type { PlayerSummary } from '../../application/services';
import { type Color, capitalize, opposite } from '../../domain/shared';
import { RefAvatar } from '../components/icons';
import { Choice, ErrorText, Switch } from '../components/kit';
import { PlayerSelect } from '../components/players';
import { useCurrentPlayer, usePlayers, useServices, useSettings } from '../context';
import { navigate } from '../router';

const refOf = (p: PlayerSummary): PlayerRef => ({ kind: 'guest', profileId: p.profile.id, name: p.profile.name, icon: p.profile.icon });

export function PlayFriend() {
  const s = useServices();
  const twoTabs = s.lobby.available();
  const [where, setWhere] = useState<'device' | 'tabs'>('device');
  return (
    <div className="stack-lg" style={{ maxWidth: 880 }}>
      <div className="page-head">
        <div>
          <h1>Play a Friend</h1>
          <p className="muted">No take backs and no hints: this is a real game.</p>
        </div>
      </div>
      <Choice
        legend="Where are you playing?"
        value={where}
        onChange={setWhere}
        cards
        options={[
          { value: 'device', label: 'On this computer', sub: 'Take turns at the same screen.' },
          {
            value: 'tabs',
            label: 'In two tabs',
            sub: twoTabs ? 'Each player gets their own tab or window on this computer.' : 'This browser cannot do two-tab play.',
            disabled: !twoTabs,
          },
        ]}
      />
      {where === 'device' ? <PassAndPlay /> : <TwoTabs />}
    </div>
  );
}

function useGameOptions() {
  const s = useServices();
  const [clock, setClock] = useState('none');
  const [variantKey, setVariantKey] = useState('standard');
  const variants = s.variants();
  const node = (
    <>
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
          onChange={setVariantKey}
          options={variants.map((v) => ({ value: v.key, label: v.name, sub: v.description }))}
        />
      )}
    </>
  );
  return { node, timeControl: TIME_CONTROLS.find((t) => t.id === clock)?.tc ?? null, variantKey };
}

function PassAndPlay() {
  const s = useServices();
  const players = usePlayers();
  const current = useCurrentPlayer();
  const [settings, saveSettings] = useSettings();
  const [white, setWhite] = useState<string | null>(null);
  const [black, setBlack] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const opts = useGameOptions();
  const whiteId = white ?? current?.profile.id ?? null;

  const start = async () => {
    const w = players?.find((p) => p.profile.id === whiteId);
    const b = players?.find((p) => p.profile.id === black);
    if (!w || !b) return setError('Pick both players first.');
    if (w.profile.id === b.profile.id) return setError('Pick two different players.');
    const game = await s.games.startLocal({
      white: refOf(w),
      black: refOf(b),
      variant: opts.variantKey,
      timeControl: opts.timeControl,
    });
    navigate(`/game/${game.id}`);
  };

  return (
    <>
      <div className="row" style={{ alignItems: 'flex-end', maxWidth: 880 }}>
        <div style={{ flex: '1 1 260px' }}>
          <PlayerSelect id="pf-white" label="White" value={whiteId} onChange={setWhite} exclude={black ? [black] : []} />
        </div>
        <button
          type="button"
          className="btn icon-btn"
          aria-label="Swap colors"
          title="Swap colors"
          onClick={() => {
            setWhite(black);
            setBlack(whiteId);
          }}
        >
          <ArrowLeftRight size={20} aria-hidden="true" />
        </button>
        <div style={{ flex: '1 1 260px' }}>
          <PlayerSelect id="pf-black" label="Black" value={black} onChange={setBlack} exclude={whiteId ? [whiteId] : []} />
        </div>
      </div>
      {opts.node}
      <Switch
        label="Turn the board after each move"
        checked={settings.autoFlip}
        onChange={(v) => saveSettings({ autoFlip: v })}
        help="The player to move always sees their pieces at the bottom."
      />
      <ErrorText>{error}</ErrorText>
      <div>
        <button type="button" className="btn btn-primary btn-lg" onClick={() => void start()}>
          <Play size={22} aria-hidden="true" />
          Play
        </button>
      </div>
    </>
  );
}

function TwoTabs() {
  const [role, setRole] = useState<'host' | 'join'>('host');
  return (
    <>
      <Choice
        legend="Start or join?"
        value={role}
        onChange={setRole}
        options={[
          { value: 'host', label: 'Start a game here', sub: 'Then join from the other tab' },
          { value: 'join', label: 'Join a game', sub: 'Started in another tab' },
        ]}
      />
      {role === 'host' ? <Host /> : <Join />}
    </>
  );
}

function Host() {
  const s = useServices();
  const current = useCurrentPlayer();
  const [color, setColor] = useState<Color>('white');
  const [hosted, setHosted] = useState<{ cancel: () => void } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const opts = useGameOptions();

  useEffect(() => () => hosted?.cancel(), [hosted]);

  const host = () => {
    if (!current) return setError('Pick who is playing first (top right).');
    const lobby = s.lobby.host(
      { host: refOf(current), hostColor: color, variant: opts.variantKey, timeControl: opts.timeControl },
      (game) => navigate(`/game/${game.id}?as=${color}`),
    );
    if (!lobby) return setError('This browser cannot do two-tab play.');
    setHosted(lobby);
  };

  if (hosted) {
    return (
      <div className="panel stack" role="status" aria-live="polite">
        <h2 className="row">
          <Radio size={22} aria-hidden="true" />
          Waiting for your friend…
        </h2>
        <ol className="stack" style={{ paddingLeft: 24 }}>
          <li>Open this site in another tab or window on this computer.</li>
          <li>
            Choose <strong>Play a Friend</strong>, then <strong>In two tabs</strong>, then <strong>Join a game</strong>.
          </li>
          <li>
            Pick {current?.profile.name ?? 'your'}'s game. It starts here by itself.
          </li>
        </ol>
        <div>
          <button
            type="button"
            className="btn"
            onClick={() => {
              hosted.cancel();
              setHosted(null);
            }}
          >
            Stop waiting
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <Choice
        legend="Your color"
        value={color}
        onChange={setColor}
        options={[
          { value: 'white', label: 'White' },
          { value: 'black', label: 'Black' },
        ]}
      />
      {opts.node}
      <ErrorText>{error}</ErrorText>
      <div>
        <button type="button" className="btn btn-primary btn-lg" onClick={host}>
          <Radio size={22} aria-hidden="true" />
          Start and wait for a friend
        </button>
      </div>
    </>
  );
}

function Join() {
  const s = useServices();
  const current = useCurrentPlayer();
  const [open, setOpen] = useState<OpenGame[]>([]);
  const [browser, setBrowser] = useState<{ join: (id: string, guest: PlayerRef) => void } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const b = s.lobby.browse(setOpen, (game, myColor) => navigate(`/game/${game.id}?as=${myColor}`));
    setBrowser(b);
    return () => b?.stop();
  }, [s]);

  const join = (g: OpenGame) => {
    if (!current) return setError('Pick who is playing first (top right).');
    if (g.host.kind === 'guest' && g.host.profileId === current.profile.id) {
      return setError(`${current.profile.name} cannot play against themselves. Pick another player at the top right.`);
    }
    browser?.join(g.gameId, refOf(current));
  };

  return (
    <section className="stack" aria-labelledby="open-games">
      <h2 id="open-games">Games waiting in other tabs</h2>
      {open.length === 0 ? (
        <p className="muted" role="status">
          None yet. In the other tab, choose Play a Friend, In two tabs, then Start a game here.
        </p>
      ) : (
        <ul className="list">
          {open.map((g) => (
            <li key={g.gameId}>
              <button type="button" className="list-row" onClick={() => join(g)}>
                <RefAvatar player={g.host} size="sm" />
                <span style={{ flex: 1 }}>
                  <strong>{g.host.name}</strong> plays {capitalize(g.hostColor)} · {timeControlLabel(g.timeControl)} ·{' '}
                  {s.variant(g.variant).name}
                </span>
                <span className="tag ok">Join as {capitalize(opposite(g.hostColor))}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <ErrorText>{error}</ErrorText>
    </section>
  );
}
