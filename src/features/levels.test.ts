import { describe, expect, it } from "vitest";

import {
  distributeEvenly,
  dragBounds,
  midLevel,
  newLevelAfter,
  newLevelBefore,
  normalizeLevels,
  snapLevel,
  snapTo,
  snapWithin,
  yForLevel,
} from "./levels";

describe("normalizeLevels", () => {
  it("sorts, dedupes, rounds and clamps", () => {
    expect(normalizeLevels([50, 10, 50, 0.30000001, 120, -5, NaN])).toEqual([
      0, 0.3, 10, 50, 100,
    ]);
  });
});

describe("snapLevel", () => {
  it("snaps to the scale's step", () => {
    expect(snapLevel(42.46, 100)).toBe(42);
    expect(snapLevel(42.46, 1000)).toBe(42.5);
    expect(snapLevel(-3, 100)).toBe(0);
  });
});

describe("midLevel", () => {
  it("is halfway in luminance, which leans light", () => {
    expect(midLevel(0, 100, 100)).toBe(21);
    expect(midLevel(50, 100, 100)).toBe(66);
    const m = midLevel(10, 20, 1000)!;
    expect(
      Math.abs(yForLevel(m) - (yForLevel(10) + yForLevel(20)) / 2),
    ).toBeLessThan(0.002);
  });
  it("stays strictly between, or is undefined when there is no room", () => {
    expect(midLevel(99, 100, 100)).toBeUndefined();
    expect(midLevel(98, 100, 100)).toBe(99);
    expect(midLevel(99, 100, 1000)).toBe(99.5);
  });
});

describe("newLevelBefore / newLevelAfter", () => {
  const levels = [5, 50, 99];
  it("uses the neighbour, or the end of the range", () => {
    expect(newLevelBefore(levels, 1, 100)).toBe(midLevel(5, 50, 100));
    expect(newLevelBefore(levels, 0, 100)).toBe(midLevel(0, 5, 100));
    expect(newLevelAfter(levels, 2, 100)).toBe(100);
    expect(newLevelBefore([0, 1], 0, 100)).toBeUndefined();
    expect(newLevelAfter([0, 1], 0, 100)).toBeUndefined();
  });
});

describe("dragBounds", () => {
  it("stops one step before the neighbours", () => {
    expect(dragBounds([0, 10, 20], 1, 100)).toEqual([1, 19]);
    expect(dragBounds([0, 10, 20], 1, 1000)).toEqual([0.1, 19.9]);
    expect(dragBounds([10, 20], 0, 100)).toEqual([0, 19]);
    expect(dragBounds([10, 20], 1, 100)).toEqual([11, 100]);
  });
});

describe("distributeEvenly", () => {
  it("spreads the selection, keeping its ends", () => {
    const [levels, moved] = distributeEvenly(
      [0, 5, 10, 70, 100],
      [0, 5, 10, 70, 100],
      100,
    );
    expect(levels).toEqual([0, 25, 50, 75, 100]);
    expect(moved).toEqual([0, 25, 50, 75, 100]);
  });
  it("leaves unselected levels and steps around them", () => {
    const [levels] = distributeEvenly(
      [0, 10, 50, 60, 100],
      [0, 10, 60, 100],
      100,
    );
    // Targets 0, 33, 67, 100; 50 is not selected and stays.
    expect(levels).toEqual([0, 33, 50, 67, 100]);
    const [crowded] = distributeEvenly(
      [0, 1, 50, 99, 100],
      [0, 1, 99, 100],
      100,
    );
    expect(crowded).toEqual([0, 33, 50, 67, 100]);
    const [blocked] = distributeEvenly([0, 2, 3, 50, 100], [0, 2, 3, 100], 100);
    expect(blocked).toEqual([0, 33, 50, 67, 100]);
    const [hit, moved] = distributeEvenly([0, 1, 2, 3, 6], [0, 1, 3, 6], 100);
    // Target 2 is an unselected level, so that one takes 3.
    expect(moved).toEqual([0, 3, 4, 6]);
    expect(hit).toEqual([0, 2, 3, 4, 6]);
  });
  it("does nothing with fewer than three", () => {
    const levels = [0, 10, 100];
    expect(distributeEvenly(levels, [0, 100], 100)[0]).toBe(levels);
  });
});

describe("snapTo / snapWithin", () => {
  it("snaps to multiples of the snapping step", () => {
    expect(snapTo(43, 100, 5)).toBe(45);
    expect(snapTo(43.26, 1000, 2.5)).toBe(42.5);
    expect(snapTo(43.26, 1000, 0)).toBe(43.3);
  });
  it("stays within the range, on the grid", () => {
    expect(snapWithin(48, [21, 49], 100, 10)).toBe(40);
    expect(snapWithin(12, [21, 49], 100, 10)).toBe(30);
    expect(snapWithin(50, [41, 49], 100, 10)).toBeUndefined();
    expect(snapWithin(60, [41, 49], 100, 0)).toBe(49);
  });
});
