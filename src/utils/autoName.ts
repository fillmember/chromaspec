/**
 * Reference names by OKLCH hue, in three groups by saturation. A scale is
 * named after the closest reference in its group.
 */
const GRAY_HUES = {
  mauve: 293,
  slate: 278,
  sage: 172,
  olive: 137,
  sand: 107,
};

const MUTED_HUES = {
  bronze: 44,
  brown: 61,
  gold: 78,
};

/** Vivid names also have a lightness: some share a hue (sky/cyan). */
const VIVID = {
  crimson: { h: 1, l: 0.63 },
  ruby: { h: 13, l: 0.63 },
  red: { h: 23, l: 0.63 },
  tomato: { h: 33, l: 0.63 },
  orange: { h: 45, l: 0.69 },
  amber: { h: 84, l: 0.85 },
  yellow: { h: 101, l: 0.92 },
  lime: { h: 126, l: 0.89 },
  grass: { h: 147, l: 0.65 },
  green: { h: 158, l: 0.64 },
  jade: { h: 171, l: 0.64 },
  mint: { h: 178, l: 0.87 },
  teal: { h: 182, l: 0.65 },
  sky: { h: 218, l: 0.86 },
  cyan: { h: 222, l: 0.66 },
  blue: { h: 252, l: 0.65 },
  indigo: { h: 267, l: 0.54 },
  iris: { h: 278, l: 0.54 },
  violet: { h: 288, l: 0.54 },
  purple: { h: 306, l: 0.56 },
  plum: { h: 322, l: 0.58 },
  pink: { h: 346, l: 0.62 },
};

export type NameGroup = "gray" | "muted" | "vivid";

export interface ReferenceColor {
  name: string;
  group: NameGroup;
  h: number;
  /** Only vivid names compare lightness. */
  l?: number;
}

export const referenceColors: ReferenceColor[] = [
  ...Object.entries(GRAY_HUES).map(([name, h]) => ({
    name,
    group: "gray" as const,
    h,
  })),
  ...Object.entries(MUTED_HUES).map(([name, h]) => ({
    name,
    group: "muted" as const,
    h,
  })),
  ...Object.entries(VIVID).map(([name, { h, l }]) => ({
    name,
    group: "vivid" as const,
    h,
    l,
  })),
];

/** Below this chroma a scale reads as a (tinted) gray. */
const GRAY_BELOW = 0.03;
/** Below this, a tinted gray is just "gray". */
const PURE_GRAY_BELOW = 0.006;
/** Below this chroma a scale reads as muted (bronze, brown, gold). */
const MUTED_BELOW = 0.1;
/** A muted scale only takes a muted name within this many degrees of one. */
const MUTED_HUE_RANGE = 25;
/**
 * Degrees of hue that one unit of lightness difference counts as. Some
 * vivid names share a hue and differ in lightness (sky and cyan, mint and
 * teal), so lightness breaks the tie.
 */
const LIGHTNESS_WEIGHT = 100;

/** Distance between two hues around the circle (0–180). */
export const hueDistance = (a: number, b: number) => {
  const d = Math.abs((((a - b) % 360) + 360) % 360);
  return Math.min(d, 360 - d);
};

const closest = (group: NameGroup, distance: (ref: ReferenceColor) => number) =>
  referenceColors
    .filter((ref) => ref.group === group)
    .reduce((best, ref) => (distance(ref) < distance(best) ? ref : best));

/**
 * A name for a scale, from its hue and the lightness and chroma of its
 * most saturated swatch (see `shownPeak`), so the result means the same in
 * every chroma mode.
 */
export const autoName = (hue: number, peak: { l: number; c: number }) => {
  if (peak.c < GRAY_BELOW) {
    if (peak.c < PURE_GRAY_BELOW) return "gray";
    return closest("gray", (ref) => hueDistance(hue, ref.h)).name;
  }
  if (peak.c < MUTED_BELOW) {
    const muted = closest("muted", (ref) => hueDistance(hue, ref.h));
    if (hueDistance(hue, muted.h) <= MUTED_HUE_RANGE) return muted.name;
  }
  return closest(
    "vivid",
    (ref) =>
      hueDistance(hue, ref.h) +
      LIGHTNESS_WEIGHT * Math.abs(peak.l - (ref.l ?? peak.l)),
  ).name;
};
