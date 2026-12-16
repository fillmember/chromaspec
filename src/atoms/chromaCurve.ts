/*
 * The chroma curve of a scale: a bell curve over level position (level n
 * at n / 100), read as absolute OKLCH chroma or as a share of the gamut, and
 * how a scale sits relative to the P3 gamut.
 */
import * as culori from "culori";
import _ from "lodash";

import type { ScaleData, Swatch } from "@/atoms/userdata";
import { clampToGamut, maxChroma } from "@/utils/color";

export type ChromaMode = "absolute" | "relative";

export const chromaModeOf = (chroma: ScaleData["chroma"]): ChromaMode =>
  chroma.mode ?? "relative";

/** Largest `multiplier` the UI offers in each mode. */
export const multiplierMax = (mode: ChromaMode) =>
  ({ absolute: 0.4, relative: 1 })[mode];

/** Slider/keyboard step for `multiplier` in each mode. */
export const multiplierStep = (mode: ChromaMode) =>
  mode === "absolute" ? 0.005 : 0.01;

/** Round a multiplier onto its mode's slider step. */
export const roundMultiplier = (m: number, mode: ChromaMode) => {
  const step = multiplierStep(mode);
  return _.round(Math.round(m / step) * step, 3);
};

/** Bell-curve variance for a Curvature (`steepness`) value. */
export const varianceOf = (steepness: number) =>
  0.001 * Math.pow(1000, steepness);

/** Curvature (`steepness`, 0–1) for a bell-curve variance. */
export const steepnessOf = (variance: number) =>
  Math.log(variance / 0.001) / Math.log(1000);

/**
 * The chroma the curve would reach at a point if it peaked there, per unit
 * of `multiplier`.
 */
export const chromaUnitAt = (mode: ChromaMode, l: number, hue: number) => {
  return mode === "relative" ? maxChroma(l, hue, "p3") : 1;
};

/** Where a level sits along the curve: level n at n / 100. */
export const levelPosition = (level: number) => level / 100;

/** OKLCH lightness at curve position `t`. */
export const lightnessAt = (t: number) => _.clamp(1 - t, 0, 1);

/**
 * The chroma the curve asks for at its peak, before any gamut clamping:
 * the handle's height in the chart. See `shownPeak` for what is shown.
 */
export const requestedPeakChroma = (chroma: ScaleData["chroma"], hue: number) =>
  chroma.multiplier *
  chromaUnitAt(chromaModeOf(chroma), lightnessAt(chroma.peak), hue);

/**
 * The colour at the curve's peak (the chart's peak handle): Peak's
 * lightness, the requested peak chroma clamped into P3, and the scale's hue.
 * It can sit between levels, so it need not be one of the swatches.
 */
export const peakColor = (chroma: ScaleData["chroma"], hue: number) =>
  culori.formatCss(
    clampToGamut(
      {
        mode: "oklch",
        l: lightnessAt(chroma.peak),
        c: requestedPeakChroma(chroma, hue),
        h: hue,
      },
      "p3",
    ),
  );

/** Switch a scale's chroma mode, keeping the curve's height at the peak. */
export const convertChromaMode = (
  chroma: ScaleData["chroma"],
  mode: ChromaMode,
  hue: number,
): ScaleData["chroma"] => {
  const unit = chromaUnitAt(mode, lightnessAt(chroma.peak), hue);
  const multiplier = unit > 0 ? requestedPeakChroma(chroma, hue) / unit : 0;
  return {
    ...chroma,
    mode,
    multiplier: roundMultiplier(
      _.clamp(multiplier, 0, multiplierMax(mode)),
      mode,
    ),
  };
};

/**
 * The chroma the curve asks for at position `t`, where the OKLCH lightness
 * is `l`.
 */
export const chromaAt = (
  chroma: ScaleData["chroma"],
  t: number,
  l: number,
  hue: number,
) => {
  const { peak, steepness, multiplier } = chroma;
  const shape = Math.exp(-Math.pow(t - peak, 2) / (2 * varianceOf(steepness)));
  return multiplier * shape * chromaUnitAt(chromaModeOf(chroma), l, hue);
};

/**
 * The most saturated colour a scale shows across `levels`, after clamping
 * to P3: its lightness and chroma. Mode-independent, unlike `multiplier`;
 * it can sit below the requested peak (clamped) or away from it (relative
 * mode follows the gamut's shape).
 */
export const shownPeak = (
  chroma: ScaleData["chroma"],
  levels: number[],
  hue: number,
) =>
  levels.reduce(
    (best, level) => {
      const t = levelPosition(level);
      const l = lightnessAt(t);
      const c = Math.min(chromaAt(chroma, t, l, hue), maxChroma(l, hue, "p3"));
      return c > best.c ? { l, c } : best;
    },
    { l: 0.5, c: 0 },
  );

/**
 * How saturated a scale is relative to what its hue allows: the requested
 * peak chroma as a share of the widest P3 chroma at the peak's lightness,
 * capped at 1. In relative mode this is just `multiplier`. Unlike the
 * shown chroma, it does not depend on Peak or Curvature.
 */
export const gamutShare = (chroma: ScaleData["chroma"], hue: number) => {
  if (chromaModeOf(chroma) === "relative")
    return _.clamp(chroma.multiplier, 0, 1);
  const max = maxChroma(lightnessAt(chroma.peak), hue, "p3");
  return max > 1e-4 ? _.clamp(chroma.multiplier / max, 0, 1) : 0;
};

/** The chroma settings that give a scale gamut share `share` at `hue`. */
export const withGamutShare = (
  chroma: ScaleData["chroma"],
  hue: number,
  share: number,
): ScaleData["chroma"] => {
  const mode = chromaModeOf(chroma);
  const multiplier =
    mode === "relative"
      ? share
      : share * maxChroma(lightnessAt(chroma.peak), hue, "p3");
  return {
    ...chroma,
    multiplier: roundMultiplier(
      _.clamp(multiplier, 0, multiplierMax(mode)),
      mode,
    ),
  };
};

/** A swatch's chroma as a share of the widest P3 chroma at its lightness. */
export const swatchGamutShare = (swatch: Swatch) => {
  const max = maxChroma(swatch.oklch.l, swatch.oklch.h ?? 0, "p3");
  return max > 1e-4 ? _.clamp(swatch.oklch.c / max, 0, 1) : 0;
};
