# Decisions and assumptions

The brief said "don't stop to ask me questions; write your assumptions down and keep
going." This is that list, newest at the bottom of each section. Change anything here and
the matching code is easy to find from the note.

## Process

- **No sub-agents.** Impeccable ships five helper agents (`.claude/agents/impeccable-*.md`).
  The brief forbids sub-agents, so every Impeccable step that would spawn one was run
  in-thread using its "degraded" instructions, and is marked **degraded** where it is
  recorded.
- **No interview round.** Impeccable normally interviews the owner before writing
  `PRODUCT.md` and shows a decision page before building. Both were skipped, because the
  brief says not to stop for questions. `PRODUCT.md` says in its first lines that it was
  inferred from the brief.
- **Impeccable telemetry off.** Every CLI call ran with `DO_NOT_TRACK=1`, in line with the
  brief's privacy stance. This also means no catalog "challengers" for the concept roll.
- **Impeccable placement.** Its installer detected the git root and installed into
  `/home/user/TigerChess/.claude`. It was moved into `school-chess/.claude`, so the whole
  project lives in one folder. `.claude/settings.local.json` (Impeccable's hooks) is
  git-ignored.

## Stack and tooling

- **TypeScript 6.0.3, not 7.x.** TypeScript 7 (the Go port) is the newest major, but
  dependency-cruiser and some tools read TypeScript through its JavaScript API, which 7.x
  changed. 6.0.3 is the newest 6.x and is safe.
- **Vite 8, React 19, Vitest 5.** Current stable versions as of 2026-12-05.
- **Playwright pinned to 1.63.0**, the version preinstalled with Chromium in this build
  environment. On a new machine, run `npx playwright install chromium` once.
- **No router library.** A tiny hash router (`#/play/computer`, `#/styleguide`, ...) is
  enough. It works on any static host with no server rewrites, and is one fewer
  dependency.
- **Stockfish files are copied, not imported.** The `stockfish` npm package is 161 MB
  because it ships every build. It is a devDependency, and `scripts/copy-engine.mjs`
  (run before `dev` and `build`) copies only `stockfish-19-lite-single.js` and `.wasm`
  into `public/engine/`. That folder is git-ignored and regenerated.
- **@dnd-kit added** for drag-and-drop seeding. Native drag-and-drop does not work on
  touchscreens, and many Chromebooks have one. Up and down buttons are also there for
  keyboard users.

## Assets and licenses

- **No lila sounds at all.** lila's `COPYING.md` lists its default sounds as non-free and
  its other sound sets as AGPL or CC BY-NC-SA. Our sounds are short tones made with the
  Web Audio API in our own code. Sound is **off by default** (shared classrooms) and can
  be turned on in Settings.
- **Piece sets:** cburnett (default, GPLv2+), merida (GPLv2+), chessnut (Apache-2.0).
  Those are the most readable sets in lila whose licenses work with GPL-3.0.
- **Board themes:** "School" (our own blue squares) and "Classic" (chessground's own
  brown board, GPL-3.0).
- **The school logo is not GPL.** The teacher supplied it; it is the school's trademark,
  used with its permission. It is cut to a circle with transparent corners (the original
  had white corners, which would show on the dark page) and shipped as two WebP sizes
  (34 KB and 15 KB) plus a PNG favicon and a home-screen icon. THIRD_PARTY.md and the About
  page say it is not covered by the GPL. The old SVG knight favicon was removed.

## Chess rules

- **Automatic draws** on threefold repetition, the fifty-move rule, stalemate and
  insufficient material. Kids are not expected to "claim" a draw. This matches Lichess.
- **Running out of time** loses, unless the opponent cannot possibly checkmate (for
  example a lone king). Then it is a draw, as in FIDE rules.
- **The clock starts after White's first move.** Before that nobody's time runs, the same
  as on Lichess. "Abort" is offered while fewer than 2 moves have been played.
- **Low-time warning** shows when a clock is at or below 20 seconds, or a quarter of the
  starting time if that is less. The warning is red, plus the words "Low time".
- **Takebacks and hints only against the computer.** A takeback undoes the player's last
  move and the bot's reply. A hint draws an arrow from a short engine search (Stockfish
  level 4 settings). If the engine is unavailable, the hint is a random safe capture.
- **Promotion** always asks (queen, rook, bishop, knight). There is no auto-queen, because
  learning underpromotion is part of chess.

## Bots

- **Six Stockfish levels named after the pieces** (Pawn → King), so the order is obvious to
  kids, plus two learning bots, "Wanderer" (random) and "Grabber" (captures first).
  Settings are in RESEARCH.md §4. **The ratings shown are rough guesses**, labeled "about".
- **Stockfish is offered only for standard chess.** The lite build does not know variants.
  In King of the Hill only the two learning bots are offered; they work for any variant
  through the Variant port.

## Ratings

- **Elo, starting at 1000**, K = 40 below 2300 and 20 above (FIDE's rule for players under
  18). Only games between two guest profiles are rated: pass-and-play, two-tab and
  tournament games. Bot games are not rated.
- A forfeit is **not** rated (no game was played). A tournament result typed in by hand
  **is** rated, because it was a real game played on a physical board.

## Tournaments

- **Byes go to the top seeds**: empty slots are padded at the end of the seed list and
  placed by brackets-manager's `inner_outer` ordering. See RESEARCH.md §3.
- **Higher seed has White in game 1**, and colors alternate after that. In a tiebreak
  replay, colors are swapped from the previous game.
- **Armageddon**: Black has draw odds. The person with White in the last game gets Black.
  Our clock has no time odds; the match card suggests 5 vs 4 minutes for over-the-board
  play.
- **A withdrawal** forfeits the player's current match and every later match.
  **A no-show** forfeits one match only.
- **Grand-final reset is on by default.** That is fairer, because nobody is out after a
  single loss. It can be turned off in the wizard.
- **Seeding by rating**: ties are broken by name, A–Z, so the result is deterministic.
  **Random seeding** uses a seed stored with the tournament, so a rebuild gives the same
  bracket.
- **Match keys** look like `W1-3` (winners bracket, round 1, match 3), `L2-1` (losers
  bracket), `GF1` and `GF2` (grand final, and its reset).
- **Event log**: undo removes an event, and override replaces it. Undo is only offered for
  the *latest* event on that match. Any change triggers a full deterministic rebuild.

## Building and shipping

- **`npm run build` runs typecheck and lint first**, so a type error or a broken
  dependency rule can never be shipped. `npm run check` adds the unit tests.
- **"Lint" means dependency-cruiser.** The brief asked for dependency-cruiser in
  `npm run lint`. Strict TypeScript (`strict`, `noUncheckedIndexedAccess`) covers much
  of what ESLint would catch, so ESLint was not added (one fewer tool and dependency
  tree).
- **Hash router (`#/...`)**, as noted above: it works from any folder on any static host.
  `base: './'` in `vite.config.ts` makes every asset path relative for the same reason.
- **Heavy screens load on demand.** The wizard, the tournament screen, the projector,
  review and the style guide are `React.lazy` chunks. The bracket library (about 50 KB
  gzipped) and pgn-viewer are only downloaded when those screens open.
- **Only `public/pieces/` (and the generated `public/engine/`) are public assets.** Fonts
  and CSS go through Vite and get hashed file names.
- **Content-Security-Policy in the build only.** `vite.config.ts` adds a CSP meta tag that
  allows only our own origin (`default-src 'self'`, `connect-src 'self'`, workers and wasm
  from self). It is left out in `npm run dev` because Vite's dev server injects inline
  scripts.

## Library workarounds

- **`uuid` override (`^11.1.1`).** brackets-manager depends on uuid 9, which has a
  moderate advisory (GHSA-w5hq-g745-h8pq, buffer bounds in v3/v5/v6). The fix
  `npm audit` suggested was to downgrade brackets-manager to 1.5.10, which breaks the
  API. We override uuid to 11.1.1 instead; brackets-manager only calls `v4()`, which is
  unchanged. Unit and end-to-end tournament tests pass with it.
- **i18next advisory accepted.** `npm audit` reports a moderate advisory in i18next
  < 26.3.4 (deepExtend can be made to recurse into built-ins, a denial of service). The
  copy that runs is compiled into brackets-viewer's prebuilt bundle, and the only data it
  merges is our own constant label list (`WORDS` in `Bracket.tsx`). No user input reaches
  it. Revisit when brackets-viewer updates.
- **The `events` npm package (MIT) is a runtime dependency.** brackets-manager extends
  Node's `EventEmitter`. Vite does not polyfill Node built-ins for the browser, so without
  it the bracket code crashes when it loads.
- **pgn-viewer's stylesheet is imported through a Vite alias.** The package's `exports`
  map hides `dist/lichess-pgn-viewer.css`, so `vite.config.ts` points the import straight
  at the file.
- **pgn-viewer's stylesheet leaks onto every board.** It includes chessground's base CSS
  unscoped, including `.cg-wrap { height: 0; padding-bottom: 100% }` and a global
  `cg-board` background. Once the review screen had loaded, later game boards were drawn
  twice as tall. `board.css` now overrides both with more specific selectors
  (`.diagram .cg-wrap`, `.board-school cg-board`, `.board-classic cg-board`).
- **brackets-viewer's own words are replaced** through its `addLocale()` API ("Winners
  bracket", "Loser of W1-2", "Bye") instead of its abbreviations ("WB", "LB").
- **The brackets-viewer bundle also contains** brackets-manager, a memory database,
  i18next and a browser language detector (see THIRD_PARTY.md). We use its rendering only;
  the bracket logic runs in our adapter.

## Testing hooks

- **`?seed=N` seeds the learning bots only.** It makes Wanderer and Grabber repeatable so
  the end-to-end test can always checkmate the same way. Stockfish, ids and random seeding
  are not affected.
- **The board exposes `data-fen`.** The end-to-end test reads the position from it instead
  of guessing from pixels. It is the same FEN the board is drawing, so it reveals nothing
  extra.
- **Test limits.** The brief allowed at most 5 unit test files and 2 Playwright flows.
  Both are used in full, table-driven. Third-party libraries and UI components are not
  tested directly.

## Design process

- **Impeccable's detector and audit binary were not run.** They download and run a helper
  program and can upload reports to an online account. The brief limits the skills to
  design guidance and the site to no outside services, so the audit was done in this
  session with our own Playwright checks and a review of every screenshot. Results:
  DESIGN-RULES.md §7.
- **Focus ring (first, light theme): navy on light surfaces, orange on the navy header.**
  Orange on white paper measured 2.4:1, below the 3:1 a focus indicator needs. Superseded
  by the dark theme below, where one orange ring passes everywhere.
- **Design skills are not committed.** The Impeccable and frontend-design skill files
  (`.claude/`) and Impeccable's working folder (`.impeccable/`) are development tools with
  their own licenses, so they are git-ignored. `skills-lock.json` records the
  frontend-design version that was used.
- **A variant names its own win.** `Variant.winWords` ("King reached the center") is copied
  onto the finished game, so a new variant does not need a change to the caption code.

## Dark theme from the school logo

The teacher sent the school logo and asked for its colors, a "shadcn and web3" look, and
dark mode instead of white. That request replaces the first direction's light page and
its bans on gradients, glows and glass (DESIGN-RULES.md §2 and §3 say how far each now
goes). Assumptions made while doing it:

- **"shadcn" means its look and token system, not its toolchain.** shadcn/ui is a set of
  copy-in React components built on Radix and Tailwind. This project already uses Radix
  primitives and plain CSS, so the look was rebuilt with shadcn's semantic token names
  (`--background`, `--foreground`, `--card`, `--muted`, `--primary`, `--ring`, ...) and
  its component habits (outline and ghost buttons, rounded-full badges, a muted tab track,
  10–14px radii). No Tailwind, no shadcn CLI, no new dependencies, and no change to any
  component's behavior.
- **"web3" means a light touch.** Two soft glows behind the page (logo blue and orange), a
  faint grid that fades out, a glass header, glowing primary buttons, and gradient text
  for the home headline only. No crypto imagery, no wallets, no animated gradients, no
  neon outside the logo's colors.
- **Colors come from the logo**: royal blue `#0033A1` (selected and running states),
  periwinkle `#95ABD6` (edges and the eyebrow label) and orange `#FF6C0E` (the one primary
  action, the focus ring, the last move). The page is a deep navy `#060A17`, not black,
  so it belongs with the logo blue.
- **Text colors were tuned for the dark page**, not taken straight from the logo: the
  secondary text is `#93A0C4` (7.6:1), links `#B4C6F2` (11.6:1), and control borders
  `#5464A0` (3.5:1). `npm run contrast` checks 21 pairs, and follows `var()` aliases.
- **Boards stay light.** Black pieces on a dark square of a dark page would be hard to see
  for young players, so the School board uses light periwinkle squares (`#DCE4F6` /
  `#8399D2`) in a dark glowing frame. Captured pieces and the promotion choices also sit on
  light backgrounds.
- **One orange focus ring everywhere.** It measures 7.0:1 on the page and 6.1:1 in
  dialogs, so the light theme's two-color focus rule is no longer needed.
- **Glass only where it is cheap.** `backdrop-filter` blurs are slow on low-end
  Chromebooks, so only the sticky header (14px) and the dialog scrim (3px) use one. The page
  glows are fixed gradient layers with no blur filter.
- **The header is 64px and sticky** (it was 56px and scrolled away). The game screen's
  board-size hook reads a `HEADER = 64` constant, and every route change now scrolls to the
  top, so the header never covers the board.
- **Atkinson Hyperlegible stays.** shadcn's default font is Geist or Inter, but Atkinson was
  chosen for young readers (letters that can't be confused) and is already self-hosted.
  Titles are set at weight 800 so they hold on the dark page.
- **Printing stays light.** The print style switches every token back to black on white
  and drops the glows, so placements print cleanly and use little ink.
- **`color-scheme: dark`** and a dark `theme-color` are set, so native scrollbars and form
  controls match. There is no light/dark toggle: the request was "make it dark mode", and
  one theme keeps the CSS simple.
