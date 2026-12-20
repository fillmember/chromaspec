/*
 * Editing levels on the Levels page: snapping, picking a free level between
 * two others, drag limits and spacing levels evenly.
 */
import type { Swatch } from "@/atoms/userdata";
import {
  levelOfY,
  levelStep,
  normalizeLevels,
  roundLevel,
  yForLevel,
  type LevelModel,
  type LevelScale,
} from "@/features/levels";

/** `value` (stored, 0–100) on the nearest step of `scale`, kept in range. */
export const snapLevel = (value: number, scale: LevelScale) => {
  const step = levelStep(scale);
  return roundLevel(
    Math.min(100, Math.max(0, Math.round(value / step) * step)),
  );
};

/**
 * The level halfway in luminance (Y) between levels `lower` < `upper`, on
 * `scale`; undefined when no step is free between them.
 */
export const midLevel = (
  lower: number,
  upper: number,
  scale: LevelScale,
  model: LevelModel,
) => {
  const step = levelStep(scale);
  const lowestFree = roundLevel(lower + step);
  const highestFree = roundLevel(upper - step);
  if (lowestFree > highestFree) return undefined;
  const midByLuminance = snapLevel(
    levelOfY((yForLevel(lower, model) + yForLevel(upper, model)) / 2, model),
    scale,
  );
  return Math.min(highestFree, Math.max(lowestFree, midByLuminance));
};

/**
 * A new level just lighter than `levels[index]`: halfway in Y to the level
 * before it, or to 0 (else 0 itself) for the first. Undefined when full.
 */
export const newLevelBefore = (
  levels: number[],
  index: number,
  scale: LevelScale,
  model: LevelModel,
) => {
  const level = levels[index];
  if (index > 0) return midLevel(levels[index - 1], level, scale, model);
  return level > 0 ? (midLevel(0, level, scale, model) ?? 0) : undefined;
};

/** Like `newLevelBefore`, towards black (100). */
export const newLevelAfter = (
  levels: number[],
  index: number,
  scale: LevelScale,
  model: LevelModel,
) => {
  const level = levels[index];
  if (index < levels.length - 1)
    return midLevel(level, levels[index + 1], scale, model);
  return level < 100 ? (midLevel(level, 100, scale, model) ?? 100) : undefined;
};

/** How far `levels[index]` can move without reaching its neighbours. */
export const dragBounds = (
  levels: number[],
  index: number,
  scale: LevelScale,
): [min: number, max: number] => {
  const step = levelStep(scale);
  return [
    index > 0 ? roundLevel(levels[index - 1] + step) : 0,
    index < levels.length - 1 ? roundLevel(levels[index + 1] - step) : 100,
  ];
};

/**
 * Spread the `selected` levels evenly between the lowest and highest of them,
 * which stay put.
 * Returns the new levels and where each selected level went.
 */
export const distributeEvenly = (
  levels: number[],
  selected: number[],
  scale: LevelScale,
): [levels: number[], moved: number[]] => {
  const chosen = normalizeLevels(selected).filter((level) =>
    levels.includes(level),
  );
  if (chosen.length < 3) return [levels, chosen];
  const unchosen = levels.filter((level) => !chosen.includes(level));
  // Work in tenths, so steps compare exactly.
  const toTenths = (level: number) => Math.round(level * 10);
  const step = toTenths(levelStep(scale));
  const lowest = chosen[0];
  const highest = chosen[chosen.length - 1];
  const taken = new Set(unchosen.map(toTenths));
  const moved = chosen.map((_, i) => {
    const target = lowest + ((highest - lowest) * i) / (chosen.length - 1);
    const nearestStep = toTenths(snapLevel(target, scale));
    const isFree = (tenths: number) =>
      tenths >= 0 && tenths <= 1000 && !taken.has(tenths);
    let candidate = nearestStep;
    for (let distance = step; !isFree(candidate); distance += step) {
      // Try the side the unrounded target is nearer first.
      const [near, far] =
        target * 10 < nearestStep
          ? [nearestStep - distance, nearestStep + distance]
          : [nearestStep + distance, nearestStep - distance];
      if (isFree(near)) candidate = near;
      else if (isFree(far)) candidate = far;
      else if (distance > 1000) break;
    }
    taken.add(candidate);
    return candidate / 10;
  });
  return [normalizeLevels([...unchosen, ...moved]), moved];
};

/** Snapping steps the graph offers, as written on `scale`; 0 is none. */
export const snapOptions = (scale: LevelScale) =>
  scale === 1000 ? [0, 10, 25, 50, 100] : [0, 2, 5, 10, 25];

/**
 * `value` on the nearest multiple of `snapStep` (stored units, 0 for none), and
 * on `scale`'s step.
 */
export const snapTo = (value: number, scale: LevelScale, snapStep: number) =>
  snapLevel(
    snapStep > 0 ? Math.round(value / snapStep) * snapStep : value,
    scale,
  );

/**
 * The snapped level nearest `value` within `min`–`max`; undefined when
 * snapping leaves no point in that range.
 */
export const snapWithin = (
  value: number,
  [min, max]: [number, number],
  scale: LevelScale,
  snapStep: number,
) => {
  const level = snapTo(value, scale, snapStep);
  if (level >= min && level <= max) return level;
  if (snapStep <= 0) return Math.min(max, Math.max(min, level));
  const edge =
    level < min
      ? roundLevel(Math.ceil(min / snapStep - 1e-9) * snapStep)
      : roundLevel(Math.floor(max / snapStep + 1e-9) * snapStep);
  return edge >= min && edge <= max ? edge : undefined;
};

/** The lowest and highest of some values. */
export interface ValueRange {
  min: number;
  max: number;
}

/** How far a level's swatches spread across scales, in L and in Y. */
export interface LevelSpread {
  lightness: ValueRange;
  luminance: ValueRange;
}

const rangeOf = (values: number[]): ValueRange => ({
  min: Math.min(...values),
  max: Math.max(...values),
});

/** The spread of `swatches`, all at one level. `swatches` is not empty. */
export const spreadOfSwatches = (swatches: Swatch[]): LevelSpread => ({
  lightness: rangeOf(swatches.map((swatch) => swatch.oklch.l)),
  luminance: rangeOf(swatches.map((swatch) => swatch.luminance)),
});
