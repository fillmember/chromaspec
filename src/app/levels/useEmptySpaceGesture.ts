import { PointerEvent, useRef, useState } from "react";

import type { LevelScale } from "@/features/levels";
import { useWindowEvent } from "@/utils/hooks";

import type { Point } from "./graphLayout";
import type { GraphScale } from "./useGraphScale";
import { CLICK_SLOP } from "./useLevelDrag";
import { snapTo } from "./utils";

/** A pointer held down on empty graph space: a click or a box-select. */
interface EmptySpaceGesture {
  x: number;
  y: number;
  pointerType: string;
  /** The click only closes a popover or clears the selection. */
  onlyDismisses: boolean;
  /** The pointer moved past CLICK_SLOP: this is a box-select. */
  isBoxSelecting: boolean;
  /** Selection the box adds to (Shift or ⌘ held). */
  selectionBefore: Set<number>;
}

export interface SelectionBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const isInside = (evt: { target: EventTarget }, selector: string) =>
  !!(evt.target as Element).closest?.(selector);

/**
 * Pointer input on the graph's empty space. With a mouse, hovering shows the
 * add preview (a line and ⊕ where a level would go), a click adds a level
 * and a drag selects the levels in a box. On touch, the first tap shows the
 * add preview and its ⊕ adds.
 */
export function useEmptySpaceGesture({
  graph,
  levels,
  levelPositions,
  scale,
  snapStep,
  selected,
  setSelected,
  isBusy,
  isDraggingLevel,
  onAdd,
}: {
  graph: GraphScale;
  levels: number[];
  /** Where each level is drawn. */
  levelPositions: Point[];
  scale: LevelScale;
  /** Snapping step in stored units (0–100); 0 for none. */
  snapStep: number;
  selected: Set<number>;
  setSelected: (selected: Set<number>) => void;
  /** A popover is open or levels are selected: a click only dismisses. */
  isBusy: () => boolean;
  isDraggingLevel: boolean;
  onAdd: (level: number) => void;
}) {
  const [addPreview, setAddPreview] = useState<number>();
  const [selectionBox, setSelectionBox] = useState<SelectionBox>();
  const gestureRef = useRef<EmptySpaceGesture>();

  useWindowEvent("keydown", (evt) => {
    if (evt.key === "Escape") setAddPreview(undefined);
  });

  const freeLevelAt = (x: number) => {
    const level = snapTo(graph.levelAt(x), scale, snapStep);
    return levels.includes(level) ? undefined : level;
  };

  // React passes events from portals (a level's popover) up to the frame too.
  const fromFrame = (evt: PointerEvent<HTMLElement>) =>
    evt.currentTarget.contains(evt.target as Node);

  const onPointerDown = (evt: PointerEvent<HTMLElement>) => {
    if (!fromFrame(evt) || evt.button !== 0) return;
    if (isInside(evt, "[data-graph-level],[data-graph-control]")) return;
    const { x, y } = graph.toLocal(evt);
    const additive = evt.shiftKey || evt.metaKey || evt.ctrlKey;
    if (evt.pointerType === "mouse")
      evt.currentTarget.setPointerCapture(evt.pointerId);
    gestureRef.current = {
      x,
      y,
      pointerType: evt.pointerType,
      onlyDismisses: isBusy(),
      isBoxSelecting: false,
      selectionBefore: additive ? selected : new Set(),
    };
  };

  const onPointerMove = (evt: PointerEvent<HTMLElement>) => {
    if (!fromFrame(evt)) return;
    const gesture = gestureRef.current;
    const { x, y } = graph.toLocal(evt);
    if (!gesture) {
      if (evt.pointerType !== "mouse") return;
      const hidden =
        isDraggingLevel || isInside(evt, "[data-graph-level]") || isBusy();
      setAddPreview(hidden ? undefined : freeLevelAt(x));
      return;
    }
    if (
      !gesture.isBoxSelecting &&
      gesture.pointerType === "mouse" &&
      Math.hypot(x - gesture.x, y - gesture.y) > CLICK_SLOP
    ) {
      gesture.isBoxSelecting = true;
      setAddPreview(undefined);
    }
    if (!gesture.isBoxSelecting) return;
    const box = {
      left: Math.min(gesture.x, x),
      top: Math.min(gesture.y, y),
      right: Math.max(gesture.x, x),
      bottom: Math.max(gesture.y, y),
    };
    setSelectionBox(box);
    const inside = levels.filter((_, i) => {
      const { x: levelX, y: levelY } = levelPositions[i];
      return (
        levelX >= box.left &&
        levelX <= box.right &&
        levelY >= box.top &&
        levelY <= box.bottom
      );
    });
    setSelected(new Set([...Array.from(gesture.selectionBefore), ...inside]));
  };

  const onPointerUp = (evt: PointerEvent<HTMLElement>) => {
    if (!fromFrame(evt)) return;
    const gesture = gestureRef.current;
    gestureRef.current = undefined;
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
    const level = freeLevelAt(graph.toLocal(evt).x);
    if (level === undefined) return;
    if (gesture.pointerType === "mouse") {
      onAdd(level);
      setAddPreview(undefined);
    } else {
      // No hover on touch: the first tap shows the add preview, its ⊕ adds.
      setAddPreview(level);
    }
  };

  const onPointerCancel = () => {
    gestureRef.current = undefined;
    setSelectionBox(undefined);
  };

  const onPointerLeave = (evt: PointerEvent<HTMLElement>) => {
    if (evt.pointerType === "mouse" && !gestureRef.current)
      setAddPreview(undefined);
  };

  /** The level the add preview shows, while it should show. */
  const previewLevel =
    addPreview !== undefined &&
    !isDraggingLevel &&
    !selectionBox &&
    !levels.includes(addPreview)
      ? addPreview
      : undefined;

  return {
    previewLevel,
    /** Adds the level the add preview shows (its ⊕ was pressed). */
    addPreviewLevel: () => {
      if (previewLevel === undefined) return;
      onAdd(previewLevel);
      setAddPreview(undefined);
    },
    selectionBox,
    frameHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
      onPointerLeave,
    },
  };
}
