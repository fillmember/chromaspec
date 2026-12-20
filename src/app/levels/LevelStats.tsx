import clsx from "clsx";
import { useAtomValue } from "jotai/react";

import { useLevelModel } from "@/atoms/useLevelModel";
import { lightnessOfLevel, yForLevel } from "@/features/levels";

import { atomLevelSpreads } from "./atoms";

/**
 * A level's stable quantity, which every scale shares at it, then the lowest
 * and highest of the other quantity across scales, to 3 decimals. With stable
 * Y: Y, L min, L max. With stable L: L, Y min, Y max.
 */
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
  const levelSpread = useAtomValue(atomLevelSpreads).get(level);
  const stableY = levelModel.stableQuantity === "Y";
  const varyingRange = stableY
    ? levelSpread?.lightness
    : levelSpread?.luminance;
  const varyingName = stableY ? "L" : "Y";
  const statRows: [string, number | undefined][] = [
    stableY
      ? ["Y", yForLevel(level, levelModel)]
      : ["L", lightnessOfLevel(level, levelModel)],
    [`${varyingName} min`, varyingRange?.min],
    [`${varyingName} max`, varyingRange?.max],
  ];
  return (
    <dl
      className={clsx(
        "grid grid-cols-[1fr_auto] gap-x-2 font-mono text-xs tabular-nums",
        className,
      )}
    >
      {statRows.map(([name, value]) => (
        <div key={name} className="contents">
          <dt className={clsx("font-sans", labelClassName)}>{name}</dt>
          <dd>{value === undefined ? "–" : value.toFixed(3)}</dd>
        </div>
      ))}
    </dl>
  );
}
