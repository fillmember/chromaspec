import { ScaleData } from "./userdata";

export const defaultScales: ScaleData[] = [
  {
    name: "ruby",
    hue: 14,
    chroma: { mode: "relative", peak: 0.5, steepness: 0.75, multiplier: 0.8 },
  },
  {
    name: "brown",
    hue: 74,
    chroma: { mode: "relative", peak: 0.5, steepness: 0.75, multiplier: 0.56 },
  },
  {
    name: "moss",
    hue: 134,
    chroma: { mode: "relative", peak: 0.2, steepness: 0.75, multiplier: 0.24 },
  },
  {
    name: "spruce",
    hue: 194,
    chroma: { mode: "relative", peak: 0.5, steepness: 0.75, multiplier: 0.35 },
  },
  {
    name: "blue",
    hue: 254,
    chroma: { mode: "relative", peak: 0.5, steepness: 0.75, multiplier: 0.7 },
  },
  {
    name: "purple",
    hue: 314,
    chroma: { mode: "relative", peak: 0.5, steepness: 0.75, multiplier: 0.64 },
  },
  {
    name: "slate",
    hue: 254,
    chroma: { mode: "absolute", peak: 0.5, steepness: 0.59, multiplier: 0.03 },
  },
];
