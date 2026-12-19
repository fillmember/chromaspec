/*
 * Columns of the Combinations swatch grid: one per level, plus pure white
 * before them and pure black after them when the levels don't already reach
 * 0 or 100. White and black are the same for every scale, so each is one
 * swatch shared by all rows.
 */
import type { ScaleDataWithComputedData, Swatch } from "@/atoms/userdata";

export type PickerColumn =
  | { kind: "level"; level: number; /** Index into `levels`. */ index: number }
  | { kind: "white" | "black" };

/** Written out by hand: add any new `Swatch` field here too. */
const graySwatch = (lightness: 0 | 1): Swatch => {
  const oklch = { mode: "oklch" as const, l: lightness, c: 0, h: 0 };
  return {
    level: lightness === 1 ? 0 : 100,
    oklch,
    srgb: oklch,
    outsideSRGB: false,
    requestedChroma: 0,
    hex: lightness === 1 ? "#ffffff" : "#000000",
    css: `oklch(${lightness} 0 0)`,
  };
};

export const WHITE = graySwatch(1);
export const BLACK = graySwatch(0);

/** `levels` is sorted (levels always are). */
export const pickerColumns = (levels: number[]): PickerColumn[] => [
  ...(levels[0] === 0 ? [] : [{ kind: "white" as const }]),
  ...levels.map((level, index) => ({ kind: "level" as const, level, index })),
  ...(levels[levels.length - 1] === 100 ? [] : [{ kind: "black" as const }]),
];

/** The swatch at row `scaleIndex`, column `columnIndex`. */
export const swatchAt = (
  scales: ScaleDataWithComputedData[],
  columns: PickerColumn[],
  [scaleIndex, columnIndex]: [number, number],
): Swatch => {
  const column = columns[columnIndex];
  if (column.kind === "level") return scales[scaleIndex].swatches[column.index];
  return column.kind === "white" ? WHITE : BLACK;
};

/** "ruby 80", or "white" / "black" for the shared columns. */
export const swatchName = (
  scales: ScaleDataWithComputedData[],
  columns: PickerColumn[],
  [scaleIndex, columnIndex]: [number, number],
  format: (level: number) => number,
) => {
  const column = columns[columnIndex];
  return column.kind === "level"
    ? `${scales[scaleIndex].name} ${format(column.level)}`
    : column.kind;
};

/** The level index of column `columnIndex`; -1 for white and black. */
export const levelIndexOfColumn = (
  columns: PickerColumn[],
  columnIndex: number,
) => {
  const column = columns[columnIndex];
  return column.kind === "level" ? column.index : -1;
};

/** The column of `levels[levelIndex]`. */
export const columnOfLevel = (columns: PickerColumn[], levelIndex: number) =>
  columns.findIndex(
    (column) => column.kind === "level" && column.index === levelIndex,
  );
