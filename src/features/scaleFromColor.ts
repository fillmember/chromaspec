/*
 * Building a scale that contains a given colour.
 */
import { formatHex, type Oklch } from "culori";
import _ from "lodash";

import { levelPosition } from "@/atoms/chromaCurve";
import { computeScale, type ScaleData } from "@/atoms/userdata";
import { gamutShareAt } from "@/utils/color";

import { autoName } from "./autoName";
import {
  levelOfLightness,
  lightnessOfLevel,
  roundLevel,
  scaleFor,
  type LevelScale,
} from "./levels";

/** The level closest to lightness `l`: one decimal is 1 step of 0–1000. */
const levelForLightness = (l: number) =>
  _.clamp(roundLevel(levelOfLightness(l)), 0, 100);

const nearestLevel = (levels: number[], target: number): number | undefined =>
  _.minBy(levels.filter(Number.isFinite), (level) => Math.abs(level - target));

/** Levels (lightness %) closer than this aren't worth a new one. */
const SAME_LEVEL_BELOW = 1;

/**
 * Whether moving a colour from its own level to `nearest` changes it enough
 * to ask about: not if the levels are under 1 apart, or the hex is unchanged.
 */
const snapMatters = (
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
const scaleFromColor = (
  color: Oklch,
  level: number,
  takenNames: string[],
): ScaleData => {
  const hue = _.round(color.h ?? 0, 2);
  const chroma: ScaleData["chroma"] = {
    mode: "relative",
    peak: _.round(levelPosition(level), 4),
    steepness: 0.75,
    multiplier: _.round(
      gamutShareAt(color.c ?? 0, lightnessOfLevel(level), hue),
      4,
    ),
  };
  const name = autoName(hue, { l: color.l, c: color.c ?? 0 });
  return { name: uniqueName(name, takenNames), hue, chroma };
};

/**
 * A way to create the scale. "existing" is a level that is as good as a new
 * one; "closest" and "whole" add a level; "snap" moves to the nearest one.
 */
export interface ScaleOption {
  kind: "existing" | "closest" | "whole" | "snap";
  level: number;
  /** `level` as it will be written once the option is taken. */
  label: number;
  /** Taking the option moves the palette from 0–100 to 0–1000. */
  switchesScale: boolean;
  scale: ScaleData;
  /** The scale's colour at `level`. */
  hex: string;
  css: string;
}

/**
 * What can be made from `color`: a single "existing" option when a level
 * already fits, otherwise the choices in the order to offer them.
 */
export const planScaleFromColor = (
  color: Oklch,
  levels: number[],
  takenNames: string[],
  levelScale: LevelScale,
): { hex: string; options: ScaleOption[] } => {
  const hex = formatHex(color);
  const option = (kind: ScaleOption["kind"], level: number): ScaleOption => {
    const scale = scaleFromColor(color, level, takenNames);
    const after = scaleFor([level], levelScale);
    const [swatch] = computeScale(scale, [level], after).swatches;
    return {
      kind,
      level,
      label: swatch.label,
      switchesScale: after !== levelScale,
      scale,
      hex: swatch.hex,
      css: swatch.css,
    };
  };

  const exact = levelForLightness(color.l);
  const nearest = nearestLevel(levels, exact);
  const snap = nearest === undefined ? undefined : option("snap", nearest);
  if (snap && !snapMatters(exact, snap.level, hex, snap.hex))
    return { hex, options: [{ ...snap, kind: "existing" }] };

  const whole = Math.round(exact);
  // A whole number that already gives the colour beats a finer level.
  const closest = option("closest", whole).hex === hex ? whole : exact;
  const options = [
    option("closest", closest),
    // The same level twice would be no choice.
    whole === closest ? undefined : option("whole", whole),
    snap,
  ];
  return { hex, options: options.filter((x) => !!x) };
};
