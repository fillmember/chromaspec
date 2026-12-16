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
