/*
 * Building a scale that contains a given colour.
 */
import { formatHex, wcagLuminance, type Oklch } from "culori";
import { clamp, minBy, round } from "lodash";

import { levelPosition } from "@/atoms/chromaCurve";
import { computeScale, type ScaleData } from "@/atoms/userdata";
import { findLOfAColorWithTargetLuminance, gamutShareAt } from "@/utils/color";
import { match } from "@/utils/expr";

import { autoName } from "./autoName";
import {
  levelOfLightness,
  levelOfY,
  lightnessOfLevel,
  roundLevel,
  yForLevel,
  type LevelModel,
} from "./levels";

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
 * swatch at `level` is therefore the colour, moved to that level's luminance.
 */
const scaleFromColor = (
  color: Oklch,
  level: number,
  takenNames: string[],
  model: LevelModel,
): ScaleData => {
  const hue = round(color.h ?? 0, 2);
  // Where this hue sits at the level, holding the colour's own chroma.
  const levelL = match(model, "stableQuantity", {
    L: () => lightnessOfLevel(level, model),
    Y: () =>
      findLOfAColorWithTargetLuminance(
        yForLevel(level, model),
        (l) => ({ mode: "oklch", l, c: color.c ?? 0, h: hue }),
        lightnessOfLevel(level, model),
      ),
  });
  const chroma: ScaleData["chroma"] = {
    mode: "relative",
    peak: round(levelPosition(level), 4),
    steepness: 0.75,
    multiplier: round(gamutShareAt(color.c ?? 0, levelL, hue), 4),
  };
  const name = autoName(color.l, color.c ?? 0, hue);
  return { name: uniqueName(name, takenNames), hue, chroma };
};

/**
 * A way to create the scale. "existing" is a level that is as good as a new
 * one; "closest" and "whole" add a level; "snap" moves to the nearest one.
 */
export interface ScaleOption {
  kind: "existing" | "closest" | "whole" | "snap";
  level: number;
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
  model: LevelModel,
): { hex: string; options: ScaleOption[] } => {
  const hex = formatHex(color);
  const option = (kind: ScaleOption["kind"], level: number): ScaleOption => {
    const scale = scaleFromColor(color, level, takenNames, model);
    const [swatch] = computeScale(scale, [level], model).swatches;
    return { kind, level, scale, hex: swatch.hex, css: swatch.css };
  };

  // The level closest to the colour: one decimal is one step of 0–1000.
  const exactLevel = match(model, "stableQuantity", {
    L: () => levelOfLightness(color.l, model),
    Y: () => levelOfY(wcagLuminance(color), model),
  });
  const exact = clamp(roundLevel(exactLevel), 0, 100);
  const nearest = minBy(levels.filter(Number.isFinite), (level) =>
    Math.abs(level - exact),
  );
  const snap = nearest === undefined ? undefined : option("snap", nearest);
  // Nothing to choose when the nearest level is under 1 away (on 0–100), or
  // gives the same hex.
  if (snap && (Math.abs(exact - snap.level) < 0.5 || snap.hex === hex)) {
    return { hex, options: [{ ...snap, kind: "existing" }] };
  }

  const whole = Math.round(exact);
  const closest = option("closest", whole).hex === hex ? whole : exact;
  const options = [
    option("closest", closest),
    whole === closest ? undefined : option("whole", whole),
    snap,
  ];
  return { hex, options: options.filter((x) => !!x) };
};
