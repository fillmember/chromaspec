"use client";

import {
  allColors,
  ScaleData,
  ScaleDataWithComputedData,
} from "@/atoms/userdata";
import { ColorWheel } from "@/components/ColorWheel";
import { RadioGroup } from "@/components/RadioGroup";
import {
  ChromaCurveEditor,
  clsHeaderField,
  FieldName,
  isOutsideSRGB,
  onSwatchText,
} from "@/components/RowScale";
import { HueSlider } from "@/components/Slider";
import {
  harmonies,
  harmonyById,
  HarmonyId,
  isHarmonyId,
} from "@/utils/harmonies";
import { useUserData } from "@/utils/useUserData";
import { validatedJSONStorage } from "@/utils/validatedStorage";
import clsx from "clsx";
import { useAtom } from "jotai";
import { atomWithStorage } from "jotai/utils";
import { clamp } from "lodash";
import Link from "next/link";
import { useState } from "react";

const atomHarmony = atomWithStorage<HarmonyId>(
  "chromaspec-palette-harmony",
  "none",
  validatedJSONStorage(isHarmonyId),
);

export default function PagePalette() {
  const { updateScale } = useUserData();
  const [scales] = useAtom(allColors);
  const [harmonyId, setHarmonyId] = useAtom(atomHarmony);
  const [selectedRaw, setSelected] = useState(0);

  if (scales.length === 0) {
    return (
      <section className="my-8">
        <h2 className="text-xl">No Scales Available</h2>
        <Link href="/" className="text-lg text-blue-800 underline">
          Go to Scales page
        </Link>
      </section>
    );
  }

  const selected = clamp(selectedRaw, 0, scales.length - 1);
  const scale = scales[selected];
  const harmony = harmonyById(harmonyId);

  return (
    <div className="my-6 grid gap-x-12 gap-y-8 lg:grid-cols-2">
      <div className="space-y-6">
        <RadioGroup
          label="Harmony"
          options={harmonies.map((h) => ({
            value: h.id,
            title: h.label,
            label: (
              <span className={h.id === harmonyId ? undefined : "sr-only"}>
                {h.label}
              </span>
            ),
            icon: <HarmonyIcon offsets={h.offsets} />,
          }))}
          value={harmonyId}
          onChange={setHarmonyId}
          className="mx-auto [&>*]:flex [&>*]:items-center [&>*]:gap-1.5 [&>*]:py-1.5"
        />
        <ColorWheel
          scales={scales}
          selected={selected}
          onSelect={setSelected}
          setHue={(index, hue) => updateScale(index, { hue })}
          harmony={harmony}
        />
        <ScalePicker
          scales={scales}
          selected={selected}
          onSelect={setSelected}
        />
      </div>
      <SelectedScale
        scale={scale}
        updateScale={(partial) => updateScale(selected, partial)}
      />
    </div>
  );
}

function SelectedScale({
  scale,
  updateScale,
}: {
  scale: ScaleDataWithComputedData;
  updateScale: (partial: Partial<ScaleData>) => void;
}) {
  return (
    <section className="space-y-3">
      <FieldName
        className={clsx(clsHeaderField, "text-lg")}
        labelClassName="sr-only"
        scale={scale}
        updateScale={updateScale}
      />
      <HueSlider
        value={scale.hue}
        setValue={(hue) => updateScale({ hue })}
        clsField={clsHeaderField}
        clsInput="w-full"
        clsLabel="w-12 shrink-0"
        clsOutput="w-10 shrink-0 text-right font-mono text-sm tabular-nums"
      />
      <ol
        className="grid gap-px"
        style={{
          gridTemplateColumns: `repeat(${scale.swatches.length}, minmax(0, 1fr))`,
        }}
      >
        {scale.swatches.map((s) => (
          <li key={s.level} className="space-y-1">
            <div className="text-center font-mono text-xs text-zinc-500">
              {s.level}
            </div>
            <div
              className={clsx("relative h-14", onSwatchText(s))}
              style={{ background: s.css }}
              title={`${s.css}\n${s.hex}`}
            >
              {isOutsideSRGB(s) && (
                <svg
                  className="absolute bottom-0 right-0 size-5"
                  viewBox="0 0 10 10"
                  aria-hidden
                >
                  <polygon points="10,0 10,10 0,10" fill={s.hex} />
                  <line
                    x1="10"
                    y1="0"
                    x2="0"
                    y2="10"
                    stroke="currentColor"
                    strokeOpacity="0.35"
                    strokeWidth="0.4"
                  />
                </svg>
              )}
            </div>
          </li>
        ))}
      </ol>
      <div className="rounded-lg border p-4">
        <ChromaCurveEditor scale={scale} updateScale={updateScale} />
      </div>
    </section>
  );
}

/** Rows of mini scales; clicking one selects it. */
function ScalePicker({
  scales,
  selected,
  onSelect,
}: {
  scales: ScaleDataWithComputedData[];
  selected: number;
  onSelect: (index: number) => void;
}) {
  return (
    <ul className="grid gap-px" aria-label="Scales">
      {scales.map((scale, index) => {
        const isSelected = index === selected;
        return (
          <li key={index}>
            <button
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelect(index)}
              className={clsx(
                "grid w-full grid-cols-[6rem_1fr] items-center gap-2 rounded text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-blue-500",
                isSelected
                  ? "font-semibold text-zinc-900"
                  : "text-zinc-500 hover:text-zinc-900",
              )}
            >
              <span className="flex items-center gap-1.5 truncate pl-1">
                <span
                  className={clsx(
                    "size-1.5 shrink-0 rounded-full",
                    isSelected && "bg-zinc-900",
                  )}
                />
                {scale.name}
              </span>
              <span
                className={clsx(
                  "grid h-7 gap-px",
                  isSelected &&
                    "outline outline-2 outline-offset-1 outline-zinc-900",
                )}
                style={{
                  gridTemplateColumns: `repeat(${scale.swatches.length}, minmax(0, 1fr))`,
                }}
              >
                {scale.swatches.map((s) => (
                  <span key={s.level} style={{ background: s.css }} />
                ))}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** A tiny wheel with the harmony's polygon, for the picker. */
function HarmonyIcon({ offsets }: { offsets: readonly number[] }) {
  const pts = offsets.map((o) => {
    const a = ((o - 90) * Math.PI) / 180;
    return [8 + 6 * Math.cos(a), 8 + 6 * Math.sin(a)];
  });
  return (
    <svg viewBox="0 0 16 16" className="size-4 shrink-0" aria-hidden>
      <circle
        cx="8"
        cy="8"
        r="6"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.3"
      />
      {pts.length > 2 && (
        <polygon
          points={pts.map((p) => p.join(",")).join(" ")}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinejoin="round"
        />
      )}
      {pts.length === 2 && (
        <line
          x1={pts[0][0]}
          y1={pts[0][1]}
          x2={pts[1][0]}
          y2={pts[1][1]}
          stroke="currentColor"
          strokeWidth="1.25"
        />
      )}
      {pts.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="1.6" fill="currentColor" />
      ))}
    </svg>
  );
}
