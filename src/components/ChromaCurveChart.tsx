"use client";

import {
  chromaAt,
  ScaleData,
  ScaleDataWithComputedData,
} from "@/atoms/userdata";
import { maxChroma } from "@/utils/gamut";
import { clamp, round } from "lodash";
import {
  KeyboardEvent,
  PointerEvent,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";

/** bellShapeCurve's peak height is multiplier / sqrt(2π). */
const PEAK_FACTOR = 1 / Math.sqrt(2 * Math.PI);
const MULTIPLIER_MAX = 2;

const W = 440;
const H = 220;
const M = { top: 10, right: 10, bottom: 26, left: 34 };
const PLOT_W = W - M.left - M.right;
const PLOT_H = H - M.top - M.bottom;

const COLOR = {
  curve: "#18181b", // zinc-900
  p3: "#e11d48", // rose-600
  srgb: "#d97706", // amber-600
  grid: "#e4e4e7", // zinc-200
  axis: "#71717a", // zinc-500
};

const toPath = (points: [number, number][]) =>
  points
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${round(x, 2)},${round(y, 2)}`)
    .join("");

interface Props {
  scale: ScaleDataWithComputedData;
  levels: number[];
  setChroma: (chroma: ScaleData["chroma"]) => void;
}

/**
 * The chroma curve of one scale, drawn against the sRGB and Display P3 gamut
 * limits at each level's lightness. The peak handle can be dragged:
 * horizontally to move the peak, vertically to change the multiplier.
 */
export function ChromaCurveChart({ scale, levels, setChroma }: Props) {
  const { hue, chroma, swatches } = scale;
  const count = levels.length;
  const uid = useId();
  const svgRef = useRef<SVGSVGElement>(null);
  const [dragging, setDragging] = useState(false);

  // x: curve position t (level i sits at t = i / count), one column per level.
  const tMin = -0.5 / count;
  const tMax = (count - 0.5) / count;
  const x = (t: number) => M.left + ((t - tMin) / (tMax - tMin)) * PLOT_W;
  const tFromX = (px: number) =>
    tMin + ((px - M.left) / PLOT_W) * (tMax - tMin);

  // y: chroma. The scale grows to fit tall curves, but is frozen while
  // dragging so the handle doesn't run away from the pointer.
  const peakChroma = chroma.multiplier * PEAK_FACTOR;
  const fittedMax = Math.max(0.4, Math.ceil((peakChroma * 1.05) / 0.1) * 0.1);
  const frozenMax = useRef(fittedMax);
  if (!dragging) frozenMax.current = fittedMax;
  const cMax = frozenMax.current;
  const y = (c: number) => M.top + (1 - c / cMax) * PLOT_H;
  const cFromY = (py: number) => (1 - (py - M.top) / PLOT_H) * cMax;

  // Gamut limits, sampled between levels with lightness interpolated.
  const limits = useMemo(() => {
    const steps = count * 8;
    const p3: [number, number][] = [];
    const srgb: [number, number][] = [];
    for (let s = 0; s <= steps; s++) {
      const u = -0.5 + (s / steps) * count; // fractional level index
      const i = clamp(Math.floor(u), 0, count - 1);
      const j = clamp(i + 1, 0, count - 1);
      const f = clamp(u - i, 0, 1);
      const level = levels[i] + (levels[j] - levels[i]) * f;
      const l = (100 - level) / 100;
      const t = u / count;
      p3.push([t, maxChroma(l, hue, "p3")]);
      srgb.push([t, maxChroma(l, hue, "rgb")]);
    }
    return { p3, srgb };
  }, [count, levels, hue]);

  const curve = useMemo(() => {
    const steps = 120;
    return Array.from({ length: steps + 1 }, (_, s) => {
      const t = tMin + (s / steps) * (tMax - tMin);
      return [t, chromaAt(chroma, t)] as [number, number];
    });
  }, [chroma, tMin, tMax]);

  const plot = (pts: [number, number][]) =>
    pts.map(([t, c]) => [x(t), y(c)] as [number, number]);
  const p3Path = toPath(plot(limits.p3));
  const srgbPath = toPath(plot(limits.srgb));
  const curvePath = toPath(plot(curve));
  const top = `L${x(tMax)},${M.top}L${x(tMin)},${M.top}Z`;

  const clippedP3 = swatches.filter(
    (s) => s.requestedChroma - s.oklch.c > 1e-4,
  ).length;
  const clippedSRGB = swatches.filter(
    (s) => s.requestedChroma - s.srgb.c > 1e-4,
  ).length;

  const yTicks = Array.from(
    { length: Math.round(cMax / 0.1) + 1 },
    (_, i) => i * 0.1,
  );

  const handleX = x(clamp(chroma.peak, tMin, tMax));
  const handleY = y(Math.min(peakChroma, cMax));

  const updateFromPointer = (evt: PointerEvent<SVGElement>) => {
    const svg = svgRef.current;
    const ctm = svg?.getScreenCTM();
    if (!svg || !ctm) return;
    const pt = new DOMPoint(evt.clientX, evt.clientY).matrixTransform(
      ctm.inverse(),
    );
    setChroma({
      ...chroma,
      peak: round(clamp(tFromX(pt.x), 0, 1), 2),
      multiplier: round(
        clamp(cFromY(pt.y) / PEAK_FACTOR, 0, MULTIPLIER_MAX),
        2,
      ),
    });
  };

  const onKeyDown = (evt: KeyboardEvent<SVGElement>) => {
    const step = evt.shiftKey ? 0.1 : 0.01;
    const delta: Partial<Record<string, [number, number]>> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowDown: [0, -step],
      ArrowUp: [0, step],
    };
    const d = delta[evt.key];
    if (!d) return;
    evt.preventDefault();
    setChroma({
      ...chroma,
      peak: round(clamp(chroma.peak + d[0], 0, 1), 2),
      multiplier: round(clamp(chroma.multiplier + d[1], 0, MULTIPLIER_MAX), 2),
    });
  };

  return (
    <figure className="space-y-2">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-none select-none"
        role="img"
        aria-label={`Chroma curve for ${scale.name} against the sRGB and Display P3 gamut limits`}
      >
        <defs>
          <clipPath id={`${uid}-plot`}>
            <rect x={M.left} y={M.top} width={PLOT_W} height={PLOT_H} />
          </clipPath>
          <pattern
            id={`${uid}-hatch`}
            width="6"
            height="6"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="6" height="6" fill="#fff1f2" />
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="6"
              stroke="#fecdd3"
              strokeWidth="2"
            />
          </pattern>
        </defs>

        {/* grid + y axis */}
        {yTicks.map((c) => (
          <g key={c}>
            <line
              x1={M.left}
              x2={W - M.right}
              y1={y(c)}
              y2={y(c)}
              stroke={COLOR.grid}
            />
            <text
              x={M.left - 6}
              y={y(c)}
              textAnchor="end"
              dominantBaseline="middle"
              fontSize="10"
              fill={COLOR.axis}
              className="font-mono"
            >
              {c.toFixed(1)}
            </text>
          </g>
        ))}

        <g clipPath={`url(#${uid}-plot)`}>
          {/* regions: outside P3 (hatched), P3-only (tinted) */}
          <path d={p3Path + top} fill={`url(#${uid}-hatch)`} />
          <path
            d={
              srgbPath +
              toPath(plot([...limits.p3].reverse())).replace("M", "L") +
              "Z"
            }
            fill="#fffbeb"
          />

          {/* gamut limits */}
          <path
            d={srgbPath}
            fill="none"
            stroke={COLOR.srgb}
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />
          <path d={p3Path} fill="none" stroke={COLOR.p3} strokeWidth="1.5" />

          {/* the requested curve */}
          <path
            d={curvePath}
            fill="none"
            stroke={COLOR.curve}
            strokeWidth="2"
          />

          {/* per-level output: where the curve was clamped, a stem shows by how much */}
          {swatches.map((s, i) => {
            const cx = x(i / count);
            const clamped = s.requestedChroma - s.oklch.c > 1e-4;
            return (
              <g key={s.level}>
                {clamped && (
                  <>
                    <line
                      x1={cx}
                      x2={cx}
                      y1={y(Math.min(s.requestedChroma, cMax))}
                      y2={y(s.oklch.c)}
                      stroke={COLOR.p3}
                      strokeDasharray="2 2"
                    />
                    <circle
                      cx={cx}
                      cy={y(s.requestedChroma)}
                      r="2.5"
                      fill="white"
                      stroke={COLOR.curve}
                    />
                  </>
                )}
                <circle
                  cx={cx}
                  cy={y(s.oklch.c)}
                  r="5"
                  fill={s.css}
                  stroke={clamped ? COLOR.p3 : COLOR.curve}
                  strokeWidth="1.5"
                >
                  <title>
                    {`lv.${s.level}: C ${round(s.oklch.c, 3)} (P3), ${round(s.srgb.c, 3)} (sRGB)` +
                      (clamped
                        ? `, requested ${round(s.requestedChroma, 3)}`
                        : "")}
                  </title>
                </circle>
              </g>
            );
          })}
        </g>

        {/* x axis: level labels */}
        {levels.map((level, i) => (
          <text
            key={i}
            x={x(i / count)}
            y={H - M.bottom + 14}
            textAnchor="middle"
            fontSize="10"
            fill={COLOR.axis}
            className="font-mono"
          >
            {level}
          </text>
        ))}
        <line
          x1={M.left}
          x2={W - M.right}
          y1={y(0)}
          y2={y(0)}
          stroke={COLOR.axis}
        />

        {/* peak handle */}
        <line
          x1={handleX}
          x2={handleX}
          y1={handleY}
          y2={y(0)}
          stroke={COLOR.curve}
          strokeOpacity="0.3"
          strokeDasharray="3 3"
        />
        <g
          role="slider"
          tabIndex={0}
          aria-label="Chroma peak: arrow keys move left/right (peak) and up/down (multiplier)"
          aria-valuemin={0}
          aria-valuemax={1}
          aria-valuenow={chroma.peak}
          aria-valuetext={`peak ${chroma.peak}, multiplier ${chroma.multiplier}`}
          className="cursor-grab outline-none active:cursor-grabbing focus-visible:[&>circle:last-child]:stroke-blue-500"
          onKeyDown={onKeyDown}
          onPointerDown={(evt) => {
            evt.currentTarget.setPointerCapture(evt.pointerId);
            setDragging(true);
          }}
          onPointerMove={(evt) => {
            if (evt.currentTarget.hasPointerCapture(evt.pointerId))
              updateFromPointer(evt);
          }}
          onPointerUp={(evt) => {
            evt.currentTarget.releasePointerCapture(evt.pointerId);
            setDragging(false);
          }}
          onPointerCancel={() => setDragging(false)}
        >
          <circle cx={handleX} cy={handleY} r="14" fill="transparent" />
          <circle
            cx={handleX}
            cy={handleY}
            r="6"
            fill="white"
            stroke={COLOR.curve}
            strokeWidth="2"
          />
        </g>
      </svg>

      <figcaption className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-600">
        <LegendLine color={COLOR.curve} width={2} label="Requested" />
        <LegendLine color={COLOR.p3} label="P3 limit (CSS)" />
        <LegendLine color={COLOR.srgb} dashed label="sRGB limit (HEX)" />
        <span className="ml-auto font-mono">
          {clippedP3 === 0 && clippedSRGB === 0
            ? "all in gamut"
            : `clamped: ${clippedP3} P3 · ${clippedSRGB} sRGB`}
        </span>
      </figcaption>
    </figure>
  );
}

const LegendLine = ({
  color,
  label,
  dashed,
  width = 1.5,
}: {
  color: string;
  label: string;
  dashed?: boolean;
  width?: number;
}) => (
  <span className="inline-flex items-center gap-1.5">
    <svg width="18" height="6" aria-hidden>
      <line
        x1="0"
        x2="18"
        y1="3"
        y2="3"
        stroke={color}
        strokeWidth={width}
        strokeDasharray={dashed ? "4 3" : undefined}
      />
    </svg>
    {label}
  </span>
);
