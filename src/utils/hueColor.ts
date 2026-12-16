import { formatCss } from "culori";
import { maxChroma } from "./gamut";

/** Lightness the hue ring and hue sliders are drawn at. */
const RING_L = 0.72;

/** The most saturated P3 colour of hue `h` at a fixed lightness. */
export const hueColor = (h: number) =>
  formatCss({ mode: "oklch", l: RING_L, c: maxChroma(RING_L, h, "p3"), h });

const stops = (step: number) =>
  Array.from({ length: 360 / step + 1 }, (_, i) => i * step);

/** Hue 0–360 left to right, for hue slider tracks. */
export const hueLinearGradient = `linear-gradient(to right in oklch, ${stops(15)
  .map((h) => `${hueColor(h)} ${((h / 360) * 100).toFixed(2)}%`)
  .join(", ")})`;

/** Hue 0–360 clockwise from the top, for the colour wheel. */
export const hueConicGradient = `conic-gradient(in oklch, ${stops(10)
  .map((h) => `${hueColor(h)} ${h}deg`)
  .join(", ")})`;
