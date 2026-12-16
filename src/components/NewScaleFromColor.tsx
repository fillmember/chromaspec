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
import { useAtom } from "jotai/react";
import * as icons from "lucide-react";
import { CSSProperties, FormEvent, useState } from "react";

import { atomLevels, computeScale } from "@/atoms/userdata";
import { useUserData } from "@/atoms/useUserData";
import {
  hexToOklch,
  insertLevel,
  levelForLightness,
  nearestLevel,
  scaleFromColor,
} from "@/features/scaleFromColor";

const clsPrimary =
  "btn justify-center border-zinc-900 bg-zinc-900 text-white hover:bg-zinc-700 disabled:opacity-40";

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
            <ColorForm close={() => setOpen(false)} />
          </DialogPanel>
        </div>
      </Dialog>
    </>
  );
}

function ColorForm({ close }: { close: () => void }) {
  const [input, setInput] = useState("");
  const [levels, setLevels] = useAtom(atomLevels);
  const { scales, addScale } = useUserData();

  const color = hexToOklch(input);
  const exact = color && levelForLightness(color.l);
  const exists = exact !== undefined && levels.includes(exact);
  const nearest = exact === undefined ? undefined : nearestLevel(levels, exact);

  /** The scale this colour makes at `level`, and its swatch there. */
  const build = (level: number) => {
    const nextLevels = insertLevel(levels, level);
    const scale = scaleFromColor(
      color!,
      level,
      scales.map((s) => s.name),
    );
    return {
      scale,
      nextLevels,
      swatch: computeScale(scale, [level]).swatches[0],
    };
  };

  const create = (level: number) => {
    const { scale, nextLevels } = build(level);
    if (nextLevels !== levels) setLevels(nextLevels);
    addScale(scale);
    close();
  };

  // Enter creates straight away only when there is nothing to choose.
  const onSubmit = (evt: FormEvent) => {
    evt.preventDefault();
    if (exists) create(exact);
  };

  const original = input.trim().replace(/^#?/, "#");
  const snapped =
    color && !exists && nearest !== undefined ? build(nearest) : undefined;

  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      <Field className="space-y-1">
        <Label className="text-sm">Hex code</Label>
        <div className="flex items-center gap-2">
          <Input
            autoFocus
            className="min-w-0 flex-grow rounded-lg border p-2 font-mono"
            placeholder="#3b82f6"
            spellCheck={false}
            autoComplete="off"
            value={input}
            onChange={(evt) => setInput(evt.target.value)}
          />
          <div
            className="size-10 shrink-0 rounded-lg border"
            style={{ background: color ? original : undefined }}
            aria-hidden
          />
        </div>
      </Field>

      <p className="text-sm text-zinc-600" aria-live="polite">
        {!color
          ? input.trim() && "Enter 3 or 6 hex digits."
          : `OKLCH lightness ${(color.l * 100).toFixed(2)}%, chroma ${(color.c ?? 0).toFixed(3)}, hue ${(color.h ?? 0).toFixed(1)}. ` +
            (exists
              ? `Level ${exact} has this lightness.`
              : "No level has this lightness.")}
      </p>

      {color && !exists && (
        <>
          <section className="space-y-2 rounded-lg border p-3">
            <h3 className="font-medium">Add level {exact}</h3>
            <p className="text-sm text-zinc-600">
              Keeps your color’s lightness. Every scale gets the new level.
            </p>
            <Button
              type="button"
              className={clsPrimary}
              onClick={() => create(exact!)}
            >
              Add level and create
            </Button>
          </section>
          {snapped && (
            <section className="space-y-2 rounded-lg border p-3">
              <h3 className="font-medium">Snap to level {nearest}</h3>
              <p className="text-sm text-zinc-600">
                Changes your color’s lightness to the nearest level.
              </p>
              <div className="grid grid-cols-2 font-mono text-xs">
                <Sample
                  label="Original"
                  css={original}
                  hex={original.toLowerCase()}
                />
                <Sample
                  label={`Level ${nearest}`}
                  css={snapped.swatch.css}
                  hex={snapped.swatch.hex}
                />
              </div>
              <Button
                type="button"
                className={clsPrimary}
                onClick={() => create(nearest!)}
              >
                Snap and create
              </Button>
            </section>
          )}
        </>
      )}

      <div className="flex justify-end gap-2">
        <Button type="button" className="btn" onClick={close}>
          Cancel
        </Button>
        {(!color || exists) && (
          <Button type="submit" className={clsPrimary} disabled={!exists}>
            Create scale
          </Button>
        )}
      </div>
    </form>
  );
}

function Sample({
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
      className="swatch flex h-24 flex-col justify-end p-2"
      style={{ "--swatch": css } as CSSProperties}
    >
      <figcaption>{label}</figcaption>
      <span>{hex}</span>
    </figure>
  );
}
