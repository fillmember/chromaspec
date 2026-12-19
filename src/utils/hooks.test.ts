import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { useRefMap } from "./hooks";

/**
 * Runs `hook` inside a component and returns what it gave back. Server
 * rendering runs hooks but attaches no refs and runs no effects, so the
 * returned `ref` and `get` are exercised directly, with stand-in elements.
 */
function renderHook<T>(hook: () => T): T {
  let result: T | undefined;
  const Probe = () => {
    result = hook();
    return null;
  };
  renderToString(createElement(Probe));
  return result as T;
}

/** A stand-in for a DOM element: the map only stores and compares it. */
const el = (name: string) => ({ name }) as unknown as HTMLElement;

describe("useRefMap", () => {
  it("returns the element registered under a key", () => {
    const [ref, get] = renderHook(() => useRefMap<string, HTMLElement>());
    const a = el("a");
    ref("a")(a);
    expect(get("a")).toBe(a);
    expect(get("b")).toBeUndefined();
  });

  it("forgets a key when its element unmounts", () => {
    const [ref, get] = renderHook(() => useRefMap<string, HTMLElement>());
    const callback = ref("a");
    callback(el("a"));
    callback(null);
    expect(get("a")).toBeUndefined();
  });

  it("replaces the element when a key is registered again", () => {
    const [ref, get] = renderHook(() => useRefMap<string, HTMLElement>());
    const b = el("b");
    ref("a")(el("a"));
    ref("a")(b);
    expect(get("a")).toBe(b);
  });

  it("keeps a re-rendered element: React's null for the old callback comes first", () => {
    const [ref, get] = renderHook(() => useRefMap<string, HTMLElement>());
    const a = el("a");
    const first = ref("a");
    first(a);
    first(null);
    ref("a")(a);
    expect(get("a")).toBe(a);
  });

  it("does not let a stale null remove a newer element under the same key", () => {
    const [ref, get] = renderHook(() => useRefMap<string, HTMLElement>());
    const b = el("b");
    const first = ref("a");
    first(el("a"));
    ref("a")(b);
    first(null);
    expect(get("a")).toBe(b);
  });

  it("keeps keys independent", () => {
    const [ref, get] = renderHook(() => useRefMap<number, HTMLElement>());
    const one = el("one");
    const two = el("two");
    const unmountOne = ref(1);
    unmountOne(one);
    ref(2)(two);
    unmountOne(null);
    expect(get(1)).toBeUndefined();
    expect(get(2)).toBe(two);
  });
});
