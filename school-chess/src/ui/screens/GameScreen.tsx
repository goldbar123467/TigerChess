// One game screen for every mode: computer, pass-and-play, two tabs, tournament.
// SPDX-License-Identifier: GPL-3.0-or-later
import { FlipVertical2, Flag, Handshake, Keyboard, Lightbulb, Undo2, X } from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { GameSession } from '../../application/services';
import { capturedPieces, turnOf } from '../../domain/game/game';
import { caption, outcomeWords, terminationWords } from '../../domain/game/describe';
import type { Game } from '../../domain/game/types';
import { type Color, type PromotionRole, capitalize, opposite } from '../../domain/shared';
import { Board } from '../board/Board';
import { Caption, MoveList, PlayerBar, PromotionDialog } from '../components/game-parts';
import { Confirm, Dialog } from '../components/kit';
import { useServices, useSettings } from '../context';
import { href, navigate } from '../router';

/** Height of the sticky site header (.app-header min-height in app.css). */
const HEADER = 64;

function useBoardSize(): number {
  const read = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (w >= 960) return Math.max(280, Math.min(h - HEADER - 40 - 72 - 40, w - 380 - 48 - 32 - 30, 820));
    return Math.max(240, Math.min(w - 32 - 30, h - HEADER - 290, 760));
  };
  const [size, setSize] = useState(read);
  useEffect(() => {
    const on = () => setSize(read());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return size;
}

function useNow(active: boolean, onTick: () => void): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => {
      setNow(Date.now());
      onTick();
    }, 100);
    return () => clearInterval(t);
  }, [active, onTick]);
  return active ? now : Date.now();
}

export function GameScreen({ id }: { id: string }) {
  const s = useServices();
  const [game, setGame] = useState<Game | null | undefined>(undefined);
  const asColor = new URLSearchParams(location.hash.split('?')[1] ?? '').get('as');

  useEffect(() => {
    let alive = true;
    void s.games.get(id).then((g) => alive && setGame(g ?? null));
    return () => {
      alive = false;
    };
  }, [s, id]);

  if (game === undefined) return <p className="muted">Loading the game…</p>;
  if (game === null)
    return (
      <div className="stack">
        <h1>That game is not on this computer</h1>
        <p>
          <a href={href('/')}>Go home</a>
        </p>
      </div>
    );
  return <LiveGame game={game} myColor={asColor === 'white' || asColor === 'black' ? asColor : undefined} />;
}

function LiveGame({ game: initial, myColor }: { game: Game; myColor?: Color | undefined }) {
  const s = useServices();
  const [settings] = useSettings();
  const session = useMemo<GameSession>(() => s.games.open(initial, myColor), [s, initial, myColor]);
  useEffect(() => () => s.games.close(initial.id), [s, initial.id]);
  const view = useSyncExternalStore(session.subscribe, session.getView);
  const { game, info } = view;
  const tick = useMemo(() => () => session.tick(), [session]);
  const now = useNow(game.status === 'playing' && game.clock !== null, tick);
  const boardSize = useBoardSize();

  const [flipped, setFlipped] = useState(false);
  const [resync, setResync] = useState(0);
  const [promotion, setPromotion] = useState<{ from: string; to: string } | null>(null);
  const [confirm, setConfirm] = useState<'resign' | 'abort' | null>(null);
  const [overOpen, setOverOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [typedMsg, setTypedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (game.status === 'over') {
      const t = setTimeout(() => setOverOpen(true), 600);
      return () => clearTimeout(t);
    }
    setOverOpen(false);
    return undefined;
  }, [game.status]);

  const turn = turnOf(game);
  const baseOrientation: Color =
    view.controls.length === 1
      ? (view.controls[0] as Color)
      : settings.autoFlip && (game.mode === 'local' || game.mode === 'tournament')
        ? turn
        : 'white';
  const orientation = flipped ? opposite(baseOrientation) : baseOrientation;
  const canMove = game.status === 'playing' && view.controls.includes(turn) && !view.thinking;
  const captured = capturedPieces(game);
  const top = opposite(orientation);
  const bottom = orientation;
  const cap = caption(game, info.check);
  const last = game.moves[game.moves.length - 1];

  const onMove = (from: string, to: string) => {
    const r = session.move(from, to);
    if (r === 'needs-promotion') setPromotion({ from, to });
    else if (r !== 'sent') setResync((n) => n + 1);
  };

  const onType = (e: FormEvent) => {
    e.preventDefault();
    if (!typed.trim()) return;
    const r = session.moveTyped(typed);
    const msg: Record<typeof r, string | null> = {
      sent: null,
      illegal: `"${typed}" is not a legal move here. Try something like e4 or Nf3.`,
      'not-your-turn': 'Wait for your turn.',
      'game-over': 'The game is over.',
      'needs-promotion': 'Add the piece to promote to, for example e8=Q.',
    };
    setTypedMsg(msg[r]);
    if (r === 'sent') setTyped('');
  };

  const backToTournament = game.tournament ? `/tournaments/${game.tournament.tournamentId}` : null;

  const rematch = async () => {
    if (game.mode === 'computer') {
      const humanColor = view.controls[0] ?? 'white';
      const human = humanColor === 'white' ? game.white : game.black;
      const bot = humanColor === 'white' ? game.black : game.white;
      if (human.kind !== 'guest' || bot.kind !== 'bot') return;
      const profiles = await s.players.list();
      const p = profiles.find((x) => x.profile.id === human.profileId);
      if (!p) return navigate('/play/computer');
      const g = await s.games.startComputer({
        human: p.profile,
        botId: bot.botId,
        color: humanColor,
        variant: game.variant,
        timeControl: game.clock ? { initialMs: game.clock.initialMs, incrementMs: game.clock.incrementMs } : null,
      });
      navigate(`/game/${g.id}`);
    } else {
      const g = await s.games.startLocal({
        white: game.black,
        black: game.white,
        variant: game.variant,
        timeControl: game.clock ? { initialMs: game.clock.initialMs, incrementMs: game.clock.incrementMs } : null,
      });
      navigate(`/game/${g.id}`);
    }
  };

  const drawOfferBy = game.drawOfferBy;
  const canAnswerDraw =
    drawOfferBy && game.status === 'playing' && view.controls.includes(opposite(drawOfferBy)) && !view.isBotGame;

  return (
    <div className={`pieces-${settings.pieceSet}`}>
      <h1 className="visually-hidden">
        {game.white.name} (White) against {game.black.name} (Black)
      </h1>
      {game.tournament && (
        <p className="row" style={{ marginBottom: 12 }}>
          <a href={href(backToTournament ?? '/tournaments')}>Back to the tournament</a>
          <span className="tag">
            Tournament game {game.tournament.gameNo}
            {game.tournament.armageddon ? ' · Armageddon: a draw counts as a win for Black' : ''}
          </span>
        </p>
      )}
      <div className="game" style={{ ['--board-size' as string]: `${boardSize + 30}px` }}>
        <section className="game-board" aria-label="Board">
          <Board
            fen={info.fen}
            orientation={orientation}
            turnColor={info.turn}
            check={info.check}
            dests={info.dests}
            movable={canMove ? (view.controls.length === 2 ? turn : (view.controls[0] as Color)) : null}
            {...(view.lastMove ? { lastMove: view.lastMove } : {})}
            {...(view.hint ? { hint: view.hint } : {})}
            onMove={onMove}
            showDests={settings.showDests}
            theme={settings.boardTheme}
            pieces={settings.pieceSet}
            label={`Chess board. ${cap.text}. Use the arrow keys and Enter to move, or type a move.`}
            resync={resync}
          />
          <Caption caption={cap} lastSan={last?.san} />
        </section>

        <aside className="game-side" aria-label="Game panel">
          <div className="side-full side-player">
            <PlayerBar
              player={top === 'white' ? game.white : game.black}
              color={top}
              game={game}
              now={now}
              captured={captured[top]}
              toMove={turn === top}
              thinking={view.thinking && turn === top}
            />
          </div>
          <div className="side-full side-moves">
            <MoveList game={game} />
          </div>
          <div className="side-full side-player">
            <PlayerBar
              player={bottom === 'white' ? game.white : game.black}
              color={bottom}
              game={game}
              now={now}
              captured={captured[bottom]}
              toMove={turn === bottom}
              thinking={view.thinking && turn === bottom}
            />
          </div>

          {view.notice && (
            <div className="notice info side-full" role="status">
              <span style={{ flex: 1 }}>{view.notice}</span>
              <button type="button" className="btn btn-quiet btn-sm icon-btn" onClick={() => session.dismissNotice()} aria-label="Dismiss">
                <X size={18} aria-hidden="true" />
              </button>
            </div>
          )}

          {canAnswerDraw && drawOfferBy && (
            <div className="draw-offer side-full" role="alert">
              <p style={{ fontWeight: 700 }}>
                {capitalize(drawOfferBy)} offers a draw. {capitalize(opposite(drawOfferBy))}, do you agree?
              </p>
              <div className="actions" style={{ marginTop: 8 }}>
                <button type="button" className="btn btn-primary" onClick={() => session.answerDraw(true)}>
                  Yes, a draw
                </button>
                <button type="button" className="btn" onClick={() => session.answerDraw(false)}>
                  No, keep playing
                </button>
              </div>
            </div>
          )}
          {drawOfferBy && !canAnswerDraw && game.status === 'playing' && !view.isBotGame && (
            <p className="notice info side-full" role="status">
              Draw offered. Waiting for an answer.
            </p>
          )}

          {game.status === 'playing' ? (
            <div className="actions side-full">
              {view.isBotGame && (
                <>
                  <button type="button" className="btn" onClick={() => session.takeback()} disabled={!view.canTakeback}>
                    <Undo2 size={20} aria-hidden="true" />
                    Take back
                  </button>
                  <button type="button" className="btn" onClick={() => void session.hintMove()} disabled={!view.canHint}>
                    <Lightbulb size={20} aria-hidden="true" />
                    Hint
                  </button>
                </>
              )}
              <button type="button" className="btn" onClick={() => setFlipped((f) => !f)} aria-pressed={flipped}>
                <FlipVertical2 size={20} aria-hidden="true" />
                Flip board
              </button>
              {!view.canAbort && (
                <button type="button" className="btn" onClick={() => session.offerDraw()} disabled={Boolean(drawOfferBy)}>
                  <Handshake size={20} aria-hidden="true" />
                  Offer a draw
                </button>
              )}
              {view.canAbort ? (
                <button type="button" className="btn btn-danger" onClick={() => setConfirm('abort')}>
                  <X size={20} aria-hidden="true" />
                  Abort game
                </button>
              ) : (
                <button type="button" className="btn btn-danger" onClick={() => setConfirm('resign')}>
                  <Flag size={20} aria-hidden="true" />
                  Resign
                </button>
              )}
            </div>
          ) : (
            <div className="actions side-full">
              <button type="button" className="btn btn-primary" onClick={() => setOverOpen(true)}>
                See result
              </button>
              <a className="btn" href={href(`/review/${game.id}`)}>
                Review game
              </a>
            </div>
          )}

          {game.status === 'playing' && (
            <form className="field side-full type-move-form" onSubmit={onType}>
              <label htmlFor="type-move" className="field-label row" style={{ gap: 8 }}>
                <Keyboard size={20} aria-hidden="true" />
                Type a move
              </label>
              <div className="type-move">
                <input
                  id="type-move"
                  className="input mono"
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="e4, Nf3, O-O"
                  aria-describedby="type-move-msg"
                />
                <button type="submit" className="btn">
                  Move
                </button>
              </div>
              <span id="type-move-msg" className={typedMsg ? 'error-text' : 'field-help'} role={typedMsg ? 'alert' : undefined}>
                {typedMsg ?? 'Or use the arrow keys on the board, then Enter.'}
              </span>
            </form>
          )}
        </aside>
      </div>

      <PromotionDialog
        open={promotion !== null}
        color={turn}
        onPick={(role: PromotionRole) => {
          if (promotion) session.move(promotion.from, promotion.to, role);
          setPromotion(null);
        }}
        onCancel={() => {
          setPromotion(null);
          setResync((n) => n + 1);
        }}
      />
      <Confirm
        open={confirm === 'resign'}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Resign this game?"
        body={<p>{view.controls.length === 2 ? `${capitalize(turn)} gives up and loses.` : 'You give up and lose this game.'}</p>}
        confirmLabel="Resign"
        destructive
        onConfirm={() => session.resign()}
      />
      <Confirm
        open={confirm === 'abort'}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Abort this game?"
        body={<p>The game ends with no winner. It does not count for ratings.</p>}
        confirmLabel="Abort game"
        destructive
        onConfirm={() => session.abort()}
      />
      <Dialog
        open={overOpen && game.status === 'over'}
        onOpenChange={setOverOpen}
        title={outcomeWords(game)}
        description={
          <p>
            {game.termination ? terminationWords(game.termination, game.winner ? opposite(game.winner) : undefined, game.endWords) : ''}.{' '}
            {game.white.name} (White) against {game.black.name} (Black).
            {game.rated && game.termination !== 'aborted' ? ' This game counts for ratings.' : ''}
          </p>
        }
        actions={
          <>
            <a className="btn btn-quiet" href={href(backToTournament ?? '/')}>
              {backToTournament ? 'Back to the tournament' : 'Home'}
            </a>
            <a className="btn" href={href(`/review/${game.id}`)}>
              Review game
            </a>
            {!backToTournament && game.mode !== 'two-tab' && (
              <button type="button" className="btn btn-primary" onClick={() => void rematch()}>
                Play again
              </button>
            )}
          </>
        }
      />
    </div>
  );
}
