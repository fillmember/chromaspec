import { describe, expect, it } from "vitest";

import { levelOfY, normalizeLevels, yForLevel } from "./levels";

const contrastBetween = (lighterLevel: number, darkerLevel: number) =>
  (yForLevel(lighterLevel) + 0.05) / (yForLevel(darkerLevel) + 0.05);

describe("normalizeLevels", () => {
  it("sorts, dedupes, rounds and clamps", () => {
    expect(normalizeLevels([50, 10, 50, 0.30000001, 120, -5, NaN])).toEqual([
      0, 0.3, 10, 50, 100,
    ]);
  });
});

describe("yForLevel", () => {
  it("runs from white at level 0 to black at level 100", () => {
    expect(yForLevel(0)).toBeCloseTo(1, 10);
    expect(yForLevel(100)).toBeCloseTo(0, 10);
  });

  it("gets darker with every level", () => {
    for (let level = 0; level < 100; level += 0.5) {
      expect(yForLevel(level + 0.5)).toBeLessThan(yForLevel(level));
    }
  });
});

describe("levelOfY", () => {
  it("inverts yForLevel", () => {
    for (const level of [0, 1, 2, 5, 10, 33.3, 50, 67, 90, 99, 100]) {
      expect(levelOfY(yForLevel(level))).toBeCloseTo(level, 6);
    }
  });

  it("clamps luminance outside 0–1", () => {
    expect(levelOfY(1.2)).toBeCloseTo(0, 6);
    expect(levelOfY(-0.1)).toBeCloseTo(100, 6);
  });
});
