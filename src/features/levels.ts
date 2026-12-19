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

/** Levels in order, each once, on the stored grid and within 0–100. */
export const normalizeLevels = (levels: number[]) =>
  levels
    .filter(Number.isFinite)
    .map((level) => roundLevel(Math.min(100, Math.max(0, level))))
    .sort((a, b) => a - b)
    .filter((level, i, sorted) => i === 0 || level !== sorted[i - 1]);
