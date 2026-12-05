// About: privacy, license and credits, in plain words.
// SPDX-License-Identifier: GPL-3.0-or-later
import { SOURCE_URL } from '../source';
import { href } from '../router';

export function About() {
  return (
    <div className="stack-lg" style={{ maxWidth: 760 }}>
      <div className="page-head">
        <div>
          <h1>About IMSA West Chess</h1>
          <p className="muted">A chess club website for IMSA West, grades 1 to 8.</p>
        </div>
      </div>

      <section className="stack" aria-labelledby="about-privacy">
        <h2 id="about-privacy">Your privacy</h2>
        <p>
          Everything stays on this computer, in this browser. There are no accounts, no email addresses and no chat. The
          site does not send anything to any other website: no fonts, no analytics, no chess servers. The computer
          opponent runs inside this browser tab.
        </p>
        <p>
          Players are first names and an icon. Clearing the browser's site data removes everything. Teachers can also
          remove the sample data on the <a href={href('/players')}>Players</a> page.
        </p>
      </section>

      <section className="stack" aria-labelledby="about-license">
        <h2 id="about-license">Free software</h2>
        <p>
          IMSA West Chess is free software under the GNU General Public License, version 3 or later. You can read, change
          and share the code. The source code is at{' '}
          <a href={SOURCE_URL} rel="noopener noreferrer" target="_blank">
            {SOURCE_URL.replace(/^https:\/\//, '')}
          </a>
          .
        </p>
        <p>
          The school logo belongs to Indiana Math and Science Academy West and is used with the school&apos;s permission. It
          is not covered by the GPL.
        </p>
      </section>

      <section className="stack" aria-labelledby="about-credits">
        <h2 id="about-credits">Built with</h2>
        <ul className="stack" style={{ paddingLeft: 24 }}>
          <li>chessground, chessops and pgn-viewer by the Lichess developers (GPL-3.0-or-later).</li>
          <li>Stockfish 19 lite, the chess engine (GPL-3.0), compiled for the browser by the stockfish.js project.</li>
          <li>brackets-manager and brackets-viewer by Drarig29 (MIT).</li>
          <li>Pieces: cburnett and merida (GPL-2.0-or-later), chessnut (Apache-2.0).</li>
          <li>Atkinson Hyperlegible Next and Mono by the Braille Institute (SIL Open Font License).</li>
          <li>React, Radix primitives, dnd-kit and Lucide icons (MIT and ISC).</li>
        </ul>
        <p className="small muted">The full list with versions and licenses is in THIRD_PARTY.md in the source code.</p>
      </section>
    </div>
  );
}
