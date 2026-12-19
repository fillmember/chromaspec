import { describe, expect, it } from "vitest";

import { levelOfY, normalizeLevels, yForLevel } from "./levels";

const contrastBetween = (lighterLevel: number, darkerLevel: number) =>
  (yForLevel(lighterLevel) + 0.05) / (yForLevel(darkerLevel) + 0.05);

/** Log contrast per level at `level`, as a share of a log-contrast curve's. */
const slopeShareAt = (level: number) =>
  Math.log(contrastBetween(level, level + 0.001)) / (Math.log(21) * 0.00001);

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

  it("eases in at the light end and ends at the log-contrast rate", () => {
    expect(slopeShareAt(0)).toBeCloseTo(0.2, 2);
    expect(slopeShareAt(99.999)).toBeCloseTo(1, 2);
  });

  it("passes AA for any gap of 60 and AAA for any gap of 70", () => {
    for (let level = 0; level <= 40; level += 0.5) {
      expect(contrastBetween(level, level + 60)).toBeGreaterThanOrEqual(4.5);
    }
    for (let level = 0; level <= 30; level += 0.5) {
      expect(contrastBetween(level, level + 70)).toBeGreaterThanOrEqual(7);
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
