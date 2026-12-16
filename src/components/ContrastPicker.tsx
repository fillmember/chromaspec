"use client";

import {
  ScaleDataWithComputedData,
  Swatch,
  swatchContrast,
} from "@/atoms/userdata";
import { useCountingNumber } from "@/utils/useCountingNumber";
import clsx from "clsx";
import { clamp } from "lodash";
import {
  KeyboardEvent,
  MouseEvent,
  PointerEvent,
  ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";

/** A swatch by position: [scale index, level index]. */
export type Cell = [scale: number, level: number];
export interface Pair {
  bg: Cell;
  fg: Cell;
}
type Role = keyof Pair;
type Mode = Role | "both";

const other = (role: Role): Role => (role === "bg" ? "fg" : "bg");
const sameCell = (a: Cell, b: Cell) => a[0] === b[0] && a[1] === b[1];
const cellKey = ([s, l]: Cell) => `${s},${l}`;

/** WCAG thresholds, checked against the true ratio (shown rounded down). */
const CHECKS = [
  { label: "Large text", level: "AA", min: 3 },
  { label: "Body text", level: "AA", min: 4.5 },
  { label: "Body text", level: "AAA", min: 7 },
];

const MODES: { value: Mode; label: string; icon: ReactNode }[] = [
  { value: "bg", label: "Background", icon: <IconBG /> },
  { value: "fg", label: "Text", icon: <IconFG /> },
  { value: "both", label: "Both", icon: <IconBoth /> },
];

/**
 * Tracks whether Shift is held anywhere on the page. Pointer events refresh
 * it too, so a Shift keyup the OS swallows (e.g. a screenshot shortcut)
 * doesn't leave it stuck.
 */
function useShiftKey() {
  const [shift, setShift] = useState(false);
  useEffect(() => {
    const sync = (evt: globalThis.KeyboardEvent | globalThis.PointerEvent) =>
      setShift(evt.shiftKey);
    const reset = () => setShift(false);
    window.addEventListener("keydown", sync);
    window.addEventListener("keyup", sync);
    window.addEventListener("pointermove", sync);
    window.addEventListener("pointerdown", sync);
    window.addEventListener("blur", reset);
    return () => {
      window.removeEventListener("keydown", sync);
      window.removeEventListener("keyup", sync);
      window.removeEventListener("pointermove", sync);
      window.removeEventListener("pointerdown", sync);
      window.removeEventListener("blur", reset);
    };
  }, []);
  return shift;
}

/**
 * Pick a background and a text colour from every scale × level and read
 * their contrast. A click sets the active role; Shift sets the other one;
 * "Both" moves both to the clicked scale and keeps their levels. The two
 * markers can also be dragged straight to another swatch.
 */
export function ContrastPicker({
  scales,
  levels,
  pair,
  setPair,
}: {
  scales: ScaleDataWithComputedData[];
  levels: number[];
  pair: Pair;
  setPair: (pair: Pair) => void;
}) {
  const [mode, setMode] = useState<Mode>("bg");
  const shift = useShiftKey();
  const effective = (shiftKey: boolean): Mode =>
    mode === "both" || !shiftKey ? mode : other(mode);
  const shownMode = effective(shift);

  // The roving tab stop. Until the user moves it, it follows the background
  // marker (the stored pair only arrives after hydration); it is clamped in
  // case the grid shrinks.
  const [focusState, setFocus] = useState<Cell | null>(null);
  const focus: Cell = focusState
    ? [
        Math.min(focusState[0], scales.length - 1),
        Math.min(focusState[1], levels.length - 1),
      ]
    : pair.bg;
  const gridRef = useRef<HTMLDivElement>(null);
  const focusCell = (cell: Cell) => {
    setFocus(cell);
    gridRef.current
      ?.querySelector<HTMLElement>(`[data-cell="${cellKey(cell)}"]`)
      ?.focus();
  };

  const pick = (cell: Cell, shiftKey: boolean) => {
    const m = effective(shiftKey);
    if (m === "both") {
      setPair({ bg: [cell[0], pair.bg[1]], fg: [cell[0], pair.fg[1]] });
    } else {
      setPair({ ...pair, [m]: cell });
    }
    setFocus(cell);
  };

  // Dragging a marker moves that role. In Both mode it moves both markers
  // by the same offset, stopping where either would leave the grid.
  const drag = useRef<{
    role: Role;
    both: boolean;
    from: Cell;
    start: Pair;
    moved: boolean;
  } | null>(null);
  const [dragging, setDragging] = useState<Role | null>(null);
  const suppressClick = useRef(false);

  const onPointerDown = (evt: PointerEvent<HTMLElement>, cell: Cell) => {
    const isBG = sameCell(pair.bg, cell);
    const isFG = sameCell(pair.fg, cell);
    if (evt.button !== 0 || (!isBG && !isFG)) return;
    const preferred = effective(evt.shiftKey);
    const role: Role =
      isBG && isFG ? (preferred === "fg" ? "fg" : "bg") : isBG ? "bg" : "fg";
    drag.current = {
      role,
      both: mode === "both",
      from: cell,
      start: pair,
      moved: false,
    };
    evt.currentTarget.setPointerCapture(evt.pointerId);
  };
  const onPointerMove = (evt: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d) return;
    const target = document
      .elementFromPoint(evt.clientX, evt.clientY)
      ?.closest<HTMLElement>("[data-cell]");
    const key = target?.dataset.cell;
    if (!key || (key === cellKey(d.from) && !d.moved)) return;
    d.moved = true;
    setDragging(d.role);
    const cell = key.split(",").map(Number) as Cell;
    if (!d.both) {
      if (!sameCell(pair[d.role], cell)) setPair({ ...pair, [d.role]: cell });
      return;
    }
    const { bg, fg } = d.start;
    const ds = clamp(
      cell[0] - d.from[0],
      -Math.min(bg[0], fg[0]),
      scales.length - 1 - Math.max(bg[0], fg[0]),
    );
    const dl = clamp(
      cell[1] - d.from[1],
      -Math.min(bg[1], fg[1]),
      levels.length - 1 - Math.max(bg[1], fg[1]),
    );
    const next: Pair = {
      bg: [bg[0] + ds, bg[1] + dl],
      fg: [fg[0] + ds, fg[1] + dl],
    };
    if (!sameCell(next.bg, pair.bg) || !sameCell(next.fg, pair.fg))
      setPair(next);
  };
  const onPointerUp = () => {
    if (drag.current?.moved) {
      suppressClick.current = true;
      setTimeout(() => (suppressClick.current = false));
    }
    drag.current = null;
    setDragging(null);
  };

  const onClick = (evt: MouseEvent<HTMLElement>, cell: Cell) => {
    if (suppressClick.current) return;
    // A pointer click carries its own modifier state; only a click from the
    // keyboard (detail 0: Enter/Space) relies on the tracked Shift.
    pick(cell, evt.detail > 0 ? evt.shiftKey : evt.shiftKey || shift);
  };

  const onKeyDown = (evt: KeyboardEvent<HTMLElement>, [s, l]: Cell) => {
    const move = (
      {
        ArrowUp: [-1, 0],
        ArrowDown: [1, 0],
        ArrowLeft: [0, -1],
        ArrowRight: [0, 1],
      } as Record<string, [number, number]>
    )[evt.key];
    if (!move) return;
    evt.preventDefault();
    focusCell([
      clamp(s + move[0], 0, scales.length - 1),
      clamp(l + move[1], 0, levels.length - 1),
    ]);
  };

  const bg = scales[pair.bg[0]].swatches[pair.bg[1]];
  const fg = scales[pair.fg[0]].swatches[pair.fg[1]];
  const ratio = swatchContrast(bg, fg);

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <div
        ref={gridRef}
        role="grid"
        aria-label="Swatches: one row per scale, one column per level"
        className={clsx(
          "grid select-none gap-px self-start",
          dragging && "cursor-grabbing",
        )}
        style={{
          gridTemplateColumns: `max-content repeat(${levels.length}, minmax(0, 1fr))`,
        }}
      >
        <div role="row" className="contents">
          <div role="columnheader" />
          {levels.map((level, l) => (
            <div
              key={l}
              role="columnheader"
              className="pb-1 text-center font-mono text-xs text-zinc-500"
            >
              {level}
            </div>
          ))}
        </div>
        {scales.map((scale, s) => (
          <div key={s} role="row" className="contents">
            <div
              role="rowheader"
              className="self-center pr-3 font-mono text-sm text-zinc-600"
            >
              {scale.name}
            </div>
            {scale.swatches.map((swatch, l) => {
              const cell: Cell = [s, l];
              const isBG = sameCell(pair.bg, cell);
              const isFG = sameCell(pair.fg, cell);
              return (
                <button
                  key={l}
                  type="button"
                  role="gridcell"
                  data-cell={cellKey(cell)}
                  tabIndex={sameCell(focus, cell) ? 0 : -1}
                  aria-selected={isBG || isFG}
                  aria-label={
                    `${scale.name} ${swatch.level}` +
                    (isBG ? ", background" : "") +
                    (isFG ? ", text" : "")
                  }
                  className={clsx(
                    "relative h-12 outline-none focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900",
                    isBG || isFG
                      ? clsx("touch-none", !dragging && "cursor-grab")
                      : !dragging && "cursor-pointer",
                  )}
                  style={{ background: swatch.css }}
                  onClick={(evt) => onClick(evt, cell)}
                  onKeyDown={(evt) => onKeyDown(evt, cell)}
                  onFocus={() => setFocus(cell)}
                  onPointerDown={(evt) => onPointerDown(evt, cell)}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerUp}
                >
                  {isBG && (
                    <span className="pointer-events-none absolute inset-1.5 border-[3px] border-white mix-blend-difference" />
                  )}
                  {isFG && (
                    <span className="pointer-events-none absolute left-1/2 top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white mix-blend-difference" />
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <div className="space-y-4">
        <div
          role="radiogroup"
          aria-label="What a click sets"
          className="grid grid-cols-3 border border-zinc-900 text-sm"
        >
          {MODES.map((m) => (
            <button
              key={m.value}
              type="button"
              role="radio"
              aria-checked={mode === m.value}
              className={clsx(
                "flex items-center justify-center gap-2 px-3 py-2 [&:not(:first-child)]:border-l [&:not(:first-child)]:border-zinc-900",
                shownMode === m.value
                  ? "bg-zinc-900 text-white"
                  : "hover:bg-zinc-100",
              )}
              onClick={() => setMode(m.value)}
            >
              {m.icon}
              {m.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-zinc-500">
          Hold shift to swap between background and text.
        </p>

        <Preview bg={bg} fg={fg} ratio={ratio} scales={scales} pair={pair} />

        <dl className="grid grid-cols-3 border border-zinc-900 text-sm">
          {CHECKS.map((c, i) => {
            const pass = ratio >= c.min;
            return (
              <div
                key={i}
                className={clsx(
                  "px-3 py-2",
                  i > 0 && "border-l border-zinc-900",
                  !pass && "text-zinc-400",
                )}
              >
                <dt className="text-xs">{c.label}</dt>
                <dd className="font-semibold tabular-nums">
                  {pass ? "✓" : "✕"} {c.level} {c.min}:1
                </dd>
              </div>
            );
          })}
        </dl>
      </div>
    </div>
  );
}

function Preview({
  bg,
  fg,
  ratio,
  scales,
  pair,
}: {
  bg: Swatch;
  fg: Swatch;
  ratio: number;
  scales: ScaleDataWithComputedData[];
  pair: Pair;
}) {
  const shown = useCountingNumber(ratio);
  return (
    <figure
      className="flex min-h-52 flex-col justify-between gap-6 p-6"
      style={{ background: bg.css, color: fg.css }}
    >
      <figcaption className="text-sm">
        {scales[pair.fg[0]].name} {fg.level} on {scales[pair.bg[0]].name}{" "}
        {bg.level}
      </figcaption>
      <p className="text-7xl font-semibold tabular-nums tracking-tight">
        <span aria-hidden>{(Math.floor(shown * 100) / 100).toFixed(2)}:1</span>
        <span className="sr-only" aria-live="polite">
          Contrast {(Math.floor(ratio * 100) / 100).toFixed(2)} to 1
        </span>
      </p>
    </figure>
  );
}

function IconBG() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
      <rect
        x="2"
        y="2"
        width="12"
        height="12"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
      />
    </svg>
  );
}
function IconFG() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
      <circle cx="8" cy="8" r="4.5" fill="currentColor" />
    </svg>
  );
}
function IconBoth() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
      <rect
        x="2"
        y="2"
        width="12"
        height="12"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
      />
      <circle cx="8" cy="8" r="2.5" fill="currentColor" />
    </svg>
  );
}
