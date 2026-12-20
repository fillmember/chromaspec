"use client";

import {
  Button,
  Dialog,
  DialogPanel,
  DialogTitle,
  Field,
  Input,
  Label,
} from "@headlessui/react";
import { formatHex } from "culori";
import { useAtom, useAtomValue } from "jotai/react";
import * as icons from "lucide-react";
import { CSSProperties, FormEvent, useState } from "react";

import { useLevelModel } from "@/atoms/useLevelModel";
import { atomLevels, atomLevelScale } from "@/atoms/userdata";
import { useUserData } from "@/atoms/useUserData";
import { formatLevel, LevelScale, scaleNeededFor } from "@/features/levels";
import {
  insertLevel,
  planScaleFromColor,
  type ScaleOption,
} from "@/features/scaleFromColor";
import { parseHexColor } from "@/utils/color";
import { match } from "@/utils/expr";

const clsPrimary =
  "btn justify-center border-neutral-950 bg-neutral-950 text-white hover:bg-neutral-800 disabled:opacity-40";

/** A button that opens a dialog to build a scale from a hex colour. */
export function NewScaleFromColor() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn" onClick={() => setOpen(true)}>
        <icons.Pipette />
        New scale from color
      </button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        className="relative z-50"
      >
        <div className="fixed inset-0 flex items-center justify-center overflow-y-auto bg-black/10 p-4">
          <DialogPanel className="max-h-full w-full max-w-md space-y-4 overflow-y-auto rounded-xl border bg-white p-4 shadow-xl">
            <DialogTitle className="text-lg">New scale from color</DialogTitle>
            {/* Mounted only while open, so each opening starts empty. */}
            <DialogContent close={() => setOpen(false)} />
          </DialogPanel>
        </div>
      </Dialog>
    </>
  );
}

const addLevel = "Add level and create scale";

const getOptionText = (currentLevelScale: LevelScale, option: ScaleOption) => {
  const newScale = scaleNeededFor([option.level], currentLevelScale);
  const label = formatLevel(option.level, newScale);
  return {
    newScale,
    label,
    title: match(option, "kind", {
      existing: () => `Use existing level ${label}`,
      closest: () => `Add level ${label}`,
      whole: () => `Add level ${label}`,
      snap: () => `Snap to level ${label}`,
    }),
    description:
      newScale !== currentLevelScale
        ? `Switch level system from 0-${currentLevelScale} to 0–${newScale}.`
        : `Under the current level system 0-${currentLevelScale}.`,
    action: match(option, "kind", {
      existing: () => "Create scale",
      closest: () => addLevel,
      whole: () => addLevel,
      snap: () => "Snap and create",
    }),
  };
};

function DialogContent({ close }: { close: () => void }) {
  const [input, setInput] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [levels, setLevels] = useAtom(atomLevels);
  const levelModel = useLevelModel();
  const { scales, addScale } = useUserData();
  const currentLevelScale = useAtomValue(atomLevelScale);

  const color = parseHexColor(input);
  const original = color && formatHex(color);

  const create = ({ level, scale }: ScaleOption) => {
    const nextLevels = insertLevel(levels, level);
    if (nextLevels !== levels) setLevels(nextLevels);
    addScale(scale);
    close();
  };

  const onSubmit = (evt: FormEvent) => {
    evt.preventDefault();
    if (color) setConfirming(true);
  };

  if (confirming && color) {
    const { hex, options } = planScaleFromColor(
      color,
      levels,
      scales.map((s) => s.name),
      levelModel,
    );
    const fits = options[0]?.kind === "existing";

    return (
      <div className="space-y-4">
        <p className="text-sm text-neutral-700">
          {!fits && (
            <span>
              No existing level has the luminance of{" "}
              <span className="font-mono uppercase">{hex}</span>.
            </span>
          )}
        </p>
        {options.map((option) => {
          const { title, action, label, description } = getOptionText(
            currentLevelScale,
            option,
          );
          return (
            <section
              key={option.kind}
              className="space-y-2 rounded-lg border p-3"
            >
              <h3 className="font-medium">{title}</h3>
              <p className="text-sm">{description}</p>
              <div className="grid grid-cols-2 font-mono text-xs">
                <Swatch label="Original" css={hex} hex={hex} />
                <Swatch
                  label={`Level ${label}`}
                  css={option.css}
                  hex={option.hex}
                />
              </div>
              <Button
                type="button"
                className={clsPrimary}
                // Lets Enter confirm when there is only one thing to do.
                autoFocus={options.length === 1}
                onClick={() => create(option)}
              >
                {action}
              </Button>
            </section>
          );
        })}
        <div className="flex justify-between gap-2">
          <Button
            type="button"
            className="btn"
            autoFocus={options.length > 1}
            onClick={() => setConfirming(false)}
          >
            <icons.ArrowLeft />
            Back
          </Button>
          <Button type="button" className="btn" onClick={close}>
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      <Field className="space-y-1">
        <Label className="text-sm">Hex code</Label>
        <div className="flex items-center gap-2">
          <Input
            autoFocus
            className="min-w-0 grow rounded-lg border p-2 font-mono"
            placeholder="#3b82f6"
            spellCheck={false}
            autoComplete="off"
            value={input}
            onChange={(evt) => setInput(evt.target.value)}
          />
          <div
            className="relative size-10 shrink-0 rounded-lg border focus-within:ring-2 focus-within:ring-blue-500"
            style={{ background: original }}
          >
            <input
              type="color"
              className="absolute inset-0 size-full cursor-pointer opacity-0"
              aria-label="Pick a color"
              title="Pick a color"
              // It only takes #rrggbb; this matches the text placeholder.
              value={original ?? "#3b82f6"}
              onChange={(evt) => setInput(evt.target.value)}
            />
          </div>
        </div>
        {/* Always one line tall, so typing never resizes the dialog. */}
        <p className="h-5 text-sm text-neutral-700" aria-live="polite">
          {!color && input.trim() && "Enter 3 or 6 hex digits."}
        </p>
      </Field>

      <div className="flex justify-end gap-2">
        <Button type="button" className="btn" onClick={close}>
          Cancel
        </Button>
        <Button type="submit" className={clsPrimary} disabled={!color}>
          Continue
        </Button>
      </div>
    </form>
  );
}

function Swatch({
  label,
  css,
  hex,
}: {
  label: string;
  css: string;
  hex: string;
}) {
  return (
    <figure
      className="flex h-16 flex-col justify-end p-2 swatch"
      style={{ "--swatch": css } as CSSProperties}
    >
      <figcaption>{label}</figcaption>
      <span>{hex}</span>
    </figure>
  );
}
