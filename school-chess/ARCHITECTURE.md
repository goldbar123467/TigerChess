# Architecture

IMSA West Chess is a static front end (Vite + React + TypeScript) built as an onion, also
called ports and adapters. The chess and tournament rules sit in the middle and know
nothing about React, the browser or any npm package. Everything that touches the outside
world (storage, the engine, other tabs, the bracket library, sound) is an adapter behind a
port, so it can be swapped without touching the rules.

## The onion

```mermaid
flowchart TB
  subgraph COMP["composition/ : the only place that wires things together"]
    direction TB
    subgraph OUTER["outer ring"]
      direction LR
      UI["ui/<br/>React screens<br/>&lt;Board&gt; owns chessground<br/>&lt;Bracket&gt; owns brackets-viewer<br/>&lt;GameReview&gt; owns pgn-viewer"]
      AD["adapters/<br/>localStorage repositories + migrate()<br/>Stockfish worker, simpleBot<br/>LocalTransport, BroadcastChannelTransport<br/>brackets-manager, GuestIdentity, sound"]
      VA["variants/<br/>chessops rule sets<br/>standard, King of the Hill"]
    end
    subgraph APP["application/ : use cases"]
      direction LR
      UC["games, players, tournaments, lobby<br/>GameSession (moves go out through a GameTransport)"]
    end
    subgraph DOM["domain/ : pure TypeScript"]
      direction LR
      RULES["game reducer, clocks, captions<br/>double-elimination series, event log<br/>Elo, seeding, players, settings"]
      PORTS["ports.ts<br/>Variant, EnginePort, GameTransport<br/>BracketPort, Repository, IdentityPort<br/>Clock, IdSource, SoundPort"]
    end
  end
  UI --> UC
  UI -.types only.-> RULES
  UC --> RULES
  UC --> PORTS
  AD -.implements.-> PORTS
  VA -.implements.-> PORTS
```

| Layer | Folder | May import | Never imports |
|---|---|---|---|
| Domain | `src/domain/` | other domain files | any npm package, Node built-ins, any other layer |
| Application | `src/application/` | domain | adapters, variants, ui, composition, npm packages |
| Variants | `src/variants/` | domain, `chessops` | adapters, application, ui |
| Adapters | `src/adapters/` | domain (ports and types), their own libraries | application, variants, ui, composition |
| UI | `src/ui/` | domain types, application, React, Radix, Lucide | adapters, variants, composition |
| Composition | `src/composition/` | everything | (nothing imports it except `src/main.tsx`) |

## The dependency rule

**Arrows only point inward.** A file may depend on its own layer or a layer closer to the
middle, never outward. The use cases talk to the outside world only through the
interfaces in `src/domain/ports.ts`; `src/composition/container.ts` decides which adapter
fills each port.

Each wrapped library also has exactly one owner:

| Library | Only imported by |
|---|---|
| `@lichess-org/chessground` | `src/ui/board/Board.tsx` |
| `brackets-viewer` | `src/ui/bracket/Bracket.tsx` |
| `@lichess-org/pgn-viewer` | `src/ui/review/GameReview.tsx` |
| `chessops` | `src/variants/` |
| `brackets-manager`, `brackets-model` | `src/adapters/brackets/` |

These rules are written in `.dependency-cruiser.cjs`. `npm run lint` checks them (and that
there are no import cycles), and `npm run build` runs lint first, so **a violation fails
the build**. To see it work, add `import 'chessops'` to any UI file and run `npm run lint`.

### How a move travels

1. The player drops a piece on `<Board>`. `GameScreen` calls `session.move(from, to)`.
2. `GameSession` (application) checks it is that player's turn and that the move is legal
   (through the `Variant` port), then **sends** a `move` message on its `GameTransport`.
   It does not change any state yet.
3. The transport delivers the message, to the same tab (`LocalTransport`) or to every tab
   (`BroadcastChannelTransport`). Each `GameSession` applies it in `receive()` with the
   pure domain reducer, saves the game through the `Repository` port and notifies the UI.
4. In a computer game, the session then asks an `EnginePort` (Stockfish in a Worker, or
   `simpleBot`) for a reply, which travels the same way.

Because every mode goes through the same path, a future network transport (see
FUTURE.md) is one more adapter, not a rewrite.

### Saved data

Every saved record carries `schemaVersion`. The local repositories
(`src/adapters/storage/localRepository.ts`) run `migrate()` from
`src/adapters/storage/migrations.ts` when they read an older version, then write the
upgraded record back. A record from a newer version, or one that does not parse, is left
alone and skipped. Tournaments are stored as an append-only event log; the bracket is
rebuilt from the log, so the bracket snapshots in storage are only a cache.

### Feature flags

`src/composition/flags.ts` holds the switches (`kingOfTheHill`, `twoTabPlay`, and
`puzzles` and `onlinePlay`, which are off because they are not built). For a quick test,
add `?flags=-kingOfTheHill` or `?flags=+puzzles` to the URL.

## How to add a variant

King of the Hill is the worked example. It took one entry in the registry and nothing in
the UI.

1. **Describe it** in `src/variants/registry.ts`. Any rule set chessops knows (`3check`,
   `atomic`, `antichess`, `horde`, `racingkings`, `crazyhouse`) needs only:

   ```ts
   export const threeCheck: Variant = chessopsVariant({
     key: 'threeCheck',
     rules: '3check',
     name: 'Three-check',
     description: 'Normal rules, plus: give check three times to win.',
     stockfish: false, // the lite Stockfish build plays standard chess only
     winWords: 'Three checks',
   });
   ```

   `winWords` is what the caption says when the variant's own rule ends the game
   ("Three checks. White wins.").
2. **Put it in the list** inside `createVariantRegistry`, behind a flag while it is
   unfinished: add `threeCheck` to `FeatureFlags` (`src/application/deps.ts`),
   `DEFAULT_FLAGS` (`src/composition/flags.ts`) and `VariantFlags`.
3. **Test the ending**: add one row to the `ENDINGS` table in `tests/game.test.ts`.

The "Rules" choice on Play a Friend and Play the Computer lists `variants.list()`, so the
new variant appears by itself. The learning bots play any variant through the port.
Stockfish levels are greyed out unless `stockfish: true`.

A rule set chessops does not know needs its own file in `src/variants/` that implements
the `Variant` interface in `src/domain/ports.ts`. Nothing outside `variants/` changes.

## How to add an adapter (example: Supabase)

Suppose a school later wants accounts and a shared database. The rules, the use cases and
the screens stay as they are. The work is:

1. **Write the adapters** in a new folder, e.g. `src/adapters/supabase/`:
   - `supabaseRepository.ts`: implements `Repository<T>` (`get`, `list`, `save`,
     `remove`, `subscribe`). `subscribe` can use Supabase Realtime. Keep `schemaVersion`
     on every row and reuse `migrate()` from `src/adapters/storage/migrations.ts`, so old
     exports still load.
   - `supabaseIdentity.ts`: implements `IdentityPort` (`current`, `signIn(profileId,
     secret)`, `signOut`, `subscribe`). The port already has the optional `secret`
     argument (`GuestIdentity` ignores it), so the sign-in screen needs only a password
     field. See FUTURE.md for the no-email account design.
   - Optionally `supabaseTransport.ts`: implements `GameTransport` over a Realtime
     channel, for play between two Chromebooks. A server should check moves (FUTURE.md).
2. **Wire them** in `src/composition/container.ts`. `createDeps` fills each port from an
   `Environment`. Add a `createSupabaseApp()` next to `createBrowserApp()`, or choose
   per port behind a feature flag (`onlinePlay`). This is the only file that names the
   new adapter.
3. **Allow it in the rules**: adapters may already import their own libraries, so
   `@supabase/supabase-js` needs no change to `.dependency-cruiser.cjs`. If you want the
   same "one owner" guarantee, add a rule like the others.
4. **Mind the privacy line.** Today the site makes no outside calls, and the
   Content-Security-Policy that `vite.config.ts` adds to the built page
   (`connect-src 'self'`) enforces that. Adding a
   server means adding its exact origin to `connect-src`, and updating the About page and
   README, which promise that nothing leaves the computer.

## Where things are

```
src/
  domain/        pure rules and the ports (ports.ts)
  application/   use cases, GameSession, services the UI calls
  variants/      chessops rule sets behind the Variant port
  adapters/      storage, engine, transports, brackets, identity, sound, clock
  composition/   container.ts (wiring), flags.ts, sampleData.ts
  ui/            App, router, screens, the three library wrappers, theme CSS
  main.tsx       entry: builds the app with composition and renders <App>
tests/           unit tests (5 files, table-driven)
e2e/             Playwright flows (2)
scripts/         copy-engine.mjs (Stockfish files), contrast.mjs (color check)
```
