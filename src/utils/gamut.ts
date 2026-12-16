import { clampChroma, type Oklch } from "culori";

export type Gamut = "rgb" | "p3";

/** Chroma well beyond any RGB gamut, used as a starting point to find the max. */
const CHROMA_CEILING = 0.5;

/**
 * Round chroma *down*, so rounding can never push a clamped colour back
 * outside the gamut it was clamped to.
 */
export const floorChroma = (c: number, digits = 5) => {
  const f = Math.pow(10, digits);
  return Math.floor(c * f) / f;
};

/**
 * Reduce chroma (keeping OKLCH lightness and hue) until the colour fits in
 * `gamut`. Unlike per-channel RGB clipping, this keeps perceived lightness,
 * which is what the WCAG contrast numbers depend on.
 */
export const clampToGamut = (color: Oklch, gamut: Gamut): Oklch => {
  const clamped = clampChroma(color, "oklch", gamut) as Oklch;
  return {
    mode: "oklch",
    l: clamped.l,
    c: floorChroma(clamped.c ?? 0),
    h: color.h ?? 0,
  };
};

/** The largest chroma representable in `gamut` at a given lightness and hue. */
export const maxChroma = (l: number, h: number, gamut: Gamut): number =>
  clampToGamut({ mode: "oklch", l, c: CHROMA_CEILING, h }, gamut).c;
