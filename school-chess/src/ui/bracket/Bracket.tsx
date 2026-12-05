// <Bracket>: the ONLY file that imports brackets-viewer. It draws the bracket the adapter
// built, in our colors (app.css), inside a viewport you can zoom and pan with the mouse,
// a finger, or the keyboard. Clicking a match reports our match key (W1-1, L2-1, GF1).
// SPDX-License-Identifier: GPL-3.0-or-later
import "brackets-viewer/dist/brackets-viewer.min.js";
import "brackets-viewer/dist/brackets-viewer.min.css";
import type { BracketsViewer, RoundNameInfo } from "brackets-viewer";
import { Maximize, Minus, Plus } from "lucide-react";
import {
  type KeyboardEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import type { BracketDrawing } from "../../domain/ports";

interface DrawingData {
  stages: unknown[];
  matches: unknown[];
  matchGames: unknown[];
  participants: unknown[];
  keys: Record<number, string>;
}

function roundName(info: RoundNameInfo): string {
  const last = info.roundNumber === info.roundCount;
  switch (info.groupType) {
    case "winner-bracket":
      return last ? "Winners final" : `Winners round ${info.roundNumber}`;
    case "loser-bracket":
      return last ? "Losers final" : `Losers round ${info.roundNumber}`;
    case "single-bracket":
      return last ? "Final" : `Round ${info.roundNumber}`;
    case "final-group":
      return info.roundNumber === 1 ? "Grand final" : "Grand final reset";
    default:
      return `Round ${info.roundNumber}`;
  }
}

/** Plain words for the viewer's labels, merged over its English (it abbreviates "WB", "LB"). */
const WORDS = {
  common: {
    bye: "Bye",
    "group-name-winner-bracket": "Winners bracket",
    "group-name-loser-bracket": "Losers bracket",
  },
  "origin-hint": {
    "winner-bracket": "Loser of W{{round}}-{{position}}",
    "winner-bracket-semi-final": "Loser of W semi {{position}}",
    "winner-bracket-final": "Loser of W final",
    "grand-final": "Winner of L final",
  },
};
let wordsAdded: Promise<void> | undefined;
function addWords(viewer: BracketsViewer): Promise<void> {
  wordsAdded ??= viewer
    .addLocale(
      "en",
      WORDS as unknown as Parameters<BracketsViewer["addLocale"]>[1],
    )
    .catch(() => undefined);
  return wordsAdded;
}

const MIN_SCALE = 0.3;
const MAX_SCALE = 2;
const clampScale = (n: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, n));

export function Bracket(props: {
  drawing: BracketDrawing;
  onMatchClick?: (key: string) => void;
  /** Projector: no toolbar, always fitted. */
  projector?: boolean;
  label: string;
}) {
  const rawId = useId();
  const id = `bracket-${rawId.replace(/[^a-zA-Z0-9]/g, "")}`;
  const viewport = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const onClick = useRef(props.onMatchClick);
  onClick.current = props.onMatchClick;
  const [view, setView] = useState({ scale: 1, x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{
    px: number;
    py: number;
    x: number;
    y: number;
    moved: boolean;
  } | null>(null);
  const [error, setError] = useState(false);
  const fitted = useRef(false);

  const fit = useCallback(() => {
    const v = viewport.current;
    const c = canvas.current;
    if (!v || !c) return;
    const scale = clampScale(
      Math.min(
        1,
        v.clientWidth / c.scrollWidth,
        v.clientHeight / c.scrollHeight,
      ),
    );
    setView({
      scale,
      x: Math.max(0, (v.clientWidth - c.scrollWidth * scale) / 2),
      y: 0,
    });
  }, []);

  useEffect(() => {
    // The bundle sets window.bracketsViewer when it loads (its types declare the global).
    const viewer = window.bracketsViewer as BracketsViewer | undefined;
    const data = props.drawing.data as DrawingData;
    if (!viewer) {
      setError(true);
      return;
    }
    let alive = true;
    void addWords(viewer)
      .then(() =>
        viewer.render(
          {
            stages: data.stages,
            matches: data.matches,
            matchGames: data.matchGames,
            participants: data.participants,
          } as Parameters<BracketsViewer["render"]>[0],
          {
            selector: `#${id}`,
            clear: true,
            participantOriginPlacement: "before",
            showSlotsOrigin: true,
            showLowerBracketSlotsOrigin: true,
            highlightParticipantOnHover: true,
            showPopoverOnMatchLabelClick: false,
            customRoundName: (info) => roundName(info),
            onMatchClick: (m) => {
              if (drag.current?.moved) return;
              const key = data.keys[Number(m.id)];
              if (key) onClick.current?.(key);
            },
          },
        ),
      )
      .then(() => {
        if (!alive) return;
        // The viewer's match boxes are divs; make the clickable ones reachable by keyboard.
        if (onClick.current && canvas.current) {
          canvas.current
            .querySelectorAll<HTMLElement>(".match[data-match-id]")
            .forEach((el) => {
              const key = data.keys[Number(el.dataset.matchId)];
              if (!key) return;
              el.tabIndex = 0;
              el.setAttribute("role", "button");
              el.setAttribute(
                "aria-label",
                `${el.innerText.replace(/\s+/g, " ").trim()}. Open this match.`,
              );
              el.onkeydown = (e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onClick.current?.(key);
                }
              };
            });
        }
        // Fit once when first drawn (always in projector mode); keep the user's zoom after that.
        if (props.projector || !fitted.current) {
          fitted.current = true;
          fit();
        }
      })
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [props.drawing, id, fit, props.projector]);

  useEffect(() => {
    if (!props.projector) return;
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [props.projector, fit]);

  const zoom = (factor: number) => {
    const v = viewport.current;
    setView((cur) => {
      const scale = clampScale(cur.scale * factor);
      if (!v) return { ...cur, scale };
      // Zoom around the middle of the viewport.
      const cx = v.clientWidth / 2;
      const cy = v.clientHeight / 2;
      return {
        scale,
        x: cx - ((cx - cur.x) * scale) / cur.scale,
        y: cy - ((cy - cur.y) * scale) / cur.scale,
      };
    });
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    drag.current = {
      px: e.clientX,
      py: e.clientY,
      x: view.x,
      y: view.y,
      moved: false,
    };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.px;
    const dy = e.clientY - d.py;
    if (!d.moved && Math.hypot(dx, dy) < 6) return;
    if (!d.moved) {
      d.moved = true;
      setDragging(true);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    setView((cur) => ({ ...cur, x: d.x + dx, y: d.y + dy }));
  };
  const endDrag = () => {
    setDragging(false);
    // Let the click that ends a drag see `moved`, then forget it.
    setTimeout(() => (drag.current = null), 0);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    const step = 60;
    const pan: Record<string, [number, number]> = {
      ArrowLeft: [step, 0],
      ArrowRight: [-step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    };
    const p = pan[e.key];
    if (p) {
      e.preventDefault();
      setView((cur) => ({ ...cur, x: cur.x + p[0], y: cur.y + p[1] }));
    } else if (e.key === "+" || e.key === "=") zoom(1.2);
    else if (e.key === "-") zoom(1 / 1.2);
    else if (e.key === "0") fit();
  };

  if (error) {
    return (
      <p className="notice info">
        The bracket picture could not be drawn. The match list still works.
      </p>
    );
  }

  return (
    <div
      className="bracket-wrap"
      style={props.projector ? { height: "100%", border: 0 } : undefined}
    >
      {!props.projector && (
        <div className="bracket-toolbar no-print">
          <button
            type="button"
            className="btn btn-sm icon-btn"
            onClick={() => zoom(1 / 1.2)}
            aria-label="Zoom out"
          >
            <Minus size={20} aria-hidden="true" />
          </button>
          <span
            className="mono small"
            aria-live="polite"
            style={{ minWidth: "5ch", textAlign: "center" }}
          >
            {Math.round(view.scale * 100)}%
          </span>
          <button
            type="button"
            className="btn btn-sm icon-btn"
            onClick={() => zoom(1.2)}
            aria-label="Zoom in"
          >
            <Plus size={20} aria-hidden="true" />
          </button>
          <button type="button" className="btn btn-sm" onClick={fit}>
            <Maximize size={18} aria-hidden="true" />
            Fit
          </button>
          <span className="small muted" style={{ marginLeft: "auto" }}>
            Drag to move around. Arrow keys and + / − work too.
          </span>
        </div>
      )}
      <div
        ref={viewport}
        className={`bracket-viewport${dragging ? " dragging" : ""}`}
        style={
          props.projector
            ? { height: "100%", minHeight: 0, cursor: "default" }
            : undefined
        }
        tabIndex={0}
        role="region"
        aria-label={props.label}
        onPointerDown={props.projector ? undefined : onPointerDown}
        onPointerMove={props.projector ? undefined : onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={props.projector ? undefined : onKeyDown}
      >
        <div
          id={id}
          ref={canvas}
          className="bracket-canvas brackets-viewer"
          style={{
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
          }}
        />
      </div>
    </div>
  );
}
