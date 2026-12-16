import { oklch } from "culori";

/**
 * Reference colours: step 9 of each Radix Colors light scale (MIT,
 * github.com/radix-ui/colors, src/light.ts), grouped by how saturated
 * they are. A scale is named after the closest reference in its group.
 */
const RADIX_STEP_9 = {
  gray: {
    mauve: "#8e8c99",
    slate: "#8b8d98",
    sage: "#868e8b",
    olive: "#898e87",
    sand: "#8d8d86",
  },
  muted: {
    bronze: "#a18072",
    brown: "#ad7f58",
    gold: "#978365",
  },
  vivid: {
    tomato: "#e54d2e",
    red: "#e5484d",
    ruby: "#e54666",
    crimson: "#e93d82",
    pink: "#d6409f",
    plum: "#ab4aba",
    purple: "#8e4ec6",
    violet: "#6e56cf",
    iris: "#5b5bd6",
    indigo: "#3e63dd",
    blue: "#0090ff",
    cyan: "#00a2c7",
    teal: "#12a594",
    jade: "#29a383",
    green: "#30a46c",
    grass: "#46a758",
    orange: "#f76b15",
    sky: "#7ce2fe",
    mint: "#86ead4",
    lime: "#bdee63",
    yellow: "#ffe629",
    amber: "#ffc53d",
  },
};

export type NameGroup = keyof typeof RADIX_STEP_9;

export interface ReferenceColor {
  name: string;
  group: NameGroup;
  hex: string;
  l: number;
  h: number;
}

export const referenceColors: ReferenceColor[] = Object.entries(
  RADIX_STEP_9,
).flatMap(([group, names]) =>
  Object.entries(names).map(([name, hex]) => {
    const c = oklch(hex)!;
    return { name, group: group as NameGroup, hex, l: c.l, h: c.h ?? 0 };
  }),
);

/** Below this chroma a scale reads as gray: Radix's tinted grays are ≤0.02. */
const GRAY_BELOW = 0.03;
/** Below this, a tinted gray is just "gray". */
const PURE_GRAY_BELOW = 0.006;
/** Below this a scale is muted: Radix's bronze/brown/gold are 0.05–0.08. */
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
      hueDistance(hue, ref.h) + LIGHTNESS_WEIGHT * Math.abs(peak.l - ref.l),
  ).name;
};
