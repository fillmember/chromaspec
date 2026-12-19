import clsx from "clsx";
import { floor } from "lodash";
import { useMemo } from "react";

import { useFormatLevel } from "@/atoms/useFormatLevel";
import { ScaleDataWithComputedData, swatchContrast } from "@/atoms/userdata";

const tier = (ratio: number) =>
  ratio >= 7
    ? "bg-neutral-900 text-white"
    : ratio >= 4.5
      ? "bg-neutral-600 text-white"
      : ratio >= 3
        ? "bg-neutral-300 text-neutral-900"
        : "text-neutral-400";

/**
 * For every background level × text level, the worst contrast over every
 * pair of scales (any hue on any hue). A level pair that passes here passes
 * for whichever scales you use it with.
 */
export function LevelContrastTable({
  scales,
  levels,
  selected,
  selectedColors,
  onSelect,
}: {
  scales: ScaleDataWithComputedData[];
  levels: number[];
  /** [background level index, text level index] of the current pair. */
  selected: [number, number];
  /** CSS colours of the current pair; the selected cell is painted with them. */
  selectedColors: { bg: string; fg: string };
  onSelect: (bgLevel: number, fgLevel: number) => void;
}) {
  const format = useFormatLevel();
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
      <h3 className="sr-only">Contrast chart</h3>
      <div className="overflow-x-auto">
        <table className="w-full table-fixed border-collapse font-mono text-xs tabular-nums">
          <thead>
            <tr>
              <th className="w-20 p-1 text-left font-normal text-neutral-500">
                bg \ text
              </th>
              {levels.map((level, j) => (
                <th
                  key={j}
                  scope="col"
                  className={clsx(
                    "p-1",
                    j === selected[1]
                      ? "bg-neutral-900 font-bold text-white"
                      : "font-normal text-neutral-500",
                  )}
                >
                  {format(level)}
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
                    "p-1 text-left",
                    i === selected[0]
                      ? "bg-neutral-900 font-bold text-white"
                      : "font-normal text-neutral-500",
                  )}
                >
                  {format(level)}
                </th>
                {levels.map((_fg, j) => {
                  const r = worst[i][j];
                  const isSelected = i === selected[0] && j === selected[1];
                  return (
                    <td
                      key={j}
                      className={clsx(
                        "border border-white p-0",
                        isSelected && "relative z-10",
                      )}
                    >
                      <button
                        type="button"
                        className={clsx(
                          "block w-full px-1 py-2 text-center",
                          isSelected
                            ? "font-bold outline-solid outline-[3px] outline-offset-[-3px] outline-neutral-900"
                            : tier(r),
                        )}
                        style={
                          isSelected
                            ? {
                                background: selectedColors.bg,
                                color: selectedColors.fg,
                              }
                            : undefined
                        }
                        aria-current={isSelected || undefined}
                        aria-label={
                          i === j
                            ? `Background and text ${format(level)}: same level`
                            : `Background ${format(level)}, text ${format(levels[j])}: at least ${floor(r, 1).toFixed(1)} to 1`
                        }
                        onClick={() => onSelect(i, j)}
                      >
                        <div
                          className={clsx(
                            "transition",
                            isSelected && "scale-125",
                          )}
                        >
                          {i === j ? "–" : floor(r, 1).toFixed(1)}
                        </div>
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-600">
        <Key className="bg-neutral-900" label="≥ 7 AAA" />
        <Key className="bg-neutral-600" label="≥ 4.5 AA" />
        <Key className="bg-neutral-300" label="≥ 3 large text" />
        <Key className="border border-neutral-300" label="< 3" />
        <span className="grow" />
        <span>
          contrast ratio shown here is the lowest across all scale pairs,
          rounded down
        </span>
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
