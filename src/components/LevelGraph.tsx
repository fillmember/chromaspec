import { Input, Popover, PopoverButton, PopoverPanel } from "@headlessui/react";
import clsx from "clsx";
import * as icons from "lucide-react";
import {
  CSSProperties,
  PointerEvent,
  ReactElement,
  Ref,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import {
  dragBounds,
  formatLevel,
  levelStep,
  roundLevel,
  snapTo,
  snapWithin,
  yForLevel,
  type LevelScale,
} from "@/features/levels";
import { useRefMap } from "@/utils/hooks";

import { LevelStats } from "./LevelStats";
import { useLevelInput } from "./useLevelInput";

/** Room inside the axes, so dots and labels at the ends aren't cut off. */
const PAD = { left: 16, right: 16, top: 28 };
/** Smallest target size WCAG 2.5.8 asks for, in px. */
const TARGET = 24;
const DOT = 8;
/** Level labels: text-xs monospace, so ~0.6em a character and 16px tall. */
const LABEL_CHAR = 7.2;
const LABEL_H = 16;
/** Size of the ⊕ in the add preview, px. */
const ADD_ICON = 16;
/** Half the gap in the add preview's line around the ⊕, px. */
const ADD_ICON_GAP = 11;
/** A pointer that moves further than this (px) drags instead of clicking. */
const CLICK_SLOP = 4;

interface Props {
  levels: number[];
  scale: LevelScale;
  /** Snapping step in stored units (0–100); 0 for none. */
  snap: number;
  selected: Set<number>;
  setSelected: (selected: Set<number>) => void;
  onMove: (from: number, to: number) => void;
  onAdd: (level: number) => void;
  onDelete: (level: number) => void;
}

interface DotDrag {
  index: number;
  from: number;
  to: number;
  /** Pointer x minus the dot's x when grabbed, so the dot doesn't jump. */
  offset: number;
  startX: number;
  moved: boolean;
  /** The pointer is past a neighbour, where the level can't go. */
  blocked: boolean;
}

interface EmptySpaceGesture {
  x: number;
  y: number;
  pointerType: string;
  /** The click only closes a popover or clears the selection. */
  onlyDismisses: boolean;
  isBoxSelecting: boolean;
  /** Selection the box adds to (Shift or ⌘ held). */
  selectionBefore: Set<number>;
}

interface SelectionBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * Levels drawn as lollipops at (level, luminance Y). Click empty space to add
 * a level, drag a dot sideways to move it, click a dot to edit it, drag a box
 * (mouse) or Shift/⌘-click dots to select.
 */
export function LevelGraph({
  levels,
  scale,
  snap,
  selected,
  setSelected,
  onMove,
  onAdd,
  onDelete,
}: Props) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const [dotDrag, setDotDrag] = useState<DotDrag>();
  const [addPreview, setAddPreview] = useState<number>();
  const [selectionBox, setSelectionBox] = useState<SelectionBox>();
  const emptyGesture = useRef<EmptySpaceGesture>();
  /** Swallow the click that ends a drag, so it doesn't open the popover. */
  const justDragged = useRef(false);
  /** A level just added, whose popover opens once it's drawn. */
  const openWhenAdded = useRef<number>();
  const [dotRef, dotEl] = useRefMap<number, HTMLButtonElement>();
  useEffect(() => {
    const level = openWhenAdded.current;
    if (level === undefined || !levels.includes(level)) return;
    openWhenAdded.current = undefined;
    justDragged.current = false;
    const timerId = setTimeout(() => {
      dotEl(level)?.click();
    });
    return () => clearTimeout(timerId);
  }, [levels, dotEl]);

  const { w, h } = size;
  const x0 = PAD.left;
  const x1 = Math.max(x0 + 1, w - PAD.right);
  const yTop = PAD.top;
  const xOf = (level: number) => x0 + (level / 100) * (x1 - x0);
  const yOf = (y: number) => h - y * (h - yTop);
  const levelAt = (px: number) => ((px - x0) / (x1 - x0)) * 100;

  const local = (evt: { clientX: number; clientY: number }) => {
    const r = frameRef.current!.getBoundingClientRect();
    return { x: evt.clientX - r.left, y: evt.clientY - r.top };
  };

  const shown = dotDrag
    ? levels.map((l, i) => (i === dotDrag.index ? dotDrag.to : l))
    : levels;
  const points = shown.map((l) => ({ x: xOf(l), y: yOf(yForLevel(l)) }));
  // Square hit areas as big as WCAG asks, shrunk so neighbours' don't
  // overlap: each side is at most the Chebyshev distance to the nearest dot.
  const hits = points.map((p, i) =>
    Math.max(
      DOT,
      points.reduce(
        (m, q, j) =>
          j === i
            ? m
            : Math.min(m, Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y))),
        TARGET,
      ),
    ),
  );

  // Labels sit centred above their dots. Where two neighbours' labels would
  // overlap, every other one (odd from the left) is drawn higher.
  const labelWidth = (l: number) =>
    String(formatLevel(l, scale)).length * LABEL_CHAR;
  const crowded = (i: number, j: number) =>
    j >= 0 &&
    j < shown.length &&
    Math.abs(points[i].x - points[j].x) <
      (labelWidth(shown[i]) + labelWidth(shown[j])) / 2 + 2 &&
    Math.abs(points[i].y - points[j].y) < LABEL_H;
  const raised = shown.map(
    (_, i) => i % 2 === 1 && (crowded(i, i - 1) || crowded(i, i + 1)),
  );

  const isOn = (evt: { target: EventTarget }, selector: string) =>
    !!(evt.target as Element).closest?.(selector);
  const popoverOpen = () =>
    !!frameRef.current?.querySelector("[data-popover-open]");
  const busy = () => popoverOpen() || selected.size > 0;
  const freeLevelAt = (px: number) => {
    const level = snapTo(levelAt(px), scale, snap);
    return levels.includes(level) ? undefined : level;
  };

  useEffect(() => {
    const onKey = (evt: globalThis.KeyboardEvent) => {
      if (evt.key !== "Escape") return;
      if (dotDrag?.moved) {
        // Cancels the drag only. Listening in the capture phase runs this
        // before the page's handler, which would clear the selection.
        evt.stopPropagation();
        justDragged.current = true;
        setDotDrag(undefined);
      }
      setAddPreview(undefined);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [dotDrag]);

  /* Dots: drag sideways, click for the popover, Shift/⌘-click to select. */

  const onDotPointerDown = (index: number) => (evt: PointerEvent) => {
    if (evt.button !== 0) return;
    justDragged.current = false;
    const { x } = local(evt);
    evt.currentTarget.setPointerCapture(evt.pointerId);
    setDotDrag({
      index,
      from: levels[index],
      to: levels[index],
      offset: x - xOf(levels[index]),
      startX: x,
      moved: false,
      blocked: false,
    });
  };
  const onDotPointerMove = (evt: PointerEvent) => {
    if (!dotDrag || !evt.currentTarget.hasPointerCapture(evt.pointerId)) return;
    const { x } = local(evt);
    if (!dotDrag.moved) {
      if (Math.abs(x - dotDrag.startX) <= CLICK_SLOP) return;
      // Dragging a level outside the selection drops the selection.
      if (selected.size > 0 && !selected.has(dotDrag.from))
        setSelected(new Set());
    }
    const raw = levelAt(x - dotDrag.offset);
    // Not kept within 0–100, so going past a neighbour can be told apart.
    const unit = snap > 0 ? snap : levelStep(scale);
    const wanted = roundLevel(Math.round(raw / unit) * unit);
    const bounds = dragBounds(levels, dotDrag.index, scale);
    const [lo, hi] = bounds;
    const last = levels.length - 1;
    setDotDrag({
      ...dotDrag,
      moved: true,
      to: snapWithin(raw, bounds, scale, snap) ?? dotDrag.from,
      blocked:
        (dotDrag.index > 0 && wanted < lo) ||
        (dotDrag.index < last && wanted > hi),
    });
  };
  const onDotPointerUp = () => {
    if (!dotDrag) return;
    if (dotDrag.moved) {
      justDragged.current = true;
      if (dotDrag.to !== dotDrag.from) onMove(dotDrag.from, dotDrag.to);
    }
    setDotDrag(undefined);
  };
  const onDotClickCapture = (level: number) => (evt: React.MouseEvent) => {
    if (justDragged.current) {
      justDragged.current = false;
      evt.stopPropagation();
      evt.preventDefault();
    } else if (evt.shiftKey || evt.metaKey || evt.ctrlKey) {
      evt.stopPropagation();
      evt.preventDefault();
      const next = new Set(selected);
      if (next.has(level)) next.delete(level);
      else next.add(level);
      setSelected(next);
    }
  };

  /* Empty space: click to add, drag a box to select. */

  // React passes events from portals (a dot's popover) up to the frame too.
  const fromFrame = (evt: PointerEvent<HTMLDivElement>) =>
    evt.currentTarget.contains(evt.target as Node);

  const onFramePointerDown = (evt: PointerEvent<HTMLDivElement>) => {
    if (!fromFrame(evt)) return;
    if (evt.button !== 0) return;
    if (isOn(evt, "[data-level-dot],[data-graph-control]")) return;
    const { x, y } = local(evt);
    const additive = evt.shiftKey || evt.metaKey || evt.ctrlKey;
    if (evt.pointerType === "mouse")
      evt.currentTarget.setPointerCapture(evt.pointerId);
    emptyGesture.current = {
      x,
      y,
      pointerType: evt.pointerType,
      onlyDismisses: busy(),
      isBoxSelecting: false,
      selectionBefore: additive ? selected : new Set(),
    };
  };
  const onFramePointerMove = (evt: PointerEvent<HTMLDivElement>) => {
    if (!fromFrame(evt)) return;
    const gesture = emptyGesture.current;
    const { x, y } = local(evt);
    if (gesture) {
      if (
        !gesture.isBoxSelecting &&
        gesture.pointerType === "mouse" &&
        Math.hypot(x - gesture.x, y - gesture.y) > CLICK_SLOP
      ) {
        gesture.isBoxSelecting = true;
        setAddPreview(undefined);
      }
      if (!gesture.isBoxSelecting) return;
      const b = {
        x0: Math.min(gesture.x, x),
        y0: Math.min(gesture.y, y),
        x1: Math.max(gesture.x, x),
        y1: Math.max(gesture.y, y),
      };
      setSelectionBox(b);
      const inside = levels.filter((_, i) => {
        const q = points[i];
        return q.x >= b.x0 && q.x <= b.x1 && q.y >= b.y0 && q.y <= b.y1;
      });
      setSelected(new Set([...Array.from(gesture.selectionBefore), ...inside]));
      return;
    }
    if (evt.pointerType !== "mouse") return;
    if (dotDrag || isOn(evt, "[data-level-dot]") || busy())
      setAddPreview(undefined);
    else setAddPreview(freeLevelAt(x));
  };
  const onFramePointerUp = (evt: PointerEvent<HTMLDivElement>) => {
    if (!fromFrame(evt)) return;
    const gesture = emptyGesture.current;
    emptyGesture.current = undefined;
    if (!gesture) return;
    if (gesture.isBoxSelecting) {
      setSelectionBox(undefined);
      return;
    }
    if (gesture.onlyDismisses) {
      // An open popover closes itself on this click.
      if (selected.size > 0) setSelected(new Set());
      return;
    }
    const level = freeLevelAt(local(evt).x);
    if (level === undefined) return;
    if (gesture.pointerType === "mouse") {
      openWhenAdded.current = level;
      onAdd(level);
      setAddPreview(undefined);
    } else {
      // No hover on touch: the first tap shows the add preview, its ⊕ adds.
      setAddPreview(level);
    }
  };
  const onFramePointerCancel = () => {
    emptyGesture.current = undefined;
    setSelectionBox(undefined);
  };

  const curve = Array.from({ length: 201 }, (_, i) => i / 2)
    .map(
      (l, i) =>
        `${i === 0 ? "M" : "L"}${xOf(l).toFixed(1)},${yOf(yForLevel(l)).toFixed(1)}`,
    )
    .join("");
  const showAddPreview =
    addPreview !== undefined &&
    !dotDrag &&
    !selectionBox &&
    !levels.includes(addPreview);
  /** The ⊕ sits on the curve, but stays 2px clear of the X axis. */
  const addIconY = (level: number) =>
    Math.min(yOf(yForLevel(level)), h - ADD_ICON / 2 - 2);

  return (
    <figure className="pb-6 pt-6" data-keeps-selection>
      <div
        ref={frameRef}
        role="group"
        aria-label="Levels by luminance (Y)"
        className={clsx(
          "relative h-72 touch-pan-y select-none md:h-96",
          showAddPreview && "cursor-pointer",
        )}
        onPointerDown={onFramePointerDown}
        onPointerMove={onFramePointerMove}
        onPointerUp={onFramePointerUp}
        onPointerCancel={onFramePointerCancel}
        onPointerLeave={(evt) => {
          if (evt.pointerType === "mouse" && !emptyGesture.current)
            setAddPreview(undefined);
        }}
      >
        {dotDrag?.moved && (
          <style>{`*{cursor:${dotDrag.blocked ? "not-allowed" : "ew-resize"}!important}`}</style>
        )}
        <span className="absolute bottom-full left-0 mb-1 whitespace-nowrap text-xs text-zinc-500">
          luminance (Y)
        </span>
        <span className="absolute left-1/2 top-full mt-1 -translate-x-1/2 text-xs text-zinc-500">
          level
        </span>
        {w > 0 && (
          <>
            {[0, 1].map((y) => (
              <span
                key={y}
                aria-hidden
                className="absolute right-full mr-1.5 -translate-y-1/2 font-mono text-[10px] leading-none text-zinc-500"
                style={{ top: yOf(y) }}
              >
                {y}
              </span>
            ))}
            {[0, 100].map((level) => (
              <span
                key={level}
                aria-hidden
                className="absolute top-full mt-1.5 -translate-x-1/2 font-mono text-[10px] leading-none text-zinc-500"
                style={{ left: xOf(level) }}
              >
                {formatLevel(level, scale)}
              </span>
            ))}
            <svg
              className="pointer-events-none absolute inset-0 overflow-visible"
              width={w}
              height={h}
              aria-hidden
            >
              {snap > 0 &&
                Array.from(
                  { length: Math.floor(100 / snap + 1e-9) + 1 },
                  (_, i) => roundLevel(i * snap),
                ).map((level) => (
                  <line
                    key={level}
                    x1={xOf(level)}
                    x2={xOf(level)}
                    y1={0}
                    y2={h}
                    className={
                      // On 0–1000, lines at levels 0–100 can also write
                      // (whole numbers there) are a little stronger.
                      scale === 1000 && Number.isInteger(level)
                        ? "stroke-zinc-400"
                        : "stroke-zinc-300"
                    }
                    strokeWidth="0.5"
                  />
                ))}
              <path
                d={curve}
                fill="none"
                className="stroke-zinc-200"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />
              <path
                d={`M0.5,0V${h - 0.5}H${w}`}
                fill="none"
                className="stroke-zinc-400"
              />
              {showAddPreview && (
                <path
                  d={`M${xOf(addPreview)},${yOf(1)}V${addIconY(addPreview) - ADD_ICON_GAP}${addIconY(addPreview) + ADD_ICON_GAP < h ? `M${xOf(addPreview)},${addIconY(addPreview) + ADD_ICON_GAP}V${h}` : ""}`}
                  className="stroke-zinc-300"
                />
              )}
              {points.map((p, i) => (
                <line
                  key={i}
                  x1={p.x}
                  x2={p.x}
                  y1={p.y}
                  y2={h}
                  className={
                    selected.has(levels[i])
                      ? "stroke-blue-500"
                      : "stroke-zinc-900"
                  }
                />
              ))}
            </svg>
            {showAddPreview && (
              <button
                type="button"
                data-graph-control
                className="absolute flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center text-zinc-600 hover:text-zinc-900"
                style={{ left: xOf(addPreview), top: addIconY(addPreview) }}
                aria-label={`Add level ${formatLevel(addPreview, scale)}`}
                title={`Add level ${formatLevel(addPreview, scale)}`}
                onClick={() => {
                  openWhenAdded.current = addPreview;
                  onAdd(addPreview);
                  setAddPreview(undefined);
                }}
              >
                <icons.CirclePlus
                  style={{ width: ADD_ICON, height: ADD_ICON }}
                />
              </button>
            )}
            {shown.map((level, i) => (
              <LevelDot
                // Keyed by the stored level (not `shown`, which changes
                // mid-drag), so a button keeps its level: PopoverButton
                // doesn't call a changed ref again, which leaves `dotRef`
                // stale if a button is reused for another level.
                key={levels[i]}
                buttonRef={dotRef(levels[i])}
                label={formatLevel(level, scale)}
                x={points[i].x}
                y={points[i].y}
                hit={hits[i]}
                raised={raised[i]}
                selected={selected.has(levels[i])}
                form={(close) => (
                  <LevelForm
                    level={level}
                    levels={levels}
                    scale={scale}
                    onMove={onMove}
                    onDelete={onDelete}
                    close={close}
                  />
                )}
                onPointerDown={onDotPointerDown(i)}
                onPointerMove={onDotPointerMove}
                onPointerUp={onDotPointerUp}
                onPointerCancel={() => setDotDrag(undefined)}
                onClickCapture={onDotClickCapture(levels[i])}
              />
            ))}
            {selectionBox && (
              <div
                aria-hidden
                className="pointer-events-none absolute border border-blue-500 bg-blue-500/10"
                style={{
                  left: selectionBox.x0,
                  top: selectionBox.y0,
                  width: selectionBox.x1 - selectionBox.x0,
                  height: selectionBox.y1 - selectionBox.y0,
                }}
              />
            )}
          </>
        )}
      </div>
    </figure>
  );
}

function LevelDot({
  buttonRef,
  label,
  x,
  y,
  hit,
  raised,
  selected,
  form,
  onClickCapture,
  ...pointer
}: {
  buttonRef: Ref<HTMLButtonElement>;
  label: number;
  x: number;
  y: number;
  /** Side of the square hit area, px. */
  hit: number;
  /** Draw the label higher, clear of a neighbour's. */
  raised: boolean;
  selected: boolean;
  /** The popover's content. */
  form: (close: () => void) => ReactElement;
  onPointerDown: (evt: PointerEvent) => void;
  onPointerMove: (evt: PointerEvent) => void;
  onPointerUp: () => void;
  onPointerCancel: () => void;
  onClickCapture: (evt: React.MouseEvent) => void;
}) {
  return (
    <Popover data-level-dot className="absolute" style={{ left: x, top: y }}>
      {({ open }) => (
        <>
          <span
            data-popover-open={open || undefined}
            onClickCapture={onClickCapture}
          >
            <PopoverButton
              ref={buttonRef}
              className={clsx(
                "absolute size-2 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize touch-none rounded-full outline-none ring-offset-2 focus-visible:ring-2 focus-visible:ring-blue-500",
                open
                  ? "ring-2 ring-blue-500"
                  : "hover:ring-2 hover:ring-blue-500/30",
                "before:absolute before:left-1/2 before:top-1/2 before:size-[var(--hit)] before:-translate-x-1/2 before:-translate-y-1/2 before:content-['']",
                selected ? "bg-blue-500" : "bg-zinc-900",
              )}
              style={{ "--hit": `${hit}px` } as CSSProperties}
              aria-label={`Level ${label}${selected ? ", selected" : ""}`}
              {...pointer}
            >
              <span
                className={clsx(
                  // Part of the dot: hovering, dragging and clicking it work too.
                  "absolute bottom-full left-1/2 -translate-x-1/2 whitespace-nowrap font-mono text-xs tabular-nums",
                  raised ? "mb-5" : "mb-1.5",
                  selected ? "text-blue-600" : "text-zinc-900",
                )}
              >
                {label}
              </span>
            </PopoverButton>
          </span>
          <PopoverPanel
            data-keeps-selection
            anchor="bottom"
            transition
            className="z-20 w-52 rounded-lg border bg-white p-3 text-sm shadow-lg transition duration-100 [--anchor-gap:12px] data-[closed]:scale-95 data-[closed]:opacity-0"
          >
            {({ close }) => form(close)}
          </PopoverPanel>
        </>
      )}
    </Popover>
  );
}

/** The popover of a dot: edit the level number, see Y and L, delete it. */
function LevelForm({
  level,
  levels,
  scale,
  onMove,
  onDelete,
  close,
}: {
  level: number;
  levels: number[];
  scale: LevelScale;
  onMove: (from: number, to: number) => void;
  onDelete: (level: number) => void;
  close: () => void;
}) {
  const { inputProps, error } = useLevelInput({
    level,
    levels,
    scale,
    onMove,
    onDone: close,
  });

  return (
    <div className="space-y-3">
      <label className="flex items-center justify-between gap-2">
        <span className="font-medium">Level</span>
        <Input
          {...inputProps}
          className="w-24 rounded-md border px-2 py-1 text-right font-mono tabular-nums data-[invalid]:border-red-600"
        />
      </label>
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
      <LevelStats
        level={level}
        className="gap-y-1"
        labelClassName="text-zinc-600"
      />
      <div className="flex justify-end">
        <button
          type="button"
          className="btn btn-sm text-red-700"
          disabled={levels.length <= 1}
          onClick={() => {
            close();
            onDelete(level);
          }}
        >
          <icons.Trash2 /> Delete
        </button>
      </div>
    </div>
  );
}
