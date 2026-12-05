# Third-party code and assets

IMSA West Chess is licensed **GPL-3.0-or-later** (see `LICENSE`). Everything below was
checked on 2026-12-05 against the published npm tarball (or the source file it came from):
its version, its license file and the API we call. Each license is compatible with
GPL-3.0-or-later. Nothing here is loaded from a CDN: npm packages are bundled by Vite, and
assets are copied into `public/` and served from our own origin.

## Runtime libraries (shipped to the browser)

| Name | Version | License | What we use it for | Attribution / notes |
|---|---|---|---|---|
| [@lichess-org/chessground](https://github.com/lichess-org/chessground) | 10.5.0 | GPL-3.0-or-later | Draws the board, drag and click-to-move, legal-move dots, arrows. Wrapped by our single `<Board>` component (`src/ui/board/Board.tsx`); no third-party React wrapper. We also use its `chessground.base.css` and the brown board from `chessground.brown.css` (Classic theme). | © Thibault Duplessis and the chessground contributors. |
| [chessops](https://github.com/niklasf/chessops) | 0.15.2 | GPL-3.0-or-later | Chess rules, legal moves, FEN, SAN, PGN, variants (via `chessops/variant`). `chessops/compat` supplies `chessgroundDests()` and `chessgroundMove()`. Used only inside `src/variants/` and adapters. | © Niklas Fiekas. |
| [@lichess-org/pgn-viewer](https://github.com/lichess-org/pgn-viewer) | 2.7.3 | GPL-3.0-or-later | Game review screen. Wrapped by our single `<GameReview>` component. Configured with `lichess: false` and the "Practice with computer" and "Analysis board" menu items turned off so it never links to lichess.org. Themed with its `--c-lpv-*` CSS variables. Its stylesheet also carries chessground's base CSS unscoped; `board.css` overrides the parts that would resize our own boards. | © Thibault Duplessis and contributors. Pulls in **snabbdom** 3.x (MIT) and embeds an icon font (Elusive Icons / Font Awesome subset, SIL OFL 1.1) as a data URI. |
| [stockfish](https://github.com/nmrugg/stockfish.js) (Stockfish.js) | 19.0.1 | GPL-3.0 (engine); MIT (nmrugg's non-engine glue) | The computer opponent. Only the **lite, single-threaded** build (`stockfish-19-lite-single.js` + `.wasm`, about 1.8 MB) is copied into `public/engine/` by `scripts/copy-engine.mjs` and run in a Web Worker. No cross-origin isolation needed. | Stockfish © T. Romstad, M. Costalba, J. Kiiski, G. Linscott and the Stockfish developers. WebAssembly port © Nathan Rugg. The npm package is a **devDependency** (it is 161 MB with every flavor); only the two lite-single files ship. |
| [brackets-manager](https://github.com/Drarig29/brackets-manager.js) | 1.11.1 | MIT | Double-elimination bracket logic: seeding with BYEs, losers-bracket drops, grand final with optional reset. Used only in `src/adapters/brackets/`. | © Corentin Girard (Drarig29). Depends on **brackets-model** 1.7.0 (ISC) and **uuid** (MIT, used only in its verbose/event mode); we override uuid to 11.1.1 for a security fix (DECISIONS.md). |
| [brackets-viewer](https://github.com/Drarig29/brackets-viewer.js) | 1.9.1 | ISC | Draws the bracket. Wrapped by our single `<Bracket>` component; restyled with its CSS variables (`--primary-background`, `--win-color`, `--connector-color`, ...). | © Corentin Girard. Its prebuilt bundle (`dist/brackets-viewer.min.js`) also contains brackets-manager (MIT), brackets-memory-db (ISC), i18next 21 (MIT) and i18next-browser-languagedetector 6 (MIT). The language detector reads `navigator.language` and may store the key `i18nextLng` in localStorage. It makes no network requests (checked: no `fetch`/`XMLHttpRequest` in the bundle). |
| [events](https://github.com/browserify/events) | 3.3.0 | MIT | Node's `EventEmitter` for the browser. brackets-manager extends it, and Vite does not polyfill Node built-ins. | © Joyent, Inc. and other Node contributors; packaged by Irakli Gozalishvili (Browserify). |
| [react](https://react.dev), react-dom | 19.3.1 | MIT | UI. | © Meta Platforms, Inc. and affiliates. |
| [radix-ui](https://www.radix-ui.com/primitives) | 1.8.2 | MIT | Unstyled, accessible primitives: Dialog, RadioGroup, ToggleGroup, Switch, Tabs. We write all of the styling. | © WorkOS. |
| [@dnd-kit/core](https://dndkit.com), @dnd-kit/sortable, @dnd-kit/utilities | 6.3.x / 10.x / 3.x | MIT | Manual seeding by drag-and-drop in the create-tournament wizard. Works with mouse, touch and keyboard. | © Claudéric Demers. Added by us (not named in the brief): native HTML drag-and-drop does not work on touchscreens. |
| [lucide-react](https://lucide.dev) | 1.88.0 | ISC | Interface icons (one 2px stroke family). Chess pieces are never drawn with Lucide. | © Lucide contributors; parts © Cole Bemis (Feather, MIT). |

## Fonts (self-hosted, bundled from npm)

| Name | Version | License | Use | Attribution |
|---|---|---|---|---|
| Atkinson Hyperlegible Next, via [@fontsource-variable/atkinson-hyperlegible-next](https://fontsource.org/fonts/atkinson-hyperlegible-next) | 5.3.0 | SIL OFL 1.1 | All interface text. | © Braille Institute of America, Inc. Designed by Applied Design Works with Elliott Scott, Megan Eiswerth, Linus Boman and Theodore Petrosky. |
| Atkinson Hyperlegible Mono, via @fontsource-variable/atkinson-hyperlegible-mono | 5.3.0 | SIL OFL 1.1 | Clocks, move numbers, ratings. | © Braille Institute of America, Inc. |

The `.woff2` files are emitted into `dist/assets/` by Vite. No request ever goes to Google
Fonts or any other font host.

## Pieces and boards

Downloaded on 2026-12-05 from `lichess-org/lila` (`master`, `public/piece/<set>/*.svg`) and
committed under `public/pieces/`. Licenses are those given for each folder in lila's
[`COPYING.md`](https://github.com/lichess-org/lila/blob/master/COPYING.md). We checked
every SVG: no scripts and no external references.

| Asset | Files | License | Attribution |
|---|---|---|---|
| cburnett pieces (default) | `public/pieces/cburnett/*.svg` | GPL-2.0-or-later (used under GPL-3.0) | [Colin M.L. Burnett](https://en.wikipedia.org/wiki/User:Cburnett) |
| merida pieces | `public/pieces/merida/*.svg` | GPL-2.0-or-later (used under GPL-3.0) | Armando Hernandez Marroquin |
| chessnut pieces | `public/pieces/chessnut/*.svg`, `LICENSE.txt` | Apache-2.0 (compatible with GPL-3.0) | [Alexis Luengas](https://github.com/LexLuengas/chessnut-pieces) |
| Classic (brown) board | from `@lichess-org/chessground/assets/chessground.brown.css` | GPL-3.0-or-later (part of chessground) | chessground authors |
| School (blue) board | our own CSS/SVG in `src/ui/theme/board.css` | GPL-3.0-or-later | IMSA West Chess |

## School logo

| Asset | Files | License | Attribution |
|---|---|---|---|
| IMSA West logo | `src/ui/assets/imsa-west-logo.webp` (384px), `src/ui/assets/imsa-west-logo-sm.webp` (192px), `public/favicon.png`, `public/apple-touch-icon.png` | **Not GPL.** The school's trademark, used with the school's permission. | © Indiana Math and Science Academy West. Supplied by the club's teacher; we only cut it to a circle (transparent corners) and resized it. |

The GPL covers this project's code and its other assets, not the logo. Anyone who reuses
the code for another school must replace these four files with their own logo.

**Rejected from lila's `COPYING.md`, on purpose:**

- `public/images/board/*` (board textures): AGPL-3.0-or-later.
- Piece sets under AGPL-3.0 (letter, pirouetti, pixel, CubesAndPi) or under CC BY-NC-SA,
  which is not GPL-compatible (california, maestro, cardinal, horsey, and others).
- **All lila sounds.** The default sound set falls under "the other sounds in public/sound",
  which `COPYING.md` lists as **non-free**. The themed sets (futuristic, nes, piano, sfx) are
  AGPL-3.0 and `lisp` is CC BY-NC-SA. None of them works for a GPL-3.0 site. Our move,
  capture, check and game-end sounds are made in the browser with the Web Audio API by our
  own code (`src/adapters/sound/synthSound.ts`). No audio files are shipped.

## Development tools (not shipped)

| Name | Version | License | Use |
|---|---|---|---|
| vite | 8.4.x | MIT | Dev server and production build. |
| @vitejs/plugin-react | 6.3.x | MIT | React fast refresh. |
| typescript | 6.0.3 | Apache-2.0 | Type checking. We stay on 6.x; see DECISIONS.md. |
| @types/react, @types/react-dom, @types/node | 19.x / 22.x | MIT | Type definitions (DefinitelyTyped). |
| vitest | 5.1.x | MIT | Unit tests (at most 5 files). |
| @playwright/test | 1.63.0 | Apache-2.0 | 2 end-to-end flows, run against the preinstalled Chromium. |
| dependency-cruiser | 18.9.x | MIT | Enforces the onion dependency rule in `npm run lint`. |
| stockfish | 19.0.1 | GPL-3.0 | Source of the engine files copied into `public/engine/`. |

## Studied, not used

| Project | License | Why it is only referenced |
|---|---|---|
| [lila](https://github.com/lichess-org/lila) (Lichess server) | AGPL-3.0-or-later | We read its `COPYING.md`. No code was copied. |
| [fishnet](https://github.com/lichess-org/fishnet) | GPL-3.0-or-later | We read how Lichess maps its 8 AI levels to Stockfish settings, then wrote our own table (RESEARCH.md §4). No code copied; the site never talks to fishnet. |
| [@lichess-org/stockfish-web](https://github.com/lichess-org/stockfish-web) | **AGPL-3.0-or-later** | Contains the Fairy-Stockfish build for variant bots. Not bundled; see FUTURE.md for the licensing question. |
| lila-ws, scalachess, any Lichess web API | AGPL / service | Not used. This site makes no calls to outside services. |
