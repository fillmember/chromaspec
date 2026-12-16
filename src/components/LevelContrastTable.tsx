"use client";

import { ScaleDataWithComputedData, swatchContrast } from "@/atoms/userdata";
import clsx from "clsx";
import { useMemo } from "react";

const tier = (ratio: number) =>
  ratio >= 7
    ? "bg-zinc-900 text-white"
    : ratio >= 4.5
      ? "bg-zinc-600 text-white"
      : ratio >= 3
        ? "bg-zinc-300 text-zinc-900"
        : "text-zinc-400";

/**
 * For every background level × text level, the worst contrast over every
 * pair of scales (any hue on any hue). A level pair that passes here passes
 * for whichever scales you use it with.
 */
export function LevelContrastTable({
  scales,
  levels,
  selected,
  onSelect,
}: {
  scales: ScaleDataWithComputedData[];
  levels: number[];
  /** [background level index, text level index] of the current pair. */
  selected: [number, number];
  onSelect: (bgLevel: number, fgLevel: number) => void;
}) {
  const worst = useMemo(
    () =>
      levels.map((_bg, i) =>
        levels.map((_fg, j) => {
          let min = Infinity;
          for (const a of scales)
            for (const b of scales)
              min = Math.min(min, swatchContrast(a.swatches[i], b.swatches[j]));
          return min;
        }),
      ),
    [scales, levels],
  );

  return (
    <section className="space-y-3">
      <header>
        <h3 className="text-lg font-medium">Every hue on every hue</h3>
        <p className="text-sm text-zinc-600">
          The worst contrast for each level pair across all {scales.length}{" "}
          scales, so a pair that passes here passes with any of them. Rows are
          the background level, columns the text level. Click a cell to try it
          above.
        </p>
      </header>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse font-mono text-xs tabular-nums">
          <thead>
            <tr>
              <th className="p-1 text-left font-normal text-zinc-500">
                bg \ text
              </th>
              {levels.map((level, j) => (
                <th
                  key={j}
                  scope="col"
                  className={clsx(
                    "p-1 font-normal",
                    j === selected[1] ? "text-zinc-900" : "text-zinc-500",
                  )}
                >
                  {level}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {levels.map((level, i) => (
              <tr key={i}>
                <th
                  scope="row"
                  className={clsx(
                    "p-1 text-left font-normal",
                    i === selected[0] ? "text-zinc-900" : "text-zinc-500",
                  )}
                >
                  {level}
                </th>
                {levels.map((_fg, j) => {
                  const r = worst[i][j];
                  const isSelected = i === selected[0] && j === selected[1];
                  return (
                    <td key={j} className="border border-white p-0">
                      <button
                        type="button"
                        className={clsx(
                          "block w-full px-1 py-2 text-center",
                          tier(r),
                          isSelected &&
                            "shadow-[inset_0_0_0_2px_white,inset_0_0_0_4px_#18181b]",
                        )}
                        aria-label={`Background ${level}, text ${levels[j]}: at least ${(Math.floor(r * 10) / 10).toFixed(1)} to 1`}
                        onClick={() => onSelect(i, j)}
                      >
                        {i === j ? "–" : (Math.floor(r * 10) / 10).toFixed(1)}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-600">
        <Key className="bg-zinc-900" label="≥ 7 AAA" />
        <Key className="bg-zinc-600" label="≥ 4.5 AA" />
        <Key className="bg-zinc-300" label="≥ 3 large text" />
        <Key className="border border-zinc-300" label="< 3" />
      </p>
    </section>
  );
}

const Key = ({ className, label }: { className: string; label: string }) => (
  <span className="inline-flex items-center gap-1.5">
    <span className={clsx("inline-block size-3", className)} />
    {label}
  </span>
);
