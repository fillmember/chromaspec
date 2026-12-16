import { ScaleData } from "./userdata";

// Gamut-relative: `multiplier` is the share of the widest P3 chroma at each
// level, so every hue follows its own gamut shape (yellow peaks light, blue
// peaks dark) without a per-hue peak position.
export const defaultScales: ScaleData[] = [
  {
    name: "red",
    hue: 25,
    chroma: { mode: "relative", peak: 0.5, steepness: 0.75, multiplier: 0.9 },
  },
  {
    name: "orange",
    hue: 55,
    chroma: { mode: "relative", peak: 0.5, steepness: 0.75, multiplier: 0.9 },
  },
  {
    name: "yellow",
    hue: 85,
    chroma: { mode: "relative", peak: 0.45, steepness: 0.75, multiplier: 0.9 },
  },
  {
    name: "green",
    hue: 150,
    chroma: { mode: "relative", peak: 0.5, steepness: 0.75, multiplier: 0.8 },
  },
  {
    name: "blue",
    hue: 243,
    chroma: { mode: "relative", peak: 0.5, steepness: 0.75, multiplier: 0.85 },
  },
  {
    name: "purple",
    hue: 305,
    chroma: { mode: "relative", peak: 0.5, steepness: 0.75, multiplier: 0.8 },
  },
  {
    name: "neutral",
    hue: 235,
    chroma: { mode: "relative", peak: 0.63, steepness: 0.8, multiplier: 0.08 },
  },
];
