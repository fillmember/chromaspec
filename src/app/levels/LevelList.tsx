import { Input } from "@headlessui/react";
import clsx from "clsx";
import { formatCss } from "culori";
import * as icons from "lucide-react";
import { CSSProperties } from "react";

import { useLevelModel } from "@/atoms/useLevelModel";
import {
  ActionMenu,
  ActionMenuItem,
  ActionMenuSeparator,
} from "@/components/ActionMenu";
import {
  formatLevel,
  lightnessOfLevel,
  type LevelScale,
} from "@/features/levels";

import { LevelStats } from "./LevelStats";
import { useLevelInput } from "./useLevelInput";
import { newLevelAfter, newLevelBefore } from "./utils";

const cardClassName =
  "relative w-32 rounded-lg border border-neutral-10 px-3 pt-6 pb-3 swatch overflow-hidden";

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
  const levelModel = useLevelModel();
  const newLevelsBefore = levels.map((_, i) =>
    newLevelBefore(levels, i, scale, levelModel),
  );
  const newLevelsAfter = levels.map((_, i) =>
    newLevelAfter(levels, i, scale, levelModel),
  );
  const levelBeforeFirst = newLevelsBefore[0];
  const levelAfterLast = newLevelsAfter[levels.length - 1];
  return (
    <ul className="flex flex-wrap place-content-center-safe gap-2">
      {levelBeforeFirst !== undefined && (
        <li>
          <AddLevelAtEnd level={levelBeforeFirst} scale={scale} onAdd={onAdd} />
        </li>
      )}
      {levels.map((level, i) => {
        const levelText = formatLevel(level, scale);
        const grayLightness = lightnessOfLevel(level, levelModel);
        return (
          <li
            key={level}
            className={clsx(
              cardClassName,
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
            <div className="absolute top-0 right-0">
              <ActionMenu
                label={`Level ${levelText} actions`}
                buttonClassName="hover:bg-(--swatch-fg-5) hover:text-(--swatch) data-open:bg-(--swatch-fg-5) data-open:text-(--swatch) rounded-tr-none!"
              >
                <ActionMenuItem
                  disabled={newLevelsBefore[i] === undefined}
                  onClick={() =>
                    newLevelsBefore[i] !== undefined &&
                    onAdd(newLevelsBefore[i])
                  }
                >
                  New level before {levelText}
                </ActionMenuItem>
                <ActionMenuItem
                  disabled={newLevelsAfter[i] === undefined}
                  onClick={() =>
                    newLevelsAfter[i] !== undefined && onAdd(newLevelsAfter[i])
                  }
                >
                  New level after {levelText}
                </ActionMenuItem>
                <ActionMenuSeparator />
                <ActionMenuItem
                  variant="danger"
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
              labelClassName="text-(--swatch-fg-2)"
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
      className="mt-2 mb-4 block w-full appearance-none border-b border-dashed border-current bg-transparent text-center text-2xl tabular-nums outline-hidden transition-colors [-moz-appearance:textfield] hover:border-solid focus:border-solid focus:shadow-[0_1px_0_currentColor] data-invalid:border-red-600 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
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
        "flex h-full min-h-28 items-center justify-center border border-dashed border-neutral-100 text-2xl text-neutral-300 hover:border-neutral-500 hover:text-neutral-950",
      )}
      aria-label={`Add level ${levelText}`}
      title={`Add level ${levelText}`}
      onClick={() => onAdd(level)}
    >
      <icons.CirclePlus />
    </button>
  );
}
