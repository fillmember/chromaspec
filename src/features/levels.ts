/*
 * A level is how far a colour is from white. Every colour at a level has the
 * same WCAG relative luminance (Y), whatever its hue or chroma, so any two
 * scales contrast the same at the same pair of levels.
 *
 * Y follows a log-contrast curve: contrast between two levels is
 * `21 ** (gap / 100)`, so it depends only on the gap between them, and a gap
 * of 50 always passes AA (4.5:1). Level 0 is white (Y = 1), level 100 black.
 */

/** Y + this is what WCAG contrast divides: (Y1 + 0.05) / (Y2 + 0.05). */
const FLARE = 0.05;

/** Contrast between white and black, which the curve spans evenly. */
const MAX_CONTRAST = 21;

/** WCAG relative luminance (0–1) every colour at `level` has. */
export const yForLevel = (level: number) =>
  Math.max(0, (1 + FLARE) * Math.pow(MAX_CONTRAST, -level / 100) - FLARE);

/** The level whose luminance is `y`. */
export const levelOfY = (y: number) =>
  (-100 * Math.log((Math.max(0, y) + FLARE) / (1 + FLARE))) /
  Math.log(MAX_CONTRAST);

/** OKLCH lightness of the *gray* at `level`; chromatic colours differ. */
export const lightnessOfLevel = (level: number) => Math.cbrt(yForLevel(level));

/**
 * How level numbers are written. Levels are stored as 0–100 with at most one
 * decimal; 0–1000 shows them ×10, so a level is never shown with a decimal.
 */
export type LevelScale = 100 | 1000;

export const roundLevel = (level: number) => Math.round(level * 10) / 10;

export const formatLevel = (level: number, scale: LevelScale) =>
  scale === 1000 ? Math.round(level * 10) : level;

/** The stored level for a number written on `scale`. */
export const parseLevel = (value: number, scale: LevelScale) =>
  value / (scale / 100);

/** The scale needed to write `levels` without decimals, preferring `scale`. */
export const scaleNeededFor = (
  levels: number[],
  scale: LevelScale,
): LevelScale =>
  levels.some((level) => Number.isFinite(level) && !Number.isInteger(level))
    ? 1000
    : scale;

/** Smallest gap between two levels on `scale`, as stored (0–100). */
export const levelStep = (scale: LevelScale) => (scale === 1000 ? 0.1 : 1);

/** `value` (stored, 0–100) on the nearest step of `scale`, kept in range. */
export const snapLevel = (value: number, scale: LevelScale) => {
  const step = levelStep(scale);
  return roundLevel(
    Math.min(100, Math.max(0, Math.round(value / step) * step)),
  );
};

/** Levels in order, each once, on the stored grid and within 0–100. */
export const normalizeLevels = (levels: number[]) =>
  levels
    .filter(Number.isFinite)
    .map((level) => roundLevel(Math.min(100, Math.max(0, level))))
    .sort((a, b) => a - b)
    .filter((level, i, sorted) => i === 0 || level !== sorted[i - 1]);

/**
 * The level halfway in luminance (Y) between levels `lower` < `upper`, on `scale`;
 * undefined when no step is free between them.
 */
export const midLevel = (lower: number, upper: number, scale: LevelScale) => {
  const step = levelStep(scale);
  const lowestFree = roundLevel(lower + step);
  const highestFree = roundLevel(upper - step);
  if (lowestFree > highestFree) return undefined;
  const midByLuminance = snapLevel(
    levelOfY((yForLevel(lower) + yForLevel(upper)) / 2),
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
) => {
  const level = levels[index];
  if (index > 0) return midLevel(levels[index - 1], level, scale);
  return level > 0 ? (midLevel(0, level, scale) ?? 0) : undefined;
};

/** Like `newLevelBefore`, towards black (100). */
export const newLevelAfter = (
  levels: number[],
  index: number,
  scale: LevelScale,
) => {
  const level = levels[index];
  if (index < levels.length - 1)
    return midLevel(level, levels[index + 1], scale);
  return level < 100 ? (midLevel(level, 100, scale) ?? 100) : undefined;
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
 * which stay put. Even level gaps are even contrast ratios. A level that would
 * land on an unselected one takes the nearest free step instead.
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
