/*
 * Columns of the Combinations swatch grid: one per level, plus pure white
 * before them and pure black after them when the levels don't already reach
 * 0 or 100. White and black are the same for every scale, so they are one
 * cell spanning all rows.
 */
import type { ScaleDataWithComputedData, Swatch } from "@/atoms/userdata";

export type PickerColumn =
  | { kind: "level"; level: number; /** Index into `levels`. */ index: number }
  | { kind: "white" | "black" };

/** Written out by hand: add any new `Swatch` field here too. */
const pure = (l: 0 | 1): Swatch => {
  const oklch = { mode: "oklch" as const, l, c: 0, h: 0 };
  return {
    level: l === 1 ? 0 : 100,
    oklch,
    srgb: oklch,
    outsideSRGB: false,
    requestedChroma: 0,
    hex: l === 1 ? "#ffffff" : "#000000",
    css: `oklch(${l} 0 0)`,
  };
};

export const WHITE = pure(1);
export const BLACK = pure(0);

/** `levels` is sorted (levels always are). */
export const pickerColumns = (levels: number[]): PickerColumn[] => [
  ...(levels[0] === 0 ? [] : [{ kind: "white" as const }]),
  ...levels.map((level, index) => ({ kind: "level" as const, level, index })),
  ...(levels[levels.length - 1] === 100 ? [] : [{ kind: "black" as const }]),
];

/** The swatch at scale `s`, column `c`. */
export const swatchAt = (
  scales: ScaleDataWithComputedData[],
  columns: PickerColumn[],
  [s, c]: [number, number],
): Swatch => {
  const column = columns[c];
  if (column.kind === "level") return scales[s].swatches[column.index];
  return column.kind === "white" ? WHITE : BLACK;
};

/** "ruby 80", or "white" / "black" for the shared columns. */
export const cellName = (
  scales: ScaleDataWithComputedData[],
  columns: PickerColumn[],
  [s, c]: [number, number],
  format: (level: number) => number,
) => {
  const column = columns[c];
  return column.kind === "level"
    ? `${scales[s].name} ${format(column.level)}`
    : column.kind;
};

/** The level index of column `c`; -1 for white and black. */
export const levelIndexOfColumn = (columns: PickerColumn[], c: number) => {
  const column = columns[c];
  return column.kind === "level" ? column.index : -1;
};

/** The column of `levels[index]`. */
export const columnOfLevel = (columns: PickerColumn[], index: number) =>
  columns.findIndex((col) => col.kind === "level" && col.index === index);
