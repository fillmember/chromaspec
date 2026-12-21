import { PointerEvent, useEffect, useState } from "react";

import { levelStep, roundLevel, type LevelScale } from "@/features/levels";
import { useClickAfterDrag, useWindowEvent } from "@/utils/hooks";

import type { GraphScale } from "./useGraphScale";
import { dragBounds, snapWithin } from "./utils";

/** A pointer that moves further than this (px) drags instead of clicking. */
export const CLICK_SLOP = 4;

/** What a level drag is doing: moving, or pushed against a neighbour. */
type DragState = "moving-level" | "blocked";

/**
 * Classes for `<html>` that show each state's cursor on every element,
 * whatever cursor the element under the pointer sets.
 */
const dragCursorClasses: Record<DragState, string> = {
  "moving-level": "cursor-ew-resize **:cursor-[inherit]!",
  blocked: "cursor-not-allowed **:cursor-[inherit]!",
};

export interface LevelDrag {
  levelIndex: number;
  fromLevel: number;
  toLevel: number;
  /** Pointer x minus the level's x when grabbed, so it doesn't jump. */
  grabOffset: number;
  startX: number;
  moved: boolean;
  /** The pointer is past a neighbour, where the level can't go. */
  blocked: boolean;
}

/**
 * Dragging a level sideways in the graph. Only the grabbed level moves; it
 * stops one step before its neighbours, and the level is written once, on
 * release. Escape cancels.
 */
export function useLevelDrag({
  graph,
  levels,
  scale,
  snapStep,
  selected,
  setSelected,
  onMove,
}: {
  graph: GraphScale;
  levels: number[];
  scale: LevelScale;
  /** Snapping step in stored units (0–100); 0 for none. */
  snapStep: number;
  selected: Set<number>;
  setSelected: (selected: Set<number>) => void;
  onMove: (from: number, to: number) => void;
}) {
  const [levelDrag, setLevelDrag] = useState<LevelDrag>();

  const dragState = levelDrag?.moved
    ? levelDrag.blocked
      ? "blocked"
      : "moving-level"
    : undefined;
  /**
   * Puts the drag cursor on `<html>`, so it holds over the whole window,
   * including outside the graph, until the drag ends. Removed on unmount too,
   * so a drag cut short doesn't leave the cursor behind.
   */
  useEffect(() => {
    if (!dragState) return;
    const classNames = dragCursorClasses[dragState].split(" ");
    document.documentElement.classList.add(...classNames);
    return () => document.documentElement.classList.remove(...classNames);
  }, [dragState]);

  /** The click that ends a drag doesn't open the popover. */
  const { markDragged, isClickAfterDrag } = useClickAfterDrag();

  useWindowEvent(
    "keydown",
    (evt) => {
      if (evt.key !== "Escape" || !levelDrag?.moved) return;
      // Cancels the drag only. Listening in the capture phase runs this
      // before the page's handler, which would clear the selection.
      evt.stopPropagation();
      markDragged();
      setLevelDrag(undefined);
    },
    { capture: true },
  );

  const onPointerDown = (index: number) => (evt: PointerEvent) => {
    if (evt.button !== 0) return;
    const { x } = graph.toLocal(evt);
    evt.currentTarget.setPointerCapture(evt.pointerId);
    setLevelDrag({
      levelIndex: index,
      fromLevel: levels[index],
      toLevel: levels[index],
      grabOffset: x - graph.xOf(levels[index]),
      startX: x,
      moved: false,
      blocked: false,
    });
  };
  const onPointerMove = (evt: PointerEvent) => {
    if (!levelDrag || !evt.currentTarget.hasPointerCapture(evt.pointerId))
      return;
    const { x } = graph.toLocal(evt);
    if (!levelDrag.moved) {
      if (Math.abs(x - levelDrag.startX) <= CLICK_SLOP) return;
      // Dragging a level outside the selection drops the selection.
      if (selected.size > 0 && !selected.has(levelDrag.fromLevel))
        setSelected(new Set());
    }
    const pointerLevel = graph.levelAt(x - levelDrag.grabOffset);
    // Not kept within 0–100, so going past a neighbour can be told apart.
    const step = snapStep > 0 ? snapStep : levelStep(scale);
    const wanted = roundLevel(Math.round(pointerLevel / step) * step);
    const bounds = dragBounds(levels, levelDrag.levelIndex, scale);
    const [lowest, highest] = bounds;
    const lastIndex = levels.length - 1;
    setLevelDrag({
      ...levelDrag,
      moved: true,
      toLevel:
        snapWithin(pointerLevel, bounds, scale, snapStep) ??
        levelDrag.fromLevel,
      blocked:
        (levelDrag.levelIndex > 0 && wanted < lowest) ||
        (levelDrag.levelIndex < lastIndex && wanted > highest),
    });
  };
  const onPointerUp = () => {
    if (!levelDrag) return;
    if (levelDrag.moved) {
      markDragged();
      if (levelDrag.toLevel !== levelDrag.fromLevel)
        onMove(levelDrag.fromLevel, levelDrag.toLevel);
    }
    setLevelDrag(undefined);
  };

  /** Levels as drawn: the dragged one where it is being dragged to. */
  const shownLevels = levelDrag
    ? levels.map((level, i) =>
        i === levelDrag.levelIndex ? levelDrag.toLevel : level,
      )
    : levels;

  return {
    levelDrag,
    shownLevels,
    isClickAfterDrag,
    levelHandlers: (index: number) => ({
      onPointerDown: onPointerDown(index),
      onPointerMove,
      onPointerUp,
      onPointerCancel: () => setLevelDrag(undefined),
    }),
  };
}
