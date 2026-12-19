import { RefObject } from "react";

import { useElementSize } from "@/utils/hooks";

/** Room inside the axes, so levels and labels at the ends aren't cut off. */
export const GRAPH_PADDING = { left: 16, right: 16, top: 28 };

/** Converts between levels / luminance and px inside the graph's frame. */
export interface GraphScale {
  width: number;
  height: number;
  /** x of a level (0–100). */
  xOf: (level: number) => number;
  /** y of a luminance (0–1). */
  yOf: (luminance: number) => number;
  /** The level (0–100, not clamped) at an x. */
  levelAt: (x: number) => number;
  /** A pointer's position inside the frame. */
  toLocal: (evt: { clientX: number; clientY: number }) => {
    x: number;
    y: number;
  };
}

export function useGraphScale(frameRef: RefObject<HTMLElement>): GraphScale {
  const { width, height } = useElementSize(frameRef);
  const left = GRAPH_PADDING.left;
  const right = Math.max(left + 1, width - GRAPH_PADDING.right);
  return {
    width,
    height,
    xOf: (level) => left + (level / 100) * (right - left),
    yOf: (luminance) => height - luminance * (height - GRAPH_PADDING.top),
    levelAt: (x) => ((x - left) / (right - left)) * 100,
    toLocal: (evt) => {
      const rect = frameRef.current!.getBoundingClientRect();
      return { x: evt.clientX - rect.left, y: evt.clientY - rect.top };
    },
  };
}
