/*
 * A level is how far a colour is from white: 100 - OKLCH lightness %.
 */

export const lightnessOfLevel = (level: number) => (100 - level) / 100;

export const levelOfLightness = (l: number) => (1 - l) * 100;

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
