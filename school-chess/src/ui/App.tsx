// The app shell: header, routes, footer.
// SPDX-License-Identifier: GPL-3.0-or-later
import '@fontsource-variable/atkinson-hyperlegible-next';
import '@fontsource-variable/atkinson-hyperlegible-mono';
import './theme/app.css';
import './theme/board.css';
import './theme/pieces.css';
import { House, Settings as SettingsIcon, Trophy, Users } from 'lucide-react';
import { type ReactNode, Suspense, lazy, useEffect } from 'react';
import type { AppServices } from '../application/services';
import { BrandMark } from './components/icons';
import { PlayerChip } from './components/players';
import { ServicesContext, usePlayers } from './context';
import { type Route, href, useRoute } from './router';
import { About } from './screens/About';
import { GameScreen } from './screens/GameScreen';
import { Games } from './screens/Games';
import { Home } from './screens/Home';
import { NotFound } from './screens/NotFound';
import { PlayComputer } from './screens/PlayComputer';
import { PlayFriend } from './screens/PlayFriend';
import { Players } from './screens/Players';
import { SettingsScreen } from './screens/Settings';
import { Tournaments } from './screens/Tournaments';
import { SOURCE_URL } from './source';

// The heavy screens (bracket drawing, game review, drag-and-drop seeding) load on first use.
const Projector = lazy(() => import('./screens/Projector').then((m) => ({ default: m.Projector })));
const Review = lazy(() => import('./screens/Review').then((m) => ({ default: m.Review })));
const Styleguide = lazy(() => import('./screens/Styleguide').then((m) => ({ default: m.Styleguide })));
const TournamentScreen = lazy(() => import('./screens/TournamentScreen').then((m) => ({ default: m.TournamentScreen })));
const TournamentWizard = lazy(() => import('./screens/TournamentWizard').then((m) => ({ default: m.TournamentWizard })));

const loading = <p className="muted">Loading…</p>;


const TITLES: Partial<Record<Route['name'], string>> = {
  home: 'Home',
  'play-computer': 'Play the Computer',
  'play-friend': 'Play a Friend',
  game: 'Game',
  review: 'Review game',
  games: 'Past games',
  players: 'Players',
  tournaments: 'Tournaments',
  'tournament-new': 'New tournament',
  tournament: 'Tournament',
  settings: 'Settings',
  styleguide: 'Style guide',
  about: 'About',
  'not-found': 'Page not found',
};

function screen(route: Route): ReactNode {
  switch (route.name) {
    case 'home':
      return <Home />;
    case 'play-computer':
      return <PlayComputer />;
    case 'play-friend':
      return <PlayFriend />;
    case 'game':
      return <GameScreen key={route.id} id={route.id} />;
    case 'review':
      return <Review key={route.id} id={route.id} />;
    case 'games':
      return <Games />;
    case 'players':
      return <Players />;
    case 'tournaments':
      return <Tournaments />;
    case 'tournament-new':
      return <TournamentWizard />;
    case 'tournament':
      return <TournamentScreen key={route.id} id={route.id} {...(route.tab ? { tab: route.tab } : {})} />;
    case 'projector':
      return <Projector key={route.id} id={route.id} />;
    case 'settings':
      return <SettingsScreen />;
    case 'styleguide':
      return <Styleguide />;
    case 'about':
      return <About />;
    default:
      return <NotFound />;
  }
}

function Shell() {
  const route = useRoute();
  const players = usePlayers();
  const section =
    route.name.startsWith('tournament') || route.name === 'projector'
      ? 'tournaments'
      : route.name === 'players'
        ? 'players'
        : route.name === 'settings'
          ? 'settings'
          : 'home';

  useEffect(() => {
    document.title = `${TITLES[route.name] ?? 'IMSA West Chess'} · IMSA West Chess`;
    if (route.name !== 'game') window.scrollTo(0, 0);
  }, [route.name, 'id' in route ? route.id : '']);

  if (route.name === 'projector')
    return (
      <Suspense fallback={loading}>
        <Projector id={route.id} />
      </Suspense>
    );

  const nav = [
    { id: 'home', label: 'Home', icon: House, path: '/' },
    { id: 'tournaments', label: 'Tournaments', icon: Trophy, path: '/tournaments' },
    { id: 'players', label: 'Players', icon: Users, path: '/players' },
    { id: 'settings', label: 'Settings', icon: SettingsIcon, path: '/settings' },
  ];

  return (
    <div className="app">
      <a className="visually-hidden" href="#main">
        Skip to content
      </a>
      <header className="app-header">
        <a className="brand" href={href('/')}>
          <BrandMark />
          IMSA West Chess
        </a>
        <nav className="app-nav" aria-label="Main">
          {nav.map((n) => (
            <a key={n.id} href={href(n.path)} aria-current={section === n.id ? 'page' : undefined}>
              <n.icon size={20} aria-hidden="true" />
              <span className="nav-label">{n.label}</span>
            </a>
          ))}
        </nav>
        <PlayerChip players={players} />
      </header>
      <main id="main" className={`app-main${route.name === 'tournament' ? ' wide' : ''}${route.name === 'game' ? ' game-route' : ''}`} tabIndex={-1}>
        <Suspense fallback={loading}>{screen(route)}</Suspense>
      </main>
      <footer className="app-footer">
        <a href={SOURCE_URL} rel="noopener noreferrer" target="_blank">
          Source code
        </a>
        <span>Free software, GPL-3.0-or-later.</span>
        <span>Nothing you do here leaves this computer.</span>
        <a href={href('/about')}>About and credits</a>
      </footer>
    </div>
  );
}

export function App({ services }: { services: AppServices }) {
  return (
    <ServicesContext.Provider value={services}>
      <Shell />
    </ServicesContext.Provider>
  );
}
