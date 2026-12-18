"use client";

import clsx from "clsx";
import { formatCss } from "culori";
import * as icons from "lucide-react";
import { CSSProperties } from "react";

import {
  formatLevel,
  lightnessOfLevel,
  newLevelAfter,
  newLevelBefore,
  yForLevel,
  type LevelScale,
} from "@/features/levels";

import { ActionMenu, ActionMenuItem, ActionMenuSeparator } from "./ActionMenu";

const clsCard = "relative w-32 rounded-lg";

/**
 * One card per level, filled with its gray. Plus cards at either end add a
 * level when the range isn't covered up to 0 or the max.
 */
export function LevelCards({
  levels,
  scale,
  selected,
  onAdd,
  onDelete,
}: {
  levels: number[];
  scale: LevelScale;
  selected: Set<number>;
  onAdd: (level: number) => void;
  onDelete: (level: number) => void;
}) {
  if (levels.length === 0)
    return <PlusCard level={0} scale={scale} onAdd={onAdd} />;
  const first = newLevelBefore(levels, 0, scale);
  const last = newLevelAfter(levels, levels.length - 1, scale);
  return (
    <ul className="flex flex-wrap gap-2">
      {first !== undefined && (
        <li>
          <PlusCard level={first} scale={scale} onAdd={onAdd} />
        </li>
      )}
      {levels.map((level, i) => {
        const before = newLevelBefore(levels, i, scale);
        const after = newLevelAfter(levels, i, scale);
        const label = formatLevel(level, scale);
        const l = lightnessOfLevel(level);
        return (
          <li
            key={level}
            className={clsx(
              clsCard,
              "swatch border border-zinc-900/10 px-3 pb-3 pt-6",
              selected.has(level) && "ring-2 ring-blue-500 ring-offset-2",
            )}
            style={
              {
                "--swatch": formatCss({ mode: "oklch", l, c: 0, h: 0 }),
              } as CSSProperties
            }
          >
            <div className="absolute right-0.5 top-0.5">
              <ActionMenu
                label={`Level ${label} actions`}
                buttonClassName="opacity-70 hover:bg-zinc-500/20 hover:opacity-100 data-[open]:bg-zinc-500/20"
              >
                <ActionMenuItem
                  disabled={before === undefined}
                  onClick={() => before !== undefined && onAdd(before)}
                >
                  <icons.BetweenVerticalStart /> New level before level {label}
                </ActionMenuItem>
                <ActionMenuItem
                  disabled={after === undefined}
                  onClick={() => after !== undefined && onAdd(after)}
                >
                  <icons.BetweenVerticalEnd /> New level after level {label}
                </ActionMenuItem>
                <ActionMenuSeparator />
                <ActionMenuItem
                  danger
                  disabled={levels.length <= 1}
                  onClick={() => onDelete(level)}
                >
                  <icons.Trash2 /> Delete level {label}
                </ActionMenuItem>
              </ActionMenu>
            </div>
            <p className="text-center text-xl tabular-nums">{label}</p>
            <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-2 font-mono text-xs tabular-nums">
              <dt className="font-sans opacity-70">Y</dt>
              <dd>{yForLevel(level).toFixed(3)}</dd>
              <dt className="font-sans opacity-70">L (gray)</dt>
              <dd>{l.toFixed(3)}</dd>
            </dl>
          </li>
        );
      })}
      {last !== undefined && (
        <li>
          <PlusCard level={last} scale={scale} onAdd={onAdd} />
        </li>
      )}
    </ul>
  );
}

function PlusCard({
  level,
  scale,
  onAdd,
}: {
  level: number;
  scale: LevelScale;
  onAdd: (level: number) => void;
}) {
  const label = formatLevel(level, scale);
  return (
    <button
      type="button"
      className={clsx(
        clsCard,
        "flex h-full min-h-28 items-center justify-center border border-dashed border-zinc-300 text-2xl text-zinc-400 hover:border-zinc-500 hover:text-zinc-900",
      )}
      aria-label={`Add level ${label}`}
      title={`Add level ${label}`}
      onClick={() => onAdd(level)}
    >
      <icons.CirclePlus />
    </button>
  );
}
