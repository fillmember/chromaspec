import { Description, Field, Label } from "@headlessui/react";
import clsx from "clsx";
import { clamp, floor } from "lodash";
import {
  KeyboardEvent,
  MouseEvent,
  PointerEvent,
  useRef,
  useState,
} from "react";

import { useFormatLevel } from "@/atoms/useFormatLevel";
import {
  ScaleDataWithComputedData,
  Swatch,
  swatchContrast,
} from "@/atoms/userdata";
import { RadioGroup, RadioOption } from "@/components/RadioGroup";
import {
  useClickAfterDrag,
  useCountingNumber,
  useRefMap,
  useShiftKey,
} from "@/utils/hooks";

import { constructExtendedSwatches, swatchAt, swatchName } from "./utils";

/**
 * A swatch by position: [scale index, column index] (see `constructExtendedSwatches`).
 * In the white and black columns the scale index only says which row the
 * pointer was on.
 */
export type SwatchPosition = [scale: number, column: number];
export interface Pair {
  bg: SwatchPosition;
  fg: SwatchPosition;
}
type Role = keyof Pair;
type Mode = Role | "both";

const isSwatchPosition = (value: unknown): value is SwatchPosition =>
  Array.isArray(value) &&
  value.length === 2 &&
  value.every((index) => Number.isInteger(index) && index >= 0);

export const isPair = (value: unknown): value is Pair =>
  typeof value === "object" &&
  value !== null &&
  isSwatchPosition((value as Pair).bg) &&
  isSwatchPosition((value as Pair).fg);

const otherRole = (role: Role): Role => (role === "bg" ? "fg" : "bg");
const positionKey = ([scaleIndex, columnIndex]: SwatchPosition) =>
  `${scaleIndex},${columnIndex}`;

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
  const columns = constructExtendedSwatches(levels);
  /** White and black: one swatch shared by every scale. */
  const isSharedColumn = (columnIndex: number) =>
    columns[columnIndex]?.kind !== "level";
  const sameSwatch = (a: SwatchPosition, b: SwatchPosition) =>
    a[1] === b[1] && (isSharedColumn(a[1]) || a[0] === b[0]);
  /**
   * The swatch position under a pointer on `button`. For white and black,
   * the row is the one the pointer is on.
   */
  const positionAtPointer = (
    button: HTMLElement,
    clientY: number,
  ): SwatchPosition | undefined => {
    const key = button.dataset.position;
    if (!key) return undefined;
    const [scaleIndex, columnIndex] = key.split(",").map(Number);
    if (!isSharedColumn(columnIndex)) return [scaleIndex, columnIndex];
    const rect = button.getBoundingClientRect();
    const row = Math.floor(
      ((clientY - rect.top) / rect.height) * scales.length,
    );
    return [clamp(row, 0, scales.length - 1), columnIndex];
  };
  const modeFor = (shiftKey: boolean): Mode =>
    mode === "both" || !shiftKey ? mode : otherRole(mode);
  const shownMode = modeFor(shift);

  // The roving tab stop. Until the user moves it, it follows the background
  // marker (the stored pair only arrives after hydration); it is clamped in
  // case the grid shrinks.
  const [tabStopState, setTabStop] = useState<SwatchPosition | null>(null);
  const tabStop: SwatchPosition = tabStopState
    ? [
        Math.min(tabStopState[0], scales.length - 1),
        Math.min(tabStopState[1], columns.length - 1),
      ]
    : pair.bg;
  const [swatchButtonRef, swatchButton] = useRefMap<
    string,
    HTMLButtonElement
  >();
  const focusSwatch = (position: SwatchPosition) => {
    setTabStop(position);
    swatchButton(
      positionKey(isSharedColumn(position[1]) ? [0, position[1]] : position),
    )?.focus();
  };

  const pick = (position: SwatchPosition, shiftKey: boolean) => {
    const pickedMode = modeFor(shiftKey);
    if (pickedMode === "both") {
      setPair({ bg: [position[0], pair.bg[1]], fg: [position[0], pair.fg[1]] });
    } else {
      setPair({ ...pair, [pickedMode]: position });
    }
    setTabStop(position);
  };

  // Dragging a marker moves that role. In Both mode it moves both markers
  // by the same offset, stopping where either would leave the grid.
  const roleDrag = useRef<{
    role: Role;
    both: boolean;
    from: SwatchPosition;
    start: Pair;
    moved: boolean;
  } | null>(null);
  const [draggedRole, setDraggedRole] = useState<Role | null>(null);
  const { markDragged, isClickAfterDrag } = useClickAfterDrag();

  const onPointerDown = (evt: PointerEvent<HTMLElement>) => {
    const position = positionAtPointer(evt.currentTarget, evt.clientY);
    if (!position) return;
    const isBG = sameSwatch(pair.bg, position);
    const isFG = sameSwatch(pair.fg, position);
    if (evt.button !== 0 || (!isBG && !isFG)) return;
    const preferred = modeFor(evt.shiftKey);
    const role: Role =
      isBG && isFG ? (preferred === "fg" ? "fg" : "bg") : isBG ? "bg" : "fg";
    roleDrag.current = {
      role,
      both: mode === "both",
      from: position,
      start: pair,
      moved: false,
    };
    evt.currentTarget.setPointerCapture(evt.pointerId);
  };
  const onPointerMove = (evt: PointerEvent<HTMLElement>) => {
    const drag = roleDrag.current;
    if (!drag) return;
    const target = document
      .elementFromPoint(evt.clientX, evt.clientY)
      ?.closest<HTMLElement>("[data-position]");
    const position = target && positionAtPointer(target, evt.clientY);
    if (
      !position ||
      (positionKey(position) === positionKey(drag.from) && !drag.moved)
    )
      return;
    drag.moved = true;
    setDraggedRole(drag.role);
    if (!drag.both) {
      if (!sameSwatch(pair[drag.role], position))
        setPair({ ...pair, [drag.role]: position });
      return;
    }
    const { bg, fg } = drag.start;
    const rowOffset = clamp(
      position[0] - drag.from[0],
      -Math.min(bg[0], fg[0]),
      scales.length - 1 - Math.max(bg[0], fg[0]),
    );
    const columnOffset = clamp(
      position[1] - drag.from[1],
      -Math.min(bg[1], fg[1]),
      columns.length - 1 - Math.max(bg[1], fg[1]),
    );
    const next: Pair = {
      bg: [bg[0] + rowOffset, bg[1] + columnOffset],
      fg: [fg[0] + rowOffset, fg[1] + columnOffset],
    };
    if (!sameSwatch(next.bg, pair.bg) || !sameSwatch(next.fg, pair.fg))
      setPair(next);
  };
  const onPointerUp = () => {
    if (roleDrag.current?.moved) markDragged();
    roleDrag.current = null;
    setDraggedRole(null);
  };

  const onClick = (evt: MouseEvent<HTMLElement>, position: SwatchPosition) => {
    if (isClickAfterDrag(evt)) return;
    const fromPointer = evt.detail > 0;
    // For white and black, the row is where it was clicked, or the focused
    // row when picked from the keyboard.
    const picked: SwatchPosition = !isSharedColumn(position[1])
      ? position
      : fromPointer
        ? (positionAtPointer(evt.currentTarget, evt.clientY) ?? position)
        : [tabStop[0], position[1]];
    // A pointer click carries its own modifier state; only a click from the
    // keyboard (detail 0: Enter/Space) relies on the tracked Shift.
    pick(picked, fromPointer ? evt.shiftKey : evt.shiftKey || shift);
  };

  /** Arrow keys move focus from the tab stop to a neighbouring swatch. */
  const onKeyDown = (evt: KeyboardEvent<HTMLElement>) => {
    const [scaleIndex, columnIndex] = tabStop;
    const offset = (
      {
        ArrowUp: [-1, 0],
        ArrowDown: [1, 0],
        ArrowLeft: [0, -1],
        ArrowRight: [0, 1],
      } as Record<string, [number, number]>
    )[evt.key];
    if (!offset) return;
    evt.preventDefault();
    focusSwatch([
      clamp(scaleIndex + offset[0], 0, scales.length - 1),
      clamp(columnIndex + offset[1], 0, columns.length - 1),
    ]);
  };

  const bg = swatchAt(scales, columns, pair.bg);
  const fg = swatchAt(scales, columns, pair.fg);
  const ratio = swatchContrast(bg, fg);

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <div
        role="grid"
        aria-label="Swatches: one row per scale, one column per level"
        className={clsx(
          "grid gap-px self-start select-none",
          draggedRole && "cursor-grabbing",
        )}
        style={{
          gridTemplateColumns: `max-content repeat(${columns.length}, minmax(0, 1fr))`,
        }}
      >
        <div role="row" className="contents">
          <div role="columnheader" />
          {columns.map((column, columnIndex) => (
            <div
              key={columnIndex}
              role="columnheader"
              className="pb-1 text-center font-mono text-xs text-neutral-500"
            >
              {column.kind === "level" ? (
                format(column.level)
              ) : (
                <span className="sr-only">{column.kind}</span>
              )}
            </div>
          ))}
        </div>
        {scales.map((scale, scaleIndex) => (
          <div key={scaleIndex} role="row" className="contents">
            <div
              role="rowheader"
              className="self-center pr-3 font-mono text-sm text-neutral-700"
            >
              {scale.name}
            </div>
            {columns.map((column, columnIndex) => {
              // White and black: drawn once, in the first row, spanning all.
              if (column.kind !== "level" && scaleIndex > 0) return null;
              const position: SwatchPosition = [scaleIndex, columnIndex];
              const isBG = sameSwatch(pair.bg, position);
              const isFG = sameSwatch(pair.fg, position);
              const swatch = swatchAt(scales, columns, position);
              return (
                <button
                  key={columnIndex}
                  type="button"
                  role="gridcell"
                  ref={swatchButtonRef(positionKey(position))}
                  data-position={positionKey(position)}
                  aria-rowspan={
                    column.kind === "level" ? undefined : scales.length
                  }
                  tabIndex={sameSwatch(tabStop, position) ? 0 : -1}
                  aria-selected={isBG || isFG}
                  aria-label={
                    swatchName(scales, columns, position, format) +
                    (isBG ? ", background" : "") +
                    (isFG ? ", text" : "")
                  }
                  className={clsx(
                    "relative outline-hidden focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950",
                    column.kind === "level" && "h-12",
                    column.kind === "white" &&
                      "shadow-[inset_0_0_0_1px_var(--color-neutral-100)]",
                    isBG || isFG
                      ? clsx("touch-none", !draggedRole && "cursor-grab")
                      : !draggedRole && "cursor-pointer",
                  )}
                  style={{
                    background: swatch.css,
                    ...(column.kind !== "level" && {
                      gridColumn: columnIndex + 2,
                      gridRow: `2 / span ${scales.length}`,
                    }),
                  }}
                  onClick={(evt) => onClick(evt, position)}
                  onKeyDown={onKeyDown}
                  onFocus={() => {
                    if (!sameSwatch(tabStop, position)) setTabStop(position);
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
                    <span className="pointer-events-none absolute top-1/2 left-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white mix-blend-difference" />
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <div className="space-y-4">
        <Field className="space-y-2">
          <Label>Picker Mode</Label>
          <RadioGroup
            variant="bordered"
            options={MODES}
            value={mode}
            highlighted={shownMode}
            onChange={setMode}
          />
          <Description className="text-center text-xs text-neutral-500">
            Hold shift to swap between background and text.
          </Description>
        </Field>

        <Preview
          bg={bg}
          fg={fg}
          ratio={ratio}
          names={{
            bg: swatchName(scales, columns, pair.bg, format),
            fg: swatchName(scales, columns, pair.fg, format),
          }}
        />

        <dl className="grid grid-cols-3 border border-neutral-950 text-sm">
          {CHECKS.map((c, i) => {
            const pass = ratio >= c.min;
            return (
              <div
                key={i}
                className={clsx(
                  "px-3 py-2",
                  i > 0 && "border-l border-neutral-950",
                  !pass && "text-neutral-300",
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
      {/* Rounded down, so a ratio never reads as passing when it doesn't. */}
      <p className="text-7xl font-semibold tracking-tight tabular-nums">
        <span aria-hidden>{floor(shown, 2).toFixed(2)}:1</span>
        <span className="sr-only" aria-live="polite">
          Contrast {floor(ratio, 2).toFixed(2)} to 1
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
