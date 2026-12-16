"use client";

import {
  chromaAt,
  chromaUnitAt,
  lightnessAtPosition,
  multiplierMax,
  ScaleData,
  ScaleDataWithComputedData,
} from "@/atoms/userdata";
import { maxChroma } from "@/utils/gamut";
import clsx from "clsx";
import { clamp, round } from "lodash";
import {
  KeyboardEvent,
  PointerEvent,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";

const W = 440;
const H = 220;
const M = { top: 10, right: 10, bottom: 26, left: 34 };
const PLOT_W = W - M.left - M.right;
const PLOT_H = H - M.top - M.bottom;

const COLORS = {
  curve: { stroke: "stroke-zinc-900", fill: "fill-zinc-900" },
  p3: { stroke: "stroke-rose-600", fill: "fill-rose-600" },
  srgb: { stroke: "stroke-amber-600", fill: "fill-amber-600" },
  grid: { stroke: "stroke-zinc-200", fill: "fill-zinc-200" },
  axis: { stroke: "stroke-zinc-500", fill: "fill-zinc-500" },
  hatch: { stroke: "stroke-rose-200", fill: "fill-rose-50" },
  p3Only: { fill: "fill-amber-50" },
  marker: { fill: "fill-white" },
};

/** Curvature (0–1) for a bell-curve variance; inverse of chromaAt's mapping. */
const steepnessOf = (variance: number) =>
  Math.log(variance / 0.001) / Math.log(1000);

/**
 * The Curvature that makes the curve pass through chroma `c` at position
 * `grab.t`, where `unit` is chromaUnitAt there. Solves
 * c = multiplier * unit * exp(-(t - peak)^2 / (2 * variance)).
 * Close to the peak the width barely changes the curve's height, so there it
 * falls back to a plain relative drag.
 */
const steepnessThrough = (
  chroma: ScaleData["chroma"],
  grab: { t: number; y: number; steepness: number; unit: number },
  c: number,
  pointerY: number,
) => {
  const d = grab.t - chroma.peak;
  const ratio = c / (chroma.multiplier * grab.unit);
  if (Math.abs(d) < 0.04 || chroma.multiplier <= 0 || grab.unit <= 0)
    return grab.steepness + (grab.y - pointerY) / PLOT_H;
  if (ratio >= 1) return 1;
  if (ratio <= 0) return 0;
  return steepnessOf(-(d * d) / (2 * Math.log(ratio)));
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

  const lightnessAt = (t: number) => lightnessAtPosition(levels, t);
  const unitAt = (t: number) =>
    chromaUnitAt(chroma.mode, lightnessAt(clamp(t, tMin, tMax)), hue);
  const mMax = multiplierMax(chroma.mode);

  const curve = useMemo(() => {
    const steps = 120;
    return Array.from({ length: steps + 1 }, (_, s) => {
      const t = tMin + (s / steps) * (tMax - tMin);
      return [t, chromaAt(chroma, t, lightnessAt(t), hue)] as [number, number];
    });
    // lightnessAt only depends on levels/count
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chroma, hue, levels, tMin, tMax]);

  // y: chroma. The scale grows to fit tall curves, but is frozen while
  // dragging so the handle doesn't run away from the pointer.
  const peakChroma = chroma.multiplier * unitAt(chroma.peak);
  const curveMax = Math.max(peakChroma, ...curve.map(([, c]) => c));
  const fittedMax = Math.max(0.4, Math.ceil((curveMax * 1.05) / 0.1) * 0.1);
  const frozenMax = useRef(fittedMax);
  if (!dragging) frozenMax.current = fittedMax;
  const cMax = frozenMax.current;
  const y = (c: number) => M.top + (1 - c / cMax) * PLOT_H;
  const cFromY = (py: number) => (1 - (py - M.top) / PLOT_H) * cMax;

  // Gamut limits, sampled between levels with lightness interpolated.
  const limits = useMemo(() => {
    if (count === 0) return { p3: [], srgb: [] };
    const steps = count * 8;
    const p3: [number, number][] = [];
    const srgb: [number, number][] = [];
    for (let s = 0; s <= steps; s++) {
      const t = tMin + (s / steps) * (tMax - tMin);
      const l = lightnessAt(t);
      p3.push([t, maxChroma(l, hue, "p3")]);
      srgb.push([t, maxChroma(l, hue, "rgb")]);
    }
    return { p3, srgb };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, levels, hue]);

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

  const toSvgPoint = (evt: PointerEvent<SVGElement>) => {
    const ctm = svgRef.current?.getScreenCTM();
    return ctm
      ? new DOMPoint(evt.clientX, evt.clientY).matrixTransform(ctm.inverse())
      : undefined;
  };

  // The handle moves by how far the pointer moved, not to where it is, so
  // grabbing it off-centre (or where it is drawn clamped at the edge) does
  // not make it jump.
  const handleGrab = useRef<{
    x: number;
    y: number;
    peak: number;
    multiplier: number;
    unit: number;
  }>();
  const onHandlePointerDown = (evt: PointerEvent<SVGElement>) => {
    const pt = toSvgPoint(evt);
    if (!pt) return;
    evt.currentTarget.setPointerCapture(evt.pointerId);
    handleGrab.current = {
      x: pt.x,
      y: pt.y,
      peak: chroma.peak,
      multiplier: chroma.multiplier,
      unit: unitAt(chroma.peak),
    };
    setDragging(true);
  };
  const onHandlePointerMove = (evt: PointerEvent<SVGElement>) => {
    const grab = handleGrab.current;
    const pt = toSvgPoint(evt);
    if (!grab || !pt || !evt.currentTarget.hasPointerCapture(evt.pointerId))
      return;
    // Horizontal moves the peak, vertical the multiplier, independently.
    // The vertical scale is fixed at grab time so a gamut-relative handle
    // near the black/white ends (where the unit is ~0) can't snap or reset.
    const dt = tFromX(pt.x) - tFromX(grab.x);
    const dc = cFromY(pt.y) - cFromY(grab.y);
    const perUnit = grab.unit > 1e-3 ? grab.unit : cMax / mMax;
    setChroma({
      ...chroma,
      peak: round(clamp(grab.peak + dt, 0, 1), 2),
      multiplier: round(clamp(grab.multiplier + dc / perUnit, 0, mMax), 2),
    });
  };
  const endDrag = () => {
    handleGrab.current = undefined;
    curveGrab.current = undefined;
    setDragging(false);
  };

  // Dragging the curve itself sets Curvature: the curve is re-shaped so it
  // passes through the pointer at the position where it was grabbed.
  const curveGrab = useRef<{
    t: number;
    y: number;
    offset: number;
    steepness: number;
    unit: number;
  }>();
  const onCurvePointerDown = (evt: PointerEvent<SVGElement>) => {
    const pt = toSvgPoint(evt);
    if (!pt) return;
    evt.currentTarget.setPointerCapture(evt.pointerId);
    const t = tFromX(pt.x);
    const curveY = y(chromaAt(chroma, t, lightnessAt(t), hue));
    // The hit area is wide: remember how far off the curve it was grabbed,
    // so the curve doesn't snap onto the pointer.
    curveGrab.current = {
      t,
      y: curveY,
      offset: curveY - pt.y,
      steepness: chroma.steepness,
      unit: unitAt(t),
    };
    setDragging(true);
  };
  const onCurvePointerMove = (evt: PointerEvent<SVGElement>) => {
    const grab = curveGrab.current;
    const pt = toSvgPoint(evt);
    if (!grab || !pt || !evt.currentTarget.hasPointerCapture(evt.pointerId))
      return;
    const py = pt.y + grab.offset;
    const steepness = steepnessThrough(chroma, grab, cFromY(py), py);
    setChroma({ ...chroma, steepness: round(clamp(steepness, 0, 1), 2) });
  };
  const onPointerUp = (evt: PointerEvent<SVGElement>) => {
    evt.currentTarget.releasePointerCapture(evt.pointerId);
    endDrag();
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
      multiplier: round(clamp(chroma.multiplier + d[1], 0, mMax), 2),
    });
  };

  if (count === 0)
    return (
      <p className="text-sm text-zinc-500">
        Add a level to see the chroma curve.
      </p>
    );

  return (
    <figure className="space-y-2">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-none select-none"
        role="group"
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
            <rect width="6" height="6" className={COLORS.hatch.fill} />
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="6"
              className={COLORS.hatch.stroke}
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
              className={COLORS.grid.stroke}
              strokeWidth="0.75"
            />
            <text
              x={M.left - 5}
              y={y(c)}
              textAnchor="end"
              dominantBaseline="middle"
              fontSize="7.5"
              className={clsx(COLORS.axis.fill, "font-mono")}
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
            className={COLORS.p3Only.fill}
          />

          {/* gamut limits */}
          <path
            d={srgbPath}
            fill="none"
            className={COLORS.srgb.stroke}
            strokeWidth="0.75"
            strokeDasharray="4 3"
          />
          <path
            d={p3Path}
            fill="none"
            className={COLORS.p3.stroke}
            strokeWidth="0.75"
          />

          {/* the requested curve */}
          <path
            d={curvePath}
            fill="none"
            className={COLORS.curve.stroke}
            strokeWidth="1.25"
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
                      className={COLORS.p3.stroke}
                      strokeWidth="0.75"
                      strokeDasharray="2 2"
                    />
                    <circle
                      cx={cx}
                      cy={y(s.requestedChroma)}
                      r="2"
                      className={clsx(COLORS.marker.fill, COLORS.curve.stroke)}
                      strokeWidth="0.75"
                    />
                  </>
                )}
                <circle
                  cx={cx}
                  cy={y(s.oklch.c)}
                  r="4"
                  fill={s.css}
                  className={clamped ? COLORS.p3.stroke : COLORS.curve.stroke}
                  strokeWidth="0.75"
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
            y={H - M.bottom + 12}
            textAnchor="middle"
            fontSize="8"
            className={clsx("font-mono", COLORS.axis.fill)}
          >
            {level}
          </text>
        ))}
        <line
          x1={M.left}
          x2={W - M.right}
          y1={y(0)}
          y2={y(0)}
          className={COLORS.axis.stroke}
          strokeWidth="0.75"
        />

        {/* invisible wide hit area along the curve: drag up/down for Curvature */}
        <path
          d={curvePath}
          fill="none"
          stroke="transparent"
          strokeWidth="14"
          pointerEvents="stroke"
          className="cursor-ns-resize"
          clipPath={`url(#${uid}-plot)`}
          onPointerDown={onCurvePointerDown}
          onPointerMove={onCurvePointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={endDrag}
          onLostPointerCapture={endDrag}
        >
          <title>Drag up or down to change Curvature</title>
        </path>

        {/* peak handle */}
        <line
          x1={handleX}
          x2={handleX}
          y1={handleY}
          y2={y(0)}
          className={COLORS.curve.stroke}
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
          onPointerDown={onHandlePointerDown}
          onPointerMove={onHandlePointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={endDrag}
          onLostPointerCapture={endDrag}
        >
          <circle cx={handleX} cy={handleY} r="14" fill="transparent" />
          <circle
            cx={handleX}
            cy={handleY}
            r="5"
            className={clsx(COLORS.marker.fill, COLORS.curve.stroke)}
            strokeWidth="1.25"
          />
        </g>
      </svg>

      <figcaption className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-600">
        <LegendLine
          strokeColor={COLORS.curve.stroke}
          width={1.25}
          label="Requested"
        />
        <LegendLine strokeColor={COLORS.p3.stroke} label="P3 limit (CSS)" />
        <LegendLine
          strokeColor={COLORS.srgb.stroke}
          dashed
          label="sRGB limit (HEX)"
        />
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
  strokeColor,
  label,
  dashed,
  width = 1,
}: {
  strokeColor: string;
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
        className={strokeColor}
        strokeWidth={width}
        strokeDasharray={dashed ? "4 3" : undefined}
      />
    </svg>
    {label}
  </span>
);
