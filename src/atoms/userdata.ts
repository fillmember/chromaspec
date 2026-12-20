import * as culori from "culori";
import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";
import * as jsoncrush from "jsoncrush";
import { keyBy, mapValues, maxBy, zipObject } from "lodash";
import * as purify from "purify-ts";

import {
  chromaAt,
  levelPosition,
  lightnessAtLevel,
  type ChromaMode,
} from "@/atoms/chromaCurve";
import {
  defaultLevelModel,
  formatLevel,
  normalizeLevels,
  parseLevel,
  scaleNeededFor,
  type LevelModel,
  type LevelScale,
  type LuminanceCurve,
  type StableQuantity,
} from "@/features/levels";
import { clampToGamut, isInGamut } from "@/utils/color";
import { urlStorage } from "@/utils/storage";

import { defaultLevels } from "./defaultLevels";
import { defaultScales } from "./defaultScales";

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

const objEncoder = (x: object) =>
  encodeURIComponent(jsoncrush.default.crush(JSON.stringify(x)));
const objDecode = (raw: string): purify.Either<string, ScaleData[]> =>
  purify.Either.encase(() =>
    JSON.parse(jsoncrush.default.uncrush(decodeURIComponent(raw))),
  )
    .mapLeft((err) => (err as Error).message)
    .chain((parsed) => purify.array(scaleDataCodec).decode(parsed));

interface LevelState {
  scale: LevelScale;
  /** Stored on 0–100, whatever `scale` writes them as. */
  levels: number[];
}

/** Marks an `l` param written on 0–1000: `k_20_50_…`. */
const THOUSAND = "k";

const levelsEncoder = ({ scale, levels }: LevelState) =>
  [
    ...(scale === 1000 ? [THOUSAND] : []),
    ...levels.map((level) => formatLevel(level, scale)),
  ].join("_");

const levelsDecode = (raw: string): purify.Either<string, LevelState> => {
  const parts = raw.split("_");
  const scale = parts[0] === THOUSAND ? 1000 : 100;
  return purify
    .array(finiteNumber)
    .decode(parts.slice(scale === 1000 ? 1 : 0).map((x) => parseInt(x)))
    .map((values) => ({
      scale,
      levels: normalizeLevels(values.map((value) => parseLevel(value, scale))),
    }));
};

const atomLevelState = atomWithStorage<LevelState>(
  "l",
  { scale: 100, levels: defaultLevels },
  {
    getItem(key, initialValue) {
      return urlStorage.getItem<LevelState>(key, initialValue, {
        encode: levelsEncoder,
        decode: levelsDecode,
      });
    },
    setItem(key, value) {
      urlStorage.setItem(key, levelsEncoder(value));
    },
    removeItem: urlStorage.remove,
  },
  { getOnInit: true },
);

export const atomLevels = atom(
  (get) => get(atomLevelState).levels,
  /** Levels are always kept in order, each once. */
  (get, set, next: number[]) => {
    const levels = normalizeLevels(next);
    const scale = scaleNeededFor(levels, get(atomLevelState).scale);
    set(atomLevelState, { levels, scale });
  },
);

/** 0–1000 is forced while a level needs it. */
export const atomLevelScale = atom(
  (get) => get(atomLevelState).scale,
  (get, set, scale: LevelScale) => {
    const { levels } = get(atomLevelState);
    set(atomLevelState, { levels, scale: scaleNeededFor(levels, scale) });
  },
);

/**
 * A URL param that is only there when it differs from `defaultValue`, so
 * links without it keep meaning the default. An unknown value reads as the
 * default.
 */
const atomWithOptionalParam = <Value extends string>(
  key: string,
  defaultValue: Value,
  values: readonly Value[],
) =>
  atomWithStorage<Value>(
    key,
    defaultValue,
    {
      getItem(storedKey, initialValue) {
        const stored = urlStorage.peekRawParam(storedKey);
        return values.find((value) => value === stored) ?? initialValue;
      },
      setItem(storedKey, value) {
        if (value === defaultValue) urlStorage.remove(storedKey);
        else urlStorage.setItem(storedKey, value);
      },
      removeItem: urlStorage.remove,
    },
    { getOnInit: true },
  );

export const atomLuminanceCurve = atomWithOptionalParam<LuminanceCurve>(
  "curve",
  defaultLevelModel.luminanceCurve,
  ["eased", "log"],
);

export const atomStableQuantity = atomWithOptionalParam<StableQuantity>(
  "stable",
  defaultLevelModel.stableQuantity,
  ["Y", "L"],
);

/** What a level means; pass it whole to anything that needs lightness. */
export const atomLevelModel = atom<LevelModel>((get) => ({
  luminanceCurve: get(atomLuminanceCurve),
  stableQuantity: get(atomStableQuantity),
}));

export const atomUserData = atomWithStorage<ScaleData[]>(
  "s",
  defaultScales,
  {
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
  },
  { getOnInit: true },
);

export interface Swatch {
  level: number;
  /** The colour as shipped in `css`: clamped into the Display P3 gamut. */
  oklch: culori.Oklch;
  /** Same lightness and hue, chroma reduced to fit sRGB. Source of `hex`. */
  srgb: culori.Oklch;
  /** True when sRGB (and so `hex`) cannot show the P3 colour in `css`. */
  outsideSRGB: boolean;
  /** Chroma the curve asked for, before any gamut clamping. */
  requestedChroma: number;
  /** WCAG luminance (Y) of `hex`, the colour as shipped. */
  luminance: number;
  hex: string;
  css: string;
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
  peakSwatch?: Swatch;
}

const computeSwatch = (
  level: number,
  t: number,
  hue: number,
  chroma: ScaleData["chroma"],
  model: LevelModel,
): Swatch => {
  // With stable Y, the lightness that gives this hue and chroma the level's
  // luminance, measured on the sRGB colour as shipped in `hex`, after
  // clamping. With stable L, the gray's lightness.
  const l = lightnessAtLevel(chroma, level, hue, model);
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
  const hex = culori.formatHex(srgb);
  return {
    level,
    oklch,
    srgb,
    outsideSRGB: !isInGamut(oklch, "rgb"),
    requestedChroma,
    luminance: culori.wcagLuminance(hex),
    hex,
    css: culori.formatCss(oklch),
  };
};

/** A scale with its swatches at `levels`. */
export const computeScale = (
  { name, hue, chroma }: ScaleData,
  levels: number[],
  model: LevelModel,
): ScaleDataWithComputedData => {
  const swatches = levels.map((level) =>
    computeSwatch(level, levelPosition(level), hue, chroma, model),
  );
  return {
    name,
    hue,
    chroma,
    swatches,
    peakSwatch: maxBy(swatches, "oklch.c"),
  };
};

/**
 * Solving each swatch's lightness is the costly part of computing colours, and
 * an edit replaces one scale and keeps the others as the same objects, so
 * scales already computed at these levels are reused.
 */
const computed = new WeakMap<
  ScaleData,
  { levels: number[]; model: LevelModel; result: ScaleDataWithComputedData }
>();

const computeScaleCached = (
  scale: ScaleData,
  levels: number[],
  model: LevelModel,
) => {
  const hit = computed.get(scale);
  if (hit && hit.levels === levels && hit.model === model) return hit.result;
  const result = computeScale(scale, levels, model);
  computed.set(scale, { levels, model, result });
  return result;
};

export const allColors = atom<ScaleDataWithComputedData[]>((get) => {
  const levels = get(atomLevels);
  const model = get(atomLevelModel);
  return get(atomUserData).map((scale) =>
    computeScaleCached(scale, levels, model),
  );
});

/* - - - - */

export const atomSVGAllScales = atom<string>((get) => {
  const scales = get(allColors);
  const levelScale = get(atomLevelScale);
  return `<svg>${scales
    .map((scale, i) => {
      const groupY = i * 120;
      const rects = scale.swatches.map((swatch, j) => {
        const x = j * 100;
        const y = 0;
        return `\n    <rect id="level ${formatLevel(swatch.level, levelScale)}" width="100" height="100" x="${x}" y="${y}" fill="${swatch.hex}" />`;
      });
      return `\n  <g id="${scale.name}" y="${groupY}">${rects.join("")}\n  </g>`;
    })
    .join("")}\n</svg>`;
});

export const atomTailwindConfig = atom<string>((get) => {
  const scales = get(allColors);
  const levelScale = get(atomLevelScale);
  return JSON.stringify(
    mapValues(keyBy(scales, "name"), (scale) =>
      zipObject(
        scale.swatches.map((swatch) => formatLevel(swatch.level, levelScale)),
        scale.swatches.map((swatch) => swatch.hex),
      ),
    ),
    null,
    2,
  );
});

export const atomJSONDesignTokens = atom<string>((get) => {
  const scales = get(allColors);
  const levelScale = get(atomLevelScale);
  return JSON.stringify(
    mapValues(keyBy(scales, "name"), (scale) =>
      zipObject(
        scale.swatches.map((swatch) => formatLevel(swatch.level, levelScale)),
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
  const levelScale = get(atomLevelScale);
  return scales
    .flatMap((scale) =>
      scale.swatches.map(
        (
          swatch, // A "." is not allowed in a custom property name.
        ) =>
          `--color-${scale.name}-${formatLevel(swatch.level, levelScale)}: ${swatch.css};`,
      ),
    )
    .join("\n");
});

//

export const exportScalesAsSVG = (
  scales: ScaleDataWithComputedData[],
  levelScale: LevelScale,
) => {
  return `<svg>${scales
    .map((scale, i) => {
      const groupY = i * 120;
      const rects = scale.swatches.map((swatch, j) => {
        const x = j * 100;
        const y = 0;
        return `<rect id="level ${formatLevel(swatch.level, levelScale)}" width="100" height="100" x="${x}" y="${y}" fill="${swatch.hex}" />`;
      });
      return `<g id="Scale with Hue ${scale.hue}" y="${groupY}">${rects.join("")}</g>`;
    })
    .join("\n")}</svg>`;
};
