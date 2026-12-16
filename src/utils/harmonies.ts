/** Classic colour-wheel schemes, as hue offsets from an anchor hue. */
export const harmonies = [
  { id: "none", label: "Free", offsets: [0] },
  { id: "complementary", label: "Complementary", offsets: [0, 180] },
  { id: "analogous", label: "Analogous", offsets: [-30, 0, 30] },
  { id: "split", label: "Split", offsets: [0, 150, 210] },
  { id: "triad", label: "Triad", offsets: [0, 120, 240] },
  { id: "square", label: "Square", offsets: [0, 90, 180, 270] },
  { id: "pentagon", label: "Pentagon", offsets: [0, 72, 144, 216, 288] },
  { id: "hexagon", label: "Hexagon", offsets: [0, 60, 120, 180, 240, 300] },
] as const;

export type Harmony = (typeof harmonies)[number];
export type HarmonyId = Harmony["id"];

export const isHarmonyId = (x: unknown): x is HarmonyId =>
  harmonies.some(({ id }) => id === x);

export const harmonyById = (id: HarmonyId): Harmony =>
  harmonies.find((h) => h.id === id) ?? harmonies[0];

/** Hue normalised into [0, 360). */
export const normalizeHue = (h: number) => ((h % 360) + 360) % 360;

/** Shortest angular distance between two hues, 0–180. */
export const hueDistance = (a: number, b: number) => {
  const d = Math.abs(normalizeHue(a) - normalizeHue(b));
  return Math.min(d, 360 - d);
};

/** The hues a harmony asks for, anchored at `anchor`. */
export const harmonyHues = (harmony: Harmony, anchor: number) =>
  harmony.offsets.map((o) => normalizeHue(anchor + o));

/** Within this many degrees, a hue counts as sitting on a guide. */
export const ON_GUIDE = 0.5;

/**
 * The scales (by index) that sit on one of the harmony's guides anchored at
 * scale `anchor`, other than the anchor itself. They turn with the anchor.
 */
export const snappedTo = (hues: number[], anchor: number, harmony: Harmony) => {
  if (harmony.offsets.length < 2 || hues[anchor] === undefined) return [];
  const guides = harmonyHues(harmony, hues[anchor]);
  return hues.flatMap((hue, i) =>
    i !== anchor && guides.some((g) => hueDistance(g, hue) < ON_GUIDE)
      ? [i]
      : [],
  );
};
