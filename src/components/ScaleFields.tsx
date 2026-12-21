"use client";

import { Field, Fieldset, Input, Label } from "@headlessui/react";
import { useAtom } from "jotai";
import * as icons from "lucide-react";
import { Fragment } from "react";

import {
  ChromaMode,
  chromaModeOf,
  convertChromaMode,
  multiplierMax,
  multiplierStep,
} from "@/atoms/chromaCurve";
import { useLevelModel } from "@/atoms/useLevelModel";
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

export const clsHeaderField = "flex items-center gap-2 py-1";

export interface IRowScaleField {
  scale: ScaleDataWithComputedData;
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
    scale: { name, hue, peakSwatch },
    updateScale,
  } = props;

  return (
    <Field className={props.className}>
      <Label className={props.labelClassName}>Name</Label>
      <Input
        className="py-.5 w-full min-w-0 border-b border-transparent bg-transparent px-1 font-medium hover:border-neutral-100 focus:border-neutral-500 focus:outline-hidden"
        value={name}
        onChange={(evt) => updateScale({ name: evt.target.value })}
      />
      {peakSwatch && (
        <button
          type="button"
          className="shrink-0 self-center p-1 text-neutral-300 hover:text-neutral-950"
          title="Name this scale from its hue and chroma"
          aria-label="Auto-name scale"
          onClick={() =>
            updateScale({
              name: autoName(peakSwatch.oklch.l, peakSwatch.oklch.c, hue),
            })
          }
        >
          <icons.WandSparkles />
        </button>
      )}
    </Field>
  );
}

export function ChromaCurveEditor(props: IRowScale) {
  const { scale, updateScale } = props;
  const { chroma } = scale;
  const [levels] = useAtom(atomLevels);
  const levelModel = useLevelModel();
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
      <div className="col-span-full">
        <ChromaCurveChart
          scale={scale}
          levels={levels}
          setChroma={(newChroma) => updateScale({ chroma: newChroma })}
        />
      </div>
      <Field as={Fragment}>
        <Label className="col-span-2">Chroma mode</Label>
        <RadioGroup
          className="col-span-5"
          options={modes}
          value={mode}
          onChange={(m) =>
            updateScale({
              chroma: convertChromaMode(chroma, m, scale.hue, levelModel),
            })
          }
        />
      </Field>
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
