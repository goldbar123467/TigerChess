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
(`impeccable detect --list-rules`).

**Revised for the dark theme.** The teacher later asked for the school logo's colors, a
shadcn and "web3" look, and dark mode instead of white. That request overrides the first
version's bans on gradients, glows, glass and the eyebrow label, so those rows now say how
far each is allowed to go. The accessibility floor (section 5) did not move.

| Don't | Why / what to do instead |
|---|---|
| Generic fonts: Inter, Roboto, Arial, system-ui stacks as the voice; also Fraunces, Playfair, Space Grotesk, DM Sans, Plus Jakarta, Outfit, IBM Plex | Use our self-hosted Atkinson Hyperlegible Next / Mono (OFL). Fallbacks exist only for the first paint. |
| Font CDNs or any third-party request | Fonts ship from `/assets` via `@fontsource`. No Google Fonts link, no analytics, no remote images. |
| Gradients and glows in any color but the logo's; purple, rainbow or neon gradients | Only the logo's blue and orange glow. Gradients are limited to: the two page glows, the blue `--selected` fill, the orange primary button, the champion banner, and gradient text at display size (the home question only). |
| Glass everywhere, blur on cards | Glass (`backdrop-filter`) only on the sticky header and a 3px blur on the dialog scrim. Many blurred layers are slow on Chromebooks; cards stay opaque. |
| Every button styled as primary | One primary (orange) per view. Secondary is outlined (`--input` border). Tertiary is ghost text. Destructive is red text until confirmed. |
| Bouncy or elastic easing, springy overshoot | `cubic-bezier(0.16, 1, 0.3, 1)` (ease-out-expo) for arrivals, linear for clocks. 120–250 ms. |
| Cards inside cards | A panel holds rows and dividers, never another bordered box. |
| The same spacing everywhere | 4px-based scale with tight groups (4/8) and generous gaps between groups (24/40). More space above a heading than below it. |
| Kicker / eyebrow labels above headings; ALL-CAPS tracked labels | One eyebrow, on the home hero ("IMSA West · Chess club", mono, periwinkle). Everywhere else headings speak for themselves and labels are sentence case. |
| Numbered markers (01 / 02 / 03) unless the content is a real sequence | Only the create-tournament wizard uses step numbers, because it is a sequence. |
| Side-stripe accents (a colored bar down one side of a rounded box) | Full border, tint, or a leading icon. |
| Hard offset shadows; glows on text; glow on everything | Glows mark state, not decoration: the primary button, a selected choice, the running clock, the board, the champion, the primary home card. A deep soft shadow only for things that float (menus, dialogs). |
| Icon tile stacked above every heading; emoji or Unicode glyphs as icons | Lucide SVG icons (one stroke weight, 2px) beside the label. Icon tiles only on the three home choices, beside the label, not above it. Chess pieces are the cburnett SVGs. |
| Cream/beige "tasteful" background; pure black or neutral grey with an unrelated neon accent | A deep navy page (`#060A17`) pulled toward the logo blue, with the logo's orange as the one action color. |
| Marketing buzzwords, filler copy, "→" glued to button text | Plain verbs a first grader understands: "Play", "Resign", "Enter result". |
| Free-text chat, avatars from the internet | Preset icons only. No chat anywhere. |
| Modals as a first thought | Inline where possible. Dialogs only for: promotion choice, game over, confirming resign / abort / delete, entering a result. |
| Color-only meaning | Every state also has a word or an icon (e.g. "Low time" text beside the red clock). |

## 3. Direction: "Night club"

Chosen by the teacher's request: the school logo (royal blue `#0033A1`, periwinkle
`#95ABD6`, orange `#FF6C0E`), a shadcn and web3 look, and dark mode.

**THESIS.** The chess club after dark: the logo's blue and orange glowing on a deep navy
page, with the boards lit up like the one bright thing in the room. Components follow
shadcn/ui's habits (semantic tokens, outline and ghost buttons, rounded-full badges, a
muted tab track, 10–14px radii), and the web3 part is light: two soft glows, a faint grid,
a glass header, glowing primary buttons and one gradient headline.

**OWN-WORLD.** The logo decides every color: blue for "selected" and "running", orange
for "press this" and "focus", periwinkle for edges and the eyebrow. The logo itself sits in
the header, on the home hero and in projector mode. Type stays Atkinson Hyperlegible Next
and Mono (made by the Braille Institute so letters can't be confused), set heavier (800)
for titles so they hold up on the dark page.

**KEPT FROM THE FIRST DIRECTION ("The puzzle-book diagram").** The board is still a
light diagram in a frame, with coordinates in the margin and a plain-words caption
underneath ("White to move", "Checkmate. White wins."). That caption is still the
signature, and the board stays light on purpose: black pieces must never sit on a dark
square of a dark page.

**STORY.** A kid opens the site, sees the school logo and "Ready for a game?", taps the
glowing orange card, and is playing in two taps. The caption under the board always says
whose turn it is. The teacher opens Tournaments, builds a bracket, and projects it on the
dark projector view, where the orange "Next up" line is the brightest thing on the wall.

**FIRST VIEWPORT** (home, 1366×768). Glass header: logo and "IMSA West Chess" at left,
nav in the middle, the player chip at right. The hero: the large logo, the mono eyebrow
"IMSA WEST · CHESS CLUB", and the gradient headline. Below, three 96px choice cards:
Play the Computer (orange tile, orange edge and glow, primary), Play a Friend,
Tournaments. Then "Who's playing?" and recent games. Footer: "Source code" link and the
license line.

**FINISH.** The retheme was checked with the same audit script and by eye at both sizes
(section 7, "Dark retheme pass"), and `npm run contrast` checks every token pair.

## 4. Board rules (non-negotiable)

- The board stays classic: square grid, standard piece shapes (cburnett), no skew, no 3D,
  no textures that reduce contrast. Light and dark squares stay distinguishable in grayscale.
- Two themes: **School** (`#DCE4F6` / `#8399D2`, from the logo's periwinkle) and
  **Classic** (Lichess-style brown). Both must keep pieces readable; white pieces have a
  dark outline.
- **The board stays light on the dark page.** Anything showing pieces off the board does
  too: captured pieces sit on a light pill, and the promotion picker has light buttons.
- Highlights: last move in translucent logo orange; selected square in translucent logo
  blue; legal-move dots in dark translucent navy; the keyboard cursor is an orange inner
  ring; check in chessground's red radial.
- Coordinates are always on (outside-style), sized at least 11px.
- The board is the largest thing on the game screen at every supported size.

## 5. Accessibility floor

- Text contrast ≥ 4.5:1 (≥ 3:1 for 24px+ or 19px bold); controls and focus rings ≥ 3:1.
- Visible focus everywhere, never removed: **one 3px orange outline** (`--ring`) with a
  2px offset, on every surface. It measures 7.0:1 on the page and 6.1:1 in dialogs.
  (On the first, white theme orange measured only 2.4:1, so focus was navy there. The dark
  page is what makes the single orange ring possible.)
- Glows, glass and gradients never carry meaning alone and never sit under small text
  in a way that drops it below 4.5:1: contrast is checked against the solid tokens, and the
  glows only lighten the page a little.
- Tap targets ≥ 44×44px; the main choices are 96px tall.
- Keyboard play: a move can be typed in algebraic notation (e.g. `e4`, `Nf3`) or chosen
  square-by-square with the arrow keys on the board.
- `prefers-reduced-motion`: piece animation drops to 0 ms and transitions shorten; state
  changes stay visible (color, text).
- Body text is 16px minimum; secondary text 14px minimum.

## 6. Motion

One authored moment: the game-over caption swap (the caption strip changes color and the
result slides in 8px with ease-out-expo, 250 ms). Everything else is feedback only:
button press (100 ms, 1px down), dialog open (180 ms fade + 8px rise), piece moves
(chessground's own 200 ms animation), and glows that brighten on hover (160 ms). No
page-load sequences, no hover lifts, no animated glows.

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
| 5 | Anti-patterns | 4 | None of the banned patterns in section 2 (as revised for the dark theme): glows only in the logo's colors, glass only on the header and scrim, no emoji icons, card soup or hover lifts. |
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
| O2 | P3 | The review board's coordinates sit inside the edge squares (12px, dark ink since the dark retheme, D5). | pgn-viewer's own layout. The game screen has full-size coordinates in the margin. |
| O3 | P3 | Wizard step numbers use the mono font ("1 ."), which reads a little spaced. | Cosmetic; consistent with numerals elsewhere. |
| O4 | P3 | The main JS chunk is 574 KB (175 KB gzipped). | Chessground, chessops and Radix are on the first screen. Splitting per route is in FUTURE.md. |

### Dark retheme pass

After the switch to the dark logo theme, the same audit script ran again on the production
build at 1366×768 and 768×1024 (every route and every sample tournament tab), and every
screenshot was looked at again: no sideways overflow, no text below 4.5:1, no console
errors. Live games were also played at both sizes. What it found:

| ID | Sev | Where | What was wrong | Fix |
|---|---|---|---|---|
| D1 | P1 | Game screen | Rounding the board frame with `overflow: hidden` cut off the coordinates, which sit outside it. | No clipping; the board itself gets the rounded corners. |
| D2 | P1 | Game screen | The header grew to 64px and became sticky, and a game opened part-way down the page, with the top of the board under the header. | The board-size hook uses a `HEADER = 64` constant, and every route change scrolls to the top. |
| D3 | P1 | Live game at 768×1024 | "· to move" widened the clock columns past the screen, cutting off the clock and Resign. | `minmax(0, 1fr)` columns and `min-width: 0` on the player bars. |
| D4 | P2 | Game screen | Captured black pieces would vanish on the dark page (caught while building the theme). | Captured pieces sit on a light pill. |
| D5 | P2 | Review | pgn-viewer's in-board coordinates alternate grey and faint white; on its left edge the white ones fell on light squares. | One dark ink (6.6:1 and 14.6:1), added to the contrast script. |
| D6 | P3 | Champion banner | The champion's blue avatar blended into the blue banner. | A white disc with an orange ring. |

The switches' 52×30 track and Radix's hidden radio inputs are reported again; they are
the known F9 and false positives below.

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

Pairs checked: foreground on background, card and card-raised; muted-foreground on
background, card and muted; link and accent (periwinkle) on the page; dark text on the
orange primary; orange text on the page; white on the logo blue and on its brighter end;
success on card; destructive on the page; white on solid red; `--input` borders on the
page (3:1); periwinkle on logo blue (3:1); the orange focus ring on the page and in
dialogs (3:1); and the review board's dark coordinates on both square colors. The script
follows `var(--x)` aliases, so `--primary: var(--logo-orange)` is checked as the hex it
stands for.
