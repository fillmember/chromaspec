import { Input, Popover, PopoverButton, PopoverPanel } from "@headlessui/react";
import clsx from "clsx";
import * as icons from "lucide-react";
import {
  CSSProperties,
  PointerEvent,
  ReactElement,
  Ref,
  useEffect,
  useRef,
} from "react";

import { useLevelModel } from "@/atoms/useLevelModel";
import {
  formatLevel,
  roundLevel,
  yForLevel,
  type LevelScale,
} from "@/features/levels";
import { useRefMap } from "@/utils/hooks";

import { addPreviewPath, hitSizes, raisedLabels } from "./graphLayout";
import { LevelStats } from "./LevelStats";
import { useEmptySpaceGesture } from "./useEmptySpaceGesture";
import { useGraphScale } from "./useGraphScale";
import { useLevelDrag } from "./useLevelDrag";
import { useLevelInput } from "./useLevelInput";
import { useLevelSpread } from "./useLevelSpread";

/** Smallest target size WCAG 2.5.8 asks for, in px. */
const MIN_TARGET = 24;
const DOT_SIZE = 8;
/** Level labels: text-xs monospace, so ~0.6em a character and 16px tall. */
const LABEL_CHAR_WIDTH = 7.2;
const LABEL_HEIGHT = 16;
/** Size of the ⊕ in the add preview, px. */
const ADD_ICON = 16;
/** Half the gap in the add preview's line around the ⊕, px. */
const ADD_BUTTON_GAP = 11;

interface Props {
  levels: number[];
  scale: LevelScale;
  /** Snapping step in stored units (0–100); 0 for none. */
  snapStep: number;
  selected: Set<number>;
  setSelected: (selected: Set<number>) => void;
  onMove: (from: number, to: number) => void;
  onAdd: (level: number) => void;
  onDelete: (level: number) => void;
}

/**
 * Levels drawn as lollipops at (level, luminance Y). Click empty space to add
 * a level, drag a level sideways to move it, click it to edit it, drag a box
 * (mouse) or Shift/⌘-click levels to select.
 */
export function LevelGraph({
  levels,
  scale,
  snapStep,
  selected,
  setSelected,
  onMove,
  onAdd,
  onDelete,
}: Props) {
  const levelModel = useLevelModel();
  const frameRef = useRef<HTMLDivElement>(null);
  const graph = useGraphScale(frameRef);
  const { width, height, xOf, yOf } = graph;

  /** A level just added, whose popover opens once it's drawn. */
  const openWhenAdded = useRef<number>();
  const [levelButtonRef, levelButton] = useRefMap<number, HTMLButtonElement>();

  /** Click open the popover when a new level is added. */
  useEffect(() => {
    const level = openWhenAdded.current;
    if (level === undefined || !levels.includes(level)) return;
    openWhenAdded.current = undefined;
    // After the click that added it has finished, or the popover would take
    // that click as one outside it and close.
    const timerId = setTimeout(() => levelButton(level)?.click());
    return () => clearTimeout(timerId);
  }, [levels, levelButton]);

  const addAndOpen = (level: number) => {
    openWhenAdded.current = level;
    onAdd(level);
  };

  const { levelDrag, shownLevels, isClickAfterDrag, levelHandlers } =
    useLevelDrag({
      graph,
      levels,
      scale,
      snapStep,
      selected,
      setSelected,
      onMove,
    });

  const isStableY = levelModel.stableQuantity === "Y";
  const spreadAt = useLevelSpread(levelDrag?.toLevel);

  const levelPositions = shownLevels.map((level) => ({
    x: xOf(level),
    y: yOf(yForLevel(level, levelModel)),
  }));
  const hitAreaSizes = hitSizes(levelPositions, {
    min: DOT_SIZE,
    max: MIN_TARGET,
  });
  const isLabelRaised = raisedLabels(
    levelPositions,
    shownLevels.map(
      (level) => String(formatLevel(level, scale)).length * LABEL_CHAR_WIDTH,
    ),
    LABEL_HEIGHT,
  );

  const isPopoverOpen = () =>
    !!frameRef.current?.querySelector("[data-popover-open]");
  const { cursorLine, addLevelAtCursorLine, selectionBox, frameHandlers } =
    useEmptySpaceGesture({
      graph,
      levels,
      levelPositions,
      scale,
      snapStep,
      selected,
      setSelected,
      isBusy: () => isPopoverOpen() || selected.size > 0,
      isDraggingLevel: !!levelDrag,
      onAdd: addAndOpen,
    });

  /**
   * Shift/⌘-click toggles a level's selection instead of opening its popover.
   */
  const onLevelClickCapture = (level: number) => (evt: React.MouseEvent) => {
    if (isClickAfterDrag(evt)) {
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

  const curvePath = Array.from({ length: 201 }, (_, i) => i / 2)
    .map(
      (level, i) =>
        `${i === 0 ? "M" : "L"}${xOf(level).toFixed(1)},${yOf(yForLevel(level, levelModel)).toFixed(1)}`,
    )
    .join("");
  /** The ⊕ sits on the curve, but stays 2px clear of the X axis. */
  const addButtonY = (level: number) =>
    Math.min(yOf(yForLevel(level, levelModel)), height - ADD_ICON / 2 - 2);

  return (
    <figure className="pt-6 pb-6" data-keeps-selection>
      <div
        ref={frameRef}
        role="group"
        aria-label="Levels by luminance (Y)"
        className={clsx(
          "relative h-72 touch-pan-y select-none md:h-96",
          cursorLine !== undefined && "cursor-pointer",
        )}
        {...frameHandlers}
      >
        <span className="absolute bottom-full left-0 mb-1 text-xs whitespace-nowrap text-neutral-500">
          luminance (Y)
        </span>
        <span className="absolute top-full left-1/2 mt-1 -translate-x-1/2 text-xs text-neutral-500">
          level
        </span>
        {width > 0 && (
          <>
            {[0, 1].map((y) => (
              <span
                key={y}
                aria-hidden
                className="absolute right-full mr-1.5 -translate-y-1/2 font-mono text-[10px] leading-none text-neutral-500"
                style={{ top: yOf(y) }}
              >
                {y}
              </span>
            ))}
            {[0, 100].map((level) => (
              <span
                key={level}
                aria-hidden
                className="absolute top-full mt-1.5 -translate-x-1/2 font-mono text-[10px] leading-none text-neutral-500"
                style={{ left: xOf(level) }}
              >
                {formatLevel(level, scale)}
              </span>
            ))}
            {/* Y of this level's swatches across all scales, when L is the stable quantity. */}
            {shownLevels.map((level, i) => {
              const levelSpread = spreadAt(level);
              const pillOverhang = DOT_SIZE / 2 - (isStableY ? 1 : 0);
              const pillTop = levelSpread
                ? yOf(levelSpread.luminance.max) - pillOverhang
                : levelPositions[i].y - pillOverhang;
              const pillBottom = levelSpread
                ? yOf(levelSpread.luminance.min) + pillOverhang
                : levelPositions[i].y + pillOverhang;
              return (
                <div
                  key={`${levelModel.luminanceCurve}-${levels[i]}`}
                  aria-hidden
                  className={clsx(
                    "pointer-events-none absolute -translate-x-1/2 rounded-full bg-yellow-100",
                    !levelDrag &&
                      "transition-[top,height] duration-300 ease-out motion-reduce:transition-none",
                  )}
                  style={{
                    left: levelPositions[i].x,
                    top: pillTop,
                    width: DOT_SIZE,
                    height: pillBottom - pillTop,
                  }}
                />
              );
            })}
            <svg
              className="pointer-events-none absolute inset-0 overflow-visible"
              width={width}
              height={height}
              aria-hidden
            >
              {snapStep > 0 &&
                Array.from(
                  { length: Math.floor(100 / snapStep + 1e-9) + 1 },
                  (_, i) => roundLevel(i * snapStep),
                ).map((level) => (
                  <line
                    key={level}
                    x1={xOf(level)}
                    x2={xOf(level)}
                    y1={0}
                    y2={height}
                    className={
                      // On 0–1000, lines at levels 0–100 can also write
                      // (whole numbers there) are a little stronger.
                      scale === 1000 && Number.isInteger(level)
                        ? "stroke-neutral-300"
                        : "stroke-neutral-100"
                    }
                    strokeWidth="0.5"
                  />
                ))}
              <path
                d={curvePath}
                fill="none"
                className="stroke-neutral-100"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />
              <path
                d={`M0.5,0V${height - 0.5}H${width}`}
                fill="none"
                className="stroke-neutral-300"
              />
              {cursorLine !== undefined && (
                <path
                  d={addPreviewPath({
                    x: xOf(cursorLine),
                    top: yOf(1),
                    bottom: height,
                    iconY: addButtonY(cursorLine),
                    gap: ADD_BUTTON_GAP,
                  })}
                  className="stroke-neutral-100"
                />
              )}
              {levelPositions.map((point, i) => (
                <line
                  key={i}
                  x1={point.x}
                  x2={point.x}
                  y1={point.y}
                  y2={height}
                  className={
                    selected.has(levels[i])
                      ? "stroke-blue-500"
                      : "stroke-neutral-950"
                  }
                />
              ))}
            </svg>
            {cursorLine !== undefined && (
              <button
                type="button"
                data-graph-control
                className="absolute flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center text-neutral-700 hover:text-neutral-950"
                style={{
                  left: xOf(cursorLine),
                  top: addButtonY(cursorLine),
                }}
                aria-label={`Add level ${formatLevel(cursorLine, scale)}`}
                title={`Add level ${formatLevel(cursorLine, scale)}`}
                onClick={addLevelAtCursorLine}
              >
                <icons.CirclePlus
                  style={{ width: ADD_ICON, height: ADD_ICON }}
                />
              </button>
            )}
            {shownLevels.map((level, i) => (
              <GraphLevel
                // Keyed by the stored level (not `shownLevels`, which changes
                // mid-drag), so a button keeps its level: PopoverButton
                // doesn't call a changed ref again, which leaves
                // `levelButtonRef` stale if a button is reused for another
                // level.
                key={levels[i]}
                buttonRef={levelButtonRef(levels[i])}
                levelText={formatLevel(level, scale)}
                x={levelPositions[i].x}
                y={levelPositions[i].y}
                hitSize={hitAreaSizes[i]}
                labelRaised={isLabelRaised[i]}
                selected={selected.has(levels[i])}
                renderPopover={(close) => (
                  <LevelForm
                    level={level}
                    levels={levels}
                    scale={scale}
                    onMove={onMove}
                    onDelete={onDelete}
                    close={close}
                  />
                )}
                {...levelHandlers(i)}
                onClickCapture={onLevelClickCapture(levels[i])}
              />
            ))}
            {selectionBox && (
              <div
                aria-hidden
                className="pointer-events-none absolute border border-blue-500 bg-blue-200 mix-blend-multiply"
                style={{
                  left: selectionBox.left,
                  top: selectionBox.top,
                  width: selectionBox.right - selectionBox.left,
                  height: selectionBox.bottom - selectionBox.top,
                }}
              />
            )}
          </>
        )}
      </div>
    </figure>
  );
}

function GraphLevel({
  buttonRef,
  levelText,
  x,
  y,
  hitSize,
  labelRaised,
  selected,
  renderPopover,
  onClickCapture,
  ...pointer
}: {
  buttonRef: Ref<HTMLButtonElement>;
  levelText: number;
  x: number;
  y: number;
  /** Side of the square hit area, px. */
  hitSize: number;
  /** Draw the label higher, clear of a neighbour's. */
  labelRaised: boolean;
  selected: boolean;
  /** The popover's content. */
  renderPopover: (close: () => void) => ReactElement;
  onPointerDown: (evt: PointerEvent) => void;
  onPointerMove: (evt: PointerEvent) => void;
  onPointerUp: () => void;
  onPointerCancel: () => void;
  onClickCapture: (evt: React.MouseEvent) => void;
}) {
  return (
    <Popover data-graph-level className="absolute" style={{ left: x, top: y }}>
      {({ open }) => (
        <>
          <span
            data-popover-open={open || undefined}
            onClickCapture={onClickCapture}
          >
            <PopoverButton
              ref={buttonRef}
              className={clsx(
                "absolute size-2 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize touch-none rounded-full ring-offset-2 outline-hidden focus-visible:ring-2 focus-visible:ring-blue-500",
                open
                  ? "ring-2 ring-blue-500"
                  : "hover:ring-2 hover:ring-blue-200",
                "before:absolute before:top-1/2 before:left-1/2 before:size-(--hit) before:-translate-x-1/2 before:-translate-y-1/2 before:content-['']",
                selected ? "bg-blue-500" : "bg-neutral-950",
              )}
              style={{ "--hit": `${hitSize}px` } as CSSProperties}
              aria-label={`Level ${levelText}${selected ? ", selected" : ""}`}
              {...pointer}
            >
              <span
                className={clsx(
                  // Part of the button: hovering, dragging and clicking it
                  // work too.
                  "absolute bottom-full left-1/2 -translate-x-1/2 font-mono text-xs whitespace-nowrap tabular-nums",
                  labelRaised ? "mb-5" : "mb-1.5",
                  selected ? "text-blue-600" : "text-neutral-950",
                )}
              >
                {levelText}
              </span>
            </PopoverButton>
          </span>
          <PopoverPanel
            data-keeps-selection
            anchor="bottom"
            transition
            className="z-20 w-52 rounded-lg border bg-white p-3 text-sm shadow-lg transition duration-100 [--anchor-gap:12px] data-closed:scale-95 data-closed:opacity-0"
          >
            {({ close }) => renderPopover(close)}
          </PopoverPanel>
        </>
      )}
    </Popover>
  );
}

/** A graph level's popover: edit its number, see Y and L, delete it. */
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
          className="w-24 rounded-md border px-2 py-1 text-right font-mono tabular-nums data-invalid:border-red-600"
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
        labelClassName="text-neutral-700"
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
