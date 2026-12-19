import { ScaleData } from "./userdata";

export const defaultScales: ScaleData[] = [
  {
    name: "ruby",
    hue: 14,
    chroma: { mode: "relative", peak: 0.5, steepness: 0.75, multiplier: 0.84 },
  },
  {
    name: "orange",
    hue: 54,
    chroma: { mode: "relative", peak: 0.4, steepness: 0.75, multiplier: 0.75 },
  },
  {
    name: "amber",
    hue: 94,
    chroma: { mode: "relative", peak: 0.31, steepness: 0.75, multiplier: 0.94 },
  },
  {
    name: "moss",
    hue: 134,
    chroma: { mode: "relative", peak: 0.2, steepness: 0.75, multiplier: 0.59 },
  },
  {
    name: "spruce",
    hue: 194,
    chroma: { mode: "relative", peak: 0.38, steepness: 0.75, multiplier: 0.44 },
  },
  {
    name: "blue",
    hue: 254,
    chroma: { mode: "relative", peak: 0.5, steepness: 1, multiplier: 0.9 },
  },
  {
    name: "purple",
    hue: 314,
    chroma: { mode: "relative", peak: 0.52, steepness: 0.75, multiplier: 0.6 },
  },
  {
    name: "slate",
    hue: 254,
    chroma: { mode: "absolute", peak: 0.5, steepness: 0.59, multiplier: 0.03 },
  },
];
