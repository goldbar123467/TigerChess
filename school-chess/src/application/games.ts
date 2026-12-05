// Game use cases: start a game, submit a move, ask a bot for a move.
// SPDX-License-Identifier: GPL-3.0-or-later
import { BOT_LEVELS, type BotLevel, FALLBACK_BOT_ID, botById } from '../domain/game/bots';
import { applyMove, checkFlag, createGame, currentFen, type MoveError } from '../domain/game/game';
import type { Game, GameMode, PlayerRef, TimeControl, TournamentGameRef, VariantKey } from '../domain/game/types';
import type { PlayerProfile } from '../domain/players';
import type { EngineSearch, Variant } from '../domain/ports';
import { type Color, type Result, type Uci, err, ok, opposite } from '../domain/shared';
import type { AppDeps } from './deps';

export const guestRef = (p: PlayerProfile): PlayerRef => ({ kind: 'guest', profileId: p.id, name: p.name, icon: p.icon });
export const botRef = (b: BotLevel): PlayerRef => ({ kind: 'bot', botId: b.id, name: b.name });

export function variantOf(deps: AppDeps, key: VariantKey): Variant {
  return deps.variants.get(key) ?? deps.variants.standard;
}

export interface StartGame {
  readonly mode: GameMode;
  readonly white: PlayerRef;
  readonly black: PlayerRef;
  readonly variant: VariantKey;
  readonly timeControl: TimeControl;
  readonly tournament?: TournamentGameRef;
  readonly id?: string;
}

export async function startGame(deps: AppDeps, p: StartGame): Promise<Game> {
  const game = createGame({
    id: p.id ?? deps.ids.next('g'),
    variant: variantOf(deps, p.variant),
    mode: p.mode,
    white: p.white,
    black: p.black,
    timeControl: p.timeControl,
    now: deps.clock.now(),
    ...(p.tournament ? { tournament: p.tournament } : {}),
  });
  await deps.repos.games.save(game);
  return game;
}

export async function startComputerGame(
  deps: AppDeps,
  p: { human: PlayerProfile; botId: string; color: Color | 'random'; variant: VariantKey; timeControl: TimeControl; random?: () => number },
): Promise<Game> {
  const bot = botById(p.botId) ?? (BOT_LEVELS[0] as BotLevel);
  const color: Color = p.color === 'random' ? ((p.random ?? Math.random)() < 0.5 ? 'white' : 'black') : p.color;
  const human = guestRef(p.human);
  return startGame(deps, {
    mode: 'computer',
    white: color === 'white' ? human : botRef(bot),
    black: color === 'black' ? human : botRef(bot),
    variant: p.variant,
    timeControl: p.timeControl,
  });
}

/** Validates and plays a move. Returns the new game, or the reason it was refused. */
export function submitMove(deps: AppDeps, game: Game, uci: Uci, at: number): Result<Game, MoveError | 'flag-ended'> {
  const variant = variantOf(deps, game.variant);
  const result = applyMove(game, variant, uci, at);
  if (!result.ok && result.error === 'flagged') {
    return { ok: false, error: 'flag-ended' };
  }
  return result;
}

/** Ends the game on time when the clock says so. */
export function settleClock(deps: AppDeps, game: Game, at: number): Game {
  return checkFlag(game, variantOf(deps, game.variant), at);
}

export interface BotAnswer {
  readonly uci: Uci | null;
  /** Set when Stockfish could not run and the fallback bot answered instead. */
  readonly fellBack?: boolean;
}

/** Asks the right engine for the bot's move. Falls back to the Grabber bot if Stockfish fails. */
export async function requestBotMove(deps: AppDeps, game: Game, signal: AbortSignal): Promise<BotAnswer> {
  const botColor: Color | null = game.white.kind === 'bot' ? 'white' : game.black.kind === 'bot' ? 'black' : null;
  if (!botColor) return { uci: null };
  const ref = botColor === 'white' ? game.white : game.black;
  const bot = (ref.kind === 'bot' && botById(ref.botId)) || (botById(FALLBACK_BOT_ID) as BotLevel);
  const variant = variantOf(deps, game.variant);
  const fen = currentFen(game);
  const search = searchFor(bot, fen, game.variant);

  if (bot.engine === 'stockfish' && variant.stockfish) {
    try {
      await deps.engines.stockfish.ready();
      const uci = await deps.engines.stockfish.bestMove(search, signal);
      if (uci || signal.aborted) return { uci };
    } catch {
      // fall through to the simple bot
    }
    if (signal.aborted) return { uci: null };
    const fallback = botById(FALLBACK_BOT_ID) as BotLevel;
    return { uci: await deps.engines.simple.bestMove(searchFor(fallback, fen, game.variant), signal), fellBack: true };
  }
  return { uci: await deps.engines.simple.bestMove(search, signal) };
}

export function searchFor(bot: BotLevel, fen: string, variant: VariantKey): EngineSearch {
  return {
    fen,
    variant,
    ...(bot.style ? { style: bot.style } : {}),
    ...(bot.skill !== undefined ? { skill: bot.skill } : {}),
    ...(bot.depth !== undefined ? { depth: bot.depth } : {}),
    ...(bot.movetimeMs !== undefined ? { movetimeMs: bot.movetimeMs } : {}),
  };
}

export async function listGames(deps: AppDeps): Promise<Game[]> {
  return (await deps.repos.games.list()).sort((a, b) => b.createdAt - a.createdAt);
}

export async function deleteGame(deps: AppDeps, id: string): Promise<Result<true>> {
  const g = await deps.repos.games.get(id);
  if (!g) return err('That game is gone.');
  await deps.repos.games.remove(id);
  return ok(true);
}

export const humanColors = (g: Game): Color[] =>
  (['white', 'black'] as const).filter((c) => (c === 'white' ? g.white : g.black).kind === 'guest');

export { opposite };
