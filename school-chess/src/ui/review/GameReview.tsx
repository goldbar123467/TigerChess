// <GameReview>: the ONLY file that imports @lichess-org/pgn-viewer. It shows a finished
// game from its PGN, with the arrows and keyboard to step through the moves. Every link out
// (Lichess analysis, practice, player pages) is switched off: this site calls nobody.
// SPDX-License-Identifier: GPL-3.0-or-later
import LichessPgnViewer from '@lichess-org/pgn-viewer';
import '@lichess-org/pgn-viewer/dist/lichess-pgn-viewer.css';
import { useEffect, useRef } from 'react';
import type { BoardTheme, PieceSet } from '../../domain/settings';
import type { Color } from '../../domain/shared';
import { useReducedMotion } from '../context';

const LABELS: Record<string, string> = {
  flipTheBoard: 'Flip the board',
  analysisBoard: 'Analysis board',
  practiceWithComputer: 'Practice with the computer',
  getPgn: 'Show the PGN',
  download: 'Download',
  viewOnLichess: 'View on Lichess',
  viewOnSite: 'View on site',
};

export function GameReview(props: { pgn: string; orientation: Color; theme: BoardTheme; pieces: PieceSet; fileName: string }) {
  const el = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const host = el.current;
    if (!host) return;
    const target = document.createElement('div');
    host.replaceChildren(target);
    LichessPgnViewer(target, {
      pgn: props.pgn,
      orientation: props.orientation,
      lichess: false,
      showPlayers: true,
      showClocks: false,
      showMoves: 'auto',
      showControls: true,
      scrollToMove: true,
      keyboardToMove: true,
      drawArrows: false,
      initialPly: 'last',
      menu: {
        getPgn: { enabled: true, fileName: props.fileName },
        practiceWithComputer: { enabled: false },
        analysisBoard: { enabled: false },
      },
      translate: (key) => LABELS[key] ?? key,
      chessground: {
        coordinates: true,
        animation: { enabled: !reduced, duration: 200 },
      },
    });
    return () => host.replaceChildren();
  }, [props.pgn, props.orientation, props.fileName, reduced]);

  return <div ref={el} className={`review-viewer board-${props.theme} pieces-${props.pieces}`} />;
}
