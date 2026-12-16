"use client";

import {
  atomDataPointVisibility,
  EnumViewDataPoint,
} from "@/atoms/applicationState";
import {
  atomLevels,
  chromaModeOf,
  convertChromaMode,
  multiplierMax,
  multiplierStep,
  StoredChromaMode,
  exportScalesAsSVG,
  ScaleData,
  ScaleDataWithComputedData,
} from "@/atoms/userdata";
import {
  Field,
  Fieldset,
  Input,
  Label,
  Popover,
  PopoverButton,
  PopoverPanel,
} from "@headlessui/react";
import clsx from "clsx";
import { formatCss, formatHex, Oklch } from "culori";
import { useAtom } from "jotai";
import { round } from "lodash";
import * as icons from "lucide-react";
import { ChromaCurveChart } from "./ChromaCurveChart";
import { DtDd } from "./DtDd";
import styles from "./RowScale.module.css";
import { Slider } from "./Slider";

const clsHeaderField =
  "flex items-center gap-2 rounded-lg bg-zinc-100 hover:bg-zinc-50 px-2 py-1.5";

export interface IRowScaleField {
  scale: ScaleData;
  updateScale: (s: Partial<ScaleData>) => void;
  deleteScale: () => void;
}

export interface IRowScale {
  scale: ScaleDataWithComputedData;
  updateScale: (s: Partial<ScaleData>) => void;
  deleteScale: () => void;
}

export function RowScale(props: IRowScale) {
  const { scale, updateScale, deleteScale } = props;
  const [dataPointVisibility] = useAtom(atomDataPointVisibility);
  return (
    <section className={clsx(styles.row, "my-6 grid gap-4 border-b pb-6")}>
      <header className={clsx(styles.header, "space-y-1")}>
        <FieldName className={clsHeaderField} {...props} />
        <Slider
          label="Hue"
          value={props.scale.hue}
          setValue={(newValue) => updateScale({ hue: newValue })}
          min={0}
          max={360}
          step={1}
          clsField={clsHeaderField}
          clsInput="w-full"
          clsLabel="w-10"
          clsOutput="font-mono w-10 text-right"
        />
        <Popover>
          <PopoverButton className={clsx(clsHeaderField, "w-full")}>
            Chroma Settings
          </PopoverButton>
          <PopoverPanel
            anchor="bottom start"
            transition
            className="w-[32rem] rounded-lg border bg-white p-4 shadow-lg transition duration-150 [--anchor-gap:4px] data-[closed]:scale-90 data-[closed]:opacity-0 max-md:w-[calc(100vw-2rem)]"
          >
            <ChromaCurveEditor {...props} />
          </PopoverPanel>
        </Popover>

        <div className="flex flex-wrap gap-1">
          <button
            className="btn"
            onClick={() => {
              navigator.clipboard.writeText(exportScalesAsSVG([scale]));
            }}
          >
            <icons.Share /> Copy SVG
          </button>
          <Popover className="contents">
            <PopoverButton className="btn">
              <icons.Trash />
              Delete
            </PopoverButton>
            <PopoverPanel
              anchor="bottom start"
              transition
              className="flex items-center gap-1 rounded-lg bg-zinc-300 p-2 text-sm text-red-900 shadow-lg data-[closed]:scale-95"
            >
              Confirm Delete Scale?
              <PopoverButton className="hover:text-green-500">No</PopoverButton>
              /
              <PopoverButton
                className="hover:text-red-500"
                onClick={deleteScale}
              >
                Yes
              </PopoverButton>
            </PopoverPanel>
          </Popover>
        </div>
      </header>
      <ol
        className={
          (styles.levels, "-mb-3 flex max-w-full gap-px overflow-auto pb-3")
        }
      >
        {scale.swatches.map((swatch) => {
          const { level, oklch, hex, css: cssOKLCH, luminance } = swatch;
          const onSurface: Oklch = {
            mode: "oklch",
            l: oklch.l > 0.5 ? 0 : 1,
            c: 0,
          };
          return (
            <li className="grid min-w-20 gap-1 text-sm" key={level}>
              <div className="grid grid-rows-2 self-stretch">
                <button
                  className="group flex min-h-9 w-full flex-grow touch-none items-center justify-center rounded-t border border-b-0 text-xs"
                  style={{
                    background: cssOKLCH,
                    color: formatCss(onSurface),
                  }}
                  onClick={() => navigator.clipboard.writeText(cssOKLCH)}
                >
                  <span className="flex gap-1 opacity-0 group-hover:opacity-100">
                    <icons.Copy /> OKLCH
                  </span>
                </button>
                <button
                  className="group flex min-h-9 w-full flex-grow touch-none items-center justify-center rounded-b border border-t-0 text-xs"
                  style={{
                    background: hex,
                    color: formatHex(onSurface),
                  }}
                  onClick={() => navigator.clipboard.writeText(hex)}
                >
                  <span className="flex gap-1 opacity-0 group-hover:opacity-100">
                    <icons.Copy /> HEX
                  </span>
                </button>
              </div>
              {dataPointVisibility.length > 0 && (
                <dl
                  className={clsx(
                    "grid select-none grid-cols-3 px-2 font-mono [&_dd]:col-span-2 [&_dd]:text-right [&_dt]:text-gray-500",
                  )}
                >
                  {dataPointVisibility.includes(
                    EnumViewDataPoint.ScaleLevel,
                  ) && <DtDd term="lv." desc={level} />}
                  {dataPointVisibility.includes(EnumViewDataPoint.LCH_L) && (
                    <DtDd term="L" desc={round(oklch.l, 2)} />
                  )}
                  {dataPointVisibility.includes(EnumViewDataPoint.LCH_C) && (
                    <DtDd term="C" desc={round(oklch.c, 2)} />
                  )}
                  {dataPointVisibility.includes(EnumViewDataPoint.LCH_H) && (
                    <DtDd term="H" desc={oklch.h} />
                  )}
                  {dataPointVisibility.includes(EnumViewDataPoint.Hex) && (
                    <DtDd
                      term="#"
                      desc={hex.replace("#", "").toUpperCase()}
                      copyString={hex}
                    />
                  )}
                  {dataPointVisibility.includes(
                    EnumViewDataPoint.WCAG2_Luminance,
                  ) && (
                    <DtDd
                      term={
                        <>
                          L<sup>rel</sup>
                        </>
                      }
                      desc={luminance}
                    />
                  )}
                </dl>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function FieldName(props: IRowScaleField & { className?: string }) {
  const {
    scale: { name },
    updateScale,
  } = props;
  return (
    <Field className={props.className}>
      <Label>Name</Label>
      <Input
        className="py-.5 w-full border-b border-zinc-300 bg-transparent px-1"
        value={name}
        onChange={(evt) => updateScale({ name: evt.target.value })}
      />
    </Field>
  );
}

export function ChromaCurveEditor(props: IRowScale) {
  const { scale, updateScale } = props;
  const { chroma } = scale;
  const [levels] = useAtom(atomLevels);
  const mode = chromaModeOf(chroma);
  const modes: { value: StoredChromaMode; label: string; title: string }[] = [
    {
      value: "relative",
      label: "Gamut-relative",
      title: "Chroma is a share of the widest P3 chroma at each level",
    },
    {
      value: "absolute",
      label: "Absolute",
      title:
        "Multiplier is the peak OKLCH chroma, clamped where it leaves the gamut",
    },
  ];
  return (
    <Fieldset className="grid grid-cols-8 items-center gap-x-2 gap-y-2 text-sm">
      <div
        role="radiogroup"
        aria-label="Chroma mode"
        className="col-span-full flex w-fit rounded-lg bg-zinc-100 p-0.5 text-xs"
      >
        {mode === "legacy" && (
          <span
            role="radio"
            aria-checked
            title="From a link made before chroma modes. Pick a mode to convert; the curve is kept as close as possible."
            className="rounded-md bg-white px-2.5 py-1 shadow-sm"
          >
            Legacy
          </span>
        )}
        {modes.map((m) => (
          <button
            key={m.value}
            type="button"
            role="radio"
            aria-checked={mode === m.value}
            title={m.title}
            className={clsx(
              "rounded-md px-2.5 py-1",
              mode === m.value
                ? "bg-white shadow-sm"
                : "text-zinc-500 hover:text-zinc-800",
            )}
            onClick={() =>
              mode !== m.value &&
              updateScale({
                chroma: convertChromaMode(chroma, m.value, levels, scale.hue),
              })
            }
          >
            {m.label}
          </button>
        ))}
      </div>
      <div className="col-span-full">
        <ChromaCurveChart
          scale={scale}
          levels={levels}
          setChroma={(newChroma) => updateScale({ chroma: newChroma })}
        />
      </div>
      <Slider
        label="Peak"
        min={0}
        max={1}
        step={0.01}
        value={chroma.peak}
        setValue={(newValue) =>
          updateScale({ chroma: { ...chroma, peak: newValue } })
        }
        clsLabel="col-span-2"
        clsField="contents"
        clsInput="col-span-5"
        clsOutput="text-right tabular-nums"
      />
      <Slider
        label="Curvature"
        min={0}
        max={1}
        step={0.01}
        value={chroma.steepness}
        setValue={(newValue) =>
          updateScale({ chroma: { ...chroma, steepness: newValue } })
        }
        clsLabel="col-span-2"
        clsField="contents"
        clsInput="col-span-5"
        clsOutput="text-right tabular-nums"
      />
      <Slider
        label={
          {
            relative: "Gamut share",
            absolute: "Peak chroma",
            legacy: "Multiplier",
          }[mode]
        }
        min={0}
        max={multiplierMax(mode)}
        step={multiplierStep(mode)}
        value={chroma.multiplier}
        setValue={(newValue) =>
          updateScale({ chroma: { ...chroma, multiplier: newValue } })
        }
        clsLabel="col-span-2"
        clsField="contents"
        clsInput="col-span-5"
        clsOutput="text-right tabular-nums"
      />
    </Fieldset>
  );
}
