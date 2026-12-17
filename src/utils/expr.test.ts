import { describe, expect, expectTypeOf, it } from "vitest";

import { match } from "./expr";

type OType = { x: "1" | "2" | "3" | 4 };

describe("match", () => {
  it("calls the handler for the value at the key", () => {
    const o: OType = { x: "2" };
    const result = match(o, "x", {
      "1": () => "one",
      "2": () => "two",
      "3": () => "three",
      4: () => "four",
    });
    expect(result).toBe("two");
  });

  it("handles numeric values", () => {
    const o: OType = { x: 4 };
    const result = match(o, "x", {
      "1": () => 1,
      "2": () => 2,
      "3": () => 3,
      4: () => 4,
    });
    expect(result).toBe(4);
  });

  it("passes the matched value to the handler", () => {
    const o: OType = { x: "3" };
    const result = match(o, "x", {
      "1": (v) => v,
      "2": (v) => v,
      "3": (v) => v,
      4: (v) => v,
    });
    expect(result).toBe("3");
  });

  it("narrows each handler's parameter and infers the return type", () => {
    const o: OType = { x: "1" };
    const result = match(o, "x", {
      "1": (v) => {
        expectTypeOf(v).toEqualTypeOf<"1">();
        return "a";
      },
      "2": (v) => {
        expectTypeOf(v).toEqualTypeOf<"2">();
        return "b";
      },
      "3": (v) => {
        expectTypeOf(v).toEqualTypeOf<"3">();
        return "c";
      },
      4: (v) => {
        expectTypeOf(v).toEqualTypeOf<4>();
        return "d";
      },
    });
    expectTypeOf(result).toEqualTypeOf<string>();
  });

  it("requires a handler for every case", () => {
    const o: OType = { x: "1" };
    // @ts-expect-error missing handlers for "2", "3" and 4
    match(o, "x", { "1": () => "one" });
  });
});
