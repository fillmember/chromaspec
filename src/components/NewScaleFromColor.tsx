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

import { atomLevels, atomLevelScale } from "@/atoms/userdata";
import { useUserData } from "@/atoms/useUserData";
import { formatLevel, scaleFor } from "@/features/levels";
import {
  insertLevel,
  planScaleFromColor,
  type ScaleOption,
} from "@/features/scaleFromColor";
import { parseHexColor } from "@/utils/color";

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

const addLevel = "Add level and create";

/** How each kind of option reads. */
const describe = (
  { kind, hex }: ScaleOption,
  label: number,
  original: string,
) =>
  ({
    existing: {
      title: `Use level ${label}`,
      text:
        hex === original
          ? "This level gives exactly your color."
          : "Your color changes very slightly.",
      action: "Create scale",
    },
    closest: {
      title: `Add level ${label}`,
      text:
        hex === original
          ? "The closest level. It gives exactly your color."
          : "The closest level to your color.",
      action: addLevel,
    },
    whole: {
      title: `Add level ${label}`,
      text: "A rounder number. Compare the colors below.",
      action: addLevel,
    },
    snap: {
      title: `Snap to level ${label}`,
      text: "Uses the nearest level you already have.",
      action: "Snap and create",
    },
  })[kind];

/**
 * Step one takes the hex code. Step two confirms: one option when a level
 * already fits, otherwise a choice between adding a level and snapping.
 */
function ColorForm({ close }: { close: () => void }) {
  const [input, setInput] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [levels, setLevels] = useAtom(atomLevels);
  const { scales, addScale } = useUserData();
  const levelScale = useAtomValue(atomLevelScale);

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
    );
    const fits = options[0]?.kind === "existing";

    return (
      <div className="space-y-4">
        <p className="text-sm text-zinc-600">
          {fits ? "A level already fits " : "No level has the lightness of "}
          <span className="font-mono">{hex}</span> ({(color.l * 100).toFixed(2)}
          %).
          {!fits && " A new level is added to every scale."}
        </p>
        {options.map((option) => {
          // A level with a decimal can only be written on 0–1000.
          const after = scaleFor([option.level], levelScale);
          const label = formatLevel(option.level, after);
          const { title, text, action } = describe(option, label, hex);
          return (
            <section
              key={option.kind}
              className="space-y-2 rounded-lg border p-3"
            >
              <h3 className="font-medium">{title}</h3>
              <p className="text-sm text-zinc-600">{text}</p>
              {after !== levelScale && (
                <p className="text-sm font-medium">
                  Switches the whole palette to 0–1000.
                </p>
              )}
              <div className="grid grid-cols-2 font-mono text-xs">
                <Sample label="Original" css={hex} hex={hex} />
                <Sample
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
            className="min-w-0 flex-grow rounded-lg border p-2 font-mono"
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
        <p className="h-5 text-sm text-zinc-600" aria-live="polite">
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
      className="swatch flex h-16 flex-col justify-end p-2"
      style={{ "--swatch": css } as CSSProperties}
    >
      <figcaption>{label}</figcaption>
      <span>{hex}</span>
    </figure>
  );
}
