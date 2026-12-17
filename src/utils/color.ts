import {
  clampChroma,
  converter,
  formatCss,
  parseHex,
  wcagLuminance,
  type Oklch,
} from "culori";
import clamp from "lodash/clamp";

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

const toRgb = converter("rgb");
const toP3 = converter("p3");
const toOklch = converter("oklch");

/**
 * How far a channel (0–1) may overshoot and still count as rounding error.
 * Keep it tiny: in very dark colours a small overshoot is a lot of chroma.
 */
const CHANNEL_TOLERANCE = 3e-4;

/** Whether `color` is in `gamut`, give or take rounding. */
const fitsChannels = (color: Oklch, gamut: Gamut) => {
  const { r, g, b } = gamut === "rgb" ? toRgb(color) : toP3(color);
  return [r, g, b].every(
    (x) => x >= -CHANNEL_TOLERANCE && x <= 1 + CHANNEL_TOLERANCE,
  );
};

/**
 * Reduce chroma (keeping OKLCH lightness and hue) until the colour fits in
 * `gamut`. Unlike per-channel RGB clipping, this keeps perceived lightness,
 * which is what the WCAG contrast numbers depend on.
 */
export const clampToGamut = (color: Oklch, gamut: Gamut): Oklch => {
  // Near blue the gamut boundary folds back on itself, so clamping a colour
  // that is only a rounding error outside can cut far more chroma than needed.
  const clamped = fitsChannels(color, gamut)
    ? color
    : (clampChroma(color, "oklch", gamut) as Oklch);
  return {
    mode: "oklch",
    // Not `clamped.l`: culori's round trip leaves float noise in it.
    l: color.l,
    c: floorChroma(clamped.c ?? 0),
    h: color.h ?? 0,
  };
};

/**
 * Chroma a colour may exceed its gamut by and still count as inside it:
 * `clampToGamut` floors chroma, and colours that close are indistinguishable.
 */
const GAMUT_TOLERANCE = 5e-4;

/** Whether `gamut` can show `color` without reducing its chroma. */
export const isInGamut = (color: Oklch, gamut: Gamut): boolean =>
  (color.c ?? 0) - clampToGamut(color, gamut).c <= GAMUT_TOLERANCE;

/** The largest chroma representable in `gamut` at a given lightness and hue. */
export const maxChroma = (l: number, h: number, gamut: Gamut): number =>
  clampToGamut({ mode: "oklch", l, c: CHROMA_CEILING, h }, gamut).c;

/**
 * `c` as a share (0–1) of the widest P3 chroma at lightness `l` and hue `h`;
 * 0 where there is no room for chroma at all (black and white).
 */
export const gamutShareAt = (c: number, l: number, h: number) => {
  const max = maxChroma(l, h, "p3");
  return max > 1e-4 ? clamp(c / max, 0, 1) : 0;
};

/** Lightness is searched on a grid of this many steps: 5 decimals. */
const LIGHTNESS_STEPS = 100000;

/**
 * The OKLCH lightness, to 5 decimals, at which `colorAt(l)` has the WCAG
 * relative luminance closest to `targetY`, found by bisection on that grid.
 * `colorAt` may depend on `l` in any way (a chroma that follows the gamut,
 * clamping), but luminance must rise with `l`. Targets of 0 and 1 are black
 * and white.
 */
export const lightnessForLuminance = (
  targetY: number,
  colorAt: (l: number) => Oklch,
): number => {
  if (targetY <= 0) return 0;
  if (targetY >= 1) return 1;
  const yAt = (k: number) => wcagLuminance(colorAt(k / LIGHTNESS_STEPS));
  let lo = 0;
  let hi = LIGHTNESS_STEPS;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (yAt(mid) < targetY) lo = mid;
    else hi = mid;
  }
  const k =
    Math.abs(yAt(lo) - targetY) <= Math.abs(yAt(hi) - targetY) ? lo : hi;
  return k / LIGHTNESS_STEPS;
};

/** Hue normalised into [0, 360). */
export const normalizeHue = (h: number) => ((h % 360) + 360) % 360;

/** Shortest angular distance between two hues, 0–180. */
export const hueDistance = (a: number, b: number) => {
  const d = Math.abs(normalizeHue(a) - normalizeHue(b));
  return Math.min(d, 360 - d);
};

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

/** Below this chroma a colour is a gray and its hue is noise. */
const ACHROMATIC_BELOW = 1e-4;

/** `#rgb` or `#rrggbb`, with or without the `#`, as OKLCH. */
export const parseHexColor = (input: string): Oklch | undefined => {
  const hex = input.trim().replace(/^#/, "");
  // `parseHex` alone would also take 4 and 8 digits (with alpha).
  if (!/^([0-9a-f]{3}){1,2}$/i.test(hex)) return undefined;
  const { l, c = 0, h = 0 } = toOklch(parseHex(hex)!);
  return c < ACHROMATIC_BELOW
    ? { mode: "oklch", l, c: 0, h: 0 }
    : { mode: "oklch", l, c, h: normalizeHue(h) };
};
