"use client";

import { Description, Field, Label } from "@headlessui/react";
import clsx from "clsx";
import { useAtom, useAtomValue } from "jotai/react";
import { atomWithStorage } from "jotai/utils";
import * as icons from "lucide-react";
import { useEffect, useId, useState } from "react";

import { atomLevels, atomLevelScale } from "@/atoms/userdata";
import { RadioGroup } from "@/components/RadioGroup";
import { parseLevel, scaleNeededFor } from "@/features/levels";
import { useWindowEvent } from "@/utils/hooks";
import { validatedJSONStorage } from "@/utils/storage";

import { atomDragCursorClass } from "./atoms";
import { LevelGraph } from "./LevelGraph";
import { LevelList } from "./LevelList";
import { LevelModelOptions } from "./LevelModelOptions";
import { distributeEvenly, snapOptions } from "./utils";

/**
 * Which snapping option the graph uses: its position in `snapOptions`, so
 * it carries over to the other level scale. 0 is none. A local pref.
 */
const atomSnapIndex = atomWithStorage<number>(
  "chromaspec-levels-snapping",
  0,
  validatedJSONStorage(
    (value): value is number =>
      typeof value === "number" &&
      Number.isInteger(value) &&
      value >= 0 &&
      value < snapOptions(100).length,
  ),
  { getOnInit: true },
);

export default function PageLevels() {
  const clsCursor = useAtomValue(atomDragCursorClass);
  /**
   * Puts the drag cursor on `<html>`, so it holds over the whole window,
   * including outside the graph, until the drag ends.
   */
  useEffect(() => {
    if (!clsCursor) return;
    const classNames = clsCursor.split(" ");
    document.documentElement.classList.add(...classNames);
    return () => document.documentElement.classList.remove(...classNames);
  }, [clsCursor]);
  const [levels, setLevels] = useAtom(atomLevels);
  const [levelScale, setLevelScale] = useAtom(atomLevelScale);
  const needs1000 = scaleNeededFor(levels, 100) === 1000;
  const [snapIndex, setSnapIndex] = useAtom(atomSnapIndex);
  const snapSteps = snapOptions(levelScale);
  const snapStep = parseLevel(snapSteps[snapIndex] ?? 0, levelScale);
  // Levels are unique, so a level's value identifies it. Values that are no
  // longer levels drop out here.
  const [storedSelection, setSelected] = useState<Set<number>>(new Set());
  const [optionsOpen, setOptionsOpen] = useState(false);
  const optionsId = useId();
  const selected = new Set(
    Array.from(storedSelection).filter((level) => levels.includes(level)),
  );

  const moveLevel = (from: number, to: number) => {
    setLevels(levels.map((level) => (level === from ? to : level)));
    if (selected.has(from))
      setSelected(
        new Set(
          Array.from(selected).map((level) => (level === from ? to : level)),
        ),
      );
  };
  const addLevel = (level: number) => setLevels([...levels, level]);
  const removeLevel = (level: number) => {
    if (levels.length > 1)
      setLevels(levels.filter((existing) => existing !== level));
  };
  // Escape clears the selection. Backspace or Delete removes the selected
  // levels, keeping at least one.
  useWindowEvent("keydown", (evt) => {
    if (evt.key === "Escape") {
      if (selected.size > 0) setSelected(new Set());
      return;
    }
    if (evt.key !== "Backspace" && evt.key !== "Delete") return;
    const target = evt.target as HTMLElement;
    if (target.closest("input, textarea, select, [contenteditable]")) return;
    if (selected.size === 0 || selected.size >= levels.length) return;
    evt.preventDefault();
    setLevels(levels.filter((level) => !selected.has(level)));
    setSelected(new Set());
  });

  // A click outside the graph (and its popovers) clears the selection.
  useWindowEvent(
    "pointerdown",
    (evt) => {
      if (!(evt.target as Element).closest?.("[data-keeps-selection]"))
        setSelected(new Set());
    },
    { capture: true, enabled: selected.size > 0 },
  );

  const distribute = () => {
    const [next, moved] = distributeEvenly(
      levels,
      Array.from(selected),
      levelScale,
    );
    setLevels(next);
    setSelected(new Set(moved));
  };

  return (
    <section className="my-8 space-y-6">
      <div className="relative">
        <LevelGraph
          levels={levels}
          scale={levelScale}
          snapStep={snapStep}
          selected={selected}
          setSelected={setSelected}
          onMove={moveLevel}
          onAdd={addLevel}
          onDelete={removeLevel}
        />
        {selected.size >= 3 && (
          // Over the top of the graph, so showing it moves nothing; only the
          // button itself takes the pointer.
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-center">
            <button
              type="button"
              className="pointer-events-auto btn"
              data-keeps-selection
              onClick={distribute}
            >
              <icons.AlignHorizontalDistributeCenter /> Distribute levels evenly
            </button>
          </div>
        )}
      </div>
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <Field>
            <Label className="text-sm text-neutral-700" aria-hidden>
              snapping
            </Label>
            <RadioGroup
              variant="pill"
              options={snapSteps.map((step, i) => ({
                value: `${i}`,
                label: step === 0 ? "none" : `${step}`,
              }))}
              value={`${snapIndex}`}
              onChange={(value) => setSnapIndex(Number(value))}
            />
          </Field>
          <div className="mx-2 h-6 w-px bg-neutral-100" aria-hidden />
          <Field>
            <Label>Level scale</Label>
            <RadioGroup
              variant="pill"
              options={[
                {
                  value: "100",
                  label: "0–100",
                  disabled: needs1000,
                },
                { value: "1000", label: "0–1000" },
              ]}
              value={`${levelScale}`}
              onChange={(value) => setLevelScale(value === "1000" ? 1000 : 100)}
            />
            {needs1000 && (
              <Description className="text-sm text-neutral-700">
                Some levels are too granular for 0–100
              </Description>
            )}
          </Field>
          <div className="grow" />
          <p className="text-sm text-neutral-700">{levels.length} levels</p>
          <div className="mx-2 h-6 w-px bg-neutral-100" aria-hidden />
          <button
            type="button"
            className="btn btn-sm"
            aria-expanded={optionsOpen}
            aria-controls={optionsId}
            onClick={() => setOptionsOpen(!optionsOpen)}
          >
            <icons.SlidersHorizontal /> Advanced options
            <icons.ChevronDown
              className={clsx(
                "transition-transform motion-reduce:transition-none",
                optionsOpen && "rotate-180",
              )}
            />
          </button>
        </div>
        <LevelModelOptions id={optionsId} open={optionsOpen} />
      </div>
      <LevelList
        levels={levels}
        scale={levelScale}
        selected={selected}
        onAdd={addLevel}
        onMove={moveLevel}
        onDelete={removeLevel}
      />
    </section>
  );
}
