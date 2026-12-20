import { atom } from "jotai";

import { allColors, type Swatch } from "@/atoms/userdata";

import { spreadOfSwatches } from "./utils";

/** What a level drag is doing: moving, or pushed against a neighbour. */
type DragState = "moving-level" | "blocked";

/** The current level drag's state; undefined when no level is being dragged. */
export const atomDragState = atom<DragState | undefined>(undefined);

/**
 * Classes for `<html>` that show each state's cursor on every element,
 * whatever cursor the element under the pointer sets.
 */
const dragCursorClasses: Record<DragState, string> = {
  "moving-level": "cursor-ew-resize **:cursor-[inherit]!",
  blocked: "cursor-not-allowed **:cursor-[inherit]!",
};

/** The classes for the current drag; undefined when not dragging. */
export const atomDragCursorClass = atom((get) => {
  const dragState = get(atomDragState);
  return dragState && dragCursorClasses[dragState];
});

/**
 * How each level's swatches spread across all scales, in L and in Y: what one
 * level can mean in the other quantity than the stable one.
 */
export const atomLevelSpreads = atom((get) => {
  const swatchesByLevel = new Map<number, Swatch[]>();
  for (const { swatches } of get(allColors))
    for (const swatch of swatches)
      swatchesByLevel.set(swatch.level, [
        ...(swatchesByLevel.get(swatch.level) ?? []),
        swatch,
      ]);
  return new Map(
    Array.from(swatchesByLevel, ([level, swatches]) => [
      level,
      spreadOfSwatches(swatches),
    ]),
  );
});
