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
  shortestLevel,
  snapMatters,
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

/**
 * Step one takes the hex code. Step two confirms: one option when a level
 * already fits, otherwise a choice between adding a level and snapping.
 */
function ColorForm({ close }: { close: () => void }) {
  const [input, setInput] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [levels, setLevels] = useAtom(atomLevels);
  const { scales, addScale } = useUserData();

  const color = hexToOklch(input);
  const exact = color && levelForLightness(color.l);
  const nearest = exact === undefined ? undefined : nearestLevel(levels, exact);
  const original = color && formatHex(color);

  /** The scale this colour makes at `level`, and its swatch there. */
  const build = (level: number) => {
    const scale = scaleFromColor(
      color!,
      level,
      scales.map((s) => s.name),
    );
    return { scale, swatch: computeScale(scale, [level]).swatches[0] };
  };

  const create = (level: number) => {
    const nextLevels = insertLevel(levels, level);
    if (nextLevels !== levels) setLevels(nextLevels);
    addScale(build(level).scale);
    close();
  };

  const onSubmit = (evt: FormEvent) => {
    evt.preventDefault();
    if (color) setConfirming(true);
  };

  if (confirming && color && exact !== undefined) {
    /** An existing level that is as good as a new one, so nothing to choose. */
    const fits =
      nearest !== undefined &&
      !snapMatters(exact, nearest, original!, build(nearest).swatch.hex)
        ? nearest
        : undefined;
    const shortest = shortestLevel(
      exact,
      (level) => build(level).swatch.hex === original,
    );
    const whole = Math.round(exact);
    const options =
      fits !== undefined
        ? [
            {
              level: fits,
              title: `Use level ${fits}`,
              text:
                build(fits).swatch.hex === original
                  ? "This level gives exactly your color."
                  : "Your color changes very slightly.",
              action: "Create scale",
            },
          ]
        : [
            {
              level: shortest,
              title: `Add level ${shortest}`,
              text: "The shortest level number that matches your color.",
              action: "Add level and create",
            },
            // The same level twice would be no choice.
            whole !== shortest && {
              level: whole,
              title: `Add level ${whole}`,
              text: "A whole number. Compare the colors below.",
              action: "Add level and create",
            },
            nearest !== undefined && {
              level: nearest,
              title: `Snap to level ${nearest}`,
              text: "Uses the nearest level you already have.",
              action: "Snap and create",
            },
          ].filter((option) => !!option);

    return (
      <div className="space-y-4">
        <p className="text-sm text-zinc-600">
          {fits === undefined
            ? "No level has the lightness of "
            : "A level already fits "}
          <span className="font-mono">{original}</span> (
          {(color.l * 100).toFixed(2)}%).
          {fits === undefined && " A new level is added to every scale."}
        </p>
        {options.map(({ level, title, text, action }) => {
          const { css, hex } = build(level).swatch;
          return (
            <section key={title} className="space-y-2 rounded-lg border p-3">
              <h3 className="font-medium">{title}</h3>
              <p className="text-sm text-zinc-600">{text}</p>
              <div className="grid grid-cols-2 font-mono text-xs">
                <Sample label="Original" css={original!} hex={original!} />
                <Sample label={`Level ${level}`} css={css} hex={hex} />
              </div>
              <Button
                type="button"
                className={clsPrimary}
                // Lets Enter confirm when there is only one thing to do.
                autoFocus={options.length === 1}
                onClick={() => create(level)}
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
          {/* The native input is invisible so that no colour looks chosen
              before there is one; clicking it opens the OS colour picker. */}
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
