# Research notes

Phase 0 research for IMSA West Chess, done before any app code was written. Every claim
below was checked against the library's own published files (the npm tarball, unpacked and
read) or the upstream source named in the Sources list. Checked on 2026-12-05.

## 1. Why each library

| Need | Choice | Why this one | Alternatives looked at |
|---|---|---|---|
| Draw the board | **@lichess-org/chessground 10.5.0** | The board Lichess uses: fast, no framework, touch and mouse, legal-move dots, premoves, arrows, keyboard-friendly selection. Small (≈ 40 KB min). GPL-3.0-or-later, same as us. The API is one function, `Chessground(el, config)`, returning an `Api` with `set()`, `move()`, `toggleOrientation()`, `setAutoShapes()`, `destroy()`. That fits one React wrapper we own. | Third-party React wrappers (`react-chessground` and similar): stale, pin old chessground versions, and the brief forbids them. |
| Chess rules | **chessops 0.15.2** | Complete rules (castling, en passant, promotion, check, mate, stalemate, insufficient material), FEN/SAN/PGN, **8 variants behind one `Position` class** (`chessops/variant`), and a `compat` module written for chessground. Pure TypeScript, tree-shakable subpath exports (`chessops/chess`, `chessops/fen`, ...). | chess.js: no variants, no chessground helpers. Writing our own: high risk, no benefit. |
| Game review | **@lichess-org/pgn-viewer 2.7.3** | Shows a PGN with a board, move list and controls. Themeable through `--c-lpv-*` CSS variables. The defaults point at lichess.org (`lichess: 'https://lichess.org'` in `dist/config.js`, plus "Practice with computer" and "Analysis board" menu links), so we set `lichess: false` and turn both menu items off. | Building our own review screen: more code, worse result. |
| Computer opponent | **stockfish 19.0.1 (nmrugg Stockfish.js), lite single-threaded build** | The README's own recommendation: "most likely, you should use the lite single-threaded engine because it is fast and does not require any complicated setup". About 1.8 MB (`.js` + `.wasm`). It needs no `SharedArrayBuffer`, so no COOP/COEP headers, so it works on any static host. It speaks UCI over `postMessage` in a Worker. | Full NNUE build (≈ 94 MB): far too large for school Wi-Fi. Multi-threaded lite: needs cross-origin isolation. `@lichess-org/stockfish-web`: AGPL-3.0, and its README says it is "not straight-forward to load". |
| Brackets | **brackets-manager 1.11.1 + brackets-viewer 1.9.1** | Real double elimination with BYEs, losers-bracket drop orderings, a grand final with an optional reset, forfeits, and final standings. Storage is a small CRUD interface we can back with localStorage. The viewer draws the result and can be restyled through CSS variables. MIT / ISC. | Writing our own double-elimination engine: the losers-bracket drop pattern is easy to get wrong. Challonge/Toornament: outside services, not allowed. |
| Accessible widgets | **radix-ui 1.8.2** (unstyled primitives) | Focus trapping, `aria-*`, Escape and arrow-key handling for Dialog, RadioGroup, ToggleGroup, Switch and Tabs, with zero styles of its own. We style everything. | Headless UI: similar, but Radix covers more of the widgets we need. |
| Drag-and-drop seeding | **@dnd-kit/core + sortable** | Works with mouse, **touch** and **keyboard**, and announces moves to screen readers. Native HTML5 drag-and-drop does not work on touchscreens. | Native DnD: no touch. Up/down buttons only: also provided, as the keyboard fallback. |
| Boundary rule | **dependency-cruiser 18.9** | Fails `npm run lint` when a file imports across a forbidden layer boundary. Rules are plain regex paths. | ESLint `import/no-restricted-paths`: needs the ESLint import plugin stack; harder to read. |
| Fonts | **Atkinson Hyperlegible Next + Mono** via `@fontsource-variable/*` 5.3.0 | Made by the Braille Institute for low-vision readers; letters such as `I l 1` and `O 0` are clearly different, which helps young readers. OFL 1.1. Bundled by Vite, so it is self-hosted. | Google Fonts link: a third-party request; not allowed. |

## 2. The chessops ↔ chessground pattern

chessground only draws. It knows nothing about the rules. chessops knows the rules and
draws nothing. They meet in one place: our `<Board>` component, fed by our Variant adapter.

1. **Position → board.** After every move the adapter computes, from the chessops
   `Position`:
   - `fen`: `makeFen(pos.toSetup())`
   - `turnColor`: `pos.turn`
   - `check`: `pos.isCheck()`
   - `movable.dests`: `chessgroundDests(pos)` from `chessops/compat`, a
     `Map<SquareName, SquareName[]>`
   - `lastMove`: `chessgroundMove(move)`, which gives `[from, to]`

   `<Board>` passes these to `ground.set({...})`. chessground then allows only legal
   moves and shows the dots.
2. **Board → move.** chessground calls `movable.events.after(orig, dest)`. We do **not**
   trust chessground's own piece move. We build `{ from, to }`, ask the Variant whether a
   promotion choice is needed (a pawn reaching the last rank), show our promotion dialog
   if it is, then call the use case `submitMove`. The use case validates the move with
   the Variant, plays it, and returns the new position. `<Board>` is then re-synced from
   that position. So the board always shows the domain's truth.
3. **Castling.** `chessgroundDests` deliberately includes *both* castling targets
   (`e1→g1` and `e1→h1`) so that chessground's `rookCastles` option works. chessops
   stores castling internally as "king takes own rook" (`e1h1`). Our adapter calls
   `pos.normalizeMove()` on whatever chessground reports, and converts back to standard
   UCI (`e1g1`) when it stores the move or talks to Stockfish.
4. **Engine moves** come back as UCI (`bestmove e7e5`). The same adapter parses them
   (`parseUci`), normalizes, plays, and re-syncs the board with animation.
5. **SAN** for the move list comes from `makeSan(pos, move)`, computed *before* the move
   is played. Typed keyboard moves go the other way with `parseSan(pos, text)`.
6. **Variants**: `defaultPosition(rules)` / `setupPosition(rules, setup)` from
   `chessops/variant` give a `Position` subclass for `'chess'`, `'kingofthehill'`, and the
   others. `isVariantEnd()` and `variantOutcome()` report a variant win, such as a king
   reaching the centre in King of the Hill. The rest of the pattern does not change, which
   is why a variant can be added inside `src/variants/` alone.

## 3. Double elimination with brackets-manager

Read from `brackets-model/dist/input.d.ts`, `brackets-manager/dist/base/stage/creator.js`,
`ordering.js`, `helpers.js`, `base/updater.js` and `reset.js` (1.11.1).

**Seeding.** `create.stage({ type: 'double_elimination', seeding, settings })`. The
`seeding` array is in seed order, and `null` means a BYE. The winners-bracket round 1 is
placed with `settings.seedOrdering[0]`, which defaults to **`inner_outer`**: seed 1 vs the
last slot, then 2 vs second-to-last, and so on. `settings.size` must be a power of two.

**Byes.** We pad the seeding to the next power of two by putting `null`s **at the end**, so
the empty slots are the lowest "seeds". `inner_outer` then pairs each BYE with a top seed:
with 13 entrants in 16 slots, seeds 1, 2 and 3 get byes. A BYE-vs-BYE match is impossible:
with *n* entrants and *P* slots, *P*/2 < *n* ≤ *P*, so there are fewer than *P*/2 BYEs, and
`inner_outer` never pairs two bottom-half slots. We do **not** set `balanceByes`, because it
spreads BYEs around and would take byes away from the top seeds. Our tests check
"no BYE vs BYE" and "byes go to seeds 1..k" for 5 and 13 entrants. BYE winners advance
automatically. The BYE "loser" drops into the losers bracket as a BYE too, and the
library propagates that (`propagateByeWinners`).

**Losers-bracket drop.** A winners-bracket loser drops into the losers bracket.
`seedOrdering[1]` orders the round-1 losers as they enter LB round 1. `seedOrdering[2..]`
orders the losers that drop into each later "minor" LB round. When these are not given,
the defaults come from `defaultMinorOrdering`:

| Slots | Defaults |
|---|---|
| 4 | `natural`, `reverse` |
| 8 | `natural`, `reverse`, `natural` |
| 16 | `natural`, `reverse_half_shift`, `reverse`, `natural` |
| 32 | `natural`, `reverse`, `half_shift`, `natural`, `natural` |
| 64 | `natural`, `reverse`, `half_shift`, `reverse`, `natural`, `natural` |

These alternate where the drops land, so two players are unlikely to meet twice early. We
keep the defaults.

**Grand final and reset.** `settings.grandFinal`:
- `'simple'`: one match between the WB winner and the LB winner.
- `'double'`: `createGrandFinal` makes **two** matches. After match 1, **both** opponents
  are copied into match 2, whoever won. The library's
  `getGrandFinalDecisiveMatch('double', matches)` treats match 1 as decisive if
  `opponent1` (the WB winner) won it, and match 2 otherwise.

  So our domain marks GF match 2 as **"not needed"** when the WB winner takes match 1.
  `get.finalStandings()` already uses the decisive match.

Our toggle "Grand final reset" maps on → `'double'` and off → `'simple'`.

**Match-result reset, and why we rebuild instead.** `reset.matchResults(id)` undoes one
result but throws `'The match is locked.'` once any following match has started
(`status >= Running`). It also refuses matches that are controlled by child games. A
teacher who finds a wrong result three rounds later could not fix it that way.

So the source of truth is **our own append-only event log** (game recorded, result
entered, forfeit, withdrawal). The bracket is a *projection* of it:

1. Create a fresh in-memory brackets-manager database.
2. Create the stage from the stored seeding.
3. Replay the events in order. A match's series result goes to `update.match` only once
   our domain says the series is decided.
4. Then apply the automatic forfeits for withdrawn players, until nothing changes.

Undo removes an event; override replaces one. Then we rebuild. The storage gives IDs
counting up from 0 in insertion order, so the rebuild is deterministic. Our own match keys
(`W1-3`, `L2-1`, `GF1`) are derived from group, round and match number, never from storage
IDs. The rebuilt database is cached in localStorage, tagged with the event-log length and
the last event id, so the bracket screen opens without replaying every time.

**Best-of and draws stay in our domain.** In elimination, brackets-manager wants a winner
(`ensureNotTied`). It has child games (`matchesChildCount`), but its draw handling does not
fit chess. So our domain runs the series: colors alternate (the higher seed has White in
game 1), half points for draws, and when a series is tied the draw rule applies:

| Rule | What happens |
|---|---|
| `replay` | Replay with colors swapped until someone wins. |
| `armageddon` | One game in which a draw counts as a win for Black. |
| `higher-seed` | The higher seed advances. |
| `replay-then-armageddon` (default) | One replay with colors swapped; if that is drawn too, an armageddon game. |

Only the decided series goes to the bracket, as a `win` plus the score (for example 2–1).

## 4. Stockfish strength settings

From the engine itself (`uci` sent to `stockfish-19-lite-single`, run in Node):

```
id name Stockfish 19 Lite WASM
option name Threads type spin default 1 min 1 max 1
option name Hash type spin default 16 min 1 max 33554432
option name MultiPV type spin default 1 min 1 max 256
option name Skill Level type spin default 20 min 0 max 20
option name UCI_LimitStrength type check default false
option name UCI_Elo type spin default 1320 min 1320 max 3190
```

From Stockfish's source (`src/search.h`, `src/search.cpp`, master):

- `Skill Level` 0–20. Below 20 the engine searches with **MultiPV ≥ 4**. At depth
  `1 + level` (or at the end of the search if the depth limit is lower) it picks one of
  those moves with a random rule, `weakness = 120 − 2·level`. Lower levels pick worse
  moves more often.
- `UCI_LimitStrength` + `UCI_Elo` (1320–3190) is converted into a fractional skill level
  with a cubic formula, anchored to CCRL-style *engine* Elo at 60 s + 0.6 s. That floor
  (1320) is still far too strong for a beginner in first grade. It is also not on a
  human scholastic scale.
- `go depth N` caps how deep it looks; `go movetime T` caps time. Both make it weaker.
  Depth matters most at low levels. Movetime keeps it quick on a slow Chromebook.

**How Lichess does it** (studied in `lichess-org/fishnet`, `src/api.rs`, GPL-3.0; not
copied): 8 levels. Each sets `Skill Level` −9, −5, −1, 3, 7, 11, 16, 20, with
`go movetime` 50–1000 ms and `depth` 5, 5, 5, 5, 5, 8, 13, 22. Lichess's engine build
accepts **negative** skill levels; ours does not (min 0, checked above). So the bottom of
Lichess's table cannot be copied even in principle.

**Our own table** (in `src/domain/game/bots.ts`). Six named levels (chess pieces,
an order kids already know) plus two in-house "learning" bots for the youngest players:

| Level | Name | Engine | Skill Level | depth | movetime | Approx. rating* |
|---|---|---|---|---|---|---|
| L1 | Wanderer | simpleBot, random legal move | – | – | – | ≈ 100 |
| L2 | Grabber | simpleBot, captures first, else random | – | – | – | ≈ 300 |
| 1 | Pawn | Stockfish lite | 0 | 1 | 50 ms | ≈ 600 |
| 2 | Knight | Stockfish lite | 3 | 2 | 100 ms | ≈ 850 |
| 3 | Bishop | Stockfish lite | 6 | 4 | 150 ms | ≈ 1100 |
| 4 | Rook | Stockfish lite | 10 | 7 | 300 ms | ≈ 1450 |
| 5 | Queen | Stockfish lite | 15 | 11 | 500 ms | ≈ 1850 |
| 6 | King | Stockfish lite | 20 | 18 | 1000 ms | ≈ 2300+ |

\* **These ratings are rough guesses on a scholastic scale. They are not measurements.**
They come from where our depth and skill sit between Lichess's levels and Stockfish's own
Elo anchors. Calibrating them (bots playing each other, or tracking real results) is
listed in FUTURE.md. The UI shows them as "about 600".

Each search is sent as `position fen <fen>` then `go depth D movetime T`. Cancelling sends
`stop` and ignores the `bestmove` that follows, tagged by a request id. A new game sends
`ucinewgame`. The worker never blocks the UI thread. If the engine fails to load (for
example the `.wasm` is missing), the game falls back to the Grabber bot and says so.

## 5. Why we are not self-hosting lila

[lila](https://github.com/lichess-org/lila) is the whole Lichess server: Scala 3 on the
JVM, MongoDB, Redis, a separate WebSocket server (lila-ws), and a separate analysis
network (fishnet). Its onboarding guide asks for several GB of RAM and a database seeded
with test data before it starts. For one school this means:

- **Operations.** It needs a server, a database and upkeep. The brief rules out hosting,
  databases and Docker in this phase. lila is built for a site with millions of users,
  not for 30 kids.
- **License.** lila is **AGPL-3.0**: anyone using a modified version over a network must
  be offered its source. We could do that, but every change would mean forking a huge
  Scala codebase. Our own GPL-3.0 front end is far smaller.
- **Privacy.** lila is designed around accounts, email, and outside services: its
  `COPYING.md` lists Cloudflare, Stripe, YouTube, Twitch, Amazon SES and others. We want a
  site that makes **no** outside calls and stores nothing off the device.
- **Fit.** Kids need three big buttons, not a full chess portal. Scholastic double
  elimination is not a lila feature at all (lila has arenas and Swiss).

So we use the client-side parts Lichess publishes as separate libraries under the GPL:
chessground, chessops and pgn-viewer. lila itself is only read, for its asset licenses.

## 6. Smaller findings

- **Asset licenses** (lila `COPYING.md`): cburnett and merida pieces are GPLv2+, chessnut
  is Apache-2.0. All lila *sounds* are non-free, AGPL or CC BY-NC-SA, so we synthesize
  ours with Web Audio. Details are in THIRD_PARTY.md.
- **brackets-viewer packaging**: `package.json` says `main: ./dist/index.js`, but the
  tarball only ships `dist/brackets-viewer.min.js`, a webpack bundle that sets
  `window.bracketsViewer`. Our `<Bracket>` imports that file for its side effect and reads
  the global, typed through the package's `.d.ts`.
- **Stockfish files** must be served as `text/javascript` and `application/wasm`. Vite's
  dev server and any static host do this. The engine `.js` looks for its `.wasm` next to
  itself, so both live in `public/engine/`.
- **BroadcastChannel** (two-tab play) is same-origin, same-browser only, and never leaves
  the device. That is a good privacy fit. It only proves the `GameTransport` seam until a
  server exists.
- **localStorage** is about 5 MB per origin. A finished game (PGN plus metadata) is around
  1–2 KB, so thousands fit. The bracket cache can be rebuilt at any time and is the first
  thing dropped on a quota error.

## Sources

- chessground README and `src/config.ts`, `@lichess-org/chessground@10.5.0` tarball;
  https://github.com/lichess-org/chessground
- chessops README and `src/compat.ts`, `src/variant.ts`, `chessops@0.15.2` tarball;
  https://github.com/niklasf/chessops, https://niklasf.github.io/chessops/
- pgn-viewer `dist/config.js`, `scss/_lichess-pgn-viewer.lib.scss`,
  `@lichess-org/pgn-viewer@2.7.3`; https://github.com/lichess-org/pgn-viewer
- Stockfish.js README, `stockfish@19.0.1`; https://github.com/nmrugg/stockfish.js
- Stockfish `src/search.h` (`struct Skill`) and `src/search.cpp` (`Skill::pick_best`,
  MultiPV for skill); https://github.com/official-stockfish/Stockfish
- fishnet `src/api.rs` (`SkillLevel`), `src/stockfish.rs` (`go movetime ... depth ...`);
  https://github.com/lichess-org/fishnet
- @lichess-org/stockfish-web 0.6.1 README and `package.json` (AGPL-3.0-or-later)
- brackets-manager 1.11.1 `dist/` (creator, ordering, helpers, updater, reset),
  brackets-model 1.7.0 `dist/*.d.ts`, brackets-viewer 1.9.1 `dist/`;
  https://drarig29.github.io/brackets-docs/
- lila `COPYING.md` (asset licenses, external services);
  https://github.com/lichess-org/lila/blob/master/COPYING.md
- FIDE Rating Regulations, K-factor rule (K = 40 for players under 18 rated below 2300),
  used for our Elo: https://handbook.fide.com/chapter/B022024
