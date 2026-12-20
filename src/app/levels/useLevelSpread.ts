import { useAtomValue } from "jotai/react";
import { useMemo } from "react";

import { useLevelModel } from "@/atoms/useLevelModel";
import { atomUserData, computeScale } from "@/atoms/userdata";

import { atomLevelSpreads } from "./atoms";
import { spreadOfSwatches } from "./utils";

/**
 * Look up how a level's swatches spread across scales. Stored levels come
 * from the computed scales; the level being dragged to is computed on the
 * fly, one swatch per scale, so its spread follows the pointer.
 */
export const useLevelSpread = (draggedLevel: number | undefined) => {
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
