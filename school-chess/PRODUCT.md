# Product

<!-- impeccable:product-schema 1 -->

> Written by the build agent from the teacher's brief, without an interview round
> (the brief said "don't stop to ask me questions"). Every line below is inferred
> from that brief; nothing here was confirmed separately. Change anything that is wrong.

## Platform

web

## Stack

Vite + React + TypeScript (named by the teacher: "I know Vite, React and TypeScript").
Front end only for now. No server, accounts or database in this phase.

## Users

- **Students in grades 1–8 at IMSA West**, mostly middle schoolers in the chess club,
  playing at lunch club, chess night and the school tournament. Some are 6–8 years old and
  read slowly; the board must be readable at a glance by an 8-year-old.
- **The CS teacher / club sponsor**, acting as tournament director: creates players and
  brackets, enters over-the-board results, projects the bracket on the classroom screen.

## Product Purpose

A school-only chess site: play the computer, play a friend, and run double-elimination
tournaments for the club. It is the core of what later becomes "our own school-only
Chess.com". Success: a kid can start a game in two taps, and the teacher can run a club-night
bracket from a projector without paper.

## Positioning

Private by construction: no accounts, no chat, no calls to outside services, fonts and
assets self-hosted. Built on Lichess's open-source pieces (chessground, chessops,
pgn-viewer) and GPL-3.0-or-later, with public source.

## Operating Context

- School Chromebooks (1366×768 is typical), tablets (768×1024), a classroom projector.
- Shared devices: profiles are local "guest" profiles (name + preset icon) in the browser.
- Club night: many boards at once, results entered by hand by the teacher.

## Capabilities and Constraints

- Human vs AI (Stockfish lite in a Web Worker, ~6 named levels + a "simple bot").
- Player vs player: pass-and-play on one device, or two browser tabs.
- Double elimination, 3–64 entrants, byes for top seeds, optional grand-final reset.
- No free-text chat anywhere. Keyboard play and visible focus. WCAG AA contrast.
- Undecided: hosting, accounts, server-checked online play (later rings).

## Brand Commitments

- School colors: blue and orange.
- Name: "IMSA West Chess".
- The board stays classic. Nothing decorative may compete with the game.
- Open-license (OFL) fonts, self-hosted. No font CDNs.

## Evidence on Hand

No logo, mascot artwork, photographs or real student names were supplied. Sample players
in the app are invented first names and must stay labeled as sample data.

## Product Principles

1. The game comes first: board, clocks and move list beat any decoration.
2. Two taps to play: big, obvious choices for small hands.
3. The teacher is the tournament director: every result can be entered, undone and redone.
4. Private by default: nothing leaves the browser.
5. Built to grow: accounts, a server and new rule sets plug in later without rewrites.

## Accessibility & Inclusion

WCAG AA contrast, keyboard play with visible focus, large tap targets (44px+), reduced-motion
respected, plain words a first grader can follow. No color-only signals.
