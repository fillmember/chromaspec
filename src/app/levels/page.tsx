"use client";

import { Description, Field, Input, Label } from "@headlessui/react";
import { formatCss } from "culori";
import { produce } from "immer";
import { useAtom, useAtomValue } from "jotai/react";
import round from "lodash/round";
import sortedUniq from "lodash/sortedUniq";
import * as icons from "lucide-react";

import { atomLevels, atomLevelScale, defaultLevels } from "@/atoms/userdata";
import { RadioGroup } from "@/components/RadioGroup";
import {
  formatLevel,
  lightnessOfLevel,
  parseLevel,
  scaleNeededFor,
  yForLevel,
} from "@/features/levels";
import { deleteItemAtIndex } from "@/utils/array";

export default function PageLevels() {
  const [levels, setLevels] = useAtom(atomLevels);
  const [levelScale, setLevelScale] = useAtom(atomLevelScale);
  const needs1000 = scaleNeededFor(levels, 100) === 1000;
  return (
    <section className="my-8 grid grid-cols-2 gap-8 md:grid-cols-8">
      <table className="col-span-5">
        <thead className="text-left">
          <tr>
            <th>level</th>
            <th>luminance (Y)</th>
            <th>vs white</th>
          </tr>
        </thead>
        <tbody>
          {levels.map((level, index) => (
            <Level key={index} index={index} level={level} />
          ))}
        </tbody>
      </table>
      <aside className="col-span-3 space-y-1">
        <Field className="space-y-1">
          <Label className="font-medium">Level scale</Label>
          <RadioGroup
            label="Level scale"
            variant="bordered"
            options={[
              { value: "100", label: "0–100", disabled: needs1000 },
              { value: "1000", label: "0–1000" },
            ]}
            value={`${levelScale}`}
            onChange={(value) => setLevelScale(value === "1000" ? 1000 : 100)}
          />
          <Description className="pb-2 text-right text-sm text-zinc-700">
            {needs1000
              ? "Some levels are too granular for 0–100 to express"
              : "Switch to 0-1000 for granular lightness configuration"}
          </Description>
        </Field>
        <button
          className="btn btn-full"
          onClick={() => setLevels([...levels, 100])}
        >
          <icons.PlusCircle /> add level
        </button>
        <button
          className="btn btn-full"
          onClick={() => {
            const newLevels = levels.map((x) => x);
            newLevels.sort((a, b) => a - b);
            setLevels(sortedUniq(newLevels));
          }}
        >
          <icons.ListOrdered /> sort & dedupe
        </button>
        <button
          className="btn btn-full"
          onClick={() => {
            setLevels(defaultLevels);
          }}
        >
          <icons.RefreshCcw /> reset to default
        </button>
      </aside>
    </section>
  );
}

const Level = (props: { index: number; level: number }) => {
  const { index, level } = props;
  const [levels, setLevels] = useAtom(atomLevels);
  const levelScale = useAtomValue(atomLevelScale);
  const lightness = lightnessOfLevel(level);
  const y = yForLevel(level);
  const luminance = round(y * 100, 2);
  const againstWhite = round(1.05 / (y + 0.05), 2);
  return (
    <tr>
      <td>
        <Input
          type="number"
          min={0}
          max={levelScale}
          step={1}
          value={formatLevel(level, levelScale)}
          className="w-20 border p-2"
          onChange={(evt) => {
            const newLevelValue = parseLevel(
              parseInt(evt.target.value),
              levelScale,
            );
            setLevels(
              produce<number[]>(levels, (draftState) => {
                draftState[index] = newLevelValue;
              }),
            );
          }}
        />
      </td>
      <td>
        <output className="flex items-center gap-1">
          <div
            className="size-6 rounded-full"
            style={{
              background: formatCss({
                mode: "oklch",
                l: lightness,
                c: 0,
                h: 0,
              }),
            }}
          />
          <span>{luminance}%</span>
        </output>
      </td>
      <td className="text-zinc-600">{againstWhite}:1</td>
      <td>
        <button
          className="btn btn-sm"
          onClick={() => setLevels(deleteItemAtIndex(levels, index))}
        >
          <icons.Trash /> delete
        </button>
      </td>
    </tr>
  );
};
