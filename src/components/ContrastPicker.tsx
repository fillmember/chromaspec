import clsx from "clsx";
import { clamp } from "lodash";
import {
  KeyboardEvent,
  MouseEvent,
  PointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";

import { useFormatLevel } from "@/atoms/useFormatLevel";
import {
  ScaleDataWithComputedData,
  Swatch,
  swatchContrast,
} from "@/atoms/userdata";
import { cellName, pickerColumns, swatchAt } from "@/features/pickerColumns";
import { useCountingNumber } from "@/utils/hooks";

import { RadioGroup, RadioOption } from "./RadioGroup";

/**
 * A swatch by position: [scale index, column index] (see `pickerColumns`).
 * In the white and black columns the scale index only says which row the
 * pointer was on.
 */
export type Cell = [scale: number, column: number];
export interface Pair {
  bg: Cell;
  fg: Cell;
}
type Role = keyof Pair;
type Mode = Role | "both";

const isCell = (x: unknown): x is Cell =>
  Array.isArray(x) &&
  x.length === 2 &&
  x.every((n) => Number.isInteger(n) && n >= 0);

export const isPair = (x: unknown): x is Pair =>
  typeof x === "object" &&
  x !== null &&
  isCell((x as Pair).bg) &&
  isCell((x as Pair).fg);

/**
 * Rounded down, so a ratio never reads as passing when it doesn't; the
 * nudge keeps float error (black on white: 20.99999…) from losing a digit.
 */
const floor2 = (ratio: number) => Math.floor(ratio * 100 + 1e-6) / 100;

const other = (role: Role): Role => (role === "bg" ? "fg" : "bg");
const cellKey = ([s, l]: Cell) => `${s},${l}`;

/** WCAG thresholds, checked against the true ratio (shown rounded down). */
const CHECKS = [
  { label: "Large text", level: "AA", min: 3 },
  { label: "Body text", level: "AA", min: 4.5 },
  { label: "Body text", level: "AAA", min: 7 },
];

const MODES: RadioOption<Mode>[] = [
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
 * Pick a background and a text colour from every scale × level (plus white
 * and black when the levels stop short of them) and read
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
  const format = useFormatLevel();
  const shift = useShiftKey();
  const columns = pickerColumns(levels);
  /** White and black: one cell for every scale. */
  const shared = (c: number) => columns[c]?.kind !== "level";
  const sameCell = (a: Cell, b: Cell) =>
    a[1] === b[1] && (shared(a[1]) || a[0] === b[0]);
  /** The cell under a pointer on `el`: a shared cell's row is where it is. */
  const cellOf = (el: HTMLElement, clientY: number): Cell | undefined => {
    const key = el.dataset.cell;
    if (!key) return undefined;
    const [s, c] = key.split(",").map(Number);
    if (!shared(c)) return [s, c];
    const r = el.getBoundingClientRect();
    const row = Math.floor(((clientY - r.top) / r.height) * scales.length);
    return [clamp(row, 0, scales.length - 1), c];
  };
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
        Math.min(focusState[1], columns.length - 1),
      ]
    : pair.bg;
  const gridRef = useRef<HTMLDivElement>(null);
  const focusCell = (cell: Cell) => {
    setFocus(cell);
    gridRef.current
      ?.querySelector<HTMLElement>(
        `[data-cell="${cellKey(shared(cell[1]) ? [0, cell[1]] : cell)}"]`,
      )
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

  const onPointerDown = (evt: PointerEvent<HTMLElement>) => {
    const cell = cellOf(evt.currentTarget, evt.clientY);
    if (!cell) return;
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
    const cell = target && cellOf(target, evt.clientY);
    if (!cell || (cellKey(cell) === cellKey(d.from) && !d.moved)) return;
    d.moved = true;
    setDragging(d.role);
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
      columns.length - 1 - Math.max(bg[1], fg[1]),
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
    const fromPointer = evt.detail > 0;
    // A shared cell's row is where it was clicked, or the focused row when
    // clicked from the keyboard.
    const picked: Cell = !shared(cell[1])
      ? cell
      : fromPointer
        ? (cellOf(evt.currentTarget, evt.clientY) ?? cell)
        : [focus[0], cell[1]];
    // A pointer click carries its own modifier state; only a click from the
    // keyboard (detail 0: Enter/Space) relies on the tracked Shift.
    pick(picked, fromPointer ? evt.shiftKey : evt.shiftKey || shift);
  };

  /** Arrow keys move the focus, from the focused cell. */
  const onKeyDown = (evt: KeyboardEvent<HTMLElement>) => {
    const [s, l] = focus;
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
      clamp(l + move[1], 0, columns.length - 1),
    ]);
  };

  const bg = swatchAt(scales, columns, pair.bg);
  const fg = swatchAt(scales, columns, pair.fg);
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
          gridTemplateColumns: `max-content repeat(${columns.length}, minmax(0, 1fr))`,
        }}
      >
        <div role="row" className="contents">
          <div role="columnheader" />
          {columns.map((column, c) => (
            <div
              key={c}
              role="columnheader"
              className="pb-1 text-center font-mono text-xs text-zinc-500"
            >
              {column.kind === "level" ? (
                format(column.level)
              ) : (
                <span className="sr-only">{column.kind}</span>
              )}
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
            {columns.map((column, c) => {
              // White and black: drawn once, in the first row, spanning all.
              if (column.kind !== "level" && s > 0) return null;
              const cell: Cell = [s, c];
              const isBG = sameCell(pair.bg, cell);
              const isFG = sameCell(pair.fg, cell);
              const swatch = swatchAt(scales, columns, cell);
              return (
                <button
                  key={c}
                  type="button"
                  role="gridcell"
                  data-cell={cellKey(cell)}
                  aria-rowspan={
                    column.kind === "level" ? undefined : scales.length
                  }
                  tabIndex={sameCell(focus, cell) ? 0 : -1}
                  aria-selected={isBG || isFG}
                  aria-label={
                    cellName(scales, columns, cell, format) +
                    (isBG ? ", background" : "") +
                    (isFG ? ", text" : "")
                  }
                  className={clsx(
                    "relative outline-none focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900",
                    column.kind === "level" && "h-12",
                    column.kind === "white" &&
                      "shadow-[inset_0_0_0_1px_theme(colors.zinc.200)]",
                    isBG || isFG
                      ? clsx("touch-none", !dragging && "cursor-grab")
                      : !dragging && "cursor-pointer",
                  )}
                  style={{
                    background: swatch.css,
                    ...(column.kind !== "level" && {
                      gridColumn: c + 2,
                      gridRow: `2 / span ${scales.length}`,
                    }),
                  }}
                  onClick={(evt) => onClick(evt, cell)}
                  onKeyDown={onKeyDown}
                  onFocus={() => {
                    if (!sameCell(focus, cell)) setFocus(cell);
                  }}
                  onPointerDown={onPointerDown}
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
        <RadioGroup
          label="What a click sets"
          variant="bordered"
          options={MODES}
          value={mode}
          highlighted={shownMode}
          onChange={setMode}
        />
        <p className="text-xs text-zinc-500">
          Hold shift to swap between background and text.
        </p>

        <Preview
          bg={bg}
          fg={fg}
          ratio={ratio}
          names={{
            bg: cellName(scales, columns, pair.bg, format),
            fg: cellName(scales, columns, pair.fg, format),
          }}
        />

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
  names,
}: {
  bg: Swatch;
  fg: Swatch;
  ratio: number;
  names: { bg: string; fg: string };
}) {
  const shown = useCountingNumber(ratio);
  return (
    <figure
      className="flex min-h-52 flex-col justify-between gap-6 p-6"
      style={{ background: bg.css, color: fg.css }}
    >
      <figcaption className="text-sm">
        {names.fg} on {names.bg}
      </figcaption>
      <p className="text-7xl font-semibold tabular-nums tracking-tight">
        <span aria-hidden>{floor2(shown).toFixed(2)}:1</span>
        <span className="sr-only" aria-live="polite">
          Contrast {floor2(ratio).toFixed(2)} to 1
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
