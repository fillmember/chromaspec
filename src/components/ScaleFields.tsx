"use client";

import { Field, Fieldset, Input, Label } from "@headlessui/react";
import { useAtom } from "jotai";
import * as icons from "lucide-react";

import {
  ChromaMode,
  chromaModeOf,
  convertChromaMode,
  multiplierMax,
  multiplierStep,
  shownPeak,
} from "@/atoms/chromaCurve";
import {
  atomLevels,
  ScaleData,
  ScaleDataWithComputedData,
} from "@/atoms/userdata";
import { autoName } from "@/features/autoName";

import { ChromaCurveChart } from "./ChromaCurveChart";
import { RadioGroup, RadioOption } from "./RadioGroup";
import { Slider } from "./Slider";

/*
 * Fields for editing one scale, shared by the Scales and Palette pages.
 */

export const clsHeaderField =
  "flex items-center gap-2 rounded-lg bg-zinc-100 hover:bg-zinc-50 px-2 py-1.5";

export interface IRowScaleField {
  scale: ScaleData;
  updateScale: (s: Partial<ScaleData>) => void;
}

export interface IRowScale {
  scale: ScaleDataWithComputedData;
  updateScale: (s: Partial<ScaleData>) => void;
}

export function FieldName(
  props: IRowScaleField & { className?: string; labelClassName?: string },
) {
  const {
    scale: { name, hue, chroma },
    updateScale,
  } = props;
  const [levels] = useAtom(atomLevels);
  return (
    <Field className={props.className}>
      <Label className={props.labelClassName}>Name</Label>
      <Input
        className="py-.5 w-full min-w-0 border-b border-transparent bg-transparent px-1 font-medium hover:border-zinc-300 focus:border-zinc-500 focus:outline-none"
        value={name}
        onChange={(evt) => updateScale({ name: evt.target.value })}
      />
      <button
        type="button"
        className="shrink-0 self-center p-1 text-zinc-400 hover:text-zinc-900"
        title="Name this scale from its hue and chroma"
        aria-label="Auto-name scale"
        onClick={() =>
          updateScale({
            name: autoName(hue, shownPeak(chroma, levels, hue)),
          })
        }
      >
        <icons.WandSparkles />
      </button>
    </Field>
  );
}

export function ChromaCurveEditor(props: IRowScale) {
  const { scale, updateScale } = props;
  const { chroma } = scale;
  const [levels] = useAtom(atomLevels);
  const mode = chromaModeOf(chroma);
  const modes: RadioOption<ChromaMode>[] = [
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
      <RadioGroup
        label="Chroma mode"
        options={modes}
        value={mode}
        onChange={(m) =>
          updateScale({ chroma: convertChromaMode(chroma, m, scale.hue) })
        }
        className="col-span-full"
      />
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
