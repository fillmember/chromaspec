import { describe, expect, it } from "vitest";

import {
  levelOfLightness,
  levelOfY,
  lightnessOfLevel,
  normalizeLevels,
  yForLevel,
  type LevelModel,
} from "./levels";

const eased: LevelModel = { luminanceCurve: "eased", stableQuantity: "Y" };
const log: LevelModel = { luminanceCurve: "log", stableQuantity: "Y" };

const contrastBetween = (
  lighterLevel: number,
  darkerLevel: number,
  model: LevelModel,
) =>
  (yForLevel(lighterLevel, model) + 0.05) /
  (yForLevel(darkerLevel, model) + 0.05);

describe("normalizeLevels", () => {
  it("sorts, dedupes, rounds and clamps", () => {
    expect(normalizeLevels([50, 10, 50, 0.30000001, 120, -5, NaN])).toEqual([
      0, 0.3, 10, 50, 100,
    ]);
  });
});

describe.each([eased, log])("the $luminanceCurve curve", (curve) => {
  it("runs from white at level 0 to black at level 100", () => {
    expect(yForLevel(0, curve)).toBeCloseTo(1, 10);
    expect(yForLevel(100, curve)).toBeCloseTo(0, 10);
  });

  it("gets darker with every level", () => {
    for (let level = 0; level < 100; level += 0.5) {
      expect(yForLevel(level + 0.5, curve)).toBeLessThan(
        yForLevel(level, curve),
      );
    }
  });

  it("inverts yForLevel and lightnessOfLevel", () => {
    for (const level of [0, 1, 2, 5, 10, 33.3, 50, 67, 90, 99, 100]) {
      expect(levelOfY(yForLevel(level, curve), curve)).toBeCloseTo(level, 6);
      expect(
        levelOfLightness(lightnessOfLevel(level, curve), curve),
      ).toBeCloseTo(level, 6);
    }
  });

  it("clamps luminance outside 0–1", () => {
    expect(levelOfY(1.2, curve)).toBeCloseTo(0, 6);
    expect(levelOfY(-0.1, curve)).toBeCloseTo(100, 6);
  });
});

describe("the log curve", () => {
  // Each level step multiplies contrast by the same factor, so 50 levels, half
  // the range, give half of 21:1 in log terms: √21 ≈ 4.58:1. The Levels page
  // promises this.
  it("gives any two levels 50 apart 4.58:1", () => {
    for (const lighterLevel of [0, 10, 25, 50]) {
      expect(contrastBetween(lighterLevel, lighterLevel + 50, log)).toBeCloseTo(
        4.58,
        2,
      );
    }
  });
});
