// <Board>: the ONLY file that imports chessground. It draws what it is given (fen, legal
// destinations, last move) and reports a move attempt; the rules live in the Variant and the
// use cases, so the board always shows the domain's truth.
// Keyboard: arrow keys move a cursor, Enter or Space picks a piece up and puts it down.
// SPDX-License-Identifier: GPL-3.0-or-later
import { Chessground } from '@lichess-org/chessground';
import '@lichess-org/chessground/assets/chessground.base.css';
import '@lichess-org/chessground/assets/chessground.brown.css';
import type { Api } from '@lichess-org/chessground/api';
import type { Config } from '@lichess-org/chessground/config';
import type { DrawShape } from '@lichess-org/chessground/draw';
import type { Key } from '@lichess-org/chessground/types';
import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import type { BoardTheme, PieceSet } from '../../domain/settings';
import type { Color } from '../../domain/shared';
import { useReducedMotion } from '../context';

export interface BoardProps {
  readonly fen: string;
  readonly orientation: Color;
  readonly turnColor?: Color;
  readonly check?: boolean;
  readonly dests?: ReadonlyMap<string, readonly string[]>;
  /** Which side can be moved by this user. null or undefined: look only. */
  readonly movable?: Color | 'both' | null;
  readonly lastMove?: readonly [string, string];
  readonly hint?: { readonly from: string; readonly to: string };
  readonly onMove?: (from: string, to: string) => void;
  readonly showDests?: boolean;
  readonly theme: BoardTheme;
  readonly pieces: PieceSet;
  readonly small?: boolean;
  /** Accessible name, e.g. "Chess board, White to move". */
  readonly label: string;
  /** Bump this to force the board back to `fen` (after a refused move). */
  readonly resync?: number;
}

const FILES = 'abcdefgh';

function moveCursor(key: string, dx: number, dy: number, orientation: Color): string {
  const sign = orientation === 'white' ? 1 : -1;
  const f = Math.min(7, Math.max(0, FILES.indexOf(key[0] ?? 'e') + dx * sign));
  const r = Math.min(8, Math.max(1, Number(key[1]) + dy * sign));
  return `${FILES[f]}${r}`;
}

export function Board(props: BoardProps) {
  const el = useRef<HTMLDivElement>(null);
  const api = useRef<Api | null>(null);
  const onMove = useRef(props.onMove);
  onMove.current = props.onMove;
  const reduced = useReducedMotion();
  const [cursor, setCursor] = useState<string | null>(null);

  const dests = useMemo(() => {
    const m = new Map<Key, Key[]>();
    props.dests?.forEach((v, k) => m.set(k as Key, [...v] as Key[]));
    return m;
  }, [props.dests]);

  const shapes = useMemo<DrawShape[]>(
    () => (props.hint ? [{ orig: props.hint.from as Key, dest: props.hint.to as Key, brush: 'hint' }] : []),
    [props.hint],
  );

  const config = (): Config => {
    const movable = props.movable ?? undefined;
    return {
      fen: props.fen,
      orientation: props.orientation,
      ...(props.turnColor ? { turnColor: props.turnColor } : {}),
      check: props.check ?? false,
      lastMove: props.lastMove ? ([...props.lastMove] as Key[]) : undefined,
      coordinates: !props.small,
      ranksPosition: 'left',
      viewOnly: props.small ?? false,
      animation: { enabled: !reduced, duration: 200 },
      highlight: {
        lastMove: true,
        check: true,
        custom: new Map(cursor ? [[cursor as Key, 'cursor']] : []),
      },
      movable: {
        free: false,
        color: movable,
        dests: movable ? dests : new Map(),
        showDests: props.showDests ?? true,
        events: { after: (orig: Key, dest: Key) => onMove.current?.(orig, dest) },
      },
      premovable: { enabled: false },
      draggable: { enabled: !props.small, showGhost: true },
      selectable: { enabled: !props.small },
      drawable: {
        enabled: false,
        visible: true,
        autoShapes: shapes,
        brushes: {
          hint: { key: 'h', color: '#FF6C0E', opacity: 0.95, lineWidth: 14 },
        } as unknown as NonNullable<Config['drawable']>['brushes'],
      },
    };
  };

  useEffect(() => {
    if (!el.current) return;
    api.current = Chessground(el.current, config());
    return () => {
      api.current?.destroy();
      api.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    api.current?.set(config());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.fen, props.orientation, props.turnColor, props.check, props.lastMove, props.movable, dests, shapes, props.showDests, props.resync, cursor, reduced]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (props.small) return;
    const start = cursor ?? (props.orientation === 'white' ? 'e2' : 'e7');
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, 1],
      ArrowDown: [0, -1],
    };
    const delta = moves[e.key];
    if (delta) {
      e.preventDefault();
      setCursor(cursor ? moveCursor(start, delta[0], delta[1], props.orientation) : start);
    } else if ((e.key === 'Enter' || e.key === ' ') && cursor) {
      e.preventDefault();
      api.current?.selectSquare(cursor as Key);
    } else if (e.key === 'Escape') {
      api.current?.selectSquare(null);
      setCursor(null);
    }
  };

  return (
    <div
      className={`diagram board-${props.theme} pieces-${props.pieces}${props.small ? ' small' : ''}`}
      role="application"
      aria-roledescription="chess board"
      aria-label={props.label}
      data-fen={props.fen}
      tabIndex={props.small ? -1 : 0}
      onKeyDown={onKeyDown}
      onBlur={() => setCursor(null)}
    >
      <div className="diagram-frame">
        <div ref={el} />
      </div>
      {cursor && (
        <p className="visually-hidden" aria-live="polite">
          {cursor}
        </p>
      )}
    </div>
  );
}
