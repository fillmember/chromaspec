import { wcagLuminance, type Oklch } from "culori";
import { describe, expect, it } from "vitest";

import {
  clampToGamut,
  findLOfAColorWithTargetLuminance,
  maxChroma,
  normalizeHue,
} from "./color";

/** The colour a scale would show at lightness `l`: relative chroma, in sRGB. */
const createColorAtWithChroma =
  (share: number, hue: number) =>
  (l: number): Oklch =>
    clampToGamut(
      { mode: "oklch", l, c: share * maxChroma(l, hue, "p3"), h: hue },
      "rgb",
    );

/** Plain bisection over 0–1, the slow reference. */
const bisect = (target: number, colorAt: (l: number) => Oklch) => {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (wcagLuminance(colorAt(mid)) < target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
};

const TARGETS = [0.9, 0.5, 0.2, 0.05, 0.01];

describe("lightnessForLuminance", () => {
  it("returns white and black for Y of 1 and 0", () => {
    const colorAt = createColorAtWithChroma(1, 30);
    expect(findLOfAColorWithTargetLuminance(1, colorAt, 0.5)).toBe(1);
    expect(findLOfAColorWithTargetLuminance(0, colorAt, 0.5)).toBe(0);
  });

  it("returns at most 5 decimals", () => {
    const l = findLOfAColorWithTargetLuminance(
      0.2,
      createColorAtWithChroma(0.8, 250),
      0.58,
    );
    expect(Math.round(l * 1e5) / 1e5).toBe(l);
  });

  it("hits the target luminance for every hue", () => {
    for (let hue = 0; hue < 360; hue += 10) {
      for (const share of [0, 0.5, 1]) {
        const colorAt = createColorAtWithChroma(share, normalizeHue(hue));
        for (const target of TARGETS) {
          const l = findLOfAColorWithTargetLuminance(
            target,
            colorAt,
            Math.cbrt(target),
          );
          // One grid step of lightness moves Y by at most 3e-5.
          expect(Math.abs(wcagLuminance(colorAt(l)) - target)).toBeLessThan(
            5e-5,
          );
        }
      }
    }
  });

  it("agrees with bisection, wherever the guess is", () => {
    for (let hue = 0; hue < 360; hue += 30) {
      const colorAt = createColorAtWithChroma(1, hue);
      for (const target of TARGETS) {
        const slow = bisect(target, colorAt);
        for (const guess of [Math.cbrt(target), 0.02, 0.5, 0.98]) {
          const l = findLOfAColorWithTargetLuminance(target, colorAt, guess);
          expect(Math.abs(l - slow)).toBeLessThan(2e-4);
        }
      }
    }
  });

  it("uses far fewer evaluations than bisection", () => {
    let evaluations = 0;
    const base = createColorAtWithChroma(1, 264);
    const colorAt = (l: number) => (evaluations++, base(l));
    findLOfAColorWithTargetLuminance(0.2, colorAt, Math.cbrt(0.2));
    expect(evaluations).toBeLessThan(10);
  });
});
