// Players: add, rename, change icon, delete; remove the sample data.
// SPDX-License-Identifier: GPL-3.0-or-later
import { Pencil, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import type { PlayerSummary } from '../../application/services';
import { NAME_MAX_LENGTH, type PlayerIcon } from '../../domain/players';
import { Avatar } from '../components/icons';
import { Confirm, Dialog, ErrorText, SampleTag } from '../components/kit';
import { AddPlayerForm, IconPicker } from '../components/players';
import { useIdentity, useLive, usePlayers, useServices } from '../context';

export function Players() {
  const s = useServices();
  const players = usePlayers();
  const identity = useIdentity();
  const { data: hasSample, reload } = useLive(() => s.sample.exists(), s.players.subscribe, []);
  const [editing, setEditing] = useState<PlayerSummary | null>(null);
  const [deleting, setDeleting] = useState<PlayerSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [removeSample, setRemoveSample] = useState(false);

  const sorted = [...(players ?? [])].sort((a, b) => a.profile.name.localeCompare(b.profile.name));

  return (
    <div className="stack-lg">
      <div className="page-head">
        <div>
          <h1>Players</h1>
          <p className="muted">
            Guest players live on this computer only: a first name and an icon. Ratings come from rated games and
            tournament results.
          </p>
        </div>
      </div>

      <div className="split">
        <section aria-labelledby="all-players">
          <h2 id="all-players" style={{ marginBottom: 12 }}>
            Everyone ({sorted.length})
          </h2>
          <ErrorText>{error}</ErrorText>
          {players === undefined ? (
            <p className="muted">Loading…</p>
          ) : sorted.length === 0 ? (
            <p className="muted">No players yet. Add the first one.</p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Player</th>
                  <th scope="col">Rating</th>
                  <th scope="col" className="nowrap">
                    Won · drawn · lost
                  </th>
                  <th scope="col">
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((p) => (
                  <tr key={p.profile.id}>
                    <td>
                      <span className="row" style={{ gap: 10, flexWrap: 'nowrap' }}>
                        <Avatar icon={p.profile.icon} size="sm" />
                        <strong>{p.profile.name}</strong>
                        {p.profile.id === identity?.profileId && <span className="tag ok">Playing now</span>}
                        {p.profile.sample && <SampleTag />}
                      </span>
                    </td>
                    <td className="mono">{p.rating}</td>
                    <td className="mono nowrap">
                      {p.wins} · {p.draws} · {p.losses}
                    </td>
                    <td>
                      <span className="row" style={{ gap: 4, justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                        <button
                          type="button"
                          className="btn btn-quiet btn-sm icon-btn"
                          onClick={() => setEditing(p)}
                          aria-label={`Edit ${p.profile.name}`}
                        >
                          <Pencil size={18} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="btn btn-quiet btn-sm icon-btn"
                          onClick={() => {
                            setError(null);
                            setDeleting(p);
                          }}
                          aria-label={`Delete ${p.profile.name}`}
                        >
                          <Trash2 size={18} aria-hidden="true" />
                        </button>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <aside className="stack-lg">
          <section className="panel" aria-labelledby="add-player">
            <h2 id="add-player">Add a player</h2>
            <div style={{ marginTop: 12 }}>
              <AddPlayerForm />
            </div>
          </section>
          {hasSample && (
            <section className="panel stack" aria-labelledby="sample-data">
              <h2 id="sample-data">Sample data</h2>
              <p className="small">
                The players, games and tournaments marked <SampleTag /> are examples to show how things work. Remove them
                when you are ready to use your own.
              </p>
              <div>
                <button type="button" className="btn btn-danger" onClick={() => setRemoveSample(true)}>
                  Remove sample data
                </button>
              </div>
            </section>
          )}
        </aside>
      </div>

      {editing && <EditPlayer player={editing} onClose={() => setEditing(null)} />}
      <Confirm
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.profile.name ?? 'this player'}?`}
        body={<p>Their past games stay in the game list. Their rating is gone for good.</p>}
        confirmLabel="Delete player"
        destructive
        onConfirm={() => {
          if (!deleting) return;
          void s.players.remove(deleting.profile.id).then((r) => {
            if (!r.ok) setError(r.error);
          });
        }}
      />
      <Confirm
        open={removeSample}
        onOpenChange={setRemoveSample}
        title="Remove all sample data?"
        body={<p>This removes the sample players, their games and the sample tournaments. Your own data stays.</p>}
        confirmLabel="Remove sample data"
        destructive
        onConfirm={() => void s.sample.remove().then(reload)}
      />
    </div>
  );
}

function EditPlayer({ player, onClose }: { player: PlayerSummary; onClose: () => void }) {
  const s = useServices();
  const [name, setName] = useState(player.profile.name);
  const [icon, setIcon] = useState<PlayerIcon>(player.profile.icon);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const r = await s.players.update(player.profile.id, { name, icon });
    if (!r.ok) return setError(r.error);
    onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={`Edit ${player.profile.name}`}>
      <form className="stack" onSubmit={submit} style={{ marginTop: 16 }} noValidate>
        <div className="field">
          <label htmlFor="edit-name" className="field-label">
            First name
          </label>
          <input
            id="edit-name"
            className="input"
            value={name}
            maxLength={NAME_MAX_LENGTH + 5}
            autoComplete="off"
            onChange={(e) => setName(e.target.value)}
            aria-invalid={error ? 'true' : 'false'}
          />
        </div>
        <IconPicker value={icon} onChange={setIcon} />
        <ErrorText>{error}</ErrorText>
        <div className="dialog-actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            Save
          </button>
        </div>
      </form>
    </Dialog>
  );
}
