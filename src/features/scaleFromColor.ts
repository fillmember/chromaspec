/*
 * Building a scale that contains a given colour.
 */
import { converter, parseHex, type Oklch } from "culori";
import _ from "lodash";

import { levelPosition, lightnessAt } from "@/atoms/chromaCurve";
import type { ScaleData } from "@/atoms/userdata";
import { maxChroma, normalizeHue } from "@/utils/color";

import { autoName } from "./autoName";

const toOklch = converter("oklch");

/** Below this chroma a colour is a gray and its hue is noise. */
const ACHROMATIC_BELOW = 1e-4;

/** `#rgb` or `#rrggbb`, with or without the `#`, as OKLCH. */
export const hexToOklch = (input: string): Oklch | undefined => {
  const hex = input.trim().replace(/^#/, "");
  if (!/^([0-9a-f]{3}){1,2}$/i.test(hex)) return undefined;
  const { l, c = 0, h = 0 } = toOklch(parseHex(hex)!);
  return c < ACHROMATIC_BELOW
    ? { mode: "oklch", l, c: 0, h: 0 }
    : { mode: "oklch", l, c, h: normalizeHue(h) };
};

/**
 * The level with exactly lightness `l` (level = 100 - lightness %), to three
 * decimals: enough for a hex colour to come back unchanged.
 */
export const levelForLightness = (l: number) =>
  _.clamp(_.round((1 - l) * 100, 3), 0, 100);

export const nearestLevel = (
  levels: number[],
  target: number,
): number | undefined =>
  _.minBy(levels.filter(Number.isFinite), (level) => Math.abs(level - target));

/**
 * `exact` at the fewest decimals for which `reproduces` still holds, so a new
 * level is no longer than the colour needs. Falls back to `exact`.
 */
export const shortestLevel = (
  exact: number,
  reproduces: (level: number) => boolean,
) => [0, 1, 2].map((d) => _.round(exact, d)).find(reproduces) ?? exact;

/** Levels (lightness %) closer than this aren't worth a new one. */
const SAME_LEVEL_BELOW = 1;

/**
 * Whether moving a colour from its own level to `nearest` changes it enough
 * to ask about: not if the levels are under 1 apart, or the hex is unchanged.
 */
export const snapMatters = (
  exact: number,
  nearest: number,
  originalHex: string,
  snappedHex: string,
) =>
  Math.abs(exact - nearest) >= SAME_LEVEL_BELOW && originalHex !== snappedHex;

/** `levels` with `level` placed before the first larger one. */
export const insertLevel = (levels: number[], level: number) => {
  if (levels.includes(level)) return levels;
  const at = levels.findIndex((x) => x > level);
  const index = at < 0 ? levels.length : at;
  return [...levels.slice(0, index), level, ...levels.slice(index)];
};

/** `name`, numbered if needed: exports look scales up by name. */
const uniqueName = (name: string, taken: string[]) => {
  let candidate = name;
  for (let n = 2; taken.includes(candidate); n++) candidate = `${name}-${n}`;
  return candidate;
};

/**
 * A gamut-relative scale with the colour's hue, whose curve peaks at `level`
 * with the colour's chroma (or the most P3 allows at that lightness). The
 * swatch at `level` is therefore the colour, moved to that level's lightness.
 */
export const scaleFromColor = (
  color: Oklch,
  level: number,
  takenNames: string[],
): ScaleData => {
  const hue = _.round(color.h ?? 0, 2);
  const max = maxChroma(lightnessAt(levelPosition(level)), hue, "p3");
  const chroma: ScaleData["chroma"] = {
    mode: "relative",
    peak: _.round(levelPosition(level), 4),
    steepness: 0.75,
    multiplier: max > 0 ? _.round(_.clamp((color.c ?? 0) / max, 0, 1), 4) : 0,
  };
  const name = autoName(hue, { l: color.l, c: color.c ?? 0 });
  return { name: uniqueName(name, takenNames), hue, chroma };
};
