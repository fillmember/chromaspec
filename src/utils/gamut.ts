import { clampChroma, type Oklch } from "culori";

export type Gamut = "rgb" | "p3";

/** Chroma well beyond any RGB gamut, used as a starting point to find the max. */
const CHROMA_CEILING = 0.5;

/**
 * Round chroma *down*, so rounding can never push a clamped colour back
 * outside the gamut it was clamped to.
 */
const floorChroma = (c: number, digits = 5) => {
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

/**
 * The widest chroma `gamut` reaches at hue `h` over all lightnesses (the
 * gamut's cusp), found by golden-section search: chroma is unimodal in L.
 */
export const cuspChroma = (h: number, gamut: Gamut): number => {
  const g = (Math.sqrt(5) - 1) / 2;
  let lo = 0;
  let hi = 1;
  let a = hi - g * (hi - lo);
  let b = lo + g * (hi - lo);
  let fa = maxChroma(a, h, gamut);
  let fb = maxChroma(b, h, gamut);
  for (let i = 0; i < 24; i++) {
    if (fa < fb) {
      lo = a;
      a = b;
      fa = fb;
      b = lo + g * (hi - lo);
      fb = maxChroma(b, h, gamut);
    } else {
      hi = b;
      b = a;
      fb = fa;
      a = hi - g * (hi - lo);
      fa = maxChroma(a, h, gamut);
    }
  }
  return Math.max(fa, fb);
};
