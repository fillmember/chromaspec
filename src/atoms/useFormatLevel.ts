import { useAtomValue } from "jotai/react";

import { atomLevelScale } from "@/atoms/userdata";
import { formatLevel } from "@/features/levels";

/** Writes a stored level on the chosen level scale. */
export const useFormatLevel = () => {
  const levelScale = useAtomValue(atomLevelScale);
  return (level: number) => formatLevel(level, levelScale);
};
