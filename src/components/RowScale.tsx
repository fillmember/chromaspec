"use client";

import {
  Button,
  Dialog,
  DialogPanel,
  DialogTitle,
  Field,
  Fieldset,
  Input,
  Label,
  Menu,
  MenuButton,
  MenuItem,
  MenuItems,
  MenuSeparator,
  Popover,
  PopoverButton,
  PopoverPanel,
} from "@headlessui/react";
import clsx from "clsx";
import { useAtom } from "jotai";
import * as icons from "lucide-react";
import { DOMAttributes, useState } from "react";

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
  exportScalesAsSVG,
  ScaleData,
  ScaleDataWithComputedData,
  Swatch,
} from "@/atoms/userdata";
import { autoName } from "@/features/autoName";
import { useCopy } from "@/utils/hooks";

import { ChromaCurveChart } from "./ChromaCurveChart";
import { RadioGroup, RadioOption } from "./RadioGroup";
import { HueSlider, Slider } from "./Slider";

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

/**
 * One scale on the Scales page: its controls, then one cell per level. It
 * renders `display: contents`, so the cells line up with the page's grid.
 */
/** What a scale's row can do to the list; absent moves are unavailable. */
export interface RowActions {
  deleteScale: () => void;
  duplicateScale: () => void;
  addAbove: () => void;
  addBelow: () => void;
  moveUp?: () => void;
  moveDown?: () => void;
}

export function RowScale(
  props: IRowScale &
    RowActions & {
      /** Pointer handlers for the grip that drags the row to reorder it. */
      grip: DOMAttributes<HTMLButtonElement>;
      /** This row is being dragged. */
      dragging?: boolean;
    },
) {
  const { scale, updateScale, grip, dragging } = props;
  return (
    <div
      className={clsx("contents", dragging && "[&>*]:opacity-40")}
      role="row"
    >
      <header
        className="col-span-full space-y-1 pb-1 pt-4 md:col-span-1 md:py-1 md:pr-4"
        role="rowheader"
      >
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="-ml-1 shrink-0 cursor-grab touch-none rounded p-0.5 text-zinc-300 hover:text-zinc-700 active:cursor-grabbing"
            aria-label={`Drag to reorder ${scale.name}`}
            {...grip}
          >
            <icons.GripVertical />
          </button>
          <FieldName
            className={clsx(clsHeaderField, "min-w-0 flex-grow")}
            labelClassName="sr-only"
            {...props}
          />
          <ScaleMenu {...props} />
        </div>
        <HueSlider
          value={scale.hue}
          setValue={(hue) => updateScale({ hue })}
          clsField={clsHeaderField}
          clsInput="w-full"
          clsLabel="w-10 shrink-0"
          clsOutput="font-mono w-8 shrink-0 text-right text-sm tabular-nums"
        />
        <ChromaPopover {...props} />
      </header>
      {scale.swatches.map((swatch) => (
        <SwatchCell key={swatch.level} swatch={swatch} name={scale.name} />
      ))}
    </div>
  );
}

/** Anything P3 can show that sRGB (and so `hex`) cannot. */
export const isOutsideSRGB = (swatch: Swatch) =>
  swatch.oklch.c - swatch.srgb.c > 5e-4;

/** WCAG luminance above which black text reads better than white. */
export const onSwatchText = (swatch: Swatch) =>
  swatch.luminance > 0.18 ? "text-zinc-900" : "text-white";

function SwatchCell({ swatch, name }: { swatch: Swatch; name: string }) {
  const { level, oklch, hex, css } = swatch;
  const [copied, copy] = useCopy();
  const outside = isOutsideSRGB(swatch);
  return (
    <div
      role="cell"
      className={clsx(
        "group relative min-h-16 font-mono text-[11px] leading-tight",
        onSwatchText(swatch),
      )}
      style={{ background: css }}
    >
      {outside && (
        <svg
          className="pointer-events-none absolute bottom-0 right-0 size-6 md:size-8"
          viewBox="0 0 10 10"
          aria-hidden
        >
          <title>sRGB</title>
          <polygon points="10,0 10,10 0,10" fill={hex} />
          <line
            x1="10"
            y1="0"
            x2="0"
            y2="10"
            stroke="currentColor"
            strokeOpacity="0.35"
            strokeWidth="0.4"
          />
        </svg>
      )}
      <button
        type="button"
        className="absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-current"
        title={`${name} ${level}: ${css}`}
        aria-label={`Copy ${name} ${level} as OKLCH`}
        onClick={() => copy(css, "css")}
      />
      <span className="pointer-events-none absolute right-1.5 top-1.5 opacity-0 transition-opacity group-hover:opacity-70">
        {copied === "css" ? <icons.Check /> : <icons.Copy />}
      </span>
      <dl className="pointer-events-none absolute bottom-1.5 left-1.5 grid max-md:hidden">
        <dt className="sr-only">Chroma</dt>
        <dd className="opacity-70">{oklch.c.toFixed(3)}</dd>
        <dt className="sr-only">Hex</dt>
        <dd>
          <button
            type="button"
            className="pointer-events-auto -mx-0.5 rounded-sm px-0.5 uppercase hover:underline"
            title={outside ? "sRGB" : undefined}
            aria-label={`Copy ${name} ${level} as hex`}
            onClick={() => copy(hex, "hex")}
          >
            {copied === "hex" ? (
              <icons.Check className="inline" />
            ) : (
              hex.slice(1)
            )}
          </button>
        </dd>
      </dl>
    </div>
  );
}

function ScaleMenu({
  scale,
  deleteScale,
  duplicateScale,
  addAbove,
  addBelow,
  moveUp,
  moveDown,
}: IRowScale & RowActions) {
  const [confirming, setConfirming] = useState(false);
  const clsItem =
    "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left data-[focus]:bg-zinc-100";
  const clsItemMove = clsx(clsItem, "data-[disabled]:opacity-40");
  return (
    <>
      <Menu>
        <MenuButton
          className="shrink-0 rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 data-[open]:bg-zinc-100"
          aria-label={`${scale.name} actions`}
        >
          <icons.EllipsisVertical />
        </MenuButton>
        <MenuItems
          anchor="bottom end"
          transition
          className="z-20 w-48 rounded-lg border bg-white p-1 text-sm shadow-lg transition duration-100 [--anchor-gap:4px] focus:outline-none data-[closed]:scale-95 data-[closed]:opacity-0"
        >
          <MenuItem>
            <button className={clsItem} onClick={addAbove}>
              <icons.BetweenHorizontalStart /> Add scale above
            </button>
          </MenuItem>
          <MenuItem>
            <button className={clsItem} onClick={addBelow}>
              <icons.BetweenHorizontalEnd /> Add scale below
            </button>
          </MenuItem>
          <MenuItem>
            <button className={clsItem} onClick={duplicateScale}>
              <icons.CopyPlus /> Duplicate
            </button>
          </MenuItem>
          <MenuSeparator className="my-1 h-px bg-zinc-200" />
          <MenuItem disabled={!moveUp}>
            <button className={clsItemMove} onClick={moveUp}>
              <icons.ArrowUp /> Move up
            </button>
          </MenuItem>
          <MenuItem disabled={!moveDown}>
            <button className={clsItemMove} onClick={moveDown}>
              <icons.ArrowDown /> Move down
            </button>
          </MenuItem>
          <MenuSeparator className="my-1 h-px bg-zinc-200" />
          <MenuItem>
            <button
              className={clsItem}
              onClick={() =>
                navigator.clipboard.writeText(exportScalesAsSVG([scale]))
              }
            >
              <icons.Copy /> Copy SVG
            </button>
          </MenuItem>
          <MenuItem>
            <button
              className={clsx(clsItem, "text-red-700")}
              onClick={() => setConfirming(true)}
            >
              <icons.Trash2 /> Delete
            </button>
          </MenuItem>
        </MenuItems>
      </Menu>
      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        className="relative z-50"
      >
        <div className="fixed inset-0 flex items-center justify-center bg-black/10 p-4">
          <DialogPanel className="space-y-4 rounded-xl border bg-white p-4 shadow-xl">
            <DialogTitle className="text-lg">
              Delete <b>{scale.name}</b>?
            </DialogTitle>
            <div className="flex justify-end gap-2">
              <Button
                className="btn"
                autoFocus
                onClick={() => setConfirming(false)}
              >
                Cancel
              </Button>
              <Button
                className="btn border-red-800 bg-red-700 text-white hover:bg-red-800"
                onClick={() => {
                  setConfirming(false);
                  deleteScale();
                }}
              >
                <icons.Trash2 /> Delete
              </Button>
            </div>
          </DialogPanel>
        </div>
      </Dialog>
    </>
  );
}

/** The chroma curve as drawn by the swatches, for a button-sized preview. */
export function ChromaSparkline({
  swatches,
  className,
}: {
  swatches: Swatch[];
  className?: string;
}) {
  const W = 48;
  const H = 14;
  const cMax = 0.37;
  const points = swatches
    .map(
      (s, i) =>
        `${((i / Math.max(1, swatches.length - 1)) * W).toFixed(1)},${(H - (Math.min(s.oklch.c, cMax) / cMax) * H).toFixed(1)}`,
    )
    .join(" ");
  return (
    <svg
      viewBox={`-1 -1 ${W + 2} ${H + 2}`}
      className={clsx("h-4 w-12 overflow-visible", className)}
      aria-hidden
    >
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ChromaPopover(props: IRowScale) {
  const { scale } = props;
  const peak = Math.max(...scale.swatches.map((s) => s.oklch.c), 0);
  return (
    <Popover>
      <PopoverButton
        className={clsx(clsHeaderField, "w-full data-[open]:bg-zinc-200")}
      >
        <span className="w-10 shrink-0 text-left">Chroma</span>
        <ChromaSparkline
          swatches={scale.swatches}
          className="flex-grow text-zinc-500"
        />
        <span className="w-8 shrink-0 text-right font-mono text-sm tabular-nums">
          {peak.toFixed(2).replace(/^0/, "")}
        </span>
      </PopoverButton>
      <PopoverPanel
        anchor="bottom start"
        transition
        className="z-20 w-[32rem] rounded-lg border bg-white p-4 shadow-lg transition duration-150 [--anchor-gap:4px] data-[closed]:scale-90 data-[closed]:opacity-0 max-md:w-[calc(100vw-2rem)]"
      >
        <ChromaCurveEditor {...props} />
      </PopoverPanel>
    </Popover>
  );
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
