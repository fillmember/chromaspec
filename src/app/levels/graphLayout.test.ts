import { describe, expect, it } from "vitest";

import { addPreviewPath, hitSizes, raisedLabels } from "./graphLayout";

describe("hitSizes", () => {
  const limits = { min: 8, max: 24 };

  it("gives the full size when levels are far apart", () => {
    expect(
      hitSizes(
        [
          { x: 0, y: 0 },
          { x: 100, y: 0 },
        ],
        limits,
      ),
    ).toEqual([24, 24]);
  });

  it("shrinks to the Chebyshev distance to the nearest level", () => {
    expect(
      hitSizes(
        [
          { x: 0, y: 0 },
          { x: 10, y: 3 },
          { x: 50, y: 0 },
        ],
        limits,
      ),
    ).toEqual([10, 10, 24]);
  });

  it("never goes below the minimum", () => {
    expect(
      hitSizes(
        [
          { x: 0, y: 0 },
          { x: 2, y: 0 },
        ],
        limits,
      ),
    ).toEqual([8, 8]);
  });
});

describe("raisedLabels", () => {
  it("raises nothing when labels don't overlap", () => {
    const points = [0, 50, 100].map((x) => ({ x, y: 0 }));
    expect(raisedLabels(points, [10, 10, 10], 16)).toEqual([
      false,
      false,
      false,
    ]);
  });

  it("raises every other label where neighbours overlap", () => {
    const points = [0, 10, 20, 30].map((x) => ({ x, y: 0 }));
    expect(raisedLabels(points, [14, 14, 14, 14], 16)).toEqual([
      false,
      true,
      false,
      true,
    ]);
  });

  it("doesn't raise labels that are far apart vertically", () => {
    const points = [
      { x: 0, y: 0 },
      { x: 5, y: 40 },
    ];
    expect(raisedLabels(points, [14, 14], 16)).toEqual([false, false]);
  });
});

describe("addPreviewPath", () => {
  it("leaves a gap around the icon", () => {
    expect(
      addPreviewPath({ x: 5, top: 0, bottom: 100, iconY: 50, gap: 10 }),
    ).toBe("M5,0V40M5,60V100");
  });

  it("drops the part below an icon on the bottom edge", () => {
    expect(
      addPreviewPath({ x: 5, top: 0, bottom: 100, iconY: 92, gap: 10 }),
    ).toBe("M5,0V82");
  });
});
