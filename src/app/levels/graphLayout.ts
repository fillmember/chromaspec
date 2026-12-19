/*
 * Layout of the level graph: pure geometry in px, so it can be tested
 * without a browser.
 */

export interface Point {
  x: number;
  y: number;
}

/**
 * Side of each level's square hit area: `max` where there is room, shrunk so
 * neighbours' areas don't overlap (at most the Chebyshev distance to the
 * nearest level), but never below `min`.
 */
export function hitSizes(
  points: Point[],
  { min, max }: { min: number; max: number },
): number[] {
  return points.map((point, i) => {
    const nearest = points.reduce(
      (closest, other, j) =>
        j === i
          ? closest
          : Math.min(
              closest,
              // Chebyshev distance
              Math.max(
                Math.abs(point.x - other.x),
                Math.abs(point.y - other.y),
              ),
            ),
      max,
    );
    return Math.max(min, nearest);
  });
}

/**
 * Which labels to draw higher. Labels sit centred above their levels; where
 * two neighbours' labels would overlap, every other one (odd from the left)
 * goes up.
 */
export function raisedLabels(
  points: Point[],
  labelWidths: number[],
  labelHeight: number,
): boolean[] {
  const overlaps = (i: number, j: number) =>
    j >= 0 &&
    j < points.length &&
    Math.abs(points[i].x - points[j].x) <
      (labelWidths[i] + labelWidths[j]) / 2 + 2 &&
    Math.abs(points[i].y - points[j].y) < labelHeight;
  return points.map(
    (_, i) => i % 2 === 1 && (overlaps(i, i - 1) || overlaps(i, i + 1)),
  );
}

/**
 * SVG path of the add preview's vertical line at `x`, from `top` to
 * `bottom`, with a gap of `gap` px each side of the icon at `iconY`. The part
 * below the icon is left out when the icon sits on the bottom edge.
 */
export function addPreviewPath({
  x,
  top,
  bottom,
  iconY,
  gap,
}: {
  x: number;
  top: number;
  bottom: number;
  iconY: number;
  gap: number;
}): string {
  const above = `M${x},${top}V${iconY - gap}`;
  const below = iconY + gap < bottom ? `M${x},${iconY + gap}V${bottom}` : "";
  return above + below;
}
