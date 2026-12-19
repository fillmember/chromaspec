"use client";

import { Input } from "@headlessui/react";
import clsx from "clsx";
import { formatCss } from "culori";
import * as icons from "lucide-react";
import { CSSProperties } from "react";

import {
  formatLevel,
  lightnessOfLevel,
  newLevelAfter,
  newLevelBefore,
  type LevelScale,
} from "@/features/levels";

import { ActionMenu, ActionMenuItem, ActionMenuSeparator } from "./ActionMenu";
import { LevelStats } from "./LevelStats";
import { useLevelInput } from "./useLevelInput";

const cardClassName = "relative w-32 rounded-lg";

/**
 * Every level, each shown as a card filled with its gray, to edit, add next
 * to or delete. At either end, a button adds a level when the range isn't
 * covered up to 0 or the max.
 */
export function LevelList({
  levels,
  scale,
  selected,
  onAdd,
  onMove,
  onDelete,
}: {
  levels: number[];
  scale: LevelScale;
  selected: Set<number>;
  onAdd: (level: number) => void;
  onMove: (from: number, to: number) => void;
  onDelete: (level: number) => void;
}) {
  const newLevelsBefore = levels.map((_, i) =>
    newLevelBefore(levels, i, scale),
  );
  const newLevelsAfter = levels.map((_, i) => newLevelAfter(levels, i, scale));
  const levelBeforeFirst = newLevelsBefore[0];
  const levelAfterLast = newLevelsAfter[levels.length - 1];
  return (
    <ul className="flex flex-wrap gap-2">
      {levelBeforeFirst !== undefined && (
        <li>
          <AddLevelAtEnd level={levelBeforeFirst} scale={scale} onAdd={onAdd} />
        </li>
      )}
      {levels.map((level, i) => {
        const levelText = formatLevel(level, scale);
        const grayLightness = lightnessOfLevel(level);
        return (
          <li
            key={level}
            className={clsx(
              cardClassName,
              "swatch border border-zinc-900/10 px-3 pb-3 pt-6",
              selected.has(level) && "ring-2 ring-blue-500 ring-offset-2",
            )}
            style={
              {
                "--swatch": formatCss({
                  mode: "oklch",
                  l: grayLightness,
                  c: 0,
                  h: 0,
                }),
              } as CSSProperties
            }
          >
            <div className="absolute right-0.5 top-0.5">
              <ActionMenu
                label={`Level ${levelText} actions`}
                buttonClassName="opacity-70 hover:bg-zinc-500/20 hover:opacity-100 data-[open]:bg-zinc-500/20"
              >
                <ActionMenuItem
                  disabled={newLevelsBefore[i] === undefined}
                  onClick={() =>
                    newLevelsBefore[i] !== undefined &&
                    onAdd(newLevelsBefore[i])
                  }
                >
                  <icons.BetweenVerticalStart /> New level newLevelsBefore level{" "}
                  {levelText}
                </ActionMenuItem>
                <ActionMenuItem
                  disabled={newLevelsAfter[i] === undefined}
                  onClick={() =>
                    newLevelsAfter[i] !== undefined && onAdd(newLevelsAfter[i])
                  }
                >
                  <icons.BetweenVerticalEnd /> New level newLevelsAfter level{" "}
                  {levelText}
                </ActionMenuItem>
                <ActionMenuSeparator />
                <ActionMenuItem
                  danger
                  disabled={levels.length <= 1}
                  onClick={() => onDelete(level)}
                >
                  <icons.Trash2 /> Delete level {levelText}
                </ActionMenuItem>
              </ActionMenu>
            </div>
            <LevelNumberInput
              level={level}
              levels={levels}
              scale={scale}
              onMove={onMove}
            />
            <LevelStats
              level={level}
              className="mt-2"
              labelClassName="opacity-70"
            />
          </li>
        );
      })}
      {levelAfterLast !== undefined && (
        <li>
          <AddLevelAtEnd level={levelAfterLast} scale={scale} onAdd={onAdd} />
        </li>
      )}
    </ul>
  );
}

/** A level's number, editable in place. */
function LevelNumberInput({
  level,
  levels,
  scale,
  onMove,
}: {
  level: number;
  levels: number[];
  scale: LevelScale;
  onMove: (from: number, to: number) => void;
}) {
  const { inputProps } = useLevelInput({ level, levels, scale, onMove });
  return (
    <Input
      {...inputProps}
      aria-label={`Level ${formatLevel(level, scale)}`}
      className="block w-full appearance-none border-b border-zinc-500/30 bg-transparent text-center text-xl tabular-nums outline-none transition-colors [-moz-appearance:textfield] hover:border-zinc-500/70 focus:border-current data-[invalid]:border-red-600 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
    />
  );
}

/** Adds a level below the lowest or above the highest. */
function AddLevelAtEnd({
  level,
  scale,
  onAdd,
}: {
  level: number;
  scale: LevelScale;
  onAdd: (level: number) => void;
}) {
  const levelText = formatLevel(level, scale);
  return (
    <button
      type="button"
      className={clsx(
        cardClassName,
        "flex h-full min-h-28 items-center justify-center border border-dashed border-zinc-300 text-2xl text-zinc-400 hover:border-zinc-500 hover:text-zinc-900",
      )}
      aria-label={`Add level ${levelText}`}
      title={`Add level ${levelText}`}
      onClick={() => onAdd(level)}
    >
      <icons.CirclePlus />
    </button>
  );
}
