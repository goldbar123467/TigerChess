// A live game on this device. Every command goes out through the GameTransport, and the
// game only changes when a message comes back in, so pass-and-play, bot games and two-tab
// games all share one code path. No React here; the UI subscribes.
// SPDX-License-Identifier: GPL-3.0-or-later
import { HINT_SEARCH } from '../domain/game/bots';
import { isFlagged } from '../domain/game/clock';
import {
  abort,
  answerDraw,
  canAbort,
  countHint,
  currentFen,
  offerDraw,
  playerOf,
  resign,
  takeback,
  turnOf,
} from '../domain/game/game';
import type { Game, PositionInfo } from '../domain/game/types';
import type { GameTransport, TransportMessage, Variant } from '../domain/ports';
import type { Color, PromotionRole, Square } from '../domain/shared';
import type { AppDeps } from './deps';
import { requestBotMove, settleClock, submitMove, variantOf } from './games';

export interface SessionView {
  readonly game: Game;
  readonly info: PositionInfo;
  readonly variant: Variant;
  /** Colors this device may move for. Both in pass-and-play. */
  readonly controls: readonly Color[];
  readonly thinking: boolean;
  readonly hint?: { readonly from: Square; readonly to: Square };
  readonly notice?: string;
  readonly lastMove?: readonly [Square, Square];
  readonly isBotGame: boolean;
  readonly canTakeback: boolean;
  readonly canHint: boolean;
  readonly canAbort: boolean;
  readonly remote: boolean;
}

export type MoveAttempt = 'sent' | 'needs-promotion' | 'not-your-turn' | 'illegal' | 'game-over';

const PROMO_CHAR: Record<PromotionRole, string> = { queen: 'q', rook: 'r', bishop: 'b', knight: 'n' };

/** Shortest visible "thinking" time, so young players can follow the computer's move. */
const MIN_BOT_THINK_MS = 450;

export class GameSession {
  private game: Game;
  private info: PositionInfo;
  private readonly variant: Variant;
  private readonly listeners = new Set<() => void>();
  private readonly unsubscribe: () => void;
  private botAbort: AbortController | undefined;
  private hintAbort: AbortController | undefined;
  private hint: SessionView['hint'];
  private notice: string | undefined;
  private disposed = false;
  private view: SessionView;

  constructor(
    private readonly deps: AppDeps,
    game: Game,
    private readonly transport: GameTransport,
    private readonly controls: readonly Color[],
    private readonly hooks: { onGameOver?: (game: Game) => void | Promise<void> } = {},
  ) {
    this.game = game;
    this.variant = variantOf(deps, game.variant);
    this.info = this.variant.info(currentFen(game));
    this.unsubscribe = transport.subscribe((m) => this.receive(m));
    this.view = this.buildView();
    queueMicrotask(() => void this.maybeBotMove());
  }

  // ----- reading --------------------------------------------------------------------------

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getView = (): SessionView => this.view;

  get id(): string {
    return this.game.id;
  }

  // ----- commands -------------------------------------------------------------------------

  move(from: Square, to: Square, promotion?: PromotionRole): MoveAttempt {
    if (this.game.status !== 'playing') return 'game-over';
    if (!this.controls.includes(turnOf(this.game)) || this.view.thinking) return 'not-your-turn';
    const fen = currentFen(this.game);
    if (!promotion && this.variant.isPromotion(fen, from, to)) return 'needs-promotion';
    const played = this.variant.play(fen, `${from}${to}${promotion ? PROMO_CHAR[promotion] : ''}`);
    if (!played) return 'illegal';
    this.send({ type: 'move', gameId: this.game.id, ply: this.game.moves.length, uci: played.uci, at: this.now() });
    return 'sent';
  }

  /** A move typed on the keyboard, such as "e4" or "Nf3". */
  moveTyped(text: string): MoveAttempt {
    if (this.game.status !== 'playing') return 'game-over';
    if (!this.controls.includes(turnOf(this.game)) || this.view.thinking) return 'not-your-turn';
    const uci = this.variant.parseSan(currentFen(this.game), text.trim());
    if (!uci) return 'illegal';
    this.send({ type: 'move', gameId: this.game.id, ply: this.game.moves.length, uci, at: this.now() });
    return 'sent';
  }

  /** In pass-and-play the side to move resigns; otherwise this device's color. */
  resign(): void {
    if (this.game.status !== 'playing') return;
    this.send({ type: 'resign', gameId: this.game.id, color: this.actingColor(), at: this.now() });
  }

  offerDraw(): void {
    if (this.game.status !== 'playing' || this.game.drawOfferBy) return;
    this.send({ type: 'draw-offer', gameId: this.game.id, color: this.actingColor() });
  }

  answerDraw(accept: boolean): void {
    if (!this.game.drawOfferBy) return;
    this.send({ type: 'draw-answer', gameId: this.game.id, accept, at: this.now() });
  }

  abort(): void {
    if (!canAbort(this.game)) return;
    this.send({ type: 'abort', gameId: this.game.id, at: this.now() });
  }

  takeback(): void {
    if (!this.view.canTakeback) return;
    const humanToMove = this.controls.includes(turnOf(this.game));
    const plies = humanToMove ? 2 : 1;
    this.cancelBot();
    this.send({ type: 'takeback', gameId: this.game.id, plies, at: this.now() });
  }

  async hintMove(): Promise<void> {
    if (!this.view.canHint) return;
    this.hintAbort?.abort();
    const ac = new AbortController();
    this.hintAbort = ac;
    const fen = currentFen(this.game);
    const ply = this.game.moves.length;
    let uci: string | null = null;
    try {
      if (this.variant.stockfish) {
        await this.deps.engines.stockfish.ready();
        uci = await this.deps.engines.stockfish.bestMove({ fen, variant: this.game.variant, ...HINT_SEARCH }, ac.signal);
      }
    } catch {
      uci = null;
    }
    if (!uci && !ac.signal.aborted) {
      uci = await this.deps.engines.simple.bestMove({ fen, variant: this.game.variant, style: 'captures-first' }, ac.signal);
    }
    if (ac.signal.aborted || this.disposed || this.game.moves.length !== ply || !uci) return;
    this.hint = { from: uci.slice(0, 2), to: uci.slice(2, 4) };
    this.game = countHint(this.game);
    void this.deps.repos.games.save(this.game);
    this.refresh();
  }

  /** Call regularly (the UI does, about 10 times a second) so a flag falls on time. */
  tick(): void {
    const g = this.game;
    if (g.status !== 'playing' || !g.clock) return;
    const now = this.now();
    if (isFlagged(g.clock, turnOf(g), now)) this.send({ type: 'flag', gameId: g.id, at: now });
  }

  dismissNotice(): void {
    if (!this.notice) return;
    this.notice = undefined;
    this.refresh();
  }

  dispose(): void {
    this.disposed = true;
    this.cancelBot();
    this.hintAbort?.abort();
    this.unsubscribe();
    this.transport.close();
    this.listeners.clear();
  }

  // ----- incoming ---------------------------------------------------------------------------

  private receive(m: TransportMessage): void {
    if (this.disposed) return;
    if ('gameId' in m && m.gameId !== this.game.id) return;
    const g = this.game;
    switch (m.type) {
      case 'move': {
        if (m.ply !== g.moves.length) return; // already applied, or out of date
        const r = submitMove(this.deps, g, m.uci, m.at);
        if (r.ok) this.update(r.value);
        else if (r.error === 'flag-ended') this.update(settleClock(this.deps, g, m.at));
        return;
      }
      case 'resign':
        return this.update(resign(g, m.color, m.at));
      case 'draw-offer': {
        this.update(offerDraw(g, m.color));
        if (this.isBotGame() && playerOf(g, m.color).kind === 'guest') void this.botDeclinesDraw();
        return;
      }
      case 'draw-answer':
        return this.update(answerDraw(g, m.accept, m.at));
      case 'abort':
        this.cancelBot();
        return this.update(abort(g, m.at));
      case 'flag':
        return this.update(settleClock(this.deps, g, m.at));
      case 'takeback':
        this.cancelBot();
        return this.update(takeback(g, m.plies, m.at));
      case 'state': {
        const incoming = m.game;
        if (incoming.id !== g.id) return;
        const newer =
          incoming.moves.length > g.moves.length || (incoming.status === 'over' && g.status === 'playing');
        if (newer) this.update(incoming);
        return;
      }
      default:
        return;
    }
  }

  private update(next: Game): void {
    const prev = this.game;
    if (next === prev) return;
    this.game = next;
    this.info = this.variant.info(currentFen(next));
    if (next.moves.length !== prev.moves.length) this.hint = undefined;
    void this.deps.repos.games.save(next);

    if (next.moves.length > prev.moves.length) {
      const last = next.moves[next.moves.length - 1];
      this.deps.sound.play(this.info.check ? 'check' : last?.captured ? 'capture' : 'move');
    }
    const ended = prev.status === 'playing' && next.status === 'over';
    if (ended) this.deps.sound.play('game-end');
    this.refresh();
    if (ended) void this.hooks.onGameOver?.(next);
    void this.maybeBotMove();
  }

  // ----- the computer -----------------------------------------------------------------------

  private async maybeBotMove(): Promise<void> {
    const g = this.game;
    if (this.disposed || g.status !== 'playing' || this.botAbort) return;
    if (playerOf(g, turnOf(g)).kind !== 'bot') return;
    const ac = new AbortController();
    this.botAbort = ac;
    this.refresh();
    const ply = g.moves.length;
    const started = this.now();
    try {
      const answer = await requestBotMove(this.deps, g, ac.signal);
      const elapsed = this.now() - started;
      if (elapsed < MIN_BOT_THINK_MS) await this.deps.clock.delay(MIN_BOT_THINK_MS - elapsed, ac.signal);
      if (ac.signal.aborted || this.disposed || this.game.moves.length !== ply || this.game.status !== 'playing') return;
      if (answer.fellBack) this.notice = 'The computer engine could not start, so Grabber is playing instead.';
      if (answer.uci) this.send({ type: 'move', gameId: g.id, ply, uci: answer.uci, at: this.now() });
    } finally {
      if (this.botAbort === ac) this.botAbort = undefined;
      if (!this.disposed) this.refresh();
    }
  }

  private async botDeclinesDraw(): Promise<void> {
    await this.deps.clock.delay(700);
    if (this.disposed || !this.game.drawOfferBy) return;
    this.notice = 'The computer says no thanks. Keep playing!';
    this.send({ type: 'draw-answer', gameId: this.game.id, accept: false, at: this.now() });
  }

  private cancelBot(): void {
    this.botAbort?.abort();
    this.botAbort = undefined;
  }

  // ----- helpers ----------------------------------------------------------------------------

  private isBotGame(): boolean {
    return this.game.white.kind === 'bot' || this.game.black.kind === 'bot';
  }

  private actingColor(): Color {
    return this.controls.length === 1 ? (this.controls[0] as Color) : turnOf(this.game);
  }

  private send(m: TransportMessage): void {
    this.transport.send(m);
  }

  private now(): number {
    return this.deps.clock.now();
  }

  private refresh(): void {
    this.view = this.buildView();
    for (const l of this.listeners) l();
  }

  private buildView(): SessionView {
    const g = this.game;
    const last = g.moves[g.moves.length - 1];
    const bot = this.isBotGame();
    const humanToMove = this.controls.includes(turnOf(g));
    const thinking = this.botAbort !== undefined;
    const lastHuman = humanToMove ? 2 : 1;
    return {
      game: g,
      info: this.info,
      variant: this.variant,
      controls: this.controls,
      thinking,
      ...(this.hint ? { hint: this.hint } : {}),
      ...(this.notice ? { notice: this.notice } : {}),
      ...(last ? { lastMove: [last.uci.slice(0, 2), last.uci.slice(2, 4)] as const } : {}),
      isBotGame: bot,
      canTakeback: bot && g.status === 'playing' && g.moves.length >= lastHuman,
      canHint: bot && g.status === 'playing' && humanToMove && !thinking,
      canAbort: canAbort(g),
      remote: this.transport.kind === 'broadcast',
    };
  }
}
