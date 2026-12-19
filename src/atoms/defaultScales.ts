import { ScaleData } from "./userdata";

export const defaultScales: ScaleData[] = [
  {
    name: "red",
    hue: 15,
    chroma: { mode: "relative", peak: 0.5, steepness: 0.75, multiplier: 0.93 },
  },
  {
    name: "orange",
    hue: 44,
    chroma: { mode: "relative", peak: 0.37, steepness: 0.75, multiplier: 0.91 },
  },
  {
    name: "yellow",
    hue: 96,
    chroma: { mode: "relative", peak: 0.15, steepness: 0.68, multiplier: 0.84 },
  },
  {
    name: "green",
    hue: 157,
    chroma: { mode: "relative", peak: 0.26, steepness: 0.74, multiplier: 0.76 },
  },
  {
    name: "spruce",
    hue: 194,
    chroma: { mode: "relative", peak: 0.38, steepness: 0.75, multiplier: 0.44 },
  },
  {
    name: "blue",
    hue: 247,
    chroma: { mode: "relative", peak: 0.5, steepness: 1, multiplier: 0.9 },
  },
  {
    name: "purple",
    hue: 315,
    chroma: { mode: "relative", peak: 0.52, steepness: 0.75, multiplier: 0.88 },
  },
  {
    name: "neutral",
    hue: 283,
    chroma: { mode: "relative", peak: 0.5, steepness: 0.8, multiplier: 0.05 },
  },
];
