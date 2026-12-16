"use client";

import clsx from "clsx";
import { useAtom } from "jotai";
import { atomWithStorage } from "jotai/utils";
import { clamp, round } from "lodash";
import Link from "next/link";
import { CSSProperties, useState } from "react";

import { withGamutShare } from "@/atoms/chromaCurve";
import { useFormatLevel } from "@/atoms/useFormatLevel";
import {
  allColors,
  ScaleData,
  ScaleDataWithComputedData,
} from "@/atoms/userdata";
import { useUserData } from "@/atoms/useUserData";
import { ColorWheel } from "@/components/ColorWheel";
import { RadioGroup } from "@/components/RadioGroup";
import {
  ChromaCurveEditor,
  clsHeaderField,
  FieldName,
} from "@/components/ScaleFields";
import { HueSlider } from "@/components/Slider";
import {
  harmonies,
  harmonyById,
  HarmonyId,
  isHarmonyId,
  snappedTo,
} from "@/features/harmonies";
import { normalizeHue } from "@/utils/color";
import { validatedJSONStorage } from "@/utils/storage";

const atomHarmony = atomWithStorage<HarmonyId>(
  "chromaspec-palette-harmony",
  "none",
  validatedJSONStorage(isHarmonyId),
);

export default function PagePalette() {
  const { updateScale, updateScales } = useUserData();
  const [scales] = useAtom(allColors);
  const [harmonyId, setHarmonyId] = useAtom(atomHarmony);
  const [selectedRaw, setSelected] = useState(0);
  // Which scales turn with the selected one. Kept, not recomputed on every
  // change, so the guides don't pick up scales they sweep past.
  const [locked, setLocked] = useState<{ key: string; ids: number[] }>();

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
  const lockKey = `${selected}|${harmonyId}|${scales.length}`;
  const followers =
    locked?.key === lockKey
      ? locked.ids
      : snappedTo(
          scales.map((s) => s.hue),
          selected,
          harmony,
        );

  /**
   * Set a scale's hue (and gamut share). Turning the selected scale turns
   * every scale snapped onto its harmony guides by the same angle.
   */
  const setHue = (index: number, hue: number, share?: number) => {
    const target = scales[index];
    // Hues can have decimals, so turning them leaves float noise.
    const tidy = (h: number) => round(h, 2);
    hue = tidy(hue);
    const own: Partial<ScaleData> =
      share === undefined
        ? { hue }
        : { hue, chroma: withGamutShare(target.chroma, hue, share) };
    const delta = hue - target.hue;
    if (index !== selected) {
      // Dropping a scale on or off a guide locks or unlocks it.
      const hues = scales.map((s) => s.hue);
      hues[index] = hue;
      const on = snappedTo(hues, selected, harmony).includes(index);
      setLocked({
        key: lockKey,
        ids: [...followers.filter((i) => i !== index), ...(on ? [index] : [])],
      });
      updateScales([[index, own]]);
      return;
    }
    setLocked({ key: lockKey, ids: followers });
    updateScales([
      [index, own],
      ...(delta === 0 ? [] : followers).map(
        (i): [number, Partial<ScaleData>] => [
          i,
          { hue: tidy(normalizeHue(scales[i].hue + delta)) },
        ],
      ),
    ]);
  };

  return (
    <div className="my-6 grid items-center gap-x-12 gap-y-8 lg:grid-cols-2">
      <div className="space-y-6 px-4">
        <ColorWheel
          scales={scales}
          selected={selected}
          onSelect={setSelected}
          onChange={setHue}
          followers={followers}
          harmony={harmony}
        />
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
          className="mx-auto"
        />
      </div>
      <SelectedScale
        scale={scale}
        updateScale={(partial) => updateScale(selected, partial)}
        setHue={(hue) => setHue(selected, hue)}
      />
    </div>
  );
}

function SelectedScale({
  scale,
  updateScale,
  setHue,
}: {
  scale: ScaleDataWithComputedData;
  updateScale: (partial: Partial<ScaleData>) => void;
  setHue: (hue: number) => void;
}) {
  const format = useFormatLevel();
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
        setValue={setHue}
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
              {format(s.level)}
            </div>
            <div
              className="swatch relative h-14"
              style={{ "--swatch": s.css } as CSSProperties}
              title={`${s.css}\n${s.hex}`}
            >
              {s.outsideSRGB && (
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
