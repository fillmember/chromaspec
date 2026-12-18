"use client";

import { useAtom } from "jotai/react";
import { atomWithStorage } from "jotai/utils";
import * as icons from "lucide-react";
import { useEffect, useState } from "react";

import { atomLevels, atomLevelScale, defaultLevels } from "@/atoms/userdata";
import { LevelCards } from "@/components/LevelCards";
import { LevelGraph } from "@/components/LevelGraph";
import { RadioGroup } from "@/components/RadioGroup";
import {
  distributeEvenly,
  parseLevel,
  scaleNeededFor,
  snapOptions,
} from "@/features/levels";
import { validatedJSONStorage } from "@/utils/storage";

/**
 * Which snapping option the graph uses: its position in `snapOptions`, so
 * it carries over to the other level scale. 0 is none. A local pref.
 */
const atomSnapping = atomWithStorage<number>(
  "chromaspec-levels-snapping",
  0,
  validatedJSONStorage(
    (x): x is number =>
      typeof x === "number" &&
      Number.isInteger(x) &&
      x >= 0 &&
      x < snapOptions(100).length,
  ),
  { getOnInit: true },
);

export default function PageLevels() {
  const [levels, setLevels] = useAtom(atomLevels);
  const [levelScale, setLevelScale] = useAtom(atomLevelScale);
  const needs1000 = scaleNeededFor(levels, 100) === 1000;
  const [snapping, setSnapping] = useAtom(atomSnapping);
  const snapChoices = snapOptions(levelScale);
  const snap = parseLevel(snapChoices[snapping] ?? 0, levelScale);
  // Levels are unique, so a level's value identifies it. Values that are no
  // longer levels drop out here.
  const [rawSelected, setSelected] = useState<Set<number>>(new Set());
  const selected = new Set(
    Array.from(rawSelected).filter((l) => levels.includes(l)),
  );

  const move = (from: number, to: number) => {
    setLevels(levels.map((l) => (l === from ? to : l)));
    if (selected.has(from))
      setSelected(
        new Set(Array.from(selected).map((l) => (l === from ? to : l))),
      );
  };
  const add = (level: number) => setLevels([...levels, level]);
  const remove = (level: number) => {
    if (levels.length > 1) setLevels(levels.filter((l) => l !== level));
  };
  // Escape clears the selection. Backspace or Delete removes the selected
  // levels, keeping at least one.
  useEffect(() => {
    const onKey = (evt: KeyboardEvent) => {
      if (evt.key === "Escape") {
        if (selected.size > 0) setSelected(new Set());
        return;
      }
      if (evt.key !== "Backspace" && evt.key !== "Delete") return;
      const target = evt.target as HTMLElement;
      if (target.closest("input, textarea, select, [contenteditable]")) return;
      if (selected.size === 0 || selected.size >= levels.length) return;
      evt.preventDefault();
      setLevels(levels.filter((l) => !selected.has(l)));
      setSelected(new Set());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // A click outside the graph (and its popovers) clears the selection.
  useEffect(() => {
    if (selected.size === 0) return;
    const onDown = (evt: PointerEvent) => {
      if (!(evt.target as Element).closest?.("[data-keeps-selection]"))
        setSelected(new Set());
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [selected.size]);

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
          snap={snap}
          selected={selected}
          setSelected={setSelected}
          onMove={move}
          onAdd={add}
          onDelete={remove}
        />
        {selected.size >= 3 && (
          // Over the top of the graph, so showing it moves nothing; only the
          // button itself takes the pointer.
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-center">
            <button
              type="button"
              className="btn pointer-events-auto"
              data-keeps-selection
              onClick={distribute}
            >
              <icons.AlignHorizontalDistributeCenter /> Distribute levels evenly
            </button>
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-zinc-600" aria-hidden>
          snapping
        </span>
        <RadioGroup
          label="Snapping"
          variant="pill"
          options={snapChoices.map((step, i) => ({
            value: `${i}`,
            label: step === 0 ? "none" : `${step}`,
          }))}
          value={`${snapping}`}
          onChange={(value) => setSnapping(Number(value))}
        />
        <div className="mx-2 h-6 w-px bg-zinc-300" aria-hidden />
        <RadioGroup
          label="Level scale"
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
          <p className="text-sm text-zinc-600">
            Some levels are too granular for 0–100
          </p>
        )}
        <div className="grow" />
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => {
            setLevels(defaultLevels);
            setSelected(new Set());
          }}
        >
          <icons.RefreshCcw /> Reset to default
        </button>
      </div>
      <LevelCards
        levels={levels}
        scale={levelScale}
        selected={selected}
        onAdd={add}
        onMove={move}
        onDelete={remove}
      />
    </section>
  );
}
