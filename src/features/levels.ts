/*
 * A level is how far a colour is from white: level 0 is white, level 100
 * black. A `LevelModel` decides what level n means:
 *
 * - `luminanceCurve` spreads the gray's luminance (Y) over the levels.
 *   "eased": contrast grows slowly near white, so light levels stay
 *   distinguishable, and faster towards black, so dark levels are not crushed
 *   together; contrast between two levels depends on where they sit.
 *   "log": every level adds the same contrast, so contrast depends only on the
 *   gap between two levels.
 * - `stableQuantity` is what every colour at a level shares with the gray,
 *   whatever its hue or chroma. "Y": WCAG luminance, so any two scales
 *   contrast the same at the same pair of levels. "L": OKLCH lightness, so
 *   colours at a level look equally light and keep it when hue or chroma is
 *   edited by hand; contrast then varies a little from hue to hue.
 */

export type LuminanceCurve = "eased" | "log";
export type StableQuantity = "Y" | "L";

export interface LevelModel {
  luminanceCurve: LuminanceCurve;
  stableQuantity: StableQuantity;
}

export const defaultLevelModel: LevelModel = {
  luminanceCurve: "eased",
  stableQuantity: "Y",
};

/** One of the four combinations, as a key: "Y-eased", "L-log", … */
export type LevelCombination = `${StableQuantity}-${LuminanceCurve}`;

export const getModelId = (model: LevelModel): LevelCombination =>
  `${model.stableQuantity}-${model.luminanceCurve}`;

/** Added to Y in WCAG contrast: (Y1 + 0.05) / (Y2 + 0.05). */
const FLARE = 0.05;

/** Contrast between white and black. */
const MAX_CONTRAST = 21;

/**
 * How fast contrast grows at level 0, as a share of the rate at level 100.
 * Lower values spread the light levels further apart; 1 adds the same
 * contrast at every level.
 */
const lightEndSlopeOf: Record<LuminanceCurve, number> = { eased: 0.2, log: 1 };

/**
 * The share (0–1) of white-to-black log contrast reached at `levelShare`
 * (level / 100). It always increases, so every level is darker than the last.
 */
const contrastShare = (levelShare: number, curve: LuminanceCurve) =>
  levelShare +
  (lightEndSlopeOf[curve] - 1) * levelShare * Math.pow(1 - levelShare, 2);

/*
 * Everything below takes the whole `LevelModel`, so callers pass the one
 * model they hold and never pick out its parts.
 */

/** WCAG relative luminance (0–1) of the gray at `level`. */
export const yForLevel = (level: number, model: LevelModel) =>
  Math.max(
    0,
    (1 + FLARE) *
      Math.pow(
        MAX_CONTRAST,
        -contrastShare(level / 100, model.luminanceCurve),
      ) -
      FLARE,
  );

/** The level whose gray has luminance `y`. */
export const levelOfY = (y: number, model: LevelModel) => {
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
    if (contrastShare(middleShare, model.luminanceCurve) < targetShare)
      lowerShare = middleShare;
    else upperShare = middleShare;
  }
  return ((lowerShare + upperShare) / 2) * 100;
};

/** OKLCH lightness of the gray at `level`. */
export const lightnessOfLevel = (level: number, model: LevelModel) =>
  Math.cbrt(yForLevel(level, model));

/** The level whose gray has OKLCH lightness `lightness`. */
export const levelOfLightness = (lightness: number, model: LevelModel) =>
  levelOfY(Math.pow(Math.max(0, lightness), 3), model);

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

export const isWithDecimalPoint = (level: number) =>
  Number.isFinite(level) && !Number.isInteger(level);

/** The scale needed to write `levels` without decimals, preferring `scale`. */
export const scaleNeededFor = (
  levels: number[],
  scale: LevelScale,
): LevelScale => (levels.some(isWithDecimalPoint) ? 1000 : scale);

/** Smallest gap between two levels on `scale`, as stored (0–100). */
export const levelStep = (scale: LevelScale) => (scale === 1000 ? 0.1 : 1);

/** Levels in order, each once, on the stored grid and within 0–100. */
export const normalizeLevels = (levels: number[]) =>
  levels
    .filter(Number.isFinite)
    .map((level) => roundLevel(Math.min(100, Math.max(0, level))))
    .sort((a, b) => a - b)
    .filter((level, i, sorted) => i === 0 || level !== sorted[i - 1]);
