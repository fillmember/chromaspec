/*
 * A level is how far a colour is from white. Every colour at a level has the
 * same WCAG relative luminance (Y), whatever its hue or chroma, so any two
 * scales contrast the same at the same pair of levels.
 *
 * The luminance of a level is that of the gray at OKLCH lightness
 * (100 - level)%, so grays keep their old levels. A gray's Y is its L cubed.
 */

/** OKLCH lightness of the *gray* at `level`; chromatic colours differ. */
export const lightnessOfLevel = (level: number) => (100 - level) / 100;

/** WCAG relative luminance (0–1) every colour at `level` has. */
export const yForLevel = (level: number) =>
  Math.pow(lightnessOfLevel(level), 3);

/** The level whose luminance is `y`. */
export const levelOfY = (y: number) => (1 - Math.cbrt(y)) * 100;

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
  levels.some((l) => Number.isFinite(l) && !Number.isInteger(l)) ? 1000 : scale;
