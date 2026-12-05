// Who's playing: the player chip, the picker dialog, and the add-player form.
// SPDX-License-Identifier: GPL-3.0-or-later
import { Plus, UserPlus } from 'lucide-react';
import { RadioGroup } from 'radix-ui';
import { type FormEvent, useState } from 'react';
import type { PlayerSummary } from '../../application/services';
import { NAME_MAX_LENGTH, PLAYER_ICONS, type PlayerIcon } from '../../domain/players';
import { useIdentity, usePlayers, useServices } from '../context';
import { href } from '../router';
import { Avatar, ICON_LABELS, ICONS } from './icons';
import { Dialog, ErrorText, SampleTag } from './kit';

export function IconPicker({ value, onChange }: { value: PlayerIcon; onChange: (i: PlayerIcon) => void }) {
  return (
    <div className="field">
      <span id="icon-legend" className="field-label">
        Pick an icon
      </span>
      <RadioGroup.Root
        className="icon-grid"
        value={value}
        onValueChange={(v) => onChange(v as PlayerIcon)}
        aria-labelledby="icon-legend"
        orientation="horizontal"
        loop
      >
        {PLAYER_ICONS.map((i) => {
          const Icon = ICONS[i];
          return (
            <RadioGroup.Item key={i} value={i} aria-label={ICON_LABELS[i]} title={ICON_LABELS[i]}>
              <Icon size={24} aria-hidden="true" />
            </RadioGroup.Item>
          );
        })}
      </RadioGroup.Root>
    </div>
  );
}

export function AddPlayerForm({ onDone, submitLabel = 'Add player' }: { onDone?: (id: string) => void; submitLabel?: string }) {
  const s = useServices();
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<PlayerIcon>('star');
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const r = await s.players.create(name, icon);
    if (!r.ok) return setError(r.error);
    setName('');
    setError(null);
    onDone?.(r.value.id);
  };
  return (
    <form className="stack" onSubmit={submit} noValidate>
      <div className="field">
        <label htmlFor="new-player-name" className="field-label">
          First name
        </label>
        <input
          id="new-player-name"
          className="input"
          value={name}
          maxLength={NAME_MAX_LENGTH + 5}
          autoComplete="off"
          onChange={(e) => setName(e.target.value)}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby="new-player-help"
        />
        <span id="new-player-help" className="field-help">
          First name only, so everyone can find themselves. It stays on this computer.
        </span>
      </div>
      <IconPicker value={icon} onChange={setIcon} />
      <ErrorText>{error}</ErrorText>
      <div>
        <button type="submit" className="btn btn-primary">
          <Plus size={20} aria-hidden="true" />
          {submitLabel}
        </button>
      </div>
    </form>
  );
}

export function PlayerList(props: {
  players: readonly PlayerSummary[];
  selectedId?: string | undefined;
  onPick: (id: string) => void;
  showRating?: boolean;
}) {
  return (
    <ul className="list">
      {props.players.map((p) => (
        <li key={p.profile.id}>
          <button
            type="button"
            className="list-row"
            aria-pressed={p.profile.id === props.selectedId}
            onClick={() => props.onPick(p.profile.id)}
          >
            <Avatar icon={p.profile.icon} size="sm" />
            <span style={{ flex: 1 }}>{p.profile.name}</span>
            {p.profile.sample && <SampleTag />}
            {props.showRating !== false && <span className="mono muted">{p.rating}</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** A dialog to pick a player from the list, or add a new one. */
export function PlayerPickerDialog(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (id: string) => void;
  title?: string;
  selectedId?: string | undefined;
  /** Players who cannot be picked here (already chosen for the other side). */
  exclude?: readonly string[];
}) {
  const players = usePlayers();
  const [adding, setAdding] = useState(false);
  const list = (players ?? []).filter((p) => !props.exclude?.includes(p.profile.id));
  const pick = (id: string) => {
    props.onPick(id);
    props.onOpenChange(false);
    setAdding(false);
  };
  return (
    <Dialog
      open={props.open}
      onOpenChange={(o) => {
        props.onOpenChange(o);
        if (!o) setAdding(false);
      }}
      title={props.title ?? "Who's playing?"}
      description={<p className="muted">Tap a name. Players are saved on this computer only.</p>}
      actions={
        <>
          <a className="btn btn-quiet" href={href('/players')} onClick={() => props.onOpenChange(false)}>
            Manage players
          </a>
          <button type="button" className="btn" onClick={() => props.onOpenChange(false)}>
            Close
          </button>
        </>
      }
    >
      <div className="stack" style={{ marginTop: 16 }}>
        {list.length > 0 && (
          <div style={{ maxHeight: '40vh', overflow: 'auto' }}>
            <PlayerList players={list} selectedId={props.selectedId} onPick={pick} />
          </div>
        )}
        {adding || list.length === 0 ? (
          <AddPlayerForm onDone={pick} submitLabel="Add and pick" />
        ) : (
          <button type="button" className="btn" onClick={() => setAdding(true)}>
            <Plus size={20} aria-hidden="true" />
            Add a new player
          </button>
        )}
      </div>
    </Dialog>
  );
}

/** Opens the picker and makes the chosen player the one playing on this computer. */
export function PlayerPickerButton({ label, primary }: { label: string; primary?: boolean }) {
  const s = useServices();
  const [open, setOpen] = useState(false);
  const identity = useIdentity();
  return (
    <>
      <button type="button" className={primary ? 'btn btn-primary' : 'btn'} onClick={() => setOpen(true)} aria-haspopup="dialog">
        {label}
      </button>
      <PlayerPickerDialog
        open={open}
        onOpenChange={setOpen}
        selectedId={identity?.profileId}
        onPick={(id) => void s.identity.signIn(id)}
      />
    </>
  );
}

/** A form control that holds one player: shows who, and opens the picker to change. */
export function PlayerSelect(props: {
  label: string;
  value: string | null;
  onChange: (id: string) => void;
  exclude?: readonly string[];
  id: string;
}) {
  const players = usePlayers();
  const [open, setOpen] = useState(false);
  const p = players?.find((x) => x.profile.id === props.value);
  return (
    <div className="field">
      <span id={`${props.id}-label`} className="field-label">
        {props.label}
      </span>
      <button
        type="button"
        className="list-row"
        style={{ border: '2px solid var(--rule-strong)' }}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-labelledby={`${props.id}-label ${props.id}-value`}
      >
        {p ? <Avatar icon={p.profile.icon} size="sm" /> : <span className="avatar sm"><UserPlus size={16} aria-hidden="true" /></span>}
        <span id={`${props.id}-value`} style={{ flex: 1, fontWeight: 700 }}>
          {p ? p.profile.name : 'Pick a player'}
        </span>
        <span className="small muted">Change</span>
      </button>
      <PlayerPickerDialog
        open={open}
        onOpenChange={setOpen}
        title={props.label}
        selectedId={props.value ?? undefined}
        onPick={props.onChange}
        {...(props.exclude ? { exclude: props.exclude } : {})}
      />
    </div>
  );
}

/** The header chip: who is playing on this computer. Opens the picker. */
export function PlayerChip({ players }: { players: readonly PlayerSummary[] | undefined }) {
  const s = useServices();
  const [open, setOpen] = useState(false);
  const identity = useIdentity();
  const current = players?.find((p) => p.profile.id === identity?.profileId);
  return (
    <>
      <button type="button" className="player-chip" onClick={() => setOpen(true)} aria-haspopup="dialog">
        {current ? <Avatar icon={current.profile.icon} /> : <span className="avatar"><UserPlus size={18} aria-hidden="true" /></span>}
        <span>{current ? current.profile.name : "Who's playing?"}</span>
      </button>
      <PlayerPickerDialog
        open={open}
        onOpenChange={setOpen}
        selectedId={current?.profile.id}
        onPick={(id) => void s.identity.signIn(id)}
      />
    </>
  );
}
