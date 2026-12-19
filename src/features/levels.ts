/*
 * A level is how far a colour is from white. Every colour at a level has the
 * same WCAG relative luminance (Y), whatever its hue or chroma, so any two
 * scales contrast the same at the same pair of levels.
 *
 * Y follows an eased contrast curve: the log of a level's contrast against
 * white grows with the level, slowly near white and then as a log-contrast
 * curve does (`21 ** (gap / 100)` per gap), so the light end gets more
 * distinguishable steps and the dark end is not crushed into black. Contrast
 * between two levels depends on where they sit as well as on their gap; a gap
 * of 60 always passes AA (4.5:1) and a gap of 70 always passes AAA (7:1).
 * Level 0 is white (Y = 1), level 100 black.
 */

/** Y + this is what WCAG contrast divides: (Y1 + 0.05) / (Y2 + 0.05). */
const FLARE = 0.05;

/** Contrast between white and black, which the curve spans. */
const MAX_CONTRAST = 21;

/**
 * How fast contrast grows at level 0, as a share of a log-contrast curve's
 * rate; it eases up to the full rate at level 100.
 */
const LIGHT_END_SLOPE = 0.2;

/**
 * The share (0–1) of white-to-black log contrast spent by `levelShare`
 * (level / 100): a cubic that starts at slope `LIGHT_END_SLOPE` and ends at
 * slope 1, increasing throughout.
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
  // easedContrastShare increases, so bisect for the share that gives it.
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
