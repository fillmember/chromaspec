import { describe, expect, it } from "vitest";

import { normalizeLevels } from "./levels";

describe("normalizeLevels", () => {
  it("sorts, dedupes, rounds and clamps", () => {
    expect(normalizeLevels([50, 10, 50, 0.30000001, 120, -5, NaN])).toEqual([
      0, 0.3, 10, 50, 100,
    ]);
  });
});
