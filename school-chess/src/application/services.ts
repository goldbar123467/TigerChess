// The single object the UI talks to. Built once by composition/ from the ports.
// SPDX-License-Identifier: GPL-3.0-or-later
import type { Game } from '../domain/game/types';
import type { PlayerRef } from '../domain/game/types';
import type { Identity, Variant } from '../domain/ports';
import { DEFAULT_SETTINGS, type Settings } from '../domain/settings';
import type { Color, Id } from '../domain/shared';
import type { AppDeps, FeatureFlags } from './deps';
import { GameSession } from './gameSession';
import * as games from './games';
import { type HostedLobby, type LobbyBrowser, type OpenGame, browseGames, hostGame } from './lobby';
import * as players from './players';
import * as sample from './sample';
import * as tournaments from './tournaments';

export function createServices(deps: AppDeps) {
  const sessions = new Map<Id, GameSession>();

  const settings = {
    async get(): Promise<Settings> {
      return (await deps.repos.settings.get('device')) ?? DEFAULT_SETTINGS;
    },
    async save(next: Settings): Promise<void> {
      await deps.repos.settings.save(next);
      deps.sound.setEnabled(next.sound);
    },
    subscribe: (fn: () => void) => deps.repos.settings.subscribe(fn),
  };

  return {
    flags: deps.flags as FeatureFlags,
    variants: (): Variant[] => deps.variants.list(),
    variant: (key: string): Variant => games.variantOf(deps, key),
    settings,
    identity: {
      current: (): Identity | null => deps.identity.current(),
      signIn: (profileId: Id) => deps.identity.signIn(profileId),
      signOut: () => deps.identity.signOut(),
      subscribe: (fn: (i: Identity | null) => void) => deps.identity.subscribe(fn),
    },
    players: {
      list: () => players.listPlayers(deps),
      create: (name: string, icon: Parameters<typeof players.createGuest>[2]) => players.createGuest(deps, name, icon),
      update: (id: Id, changes: Parameters<typeof players.updateGuest>[2]) => players.updateGuest(deps, id, changes),
      remove: (id: Id) => players.deleteGuest(deps, id),
      subscribe: (fn: () => void) => {
        const a = deps.repos.profiles.subscribe(fn);
        const b = deps.repos.games.subscribe(fn);
        const c = deps.repos.tournaments.subscribe(fn);
        return () => (a(), b(), c());
      },
    },
    games: {
      list: () => games.listGames(deps),
      get: (id: Id) => deps.repos.games.get(id),
      remove: (id: Id) => games.deleteGame(deps, id),
      startComputer: (p: Parameters<typeof games.startComputerGame>[1]) => games.startComputerGame(deps, p),
      startLocal: (p: Omit<games.StartGame, 'mode'>) => games.startGame(deps, { ...p, mode: 'local' }),
      subscribe: (fn: () => void) => deps.repos.games.subscribe(fn),
      /** Opens (or reuses) the live session for a game. */
      open(game: Game, myColor?: Color): GameSession {
        const existing = sessions.get(game.id);
        if (existing) return existing;
        const remote = game.mode === 'two-tab';
        const transport = (remote ? deps.transports.broadcast() : null) ?? deps.transports.local();
        const controls: Color[] =
          game.mode === 'computer' ? games.humanColors(game) : remote && myColor ? [myColor] : ['white', 'black'];
        const session = new GameSession(deps, game, transport, controls, {
          onGameOver: async (g) => {
            if (g.tournament) await tournaments.recordSiteGame(deps, g);
          },
        });
        sessions.set(game.id, session);
        return session;
      },
      close(id: Id): void {
        sessions.get(id)?.dispose();
        sessions.delete(id);
      },
    },
    lobby: {
      available: (): boolean => deps.flags.twoTabPlay && deps.transports.broadcast() !== null,
      host(offer: Omit<OpenGame, 'gameId'>, onStart: (game: Game) => void): HostedLobby | null {
        const t = deps.transports.broadcast();
        if (!t) return null;
        const lobby = hostGame(deps, t, offer, (g) => {
          t.close();
          onStart(g);
        });
        return { gameId: lobby.gameId, cancel: () => (lobby.cancel(), t.close()) };
      },
      browse(onList: (games: OpenGame[]) => void, onStart: (game: Game, myColor: Color) => void): LobbyBrowser | null {
        const t = deps.transports.broadcast();
        if (!t) return null;
        const b = browseGames(t, onList, (g, c) => {
          t.close();
          onStart(g, c);
        });
        return { join: (id: string, guest: PlayerRef) => b.join(id, guest), stop: () => (b.stop(), t.close()) };
      },
    },
    tournaments: {
      list: () => tournaments.listTournaments(deps),
      load: (id: Id) => tournaments.loadTournament(deps, id),
      create: (input: tournaments.CreateTournament) => tournaments.createTournament(deps, input),
      report: (tid: Id, key: string, game: Parameters<typeof tournaments.reportMatchResult>[3]) =>
        tournaments.reportMatchResult(deps, tid, key, game),
      forfeit: (tid: Id, key: string, loser: Id) => tournaments.recordForfeit(deps, tid, key, loser),
      withdraw: (tid: Id, profileId: Id) => tournaments.withdrawPlayer(deps, tid, profileId),
      undo: (tid: Id, eventId: Id) => tournaments.undoMatchResult(deps, tid, eventId),
      override: (tid: Id, eventId: Id, result: Parameters<typeof tournaments.overrideMatchResult>[3]) =>
        tournaments.overrideMatchResult(deps, tid, eventId, result),
      remove: (tid: Id) => tournaments.deleteTournament(deps, tid),
      startMatchGame: (tid: Id, key: string) => tournaments.startMatchGame(deps, tid, key),
      exportJson: tournaments.exportTournament,
      subscribe: (fn: () => void) => {
        const a = deps.repos.tournaments.subscribe(fn);
        const b = deps.repos.games.subscribe(fn);
        return () => (a(), b());
      },
    },
    sample: {
      exists: () => sample.hasSampleData(deps),
      remove: () => sample.removeSampleData(deps),
    },
    sound: deps.sound,
  };
}

export type AppServices = ReturnType<typeof createServices>;
export type { GameSession, SessionView, MoveAttempt } from './gameSession';
export type { MatchView, Placement, TournamentView, CreateTournament } from './tournaments';
export type { PlayerSummary } from './players';
export type { OpenGame } from './lobby';
