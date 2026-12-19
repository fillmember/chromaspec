import { PointerEvent, useState } from "react";

import {
  dragBounds,
  levelStep,
  roundLevel,
  snapWithin,
  type LevelScale,
} from "@/features/levels";
import { useClickAfterDrag, useWindowEvent } from "@/utils/hooks";

import type { GraphScale } from "./useGraphScale";

/** A pointer that moves further than this (px) drags instead of clicking. */
export const CLICK_SLOP = 4;

export interface DotDrag {
  levelIndex: number;
  fromLevel: number;
  toLevel: number;
  /** Pointer x minus the dot's x when grabbed, so the dot doesn't jump. */
  grabOffset: number;
  startX: number;
  moved: boolean;
  /** The pointer is past a neighbour, where the level can't go. */
  blocked: boolean;
}

/**
 * Dragging a dot sideways. Only the grabbed dot moves; it stops one step
 * before its neighbours, and the level is written once, on release. Escape
 * cancels.
 */
export function useDotDrag({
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
  const [dotDrag, setDotDrag] = useState<DotDrag>();
  /** The click that ends a drag doesn't open the popover. */
  const { markDragged, isClickAfterDrag } = useClickAfterDrag();

  useWindowEvent(
    "keydown",
    (evt) => {
      if (evt.key !== "Escape" || !dotDrag?.moved) return;
      // Cancels the drag only. Listening in the capture phase runs this
      // before the page's handler, which would clear the selection.
      evt.stopPropagation();
      markDragged();
      setDotDrag(undefined);
    },
    { capture: true },
  );

  const onPointerDown = (index: number) => (evt: PointerEvent) => {
    if (evt.button !== 0) return;
    const { x } = graph.toLocal(evt);
    evt.currentTarget.setPointerCapture(evt.pointerId);
    setDotDrag({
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
    if (!dotDrag || !evt.currentTarget.hasPointerCapture(evt.pointerId)) return;
    const { x } = graph.toLocal(evt);
    if (!dotDrag.moved) {
      if (Math.abs(x - dotDrag.startX) <= CLICK_SLOP) return;
      // Dragging a level outside the selection drops the selection.
      if (selected.size > 0 && !selected.has(dotDrag.fromLevel))
        setSelected(new Set());
    }
    const pointerLevel = graph.levelAt(x - dotDrag.grabOffset);
    // Not kept within 0–100, so going past a neighbour can be told apart.
    const step = snapStep > 0 ? snapStep : levelStep(scale);
    const wanted = roundLevel(Math.round(pointerLevel / step) * step);
    const bounds = dragBounds(levels, dotDrag.levelIndex, scale);
    const [lowest, highest] = bounds;
    const lastIndex = levels.length - 1;
    setDotDrag({
      ...dotDrag,
      moved: true,
      toLevel:
        snapWithin(pointerLevel, bounds, scale, snapStep) ?? dotDrag.fromLevel,
      blocked:
        (dotDrag.levelIndex > 0 && wanted < lowest) ||
        (dotDrag.levelIndex < lastIndex && wanted > highest),
    });
  };
  const onPointerUp = () => {
    if (!dotDrag) return;
    if (dotDrag.moved) {
      markDragged();
      if (dotDrag.toLevel !== dotDrag.fromLevel)
        onMove(dotDrag.fromLevel, dotDrag.toLevel);
    }
    setDotDrag(undefined);
  };

  /** Levels as drawn: the dragged one where it is being dragged to. */
  const shownLevels = dotDrag
    ? levels.map((level, i) =>
        i === dotDrag.levelIndex ? dotDrag.toLevel : level,
      )
    : levels;

  return {
    dotDrag,
    shownLevels,
    isClickAfterDrag,
    dotHandlers: (index: number) => ({
      onPointerDown: onPointerDown(index),
      onPointerMove,
      onPointerUp,
      onPointerCancel: () => setDotDrag(undefined),
    }),
  };
}
