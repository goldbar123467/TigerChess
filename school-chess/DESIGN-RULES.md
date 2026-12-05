# Design rules

How IMSA West Chess should look and feel, and what it must never do. Read this before
touching any screen. DESIGN.md holds the tokens and screen map; this file holds the rules.

Sources: Anthropic's `frontend-design` skill (`.claude/skills/frontend-design/SKILL.md`)
and Impeccable 4.13.2 (`.claude/skills/impeccable/`, engine 0.1.36), both read in full.
Only their design guidance is used here.

## 1. The order of importance

1. **The game.** The board, whose turn it is, the clocks, the moves. Readable at a glance by
   an 8-year-old on a Chromebook.
2. **The next action.** One obvious thing to press on every screen.
3. **Everything else.** Navigation, settings, lists. Quiet.

Function beats flair. Nothing decorative may compete with the board.

## 2. Banned (anti-patterns we avoid)

From the brief, `frontend-design`, Impeccable's craft floor and its detector rules
(`impeccable detect --list-rules`):

| Don't | Why / what to do instead |
|---|---|
| Generic fonts: Inter, Roboto, Arial, system-ui stacks as the voice; also Fraunces, Playfair, Space Grotesk, DM Sans, Plus Jakarta, Outfit, IBM Plex | Use our self-hosted Atkinson Hyperlegible Next / Mono (OFL). Fallbacks exist only for the first paint. |
| Font CDNs or any third-party request | Fonts ship from `/assets` via `@fontsource`. No Google Fonts link, no analytics, no remote images. |
| Purple-to-blue (or any) decorative gradients, gradient text, radial "halo" glows | Solid fills from the palette. Emphasis comes from weight and size. |
| Glassmorphism, backdrop blur as decoration | Opaque surfaces. A modal scrim is a flat translucent navy, not a blur. |
| Every button styled as primary | One primary (orange) per view. Secondary is outlined navy. Tertiary is a text button. Destructive is red text until confirmed. |
| Bouncy or elastic easing, springy overshoot | `cubic-bezier(0.16, 1, 0.3, 1)` (ease-out-expo) for arrivals, linear for clocks. 120–250 ms. |
| Cards inside cards | A panel holds rows and dividers, never another bordered box. |
| The same spacing everywhere | 4px-based scale with tight groups (4/8) and generous gaps between groups (24/40). More space above a heading than below it. |
| Kicker / eyebrow labels above headings; ALL-CAPS tracked labels | Headings speak for themselves. Labels are sentence case. |
| Numbered markers (01 / 02 / 03) unless the content is a real sequence | Only the create-tournament wizard uses step numbers, because it is a sequence. |
| Side-stripe accents (a colored bar down one side of a rounded box) | Full border, tint, or a leading icon. |
| Hard offset shadows, glowing colored shadows, the "hairline border + wide shadow" card | Flat by default. One soft shadow (`0 2px 8px rgb(14 42 82 / .14)`) only for things that float: menus, the promotion picker, dialogs. |
| Icon tile stacked above every heading; emoji or Unicode glyphs as icons | Lucide SVG icons (one stroke weight, 2px) beside the label, never in their own tile. Chess pieces are the cburnett SVGs. |
| Cream/beige "tasteful" background; near-black with one neon accent | Cool white paper tinted toward our blue. |
| Marketing buzzwords, filler copy, "→" glued to button text | Plain verbs a first grader understands: "Play", "Resign", "Enter result". |
| Free-text chat, avatars from the internet | Preset icons only. No chat anywhere. |
| Modals as a first thought | Inline where possible. Dialogs only for: promotion choice, game over, confirming resign / abort / delete, entering a result. |
| Color-only meaning | Every state also has a word or an icon (e.g. "Low time" text beside the red clock). |

## 3. Direction: "The puzzle-book diagram"

Impeccable concept roll: `seed:b6886ff4c2eb313d`, operate mode, **degraded** (telemetry off,
so no catalog challengers and no quality-bar boards; no decision page was served because the
brief forbids stopping for questions). Assigned candidate 6 of the grounded list below.

**Grounded list, ordered by resonance** (the audience's world, not the tools they use):
1. The scholastic tournament wall chart and carbonless scoresheet pinned in the cafeteria.
2. The green-and-buff roll-up vinyl tournament board in its canvas bag.
3. Varsity athletics in blue and orange: gym banners, pennants, letter jackets.
4. Field Day ribbons and medals.
5. The classroom bulletin board: construction paper, die-cut letters, scalloped borders.
6. **Printed chess primers and puzzle books: two-color printing, framed diagrams with
   coordinates in the margin, a caption under each diagram ("White to move").**
7. The science-fair trifold and the composition notebook.

**THESIS.** Every board reads like a diagram in a good chess primer for kids: a heavy ink
frame, coordinates set outside the frame in the margin, and a plain-words caption underneath
that says whose turn it is and what just happened. The category default (dark gray app chrome
with a green board and a sidebar of tiny controls) is refused.

**OWN-WORLD.** Two-color schoolbook printing on white paper: deep "ink" navy for type, rules
and the app header; school orange as the second ink, used like a highlighter for the one thing
to press and the last move played. Paper is a cool white, never cream. Type is Atkinson
Hyperlegible Next (made by the Braille Institute so letters can't be confused), with its Mono
sibling for clocks, move numbers and ratings. Corners are small (4px for controls, 2px for the
board frame). Flat surfaces, rules instead of boxes.

**STORY.** A kid opens the site, taps one of three big choices, and is playing in two taps.
The caption under the board always answers "whose turn is it?" in words. The teacher opens
Tournaments, builds a bracket, and projects it; every match card says who plays whom and
what to press next.

**FIRST VIEWPORT** (home, 1366×768). Navy header bar: "IMSA West Chess" at left, the current
player (icon + name, tap to switch) at right. Below, left-aligned at a 640px measure: the
heading "What do you want to play?", then three full-width choice buttons stacked
vertically (96px tall): Play the Computer (orange, primary), Play a Friend, Tournaments
(both outlined navy). Right column: "Who's playing?" list of guest profiles and the board,
piece and sound settings. Footer: "Source code" link and the license line.

**FORM.** Operate surface, code-led. Candidate 6 of 7 in the list above. `seed:b6886ff4c2eb313d`.
The signature move is the **diagram caption**: a caption strip set under every board in the
app (game, review, home preview) that reads like a puzzle-book caption ("White to move",
"Black is in check", "Checkmate. White wins.") in large type. It is functional first.

**FINISH.** unreviewed and undocumented is unfinished; this build ends with the finish review,
the verdict, DESIGN.md, and every shipping raster carrying its provenance.

## 4. Board rules (non-negotiable)

- The board stays classic: square grid, standard piece shapes (cburnett), no skew, no 3D,
  no textures that reduce contrast. Light and dark squares stay distinguishable in grayscale.
- Two themes: **School** (pale blue / mid blue squares) and **Classic** (Lichess-style
  brown). Both must keep pieces readable; white pieces have a dark outline.
- Highlights: last move in translucent orange; selected square in translucent navy;
  legal-move dots in dark translucent navy; check in chessground's red radial.
- Coordinates are always on (outside-style), sized at least 11px.
- The board is the largest thing on the game screen at every supported size.

## 5. Accessibility floor

- Text contrast ≥ 4.5:1 (≥ 3:1 for 24px+ or 19px bold); controls and focus rings ≥ 3:1.
- Visible focus everywhere, never removed: a 3px **navy** outline with a 2px offset on light
  surfaces, and a 3px **orange** outline on the navy header. (The first plan was an orange
  ring everywhere, but orange on white paper measured only 2.4:1, below the 3:1 needed for
  a focus indicator. Navy measures 13.9:1, and orange on navy measures 5.8:1.)
- Tap targets ≥ 44×44px; the main choices are 96px tall.
- Keyboard play: a move can be typed in algebraic notation (e.g. `e4`, `Nf3`) or chosen
  square-by-square with the arrow keys on the board.
- `prefers-reduced-motion`: piece animation drops to 0 ms and transitions shorten; state
  changes stay visible (color, text).
- Body text is 16px minimum; secondary text 14px minimum.

## 6. Motion

One authored moment: the game-over caption swap (the caption strip changes color and the
result slides in 8px with ease-out-expo, 250 ms). Everything else is feedback only:
button press (100 ms), dialog open (180 ms fade + 8px rise), piece moves (chessground's own
200 ms animation). No page-load sequences, no hover lifts on lists.

## 7. Impeccable audit and polish results

**How it was run.** Impeccable's `detect`/`audit` commands fetch and run a helper binary and
can save reports to an online account. This project makes no third-party requests and the
brief limits the skill to design guidance, so neither was run. The audit was done in this
session instead, in Impeccable's form (five dimensions scored 0–4, findings P0–P3):

- A Playwright script against the production build (`vite preview`) at **1366×768** and
  **768×1024**: 12 routes plus each sample tournament's Matches, Bracket and Results tabs.
  It reports sideways overflow, controls smaller than 44×44px, text below 4.5:1 against its
  real background, controls without a name, the number of `h1`s, and console errors.
- Every screenshot was looked at by eye, at both sizes.
- The color tokens are checked with `npm run contrast` (section 8).

### Audit health score

| # | Dimension | Score | Key finding |
|---|---|---|---|
| 1 | Accessibility | 3 | All text ≥ 4.5:1, visible focus, typed moves, labelled controls. Bracket boxes are small until zoomed (O1). |
| 2 | Performance | 3 | Heavy screens load on demand; Stockfish (1.8 MB wasm) loads only for its levels. The main chunk is still 175 KB gzipped (O4). |
| 3 | Theming | 3 | One token set drives our CSS and both third-party viewers. pgn-viewer's global chessground CSS broke our board (F1, fixed); its in-board coordinates stay small (O2). |
| 4 | Responsive design | 3 | Both target sizes work with no sideways scroll. In portrait the clocks sit under the board. Phones are not a target. |
| 5 | Anti-patterns | 4 | None of the banned patterns in section 2: no gradients, glass, emoji icons, card soup or hover lifts. |
| **Total** | | **16/20** | **Good** |

Findings: P0 0, P1 2, P2 4, P3 9 (5 of them fixed, 4 accepted). Every P1 and P2 is fixed.

### Fixed

| ID | Sev | Where | What was wrong | Fix |
|---|---|---|---|---|
| F1 | P1 | Game screen, after opening a review | pgn-viewer's stylesheet sets `.cg-wrap { height: 0; padding-bottom: 100% }` and a global `cg-board` background. Once the review screen had loaded, every later board was drawn twice as tall and cut off, and the Classic brown theme was replaced. | `.diagram .cg-wrap { padding-bottom: 0 }`; both board themes now scoped (`.board-school cg-board`, `.board-classic cg-board`). |
| F2 | P1 | Players, Settings at 768 | An inline `grid-template-columns` beat the tablet media query: the side column overlapped the table. | A `.split` layout class that becomes one column at ≤ 960px. |
| F3 | P2 | Players, Add a player | The icon picker was a fixed 8 × 52px grid and overflowed its column. | `repeat(auto-fill, 52px)`. |
| F4 | P2 | Review at 1366×768 | The viewer sizes its board to `100vh`, ignoring our header and title: the board ran below the fold. | Board column = `100vh − 226px − player rows − controls`; the moves column takes the rest. |
| F5 | P2 | Bracket | Section titles were the viewer's gray (3.95:1) and its English: "Winner Bracket", "Loser of WB 1.2". | Ink titles (13.9:1); plain labels through the viewer's own `addLocale`: "Winners bracket", "Loser of W1-2", "Winner of L final", "Bye". |
| F6 | P2 | Settings, Pieces | The selected piece-set card hid its knight preview behind the check mark. | The check and the icon both show. |
| F7 | P3 | Home, "All games" | A 74×26 link. | `.tap-link`: 44px tall. |
| F8 | P3 | Review moves | Move buttons 42px tall. | 44px. |
| F9 | P3 | Switches | The track is 52×30. | Its hit area is extended to 48px tall; the label also toggles it. |
| F10 | P3 | Players table | "Won · drawn · lost" wrapped onto three lines. | `nowrap`. |
| F11 | P3 | Style guide, DESIGN.md | `--orange-ink` quoted as 5.1:1; it measures 5.05:1. | Quoted as 5.0:1; the contrast script now checks every pair. |

### Accepted (open)

| ID | Sev | What | Why it stays |
|---|---|---|---|
| O1 | P3 | Bracket match boxes are about 85×29px when a 13-player bracket is fitted to 1366×768. | The bracket zooms (toolbar buttons and + / − keys) and every match is also a full-size card in the Matches tab. |
| O2 | P3 | The review board's coordinates sit inside the corner squares (12px). | pgn-viewer's own layout. The game screen has full-size coordinates in the margin. |
| O3 | P3 | Wizard step numbers use the mono font ("1 ."), which reads a little spaced. | Cosmetic; consistent with numerals elsewhere. |
| O4 | P3 | The main JS chunk is 574 KB (175 KB gzipped). | Chessground, chessops and Radix are on the first screen. Splitting per route is in FUTURE.md. |

### False positives

- *Switch has no name*: it is named by its `<label for>`.
- *Radio input has no label*: Radix keeps a hidden native input for forms; the visible
  control is the labelled `role="radio"` button.
- *Every page has exactly one `h1`*: checked, not a finding.

## 8. Contrast check script

`scripts/contrast.mjs` (run with `npm run contrast`) reads the color tokens from the `:root`
block of `src/ui/theme/app.css` and checks every pair the design uses against WCAG 2.x:
4.5:1 for text, 3:1 for control borders and focus rings. It prints each ratio and exits
with code 1 if any pair falls short, so a token change that breaks contrast is caught.
The ratios quoted in DESIGN.md and on the `/styleguide` page come from it.

Pairs checked: ink, ink-muted, blue, success, danger and orange-ink text on paper; ink and
ink-muted on panel; ink on blue-tint and on orange (the primary button); white on danger;
paper on ink (header, caption strip); rule-strong borders on paper (3:1); the navy focus
ring on paper and the orange focus ring on the navy header (3:1).
