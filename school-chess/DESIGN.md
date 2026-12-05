# Design

Flows, the screen map and the design tokens for IMSA West Chess. The rules (what to avoid,
the direction, accessibility) are in DESIGN-RULES.md. The living reference is the
`#/styleguide` route in the app.

Direction: **"Night club"**. The school logo's three colors (royal blue, periwinkle and
orange) on a dark navy page, built the way shadcn/ui builds a theme: a small set of
semantic tokens (`--background`, `--card`, `--primary`, `--muted-foreground`, ...) that every
component reads. On top of that sit a few "web3" touches: two soft glows behind the page,
a faint grid, a glass header, glowing primary buttons and gradient display type. The
boards stay light, like a diagram in a chess book, so the pieces are always easy to see.

## 1. Flows

**Play the Computer** (two taps from home)
1. Home → **Play the Computer**.
2. The setup screen comes up with good defaults already selected: Grabber level, "Random"
   color, no clock, the current player. Press **Play** to start. Changing the level,
   color or clock is optional.
3. Game screen. Takeback and Hint are available. When the game ends, a dialog offers
   **Play again**, **Review game** and **Home**.

**Play a Friend**
1. Home → **Play a Friend**.
2. Choose **On this computer** (the default; pass and play, with an optional auto-flip) or
   **In two tabs**: host the game here, or join a game hosted in another tab.
3. Pick the two players (White and Black), a clock, and the rules (Standard, or King of
   the Hill when its flag is on).
4. Game screen. There are no takebacks or hints. Draw offers are answered on the same
   screen (pass-and-play) or in the other tab.

**Tournaments** (teacher)
1. Home → **Tournaments**: a list of tournaments, each with its status, and
   **New tournament**.
2. The wizard has 4 numbered steps (a real sequence):
   1. Name & players: tick 3–64 players.
   2. Seeding: by rating, random, or drag to order. Up/down buttons do the same for
      keyboard users.
   3. Match rules: best of 1, 3 or 5; the draw rule; the clock; grand-final reset.
   4. Check & create: a summary that lists who gets a bye.
3. The tournament screen has three views:
   - **Matches**: match cards, with the ones ready to play first.
   - **Bracket**: brackets-viewer, with zoom and pan.
   - **Results**: placements, once the bracket has finished.
4. A match card shows who plays whom and which color, and offers **Play on site**,
   **Enter result**, **Review game**, **No-show** and **Undo**.
5. **Projector mode** is a full-screen bracket with large type, the "Next up" matches and
   the champion banner. Press Esc to leave.
6. On the Results view, **Print** opens the browser's print dialog with a print style;
   **Export JSON** downloads the file.

**Who's playing?** The player chip in the header opens the picker: tap your name, or
**Add player** (a name plus one of 16 icons). Players are managed in full on Players.

## 2. Screen map

| Route | Screen | Main action (orange) |
|---|---|---|
| `#/` | Home: three big choices, "Who's playing?", recent games | Play the Computer |
| `#/play/computer` | Computer setup | Play |
| `#/play/friend` | Friend setup (this computer / two tabs) | Play / Host game |
| `#/game/:id` | Game (every mode) | – (the board is the action) |
| `#/review/:id` | Game review (pgn-viewer) | Play again |
| `#/games` | Past games | – |
| `#/players` | Players: add, rename, change icon, delete; remove sample data | Add player |
| `#/tournaments` | Tournament list | New tournament |
| `#/tournaments/new` | Create wizard (4 steps) | Next / Create |
| `#/tournaments/:id` | Tournament: Matches / Bracket / Results | Play on site (top ready match) |
| `#/tournaments/:id/projector` | Projector mode | – |
| `#/settings` | Board theme, pieces, sound, move dots, auto-flip | – |
| `#/styleguide` | Tokens and components | – |
| `#/about` | Privacy, license, credits | – |

## 3. Layout

- **Header** (64px, sticky, glass over the page): the school logo and "IMSA West Chess"
  (links home) · nav (Home, Tournaments, Players, Settings) · the player chip. The current
  page has a tinted pill with an orange underline. On narrow screens the nav becomes a row
  of icons with their labels kept. Every route change scrolls to the top, so the sticky
  header never covers the board.
- **Content** is left-aligned at a 1200px maximum, with 24px gutters (16px under 800px).
- **Game screen** at 1366×768: the board is as large as the height allows (min(100vh −
  header − caption − 48px, 62vw)). The side column is 320–380px: clocks, the move list,
  the action row. At 768×1024 (portrait) the board takes the full width, and the clocks
  and moves stack below it.
- **Footer**: "Source code" link · "GPL-3.0-or-later" · "Nothing you do here leaves this
  computer."

## 4. Tokens

All colors in `:root` (src/ui/theme/app.css) are checked with the WCAG formula by
`npm run contrast` (scripts/contrast.mjs), which reads the tokens from the CSS so a change
is checked too. Ratios are against `--background` unless stated otherwise.

### Color: the logo

| Token | Value | Use |
|---|---|---|
| `--logo-blue` | `#0033A1` | Selected fills, the running clock, blue glows (white on it 10.6:1) |
| `--logo-periwinkle` | `#95ABD6` | Accent: edges of selected controls, eyebrow labels (8.5:1) |
| `--logo-orange` | `#FF6C0E` | The primary button, the focus ring, the last move (7.0:1; dark text on it 7.0:1) |

### Color: semantic (shadcn names)

| Token | Value | Use | Contrast |
|---|---|---|---|
| `--background` | `#060A17` | Page | – |
| `--foreground` | `#EDF1FB` | Text | 17.5:1 |
| `--card` | `#0C1224` | Cards, panels, the move list | text 16.5:1 |
| `--card-raised` | `#111933` | Dialogs, the active tab | text 15.3:1 |
| `--muted` | `#141C36` | Tab tracks, idle clocks, muted fills | muted text 6.5:1 |
| `--muted-foreground` | `#93A0C4` | Secondary text, coordinates | 7.6:1 (7.2:1 on card) |
| `--link` | `#B4C6F2` | Links | 11.6:1 |
| `--border` | `#1D2747` | Dividers, card edges (decorative only) | – |
| `--input` | `#5464A0` | Borders of buttons, inputs and choices (UI ≥ 3:1) | 3.5:1 |
| `--primary` | = logo orange | One primary action per view | dark text `#140700` on it 7.0:1 |
| `--secondary` | = logo blue | Selected fills (with `--secondary-bright` `#1747C9` as a gradient) | white 10.6:1 / 7.6:1 |
| `--accent` | = periwinkle | Selected edges, eyebrows | 4.6:1 on logo blue |
| `--ring` | = logo orange | Focus ring | 7.0:1; 6.1:1 in dialogs |
| `--success` | `#4ADE80` | "Won", finished | 10.7:1 on card |
| `--warning` | `#FFB547` | "In progress" badge | – |
| `--destructive` | `#FF6B6B` | Errors, check, delete text | 7.1:1 |
| `--destructive-solid` | `#D92D2D` | Low-time clock, confirm-delete button | white on it 4.8:1 |
| School board light / dark | `#DCE4F6` / `#8399D2` | Squares, from the logo's periwinkle | dark ink on dark 6.6:1 |

### Glows and glass

| Token | Value | Use |
|---|---|---|
| `--glow-blue` | `0 18px 48px -18px rgb(23 71 201 / .85)` | Selected choices, the running clock, the board, the review |
| `--glow-orange` | `0 10px 30px -10px rgb(255 108 14 / .7)` | The primary button, the home "Play the Computer" card, the champion |
| `--surface` | a 4.5% → 1.5% white gradient | Card fill over `--card` |
| `--highlight` | `inset 0 1px 0 rgb(255 255 255 / .06)` | The top edge of cards (a lit edge) |
| `--selected` | `--secondary-bright` → `--secondary` gradient | Selected segmented choices, active clock |
| Page backdrop | `body::before` / `::after` | A blue glow top left, an orange glow top right, a faint 56px grid that fades out. Fixed layers, plain gradients, no blur filter |
| Glass | `backdrop-filter: blur(14px)` | The sticky header only (and a 3px blur on the dialog scrim) |

### Type

Atkinson Hyperlegible Next (variable, 200–800) for all text. Atkinson Hyperlegible Mono
for clocks, move numbers, ratings and the eyebrow labels (`font-variant-numeric:
tabular-nums`). Both are self-hosted (OFL).

| Token | Size / line | Use |
|---|---|---|
| `--fs-display` | 44/49, 800, −0.03em | Home question (white-to-periwinkle gradient text) |
| `--fs-h1` | 30/38, 800 | Screen titles, the champion's name |
| `--fs-h2` | 22/30, 700 | Section titles |
| `--fs-caption` | 24/32, 700 | The caption under the board |
| `--fs-body` | 17/26, 400 | Body |
| `--fs-small` | 15/22, 400 | Secondary text (never below 14px) |
| `--fs-clock` | 40/44, Mono 600 | Clocks |

### Space, shape, motion

| Token | Value |
|---|---|
| Space scale | 4, 8, 12, 16, 24, 32, 40, 64 |
| `--radius` | 14px cards and panels; `--radius-sm` 10px buttons, inputs, choices; 999px badges and the player chip; 18px dialogs |
| Board frame | 3px `#2B3A6E` with a periwinkle hairline and a blue and orange glow; 2px for small boards |
| `--shadow-float` | `0 30px 80px -20px rgb(0 0 0 / .75)` plus a periwinkle hairline, for menus and dialogs |
| `--tap` | 44px minimum target; 48–56px buttons; 96px home choices |
| `--ease` | `cubic-bezier(0.16, 1, 0.3, 1)` |
| Durations | 100ms press, 180ms dialog, 200ms pieces, 250ms caption swap (all off with reduced motion) |
| Focus | 3px `--ring` (orange) outline with a 2px offset, everywhere. Inputs add an orange border and a soft orange ring |

## 5. Components

- **Choice card** (home): 96px tall, full measure. A 60px icon tile on the left (logo-blue
  gradient), label 24px bold, one helper line, a chevron. The primary one ("Play the
  Computer") has an orange tile, an orange edge and an orange glow; the others lift with a
  blue glow on hover.
- **Button** (shadcn variants): *primary* is an orange gradient with dark text and an
  orange glow; *outline* (the default `.btn`) has an `--input` border on a faint fill;
  *ghost* (`.btn-quiet`) is text only; *destructive* is red text, and the confirm step is a
  solid red button. Destructive actions always ask first.
- **Segmented choice** (Radix ToggleGroup / RadioGroup): at least 56px. The selected one
  is the `--selected` blue gradient with a periwinkle edge, a blue glow, white text and an
  orange check icon (never color alone).
- **Switch**: orange when on. A larger invisible hit area keeps the 44px target.
- **Badge** (`.tag`): fully rounded. Variants: neutral, ok (green), warn (amber), and
  "Sample" with a dashed edge.
- **Tabs**: a muted track; the active tab is `--card-raised` with an orange underline.
- **Player chip and avatars**: the icon in a blue gradient circle; bots are orange. On the
  champion banner the avatar is a white disc so it stands out from the blue.
- **Board** (`.diagram`): light periwinkle squares in a dark frame with a glow. The last
  move is tinted orange, the selected square blue; the keyboard cursor is an orange inner
  ring. Coordinates sit outside the frame in `--muted-foreground`.
- **Caption**: a card-styled strip under the board. Check turns it red-tinted; at the end
  it becomes a blue-to-orange gradient with the result.
- **Clock**: Mono 40px. Idle is `--muted`; the side to move gets the `--selected` gradient
  and a blue glow; low time is solid red plus the words "Low time".
- **Captured pieces** sit on a light pill, so black pieces stay visible on the dark page.
- **Move list and review**: pgn-viewer recolored through its `--c-lpv-*` variables; the
  current move is logo blue. Its on-board coordinates are dark ink so they read on both
  square colors.
- **Match card**: a card with the label, the two players (seed, icon, name, the color they
  have next), the score, the status in words, and one primary action.
- **Bracket**: brackets-viewer recolored through its CSS variables: raised-card matches,
  periwinkle-grey connectors, green winners.
- **Dialog** (Radix): the scrim is `rgb(2 4 12 / .72)` with a 3px blur. The dialog is
  `--card-raised` with a faint blue glow at the top, an 18px radius, a title, a body, and
  the actions right-aligned (primary last).
- **Print**: the print style switches the tokens back to black on white, drops the glows
  and the grid, and flattens the champion banner, so placements print cleanly.
