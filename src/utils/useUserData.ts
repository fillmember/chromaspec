"use client";

import { atomUserData, ScaleData } from "@/atoms/userdata";
import { useAtom } from "jotai/react";
import {
  deleteItemAtIndex,
  insertItemAtIndex,
  setItemAtIndex,
} from "./arrayManipulation";
import { useCallback } from "react";
import { defaultScales } from "@/atoms/defaultScales";

export const useUserData = () => {
  const [scales, setScales] = useAtom(atomUserData);
  const addNewScale = useCallback(
    () => setScales([...scales, defaultScales[0]]),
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
    deleteScale,
    duplicateScale,
  };
};
