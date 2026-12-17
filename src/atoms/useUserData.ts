"use client";

import { useAtom } from "jotai/react";
import { useCallback } from "react";

import { defaultScales } from "@/atoms/defaultScales";
import { atomUserData, ScaleData } from "@/atoms/userdata";
import {
  deleteItemAtIndex,
  insertItemAtIndex,
  moveItem,
  setItemAtIndex,
} from "@/utils/array";

export const useUserData = () => {
  const [scales, setScales] = useAtom(atomUserData);
  const addNewScale = useCallback(
    () => setScales([...scales, defaultScales[0]]),
    [scales, setScales],
  );
  const addScale = useCallback(
    (scale: ScaleData) => setScales([...scales, scale]),
    [scales, setScales],
  );
  const updateScale = useCallback(
    (index: number, partialData: Partial<ScaleData>) =>
      setScales(setItemAtIndex(scales, index, partialData)),
    [scales, setScales],
  );
  /** Several scales in one write, so later changes don't drop earlier ones. */
  const updateScales = useCallback(
    (changes: [index: number, partialData: Partial<ScaleData>][]) =>
      setScales(
        changes.reduce(
          (acc, [index, partialData]) =>
            setItemAtIndex(acc, index, partialData),
          scales,
        ),
      ),
    [scales, setScales],
  );
  const deleteScale = useCallback(
    (index: number) => setScales(deleteItemAtIndex(scales, index)),
    [scales, setScales],
  );
  /** A new default scale at `index` (0 = first). */
  const insertScale = useCallback(
    (index: number) =>
      setScales(insertItemAtIndex(scales, index, defaultScales[0])),
    [scales, setScales],
  );
  const moveScale = useCallback(
    (from: number, to: number) => {
      if (from !== to && to >= 0 && to < scales.length)
        setScales(moveItem(scales, from, to));
    },
    [scales, setScales],
  );
  const duplicateScale = useCallback(
    (index: number) =>
      setScales(insertItemAtIndex(scales, index + 1, scales[index])),
    [scales, setScales],
  );
  return {
    scales,
    updateScale,
    updateScales,
    addNewScale,
    addScale,
    insertScale,
    moveScale,
    deleteScale,
    duplicateScale,
  };
};
