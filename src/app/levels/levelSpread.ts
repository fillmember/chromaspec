import { atom, useAtomValue } from "jotai";
import { useMemo } from "react";

import { useLevelModel } from "@/atoms/useLevelModel";
import {
  allColors,
  atomUserData,
  computeScale,
  type Swatch,
} from "@/atoms/userdata";

import { spreadOfSwatches } from "./utils";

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

/**
 * Look up how a level's swatches spread across scales. Stored levels come
 * from the computed scales; the level being dragged to is computed on the
 * fly, one swatch per scale, so its spread follows the pointer.
 */
export const useLevelSpread = (draggedLevel?: number | undefined) => {
  const levelSpreads = useAtomValue(atomLevelSpreads);
  const scales = useAtomValue(atomUserData);
  const levelModel = useLevelModel();
  const draggedSpread = useMemo(
    () =>
      draggedLevel === undefined || scales.length === 0
        ? undefined
        : spreadOfSwatches(
            scales.map(
              (scale) =>
                computeScale(scale, [draggedLevel], levelModel).swatches[0],
            ),
          ),
    [draggedLevel, scales, levelModel],
  );
  return (level: number) =>
    level === draggedLevel ? draggedSpread : levelSpreads.get(level);
};
