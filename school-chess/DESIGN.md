# Design

Flows, the screen map and the design tokens for IMSA West Chess. The rules (what to avoid,
the direction, accessibility) are in DESIGN-RULES.md. The living reference is the
`#/styleguide` route in the app.

Direction: **"The puzzle-book diagram"**. Every board looks like a diagram in a good chess
primer for kids: a heavy ink frame, coordinates in the margin, and a caption underneath in
plain words. Two-color schoolbook printing: navy ink, plus orange used like a highlighter.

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
2. Choose **On this device** (the default; pass and play, with an optional auto-flip) or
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
| `#/play/friend` | Friend setup (this device / two tabs) | Play / Host game |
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

- **Header** (56px, navy): "IMSA West Chess" (links home) · nav (Play, Tournaments,
  Players, Settings) · the player chip. On narrow screens the nav becomes a row of icons
  with their labels kept.
- **Content** is left-aligned at a 1200px maximum, with 24px gutters (16px under 800px).
- **Game screen** at 1366×768: the board is as large as the height allows (min(100vh −
  header − caption − 48px, 62vw)). The side column is 320–380px: clocks, the move list,
  the action row. At 768×1024 (portrait) the board takes the full width, and the clocks
  and moves stack below it.
- **Footer**: "Source code" link · "GPL-3.0-or-later" · "Nothing you do here leaves this
  computer."

## 4. Tokens

All colors were checked with the WCAG formula (script in DESIGN-RULES.md §8). Ratios are
against `--paper` unless stated otherwise.

### Color

| Token | Value | Use | Contrast |
|---|---|---|---|
| `--ink` | `#0E2A52` | Text, rules, header, frames, focus ring | 13.9:1 |
| `--ink-muted` | `#4A5B73` | Secondary text | 6.7:1 |
| `--blue` | `#1F5FAE` | Links, selected tabs | 6.2:1 |
| `--blue-tint` | `#D6E4F5` | Selected rows, chips | ink on it 11.1:1 |
| `--orange` | `#F28C28` | The one primary button per view (navy text), last move, highlighter | navy on it 5.8:1 |
| `--orange-ink` | `#B54E00` | Orange text on paper (rare) | 5.0:1 |
| `--paper` | `#FBFCFE` | Page | – |
| `--panel` | `#EEF3FA` | Side panels, table headers | ink 12.8:1 |
| `--rule` | `#C9D5E6` | Dividers (decorative only) | – |
| `--rule-strong` | `#6B7F99` | Input and button borders (UI ≥ 3:1) | 4.0:1 |
| `--success` | `#1E7A46` | "Won", completed | 5.2:1 |
| `--danger` | `#B3261E` | Low time, destructive actions | 6.4:1; white on it 6.5:1 |
| School board light / dark | `#DCE8F5` / `#7A9CC6` | Squares | ink on dark 5.0:1 |

### Type

Atkinson Hyperlegible Next (variable, 200–800) for all text. Atkinson Hyperlegible Mono
for clocks, move numbers and ratings (`font-variant-numeric: tabular-nums`).

| Token | Size / line | Use |
|---|---|---|
| `--fs-display` | 40/48, 700 | Home question, champion banner |
| `--fs-h1` | 30/38, 700 | Screen titles |
| `--fs-h2` | 22/30, 700 | Section titles |
| `--fs-caption` | 24/32, 700 | The diagram caption under the board |
| `--fs-body` | 17/26, 400 | Body |
| `--fs-small` | 15/22, 400 | Secondary text (never below 14px) |
| `--fs-clock` | 40/44, Mono 600 | Clocks |

### Space, shape, motion

| Token | Value |
|---|---|
| Space scale | 4, 8, 12, 16, 24, 32, 40, 64 |
| `--radius` | 4px controls; 2px the board frame; 999px only for the player chip |
| `--frame` | 6px solid `--ink` around every board |
| `--shadow-float` | `0 2px 8px rgb(14 42 82 / .14)` for menus, dialogs, the promotion picker |
| `--tap` | 44px minimum target; 56px buttons; 96px home choices |
| `--ease` | `cubic-bezier(0.16, 1, 0.3, 1)` |
| Durations | 100ms press, 180ms dialog, 200ms pieces, 250ms caption swap |
| Focus | 3px `--ink` outline with a 2px offset; on navy, a 3px `--orange` outline |

## 5. Components

- **Choice button** (home): 96px tall, full measure. Icon on the left, label 24px bold,
  one helper line. The primary one is orange; the others are outlined navy.
- **Button**: three kinds. Primary is orange with navy text. Secondary is outlined
  `--rule-strong` with navy text. Quiet is text only. Destructive is red text, and it
  always asks for confirmation.
- **Segmented choice** (Radix ToggleGroup / RadioGroup): squares of at least 56px, the
  selected one filled `--ink` with white text plus a check icon (never color alone).
- **Player chip**: the icon in a navy circle plus the name.
- **Diagram caption**: a full-width strip under the board frame. Paper with an ink top
  rule while playing; it turns to tinted panel for check; at the end the result slides in.
- **Clock**: Mono 40px in a bordered box. The side to move is filled `--ink` with white
  digits. Low time is `--danger` fill plus the words "Low time".
- **Move list**: a two-column table (move number, White, Black). The current move is
  highlighted with `--blue-tint`.
- **Match card**: a bordered box with the label, the two players (seed, icon, name, the
  color they have next), the score, the status in words, and one primary action.
- **Dialog** (Radix): the scrim is `rgb(14 42 82 / .55)` with no blur. The dialog is paper
  with `--shadow-float`, a title, a body, and the actions right-aligned (primary last).
