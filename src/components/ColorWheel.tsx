import clsx from "clsx";
import { clamp, round } from "lodash";
import {
  KeyboardEvent,
  PointerEvent,
  useDeferredValue,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  gamutShare,
  lightnessAtLevel,
  peakColor,
  swatchGamutShare,
} from "@/atoms/chromaCurve";
import { useLevelModel } from "@/atoms/useLevelModel";
import { ScaleData, ScaleDataWithComputedData } from "@/atoms/userdata";
import { Harmony, harmonyHues, ON_GUIDE } from "@/features/harmonies";
import {
  hueConicGradient,
  hueDistance,
  maxChroma,
  normalizeHue,
} from "@/utils/color";

const SIZE = 400;
const O = SIZE / 2;
/** Radius of the plot: full P3 saturation, just inside the hue ring. */
const R = 178;
/** Degrees within which a dragged hue snaps onto a harmony guide. */
const SNAP = 4;
/** SVG units the pointer must travel before a press counts as a drag. */
const DRAG_START = 3;

/** SVG point at hue `h` (0 at the top, clockwise) and radius `r`. */
const polar = (h: number, r: number): [number, number] => {
  const a = ((h - 90) * Math.PI) / 180;
  return [O + r * Math.cos(a), O + r * Math.sin(a)];
};

/**
 * Degrees between the hues where the outline finds lightness exactly; it
 * interpolates in between. Keeps the line within half a unit of exact.
 */
const OUTLINE_LIGHTNESS_STEP = 5;

/**
 * Where sRGB ends, as a share of P3, around the wheel, at the lightness
 * `lightnessAtHue` gives each hue. Sampled every degree: sRGB and P3 share
 * their blue primary, so near blue the line jumps from 0.84 to 1 within 1°.
 */
const srgbOutline = (lightnessAtHue: (hue: number) => number) => {
  const knownLightness = Array.from(
    { length: 360 / OUTLINE_LIGHTNESS_STEP + 1 },
    (_, i) => lightnessAtHue((i * OUTLINE_LIGHTNESS_STEP) % 360),
  );
  return (
    Array.from({ length: 360 }, (_, hue) => {
      const knot = Math.floor(hue / OUTLINE_LIGHTNESS_STEP);
      const fraction = hue / OUTLINE_LIGHTNESS_STEP - knot;
      const l =
        knownLightness[knot] * (1 - fraction) +
        knownLightness[knot + 1] * fraction;
      const p3 = maxChroma(l, hue, "p3");
      const share = p3 > 1e-4 ? maxChroma(l, hue, "rgb") / p3 : 1;
      const [x, y] = polar(hue, share * R);
      return `${hue === 0 ? "M" : "L"}${round(x, 1)},${round(y, 1)}`;
    }).join("") + "Z"
  );
};

/**
 * The scales on a hue × saturation disc. Saturation is relative to the
 * gamut: the edge is the most P3 allows at that hue and lightness, so the
 * gamut is a circle. A scale is a spoke whose outer end, the handle, is the
 * curve's peak (the chart's peak handle seen from above): its colour, at a
 * distance of its gamut share; the selected scale also shows each swatch at its own
 * saturation along the spoke. Dragging a
 * handle sets hue (angle) and gamut share (distance); with a harmony on,
 * hues snap onto the guides anchored at the selected scale.
 */
export function ColorWheel({
  scales,
  selected,
  onSelect,
  onChange,
  harmony,
  followers,
}: {
  scales: ScaleDataWithComputedData[];
  selected: number;
  onSelect: (index: number) => void;
  onChange: (index: number, hue: number, share: number) => void;
  harmony: Harmony;
  /** Scales locked onto the guides, which turn with the selected one. */
  followers: number[];
}) {
  const levelModel = useLevelModel();
  const svgRef = useRef<SVGSVGElement>(null);
  const [dragging, setDragging] = useState<number>();
  const drag = useRef<{
    index: number;
    x: number;
    y: number;
    moved: boolean;
  }>();
  const endDrag = () => {
    drag.current = undefined;
    setDragging(undefined);
  };

  const selectedScale = scales[selected];
  // Keyed on the settings' values, not the object, so redrawing other scales
  // doesn't recompute it; deferred so dragging the selected handle stays smooth.
  const outlineChromaKey = useDeferredValue(
    selectedScale ? JSON.stringify(selectedScale.chroma) : "",
  );
  const { stableQuantity, luminanceCurve } = levelModel;
  const srgbPath = useMemo(() => {
    if (!outlineChromaKey) return srgbOutline(() => 0.5);
    const chroma: ScaleData["chroma"] = JSON.parse(outlineChromaKey);
    const model = { stableQuantity, luminanceCurve };
    // Where the selected scale's peak would sit if turned to each hue.
    return srgbOutline((hue) =>
      lightnessAtLevel(chroma, chroma.peak * 100, hue, model),
    );
  }, [outlineChromaKey, stableQuantity, luminanceCurve]);

  const anchor = selectedScale?.hue ?? 0;
  const guides = harmony.offsets.length > 1 ? harmonyHues(harmony, anchor) : [];

  const snap = (index: number, hue: number) => {
    if (index === selected) return hue;
    const near = guides.find((g) => hueDistance(g, hue) <= SNAP);
    return near === undefined ? hue : round(near);
  };

  const pointAt = (evt: PointerEvent<SVGElement>) => {
    const ctm = svgRef.current?.getScreenCTM();
    if (!ctm) return;
    return new DOMPoint(evt.clientX, evt.clientY).matrixTransform(
      ctm.inverse(),
    );
  };

  const onKeyDown = (index: number) => (evt: KeyboardEvent<SVGElement>) => {
    const { hue, chroma } = scales[index];
    const share = gamutShare(chroma, hue, levelModel);
    const big = evt.shiftKey;
    const next = {
      ArrowLeft: [hue - (big ? 10 : 1), share],
      ArrowRight: [hue + (big ? 10 : 1), share],
      ArrowDown: [hue, share - (big ? 0.1 : 0.01)],
      ArrowUp: [hue, share + (big ? 0.1 : 0.01)],
    }[evt.key];
    if (!next) return;
    evt.preventDefault();
    onChange(index, normalizeHue(next[0]), clamp(round(next[1], 2), 0, 1));
  };

  // The selected scale draws last, on top.
  const order = scales
    .map((_, i) => i)
    .sort((a, b) => Number(a === selected) - Number(b === selected));

  return (
    <figure className="relative mx-auto aspect-square w-full select-none">
      <div
        className="absolute inset-0 rounded-full"
        style={{
          background: hueConicGradient,
          mask: "radial-gradient(closest-side, transparent 92.5%, #000 93%)",
          WebkitMask:
            "radial-gradient(closest-side, transparent 92.5%, #000 93%)",
        }}
        aria-hidden
      />
      <svg
        ref={svgRef}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="absolute inset-0 size-full touch-none overflow-visible"
        role="group"
        aria-label="Hue wheel"
      >
        {/* the P3 boundary, and where sRGB ends for the selected scale's peak at each hue */}
        <circle
          cx={O}
          cy={O}
          r={R}
          fill="none"
          className="stroke-neutral-100"
          strokeWidth="0.75"
        >
          <title>P3</title>
        </circle>
        <path
          d={srgbPath}
          fill="none"
          className="stroke-neutral-100"
          strokeWidth="0.75"
          strokeDasharray="3 3"
        >
          <title>sRGB</title>
        </path>

        {/* harmony guides */}
        {guides.length > 2 && (
          <polygon
            points={guides.map((g) => polar(g, R).join(",")).join(" ")}
            fill="none"
            className="stroke-blue-300"
            strokeWidth="0.75"
            strokeDasharray="4 3"
          />
        )}
        {guides.map((g, i) => {
          const taken = followers.some(
            (j) => hueDistance(scales[j].hue, g) < ON_GUIDE,
          );
          const [x, y] = polar(g, R);
          const [x2, y2] = polar(g, R + 10);
          return (
            <g key={i}>
              <line
                x1={O}
                y1={O}
                x2={x}
                y2={y}
                className="stroke-blue-300"
                strokeWidth="0.75"
                strokeDasharray="4 3"
              />
              <line
                x1={x}
                y1={y}
                x2={x2}
                y2={y2}
                className={clsx(
                  "transition",
                  taken || i === 0
                    ? "stroke-neutral-950"
                    : "stroke-neutral-300",
                )}
                strokeWidth={taken || i === 0 ? 4 : 1.5}
                strokeLinecap="round"
              />
            </g>
          );
        })}

        {/* scales */}
        {order.map((index) => {
          const scale = scales[index];
          const isSelected = index === selected;
          const share = gamutShare(scale.chroma, scale.hue, levelModel);
          const [hx, hy] = polar(scale.hue, share * R);
          return (
            <g key={index}>
              <line
                x1={O}
                y1={O}
                x2={hx}
                y2={hy}
                className={
                  isSelected ? "stroke-neutral-900" : "stroke-neutral-100"
                }
                strokeWidth={isSelected ? 1.25 : 0.75}
              />
              {isSelected &&
                scale.swatches.map((s) => {
                  const [x, y] = polar(scale.hue, swatchGamutShare(s) * R);
                  return (
                    <circle
                      key={s.level}
                      cx={x}
                      cy={y}
                      r={4}
                      fill={s.css}
                      className="stroke-white"
                      strokeWidth="1"
                    />
                  );
                })}
              <g
                role="slider"
                tabIndex={0}
                aria-label={`${scale.name}: left/right for hue, up/down for saturation`}
                aria-valuemin={0}
                aria-valuemax={360}
                aria-valuenow={scale.hue}
                aria-valuetext={`hue ${scale.hue}, saturation ${Math.round(share * 100)}%`}
                className={clsx(
                  "outline-hidden [&:focus-visible>.handle-ring]:stroke-blue-500",
                  dragging === index ? "cursor-grabbing" : "cursor-grab",
                )}
                onKeyDown={(evt) => {
                  if (evt.key === "Enter" || evt.key === " ") {
                    evt.preventDefault();
                    onSelect(index);
                  } else onKeyDown(index)(evt);
                }}
                onPointerDown={(evt) => {
                  const pt = pointAt(evt);
                  if (!pt) return;
                  evt.currentTarget.setPointerCapture(evt.pointerId);
                  drag.current = { index, x: pt.x, y: pt.y, moved: false };
                  setDragging(index);
                }}
                onPointerMove={(evt) => {
                  const d = drag.current;
                  const pt = pointAt(evt);
                  if (d?.index !== index || !pt) return;
                  // A click with a little jitter still only selects.
                  if (
                    !d.moved &&
                    Math.hypot(pt.x - d.x, pt.y - d.y) < DRAG_START
                  )
                    return;
                  d.moved = true;
                  const deg = (Math.atan2(pt.y - O, pt.x - O) * 180) / Math.PI;
                  const hue = normalizeHue(Math.round(deg + 90));
                  const r = Math.hypot(pt.x - O, pt.y - O);
                  onChange(
                    index,
                    snap(index, hue),
                    clamp(round(r / R, 2), 0, 1),
                  );
                }}
                onPointerUp={() => {
                  if (drag.current?.index === index && !drag.current.moved)
                    onSelect(index);
                  endDrag();
                }}
                onPointerCancel={endDrag}
                onLostPointerCapture={endDrag}
              >
                <title>{`${scale.name} ${scale.hue}° ${Math.round(share * 100)}%`}</title>
                <circle
                  className={clsx(
                    "handle-ring",
                    isSelected
                      ? "stroke-neutral-950"
                      : dragging === index
                        ? "stroke-neutral-500"
                        : "stroke-transparent",
                  )}
                  cx={hx}
                  cy={hy}
                  r={isSelected ? 17 : 14}
                  fill="transparent"
                  strokeWidth="2"
                />
                <circle
                  cx={hx}
                  cy={hy}
                  r={isSelected ? 13 : 11}
                  fill={peakColor(scale.chroma, scale.hue, levelModel)}
                  className="stroke-white drop-shadow-sm"
                  strokeWidth="2"
                />
              </g>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
