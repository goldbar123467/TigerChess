# Future work

Things this first version deliberately does not do, and how each would fit the
architecture (ARCHITECTURE.md). Each needs the school's decision first, because most of
them mean running a server and keeping student data off the Chromebook.

## 1. Accounts without email

Young students rarely have email, so accounts use a username and password only.

- **Usernames** are chosen by the teacher (e.g. first name plus a number), never the
  student's full name. No email, birthday or photo is collected.
- **Passwords are never stored.** The server keeps a salted hash made with **argon2id**
  (preferred; for example 19 MiB memory, 2 iterations, 1 lane, OWASP's minimum) or, where
  argon2 is unavailable, **bcrypt** with cost 12 or more. Each hash has its own random
  salt (both algorithms do this by default). Hashing happens on the server, never in the
  browser.
- **Forgotten passwords: the admin resets them.** There is no email reset link. A teacher
  or admin clicks "Reset password" and the server creates a **one-time temporary
  password** (random, about 10 easy-to-read characters, no look-alikes such as 0/O and
  1/l). It is shown to the teacher once, stored only as a hash, expires after 24 hours
  and works for one sign-in.
- **Forced change at the next sign-in.** An account with a temporary password has a
  `mustChangePassword` flag. After signing in with it, the student can do nothing but
  choose a new password; the server clears the flag and signs out their other sessions.
- **Roles**: student, teacher, admin. Only teachers and admins can create accounts, reset
  passwords, start tournaments and see the class list.
- **Rate limits** on sign-in (per account and per IP) and an audit log of resets.
- **Where it plugs in**: a new adapter implementing `IdentityPort` (`signIn(profileId,
  secret)` already takes the password) and `Repository<T>` adapters for the server's
  tables. Guest profiles can be imported: they are plain JSON with `schemaVersion`.

## 2. A server that checks moves

Today each browser checks moves itself, which is fine on one computer but trusts the
client. For play between two Chromebooks:

- A small server holds the authoritative game. A client sends a move; the server checks
  it with the same rules (chessops runs on Node; our domain reducer is plain TypeScript
  with no browser APIs) and broadcasts the result.
- It is one new `GameTransport` adapter in the browser. `GameSession` already sends
  commands and changes state only when a message comes back, so it does not change.
- Clocks are kept on the server; clients only display them.
- Tournament games played on the site report their result from the server, so a result
  cannot be typed in by the players themselves.

## 3. Leaderboards and teacher play windows

- **Leaderboards** per class and per grade, from the same Elo replay used today
  (`computeRatings`), with an option to show only the top 10, or no ratings at all for
  the youngest grades.
- **Play windows**: a teacher sets when play is allowed (for example lunch and club time).
  Outside a window the site shows "Chess club opens at 12:10" instead of the play
  buttons. Enforced by the server, shown by the UI.
- **Teacher view**: games in progress, who is waiting for a match, and a button to end a
  game.

## 4. Bots for variants: Fairy-Stockfish via stockfish-web

The Stockfish build we ship plays standard chess only, so King of the Hill games offer
only the two learning bots. `@lichess-org/stockfish-web` contains a Fairy-Stockfish build
that plays many variants. Two things to settle first:

- **License**: stockfish-web is **AGPL-3.0-or-later**. Our site is GPL-3.0-or-later. Using
  it means the combined site falls under the AGPL, which this project chose to avoid
  (see THIRD_PARTY.md). The alternative is to build Fairy-Stockfish (GPL-3.0) to
  WebAssembly ourselves.
- **Size and loading**: its README says it is "not straight-forward to load"; it would be
  a second `EnginePort` adapter loaded only when a variant game starts.

## 5. Puzzles from the Lichess puzzle database (CC0)

The Lichess puzzle database (`database.lichess.org`) is released under **CC0** (public
domain), so it can be used freely.

- Pick a few thousand puzzles by rating and theme (mate in 1, mate in 2, forks, pins) at
  build time, and ship them as a static JSON file. The site still makes no outside calls.
- A puzzle screen reuses `<Board>` and the `Variant` port to check each move.
- The `puzzles` feature flag already exists (off).
- Never call the Lichess puzzle API at run time; that would send student activity to an
  outside service.

## 6. Smaller things

- **Calibrate the bot ratings.** The "about 1100" labels are estimates (RESEARCH.md §4).
  Bots playing each other, or tracking real results, would make them honest.
- **Smaller first download.** The main script is 175 KB gzipped. Splitting the game screen
  and the board into their own chunks would cut the Home screen's download.
- **Bracket on small screens.** Match boxes are small when a big bracket is fitted to the
  screen (DESIGN-RULES.md §7, O1). A "follow my match" mode could zoom to the player's
  next match.
- **Swiss and round-robin tournaments.** brackets-manager supports round-robin already; it
  would be a new tournament type in the domain and the wizard.
- **Export and import everything** (players, games, tournaments) as one JSON file, so a
  teacher can move a club to a new Chromebook.
- **Translations.** All text is plain English in the components; moving it to a messages
  file would allow Spanish and other languages families speak at home.
