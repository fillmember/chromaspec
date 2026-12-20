/*
 * A level is how far a colour is from white: level 0 is white (Y = 1), level
 * 100 black. Every colour at a level has the same WCAG relative luminance (Y),
 * whatever its hue or chroma, so any two scales contrast the same at the same
 * pair of levels.
 *
 * Y follows an eased contrast curve: contrast grows slowly near white, so
 * light levels stay distinguishable, and faster towards black, so dark levels
 * are not crushed together. Contrast between two levels therefore depends on
 * where they sit, not only on their gap.
 */

/** Added to Y in WCAG contrast: (Y1 + 0.05) / (Y2 + 0.05). */
const FLARE = 0.05;

/** Contrast between white and black. */
const MAX_CONTRAST = 21;

/**
 * How fast contrast grows at level 0, as a share of the rate at level 100.
 * Lower values spread the light levels further apart.
 */
const LIGHT_END_SLOPE = 0.2;

/**
 * The share (0–1) of white-to-black log contrast reached at `levelShare`
 * (level / 100). It always increases, so every level is darker than the last.
 */
const easedContrastShare = (levelShare: number) =>
  levelShare + (LIGHT_END_SLOPE - 1) * levelShare * Math.pow(1 - levelShare, 2);

/** WCAG relative luminance (0–1) every colour at `level` has. */
export const yForLevel = (level: number) =>
  Math.max(
    0,
    (1 + FLARE) * Math.pow(MAX_CONTRAST, -easedContrastShare(level / 100)) -
      FLARE,
  );

/** The level whose luminance is `y`. */
export const levelOfY = (y: number) => {
  const targetShare = Math.min(
    1,
    Math.max(
      0,
      -Math.log((Math.max(0, y) + FLARE) / (1 + FLARE)) /
        Math.log(MAX_CONTRAST),
    ),
  );
  // Bisect for the share: simpler than solving the cubic, and as exact.
  let lowerShare = 0;
  let upperShare = 1;
  for (let i = 0; i < 40; i++) {
    const middleShare = (lowerShare + upperShare) / 2;
    if (easedContrastShare(middleShare) < targetShare) lowerShare = middleShare;
    else upperShare = middleShare;
  }
  return ((lowerShare + upperShare) / 2) * 100;
};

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
