/**
 * Reference hues, one per name: the OKLCH hue of Tailwind's 500 shade of
 * that name (v3 palette). A scale gets the name whose hue is closest, so
 * the boundaries fall halfway between neighbours.
 */
export const hueNames = [
  { name: "rose", hue: 16 },
  { name: "red", hue: 25 },
  { name: "orange", hue: 48 },
  { name: "amber", hue: 70 },
  { name: "yellow", hue: 86 },
  { name: "lime", hue: 131 },
  { name: "green", hue: 150 },
  { name: "emerald", hue: 162 },
  { name: "teal", hue: 183 },
  { name: "cyan", hue: 215 },
  { name: "sky", hue: 237 },
  { name: "blue", hue: 260 },
  { name: "indigo", hue: 277 },
  { name: "violet", hue: 293 },
  { name: "purple", hue: 304 },
  { name: "fuchsia", hue: 322 },
  { name: "pink", hue: 354 },
];

/** Distance between two hues around the circle (0–180). */
const hueDistance = (a: number, b: number) => {
  const d = Math.abs((((a - b) % 360) + 360) % 360);
  return Math.min(d, 360 - d);
};

/** The name whose reference hue is closest to `hue`. */
export const nameForHue = (hue: number) =>
  hueNames.reduce((best, entry) =>
    hueDistance(hue, entry.hue) < hueDistance(hue, best.hue) ? entry : best,
  ).name;

/**
 * Each name's hue range, from the midpoint with the previous name to the
 * midpoint with the next. The last range runs past 360 to wrap around.
 */
export const hueNameRanges = hueNames.map(({ name, hue }, i) => {
  const prev = hueNames[(i - 1 + hueNames.length) % hueNames.length].hue;
  const next = hueNames[(i + 1) % hueNames.length].hue;
  const from = (hue + (i === 0 ? prev - 360 : prev)) / 2;
  const to = (hue + (i === hueNames.length - 1 ? next + 360 : next)) / 2;
  return { name, hue, from, to };
});

/**
 * A name for a scale from its hue and the highest OKLCH chroma it shows
 * (see `maxShownChroma`), so the result means the same in every chroma mode.
 */
export const autoName = (hue: number, maxChroma: number): string => {
  if (maxChroma < 0.04) {
    return (hue < 105 || hue > 314 ? "warm-" : "cool-") + "neutral";
  }
  return (maxChroma < 0.12 ? "pale-" : "") + nameForHue(hue);
};
