import { bellShapeCurve } from "@/utils/bellShapeCurve";
import * as urlStorage from "@/utils/searchStringStorage";
import * as culori from "culori";
import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";
import * as jsoncrush from "jsoncrush";
import _ from "lodash";
import * as purify from "purify-ts";
import { defaultScales } from "./defaultScales";
import { clampToGamut, maxChroma } from "@/utils/gamut";

export interface ScaleData {
  name: string;
  hue: number;
  chroma: {
    multiplier: number;
    peak: number;
    steepness: number;
    /**
     * How `multiplier` is read. "relative": the curve's peak is that fraction
     * (0–1) of the widest chroma Display P3 allows at each level's lightness
     * and the scale's hue, so the scale follows the gamut's shape and never
     * leaves it. "absolute" (the default, and what links made before this
     * mode existed use): the peak is multiplier / sqrt(2π) in OKLCH chroma.
     */
    mode?: ChromaMode;
  };
}

export type ChromaMode = "absolute" | "relative";

/** Largest `multiplier` the UI offers in each mode. */
export const multiplierMax = (mode: ChromaMode = "absolute") =>
  mode === "relative" ? 1 : 2;

export const defaultLevels = [2, 5, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95];

const finiteNumber = purify.Codec.custom<number>({
  decode: (input) =>
    typeof input === "number" && Number.isFinite(input)
      ? purify.Either.of(input)
      : purify.Left(`Expected a finite number, got ${String(input)}`),
  encode: (input) => input,
});

const chromaCodec = purify.Codec.interface({
  multiplier: purify.number,
  peak: purify.number,
  steepness: purify.number,
  mode: purify.optional(purify.exactly("absolute", "relative")),
});

const scaleDataCodec = purify.Codec.interface({
  name: purify.string,
  hue: purify.number,
  chroma: chromaCodec,
});

const arrEncoder = (x: number[]) => x.join("_");
const arrDecode = (raw: string): purify.Either<string, number[]> =>
  purify.array(finiteNumber).decode(raw.split("_").map((x) => parseInt(x)));

const objEncoder = (x: object) =>
  encodeURIComponent(jsoncrush.default.crush(JSON.stringify(x)));
const objDecode = (raw: string): purify.Either<string, ScaleData[]> =>
  purify.Either.encase(() =>
    JSON.parse(jsoncrush.default.uncrush(decodeURIComponent(raw))),
  )
    .mapLeft((err) => (err as Error).message)
    .chain((parsed) => purify.array(scaleDataCodec).decode(parsed));

export const atomLevels = atomWithStorage("l", defaultLevels, {
  getItem(key, initialValue) {
    return urlStorage.getItem<number[]>(key, initialValue, {
      encode: arrEncoder,
      decode: arrDecode,
    });
  },
  setItem(key, value) {
    urlStorage.setItem(key, arrEncoder(value));
  },
  removeItem: urlStorage.remove,
});

export const atomUserData = atomWithStorage<ScaleData[]>("s", defaultScales, {
  getItem(key, initialValue) {
    return urlStorage.getItem<ScaleData[]>(key, initialValue, {
      encode: objEncoder,
      decode: objDecode,
    });
  },
  setItem(key, value) {
    urlStorage.setItem(key, objEncoder(value));
  },
  removeItem: urlStorage.remove,
});

export interface Swatch {
  level: number;
  /** The colour as shipped in `css`: clamped into the Display P3 gamut. */
  oklch: culori.Oklch;
  /** Same lightness and hue, chroma reduced to fit sRGB. Source of `hex`. */
  srgb: culori.Oklch;
  /** Chroma the curve asked for, before any gamut clamping. */
  requestedChroma: number;
  hex: string;
  css: string;
  /** WCAG relative luminance of the sRGB (hex) colour. */
  luminance: number;
}

/**
 * WCAG contrast between two swatches that holds whichever output is used:
 * the worse of the P3 (`css`) pair and the sRGB pair as shipped, i.e. the
 * 8-bit `hex` values rather than the unrounded colour.
 */
export const swatchContrast = (a: Swatch, b: Swatch) =>
  Math.min(
    culori.wcagContrast(a.oklch, b.oklch),
    culori.wcagContrast(a.hex, b.hex),
  );

export interface ScaleDataWithComputedData extends ScaleData {
  swatches: Swatch[];
}

/** Bell-curve variance for a Curvature (`steepness`) value. */
export const varianceOf = (steepness: number) =>
  0.001 * Math.pow(1000, steepness);

/**
 * The curve's height at position `t` per unit of `multiplier`, i.e. the
 * chroma the curve would reach there if it peaked at `t`. Absolute mode:
 * a constant. Relative mode: the P3 gamut's max chroma at lightness `l`.
 */
export const chromaUnitAt = (
  mode: ChromaMode | undefined,
  l: number,
  hue: number,
) => (mode === "relative" ? maxChroma(l, hue, "p3") : bellShapeCurve(0, 1, 0));

/**
 * OKLCH lightness at curve position `t`, interpolated between the levels
 * (level i sits at t = i / levels.length).
 */
export const lightnessAtPosition = (levels: number[], t: number) => {
  const count = levels.length;
  const u = t * count;
  const i = _.clamp(Math.floor(u), 0, count - 1);
  const j = _.clamp(i + 1, 0, count - 1);
  const f = _.clamp(u - i, 0, 1);
  return (100 - (levels[i] + (levels[j] - levels[i]) * f)) / 100;
};

/**
 * Switch a scale's chroma mode, rescaling `multiplier` so the curve keeps
 * the same height at its peak.
 */
export const convertChromaMode = (
  chroma: ScaleData["chroma"],
  mode: ChromaMode,
  levels: number[],
  hue: number,
): ScaleData["chroma"] => {
  const l = lightnessAtPosition(levels, chroma.peak);
  const peakChroma = chroma.multiplier * chromaUnitAt(chroma.mode, l, hue);
  const unit = chromaUnitAt(mode, l, hue);
  const multiplier = unit > 0 ? peakChroma / unit : 0;
  return {
    ...chroma,
    mode,
    multiplier: _.round(_.clamp(multiplier, 0, multiplierMax(mode)), 2),
  };
};

/**
 * The chroma the curve asks for at position `t` (0–1) along the levels,
 * where the level's OKLCH lightness is `l`.
 */
export const chromaAt = (
  chroma: ScaleData["chroma"],
  t: number,
  l: number,
  hue: number,
) => {
  const { peak, steepness, multiplier, mode } = chroma;
  const shape = Math.exp(-Math.pow(t - peak, 2) / (2 * varianceOf(steepness)));
  return multiplier * shape * chromaUnitAt(mode, l, hue);
};

const computeSwatch = (
  level: number,
  index: number,
  count: number,
  hue: number,
  chroma: ScaleData["chroma"],
): Swatch => {
  const l = (100 - level) / 100;
  const requestedChroma = chromaAt(chroma, index / count, l, hue);
  const requested: culori.Oklch = {
    mode: "oklch",
    l,
    c: requestedChroma,
    h: hue,
  };
  // Clamp by reducing chroma only (L and H are kept), and never blend the
  // requested chroma back in: anything past the gamut boundary gets
  // gamut-mapped by the browser and its contrast is no longer what we report.
  const oklch = clampToGamut(requested, "p3");
  const srgb = clampToGamut(requested, "rgb");
  return {
    level,
    oklch,
    srgb,
    requestedChroma,
    hex: culori.formatHex(srgb),
    css: culori.formatCss(oklch),
    luminance: _.round(culori.wcagLuminance(srgb), 2),
  };
};

export const allColors = atom<ScaleDataWithComputedData[]>((get) => {
  const levels = get(atomLevels);
  const userData = get(atomUserData);
  return userData.map(({ name, hue, chroma }) => ({
    name,
    hue,
    chroma,
    swatches: levels.map((level, index) =>
      computeSwatch(level, index, levels.length, hue, chroma),
    ),
  }));
});

/* - - - - */

export const atomSVGAllScales = atom<string>((get) => {
  const scales = get(allColors);
  return `<svg>${scales
    .map((scale, i) => {
      const groupY = i * 120;
      const rects = scale.swatches.map((swatch, j) => {
        const x = j * 100;
        const y = 0;
        return `\n    <rect id="level ${swatch.level}" width="100" height="100" x="${x}" y="${y}" fill="${swatch.hex}" />`;
      });
      return `\n  <g id="${scale.name}" y="${groupY}">${rects.join("")}\n  </g>`;
    })
    .join("")}\n</svg>`;
});

export const atomTailwindConfig = atom<string>((get) => {
  const scales = get(allColors);
  return JSON.stringify(
    _.mapValues(_.keyBy(scales, "name"), (scale) =>
      _.zipObject(
        scale.swatches.map((swatch) => swatch.level),
        scale.swatches.map((swatch) => swatch.hex),
      ),
    ),
    null,
    2,
  );
});

export const atomJSONDesignTokens = atom<string>((get) => {
  const scales = get(allColors);
  return JSON.stringify(
    _.mapValues(_.keyBy(scales, "name"), (scale) =>
      _.zipObject(
        scale.swatches.map((swatch) => swatch.level),
        scale.swatches.map(({ oklch, css, hex }) => ({
          lightness: oklch.l,
          chroma: oklch.c,
          hue: oklch.h,
          css,
          hex,
        })),
      ),
    ),
    null,
    2,
  );
});

export const atomCSSVariables = atom<string>((get) => {
  const scales = get(allColors);
  return scales
    .flatMap((scale) =>
      scale.swatches.map(
        (swatch) => `--color-${scale.name}-${swatch.level}: ${swatch.css};`,
      ),
    )
    .join("\n");
});

//

export const exportScalesAsSVG = (scales: ScaleDataWithComputedData[]) => {
  return `<svg>${scales
    .map((scale, i) => {
      const groupY = i * 120;
      const rects = scale.swatches.map((swatch, j) => {
        const x = j * 100;
        const y = 0;
        return `<rect id="level ${swatch.level}" width="100" height="100" x="${x}" y="${y}" fill="${swatch.hex}" />`;
      });
      return `<g id="Scale with Hue ${scale.hue}" y="${groupY}">${rects.join("")}</g>`;
    })
    .join("\n")}</svg>`;
};
