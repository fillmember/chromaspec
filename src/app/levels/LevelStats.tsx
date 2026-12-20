import clsx from "clsx";

import { useLevelModel } from "@/atoms/useLevelModel";
import { lightnessOfLevel, yForLevel } from "@/features/levels";

/** A level's luminance (Y) and its gray's OKLCH L, to 3 decimals. */
export function LevelStats({
  level,
  className,
  labelClassName,
}: {
  level: number;
  className?: string;
  /** For the `dt`s. */
  labelClassName: string;
}) {
  const levelModel = useLevelModel();
  return (
    <dl
      className={clsx(
        "grid grid-cols-[1fr_auto] gap-x-2 font-mono text-xs tabular-nums",
        className,
      )}
    >
      <dt className={clsx("font-sans", labelClassName)}>Y</dt>
      <dd>{yForLevel(level, levelModel).toFixed(3)}</dd>
      <dt className={clsx("font-sans", labelClassName)}>L (gray)</dt>
      <dd>{lightnessOfLevel(level, levelModel).toFixed(3)}</dd>
    </dl>
  );
}
