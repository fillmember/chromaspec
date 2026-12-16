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
     * How `multiplier` is read; absent means "relative".
     *
     * Level `n` sits at position n / 100 along the curve, so `peak` is the
     * level (÷100) where chroma peaks and adding or moving levels does not
     * reshape the curve.
     * - "absolute": `multiplier` is the OKLCH chroma at the peak.
     * - "relative": `multiplier` is the share (0–1) of the widest chroma P3
     *   allows at each level's lightness and the scale's hue, so the scale
     *   follows its hue's gamut shape and never leaves P3.
     */
    mode?: ChromaMode;
  };
}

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

export const defaultLevels = [2, 5, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95];

const finiteNumber = purify.Codec.custom<number>({
  decode: (input) =>
    typeof input === "number" && Number.isFinite(input)
      ? purify.Either.of(input)
      : purify.Left(`Expected a finite number, got ${String(input)}`),
  encode: (input) => input,
});

// An unknown mode (a link from a newer version, or a typo) decodes as
// relative for that scale instead of failing the whole palette, which would
// fall back to the default scales and overwrite the URL on the next edit.
const storedModeCodec = purify.Codec.custom<ChromaMode | undefined>({
  decode: (input) =>
    purify.Right(
      input === "absolute" || input === "relative" ? input : undefined,
    ),
  encode: (input) => input,
});

const chromaCodec = purify.Codec.interface({
  multiplier: purify.number,
  peak: purify.number,
  steepness: purify.number,
  mode: purify.optional(storedModeCodec),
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

const computeSwatch = (
  level: number,
  t: number,
  hue: number,
  chroma: ScaleData["chroma"],
): Swatch => {
  const l = (100 - level) / 100;
  const requestedChroma = chromaAt(chroma, t, l, hue);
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
  return userData.map(({ name, hue, chroma }) => {
    return {
      name,
      hue,
      chroma,
      swatches: levels.map((level) =>
        computeSwatch(level, levelPosition(level), hue, chroma),
      ),
    };
  });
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
