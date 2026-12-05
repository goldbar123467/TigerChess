# IMSA West Chess

A chess site for the IMSA West chess club (grades 1–8), made to run well on school
Chromebooks. Play the computer, play a friend, and run double-elimination tournaments.
It runs entirely in the browser: no accounts, no server, and nothing a student does
leaves the computer.

Free software under **GPL-3.0-or-later** (see `LICENSE`). The school logo is the
exception: it belongs to Indiana Math and Science Academy West and is not covered by the
GPL (see `THIRD_PARTY.md`).

The look is a dark theme built from the logo's blue, periwinkle and orange, in shadcn/ui's
token style with a few soft "web3" glows (DESIGN.md). Boards stay light so the pieces are
easy to see.

## What it does

- **Play the Computer**: six Stockfish levels named after the pieces (Pawn up to King)
  and two learning bots for beginners (Wanderer moves at random, Grabber always takes).
  Take back and hints work in computer games only.
- **Play a Friend**: pass and play on one computer (the board can turn after each move),
  or two tabs or windows on the same computer. No takebacks, no hints.
- **Tournaments**: double elimination for 3 to 64 players.
  - Byes go to the top seeds, and two byes never meet.
  - Seeding by rating, random, or by hand (drag and drop, or up and down buttons).
  - Best of 1, 3 or 5, with alternating colors.
  - Draw rule: replay, Armageddon, or higher seed advances. The default is a replay,
    then Armageddon.
  - Optional grand-final reset.
  - No-shows, withdrawals, and results from games played here or typed in from a real
    board.
  - Every result is kept in a log you can undo or change, and the bracket is rebuilt
    from it.
  - A zoomable bracket, a projector view, printable placements and a JSON export.
- **Guest players**: a first name and an icon, stored on this computer. Ratings (Elo,
  starting at 1000) come from games between players and from tournament results.
- **Game review** for every finished game, with a PGN download.
- **King of the Hill** as a second rule set, to prove new variants plug in cleanly.
- **Keyboard play**: type a move (`e4`, `Nf3`, `O-O`), or move around the board with the
  arrow keys and press Enter to pick up and drop a piece. Esc cancels.

Sample data (16 invented players and tournaments of 5, 8 and 13 players) is there on first
visit so nothing looks empty. Players → "Remove sample data" clears it.

## Privacy

- No accounts, no email, no analytics, no ads, no cookies.
- Everything is saved in this browser's `localStorage` on this computer.
- The site makes **no requests to other servers**: fonts, piece images and the chess
  engine are all served from the site itself. The built page carries a
  Content-Security-Policy that blocks any other origin.
- It does not use any Lichess service or API.

## Run it

You need Node.js 22.12 or newer.

```bash
npm install
```

```bash
npm run dev
```

Then open the address it prints (usually http://localhost:5173).

### Build and host

```bash
npm run build
```

The finished site is in `dist/`. It is plain static files with relative paths, so any
static web server can host it, in any folder (GitHub Pages, a school web server).
No server rewrites are needed: the site uses `#/` addresses. It must be served over
http(s); opening `index.html` straight from the disk will not start the chess engine.
`npm run preview` serves the build locally.

`npm run build` type-checks and runs the dependency rules first; a failure stops the build.

### Checks

| Command | What it does |
|---|---|
| `npm run typecheck` | TypeScript, strict. |
| `npm run lint` | dependency-cruiser: the architecture rules (ARCHITECTURE.md). |
| `npm test` | Unit tests (Vitest, 5 files). |
| `npm run e2e` | Two Playwright flows: a game against a bot to checkmate, and a 5-player tournament to a champion. Builds the site first. |
| `npm run contrast` | Checks the color tokens against WCAG contrast minimums. |
| `npm run check` | Typecheck, lint, unit tests and build. |

Playwright needs Chromium. On a new machine run `npx playwright install chromium` once.

### Handy URL switches

- `?flags=-kingOfTheHill` or `?flags=+puzzles`: turn feature flags off or on for a test.
- `?seed=7`: makes the learning bots repeatable (used by the end-to-end test).

Put them before the `#`, for example `http://localhost:5173/?seed=7#/play/computer`.

## Documents

| File | What is in it |
|---|---|
| `ARCHITECTURE.md` | The onion layers, the dependency rule, how to add a variant or an adapter (e.g. Supabase). |
| `DESIGN.md` | The visual system: colors, type, layout, components. Live version at `#/styleguide`. |
| `DESIGN-RULES.md` | Design principles, accessibility floor, and the audit results. |
| `PRODUCT.md` | Who it is for and what it must do. |
| `DECISIONS.md` | Every assumption made while building it. |
| `RESEARCH.md` | Library choices, bot levels, bracket rules, with sources. |
| `THIRD_PARTY.md` | Every library, font, piece set and their licenses. |
| `FUTURE.md` | Accounts, a server, leaderboards, variant bots, puzzles. |

## Credits

Built on chessground, chessops and pgn-viewer (Lichess, GPL-3.0), Stockfish 19 (GPL-3.0)
via Stockfish.js, brackets-manager and brackets-viewer, React, Radix and Lucide. Piece
sets: cburnett, merida and chessnut. Type: Atkinson Hyperlegible Next and Mono (Braille
Institute, OFL). Full list with licenses in `THIRD_PARTY.md`. No code was copied from the
Lichess server (lila).
