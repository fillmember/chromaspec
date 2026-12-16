type ReferenceColor =
  | { group: "vivid"; name: string; h: number; l: number }
  | { group: "muted"; name: string; h: number }
  | { group: "neutral"; name: string; h: number };

const referenceColors: ReadonlyArray<ReferenceColor> = [
  { group: "neutral", name: "mauve", h: 293 },
  { group: "neutral", name: "slate", h: 278 },
  { group: "neutral", name: "sage", h: 172 },
  { group: "neutral", name: "olive", h: 137 },
  { group: "neutral", name: "sand", h: 107 },
  // Muted
  { group: "muted", name: "rosewood", h: 15 },
  { group: "muted", name: "bronze", h: 44 },
  { group: "muted", name: "brown", h: 61 },
  { group: "muted", name: "gold", h: 78 },
  { group: "muted", name: "khaki", h: 100 },
  { group: "muted", name: "moss", h: 125 },
  { group: "muted", name: "spruce", h: 195 },
  { group: "muted", name: "denim", h: 250 },
  { group: "muted", name: "dusk", h: 280 },
  { group: "muted", name: "heather", h: 310 },
  { group: "muted", name: "blush", h: 345 },
  // Vivid
  { group: "vivid", name: "crimson", h: 1, l: 0.63 },
  { group: "vivid", name: "ruby", h: 13, l: 0.63 },
  { group: "vivid", name: "red", h: 23, l: 0.63 },
  { group: "vivid", name: "tomato", h: 33, l: 0.63 },
  { group: "vivid", name: "orange", h: 45, l: 0.69 },
  { group: "vivid", name: "amber", h: 84, l: 0.85 },
  { group: "vivid", name: "yellow", h: 101, l: 0.92 },
  { group: "vivid", name: "lime", h: 126, l: 0.89 },
  { group: "vivid", name: "grass", h: 147, l: 0.65 },
  { group: "vivid", name: "green", h: 158, l: 0.64 },
  { group: "vivid", name: "jade", h: 171, l: 0.64 },
  { group: "vivid", name: "mint", h: 178, l: 0.87 },
  { group: "vivid", name: "teal", h: 182, l: 0.65 },
  { group: "vivid", name: "sky", h: 218, l: 0.86 },
  { group: "vivid", name: "cyan", h: 222, l: 0.66 },
  { group: "vivid", name: "blue", h: 252, l: 0.65 },
  { group: "vivid", name: "indigo", h: 267, l: 0.54 },
  { group: "vivid", name: "iris", h: 278, l: 0.54 },
  { group: "vivid", name: "violet", h: 288, l: 0.54 },
  { group: "vivid", name: "purple", h: 306, l: 0.56 },
  { group: "vivid", name: "plum", h: 322, l: 0.58 },
  { group: "vivid", name: "pink", h: 346, l: 0.62 },
];

/** Below this, a tinted gray is just "gray". */
const GRAY_BELOW = 0.006;
/** Below this chroma a scale reads as a (tinted) gray. */
const NEUTRAL_BELOW = 0.03;
/** Below this chroma a scale reads as muted. */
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
const hueDistance = (a: number, b: number) => {
  const d = Math.abs((((a - b) % 360) + 360) % 360);
  return Math.min(d, 360 - d);
};

/** The reference in `group` with the smallest `distance`. */
const closest = <G extends ReferenceColor["group"]>(
  group: G,
  distance: (ref: Extract<ReferenceColor, { group: G }>) => number,
) =>
  referenceColors
    .filter(
      (ref): ref is Extract<ReferenceColor, { group: G }> =>
        ref.group === group,
    )
    .reduce((best, ref) => (distance(ref) < distance(best) ? ref : best));

/**
 * A name for a scale, from its hue and the lightness and chroma of its
 * most saturated swatch (see `shownPeak`), so the result means the same in
 * every chroma mode.
 */
export const autoName = (hue: number, peak: { l: number; c: number }) => {
  if (peak.c < NEUTRAL_BELOW) {
    if (peak.c < GRAY_BELOW) return "gray";
    return closest("neutral", (ref) => hueDistance(hue, ref.h)).name;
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
