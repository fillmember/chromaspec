"use client";

import { ScaleDataWithComputedData, Swatch } from "@/atoms/userdata";
import { cuspChroma } from "@/utils/gamut";
import {
  Harmony,
  harmonyHues,
  hueDistance,
  normalizeHue,
} from "@/utils/harmonies";
import { hueConicGradient } from "@/utils/hueColor";
import clsx from "clsx";
import { round } from "lodash";
import { KeyboardEvent, PointerEvent, useMemo, useRef, useState } from "react";

const SIZE = 400;
const O = SIZE / 2;
/** Radius of the plot inside the hue ring. */
const R = 172;
/** Chroma at the plot's edge; P3 tops out just under 0.37. */
const C_MAX = 0.37;
const C_TICKS = [0.1, 0.2, 0.3];
/** Degrees within which a dragged hue snaps onto a harmony guide. */
const SNAP = 4;

/** SVG point at hue `h` (0 at the top, clockwise) and radius `r`. */
const polar = (h: number, r: number): [number, number] => {
  const a = ((h - 90) * Math.PI) / 180;
  return [O + r * Math.cos(a), O + r * Math.sin(a)];
};
const radiusOf = (c: number) => (Math.min(c, C_MAX) / C_MAX) * R;

/** The gamut's outline seen from above: its widest chroma at each hue. */
const gamutOutline = (() => {
  let cache: { p3: string; srgb: string } | undefined;
  return () => {
    if (cache) return cache;
    const path = (gamut: "p3" | "rgb") =>
      Array.from({ length: 120 }, (_, i) => {
        const h = i * 3;
        const [x, y] = polar(h, radiusOf(cuspChroma(h, gamut)));
        return `${i === 0 ? "M" : "L"}${round(x, 1)},${round(y, 1)}`;
      }).join("") + "Z";
    cache = { p3: path("p3"), srgb: path("rgb") };
    return cache;
  };
})();

const peakSwatch = (swatches: Swatch[]) =>
  swatches.reduce<Swatch | undefined>(
    (best, s) => (!best || s.oklch.c > best.oklch.c ? s : best),
    undefined,
  );

/**
 * Every scale on an OKLCH hue/chroma plane seen from above: each swatch sits
 * at its hue and chroma, so a scale is a spoke and its peak is the handle.
 * Dragging a handle changes its hue; with a harmony on, hues snap onto the
 * guides anchored at the selected scale.
 */
export function ColorWheel({
  scales,
  selected,
  onSelect,
  setHue,
  harmony,
}: {
  scales: ScaleDataWithComputedData[];
  selected: number;
  onSelect: (index: number) => void;
  setHue: (index: number, hue: number) => void;
  harmony: Harmony;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [dragging, setDragging] = useState<number>();
  const drag = useRef<{ index: number; moved: boolean }>();
  const endDrag = () => {
    drag.current = undefined;
    setDragging(undefined);
  };
  const outline = useMemo(gamutOutline, []);

  const anchor = scales[selected]?.hue ?? 0;
  const guides = harmony.offsets.length > 1 ? harmonyHues(harmony, anchor) : [];

  const snap = (index: number, hue: number) => {
    if (index === selected) return hue;
    const near = guides.find((g) => hueDistance(g, hue) <= SNAP);
    return near === undefined ? hue : round(near);
  };

  const hueAt = (evt: PointerEvent<SVGElement>) => {
    const ctm = svgRef.current?.getScreenCTM();
    if (!ctm) return;
    const pt = new DOMPoint(evt.clientX, evt.clientY).matrixTransform(
      ctm.inverse(),
    );
    const deg = (Math.atan2(pt.y - O, pt.x - O) * 180) / Math.PI;
    return normalizeHue(Math.round(deg + 90));
  };

  const onKeyDown = (index: number) => (evt: KeyboardEvent<SVGElement>) => {
    const step = evt.shiftKey ? 10 : 1;
    const delta = {
      ArrowLeft: -step,
      ArrowDown: -step,
      ArrowRight: step,
      ArrowUp: step,
    }[evt.key];
    if (delta === undefined) return;
    evt.preventDefault();
    setHue(index, normalizeHue(scales[index].hue + delta));
  };

  // The selected scale draws last, on top.
  const order = scales
    .map((_, i) => i)
    .sort((a, b) => Number(a === selected) - Number(b === selected));

  return (
    <figure className="relative mx-auto aspect-square w-full max-w-[36rem] select-none">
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
        {/* chroma grid */}
        {C_TICKS.map((c) => (
          <g key={c}>
            <circle
              cx={O}
              cy={O}
              r={radiusOf(c)}
              fill="none"
              className="stroke-zinc-200"
              strokeWidth="0.75"
            />
            <text
              x={O + 3}
              y={O - radiusOf(c) - 3}
              fontSize="8"
              className="fill-zinc-400 font-mono"
            >
              C {c.toFixed(1)}
            </text>
          </g>
        ))}

        {/* gamut outlines */}
        <path
          d={outline.p3}
          className="fill-zinc-50 stroke-zinc-300"
          strokeWidth="0.75"
          fillOpacity="0.6"
        >
          <title>P3</title>
        </path>
        <path
          d={outline.srgb}
          fill="none"
          className="stroke-zinc-300"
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
            className="stroke-zinc-400"
            strokeWidth="0.75"
            strokeDasharray="4 3"
          />
        )}
        {guides.map((g, i) => {
          const taken = scales.some(
            (s, j) => j !== selected && hueDistance(s.hue, g) < 0.5,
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
                className="stroke-zinc-400"
                strokeWidth="0.75"
                strokeDasharray="4 3"
              />
              <line
                x1={x}
                y1={y}
                x2={x2}
                y2={y2}
                className={
                  taken || i === 0 ? "stroke-zinc-900" : "stroke-zinc-400"
                }
                strokeWidth={taken || i === 0 ? 3 : 1.5}
                strokeLinecap="round"
              />
            </g>
          );
        })}

        {/* scales */}
        {order.map((index) => {
          const scale = scales[index];
          const peak = peakSwatch(scale.swatches);
          const isSelected = index === selected;
          const [hx, hy] = polar(scale.hue, radiusOf(peak?.oklch.c ?? 0));
          return (
            <g key={index}>
              <line
                x1={O}
                y1={O}
                x2={hx}
                y2={hy}
                className={isSelected ? "stroke-zinc-800" : "stroke-zinc-300"}
                strokeWidth={isSelected ? 1.25 : 0.75}
              />
              {scale.swatches.map((s) => {
                const [x, y] = polar(scale.hue, radiusOf(s.oklch.c));
                return (
                  <circle
                    key={s.level}
                    cx={x}
                    cy={y}
                    r={isSelected ? 4 : 2.5}
                    fill={s.css}
                    className="stroke-white"
                    strokeWidth="1"
                  />
                );
              })}
              <g
                role="slider"
                tabIndex={0}
                aria-label={`${scale.name} hue`}
                aria-valuemin={0}
                aria-valuemax={360}
                aria-valuenow={scale.hue}
                className={clsx(
                  "outline-none [&:focus-visible>.handle-ring]:stroke-blue-500",
                  dragging === index ? "cursor-grabbing" : "cursor-grab",
                )}
                onKeyDown={(evt) => {
                  if (evt.key === "Enter" || evt.key === " ") {
                    evt.preventDefault();
                    onSelect(index);
                  } else onKeyDown(index)(evt);
                }}
                onPointerDown={(evt) => {
                  evt.currentTarget.setPointerCapture(evt.pointerId);
                  drag.current = { index, moved: false };
                  setDragging(index);
                }}
                onPointerMove={(evt) => {
                  if (drag.current?.index !== index) return;
                  const hue = hueAt(evt);
                  if (hue === undefined) return;
                  // A click with a little jitter still only selects.
                  if (!drag.current.moved && hueDistance(hue, scale.hue) < 2)
                    return;
                  drag.current.moved = true;
                  setHue(index, snap(index, hue));
                }}
                onPointerUp={() => {
                  if (drag.current?.index === index && !drag.current.moved)
                    onSelect(index);
                  endDrag();
                }}
                onPointerCancel={endDrag}
                onLostPointerCapture={endDrag}
              >
                <title>{`${scale.name} ${scale.hue}°`}</title>
                <circle
                  className={clsx(
                    "handle-ring",
                    isSelected
                      ? "stroke-zinc-900"
                      : dragging === index
                        ? "stroke-zinc-400"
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
                  fill={peak?.css ?? "white"}
                  className="stroke-white drop-shadow"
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
