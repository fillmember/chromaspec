import { atom } from "jotai";

/** What a level drag is doing: moving, or pushed against a neighbour. */
type DragState = "moving-level" | "blocked";

/** The current level drag's state; undefined when no level is being dragged. */
export const atomDragState = atom<DragState | undefined>(undefined);

/**
 * Classes for `<html>` that show each state's cursor on every element,
 * whatever cursor the element under the pointer sets.
 */
const dragCursorClasses: Record<DragState, string> = {
  "moving-level": "cursor-ew-resize [&_*]:!cursor-[inherit]",
  blocked: "cursor-not-allowed [&_*]:!cursor-[inherit]",
};

/** The classes for the current drag; undefined when not dragging. */
export const atomDragCursorClass = atom((get) => {
  const dragState = get(atomDragState);
  return dragState && dragCursorClasses[dragState];
});
