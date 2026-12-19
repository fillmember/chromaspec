"use client";

/*
 * Generic React hooks. Keep this a leaf: import React only, nothing from
 * the app (hooks over atoms live next to their atoms).
 */
import { RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";

/**
 * Listens for `type` on window while mounted (and `enabled`), always calling
 * the latest `handler`, so callers need no dependency list. With `capture`
 * it runs before listeners in the bubble phase, wherever they are.
 */
export function useWindowEvent<K extends keyof WindowEventMap>(
  type: K,
  handler: (evt: WindowEventMap[K]) => void,
  { capture = false, enabled = true } = {},
) {
  const latest = useRef(handler);
  /** Keeps `latest` on this render's handler, without re-adding the listener. */
  useEffect(() => {
    latest.current = handler;
  });
  /** Adds the listener while enabled; re-adds it when its options change. */
  useEffect(() => {
    if (!enabled) return;
    const listener = (evt: WindowEventMap[K]) => latest.current(evt);
    window.addEventListener(type, listener, capture);
    return () => window.removeEventListener(type, listener, capture);
  }, [type, capture, enabled]);
}

/** An element's inner size in px, kept up to date. 0 × 0 until measured. */
export function useElementSize(ref: RefObject<HTMLElement>) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () =>
      setSize({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

/**
 * Whether Shift is held anywhere on the page. Pointer events refresh it too,
 * so a Shift keyup the OS swallows (e.g. a screenshot shortcut) doesn't leave
 * it stuck.
 */
export function useShiftKey() {
  const [shift, setShift] = useState(false);
  const sync = (evt: KeyboardEvent | PointerEvent) => setShift(evt.shiftKey);
  useWindowEvent("keydown", sync);
  useWindowEvent("keyup", sync);
  useWindowEvent("pointermove", sync);
  useWindowEvent("pointerdown", sync);
  useWindowEvent("blur", () => setShift(false));
  return shift;
}

/**
 * Swallows the click a browser fires when a drag ends, so a drop isn't also
 * a click. Call `markDragged()` when a drag ends, or is cancelled while the
 * pointer is still down; in the click handler, `isClickAfterDrag(evt)` says
 * whether to ignore the click. The mark lasts until that click or the next
 * press, and keyboard clicks are never swallowed.
 */
export function useClickAfterDrag() {
  const marked = useRef(false);
  useWindowEvent("pointerdown", () => (marked.current = false), {
    capture: true,
  });
  const markDragged = () => {
    marked.current = true;
  };
  const isClickAfterDrag = (evt: { detail: number }) => {
    if (evt.detail === 0) return false;
    const was = marked.current;
    marked.current = false;
    return was;
  };
  return { markDragged, isClickAfterDrag };
}

type RefMap<K, E> = {
  ref: (key: K) => (el: E | null) => void;
  get: (key: K) => E | undefined;
};

/**
 * Elements by key, filled through callback refs. `ref(key)` goes on an
 * element; `get(key)` returns it, or undefined while it isn't mounted.
 *
 * A stale ref call (React's null for the previous callback on re-render, or
 * an unmount of an old element) never removes a newer element under the same
 * key.
 */
function createRefMap<K, E>(): RefMap<K, E> {
  const store = new Map<K, E>();
  const ref = (key: K) => {
    let mounted: E | null = null;
    return (el: E | null) => {
      if (mounted && store.get(key) === mounted) store.delete(key);
      mounted = el;
      if (el) store.set(key, el);
    };
  };
  const get = (key: K) => store.get(key);
  return { ref, get };
}

/** `createRefMap` for a component: the same map across renders. */
export function useRefMap<K, E extends Element = HTMLElement>() {
  const map = useRef<RefMap<K, E>>();
  if (!map.current) {
    map.current = createRefMap<K, E>();
  }
  return [map.current.ref, map.current.get] as const;
}

/**
 * Follows `target`, counting through the values in between (1.00 → 0.99 →
 * 0.98 …) with an ease-out over `duration` ms. Jumps straight to the target
 * when the user prefers reduced motion.
 */
export function useCountingNumber(target: number, duration = 450) {
  const [value, setValue] = useState(target);
  const current = useRef(target);

  /** Animates from the shown value to each new `target`. */
  useEffect(() => {
    const set = (v: number) => {
      current.current = v;
      setValue(v);
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      set(target);
      return;
    }
    const from = current.current;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      // The last frame sets `target` itself: `from + (target - from)` can miss it by float error.
      set(p < 1 ? from + (target - from) * (1 - Math.pow(1 - p, 3)) : target);
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);

  return value;
}

/**
 * Copy text to the clipboard and remember what was copied (by `key`) for a
 * moment, so the UI can confirm it.
 */
export const useCopy = () => {
  const [copied, setCopied] = useState<string>();
  const timer = useRef<ReturnType<typeof setTimeout>>();
  /** Stops a pending reset on unmount, so it doesn't set state afterwards. */
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = (text: string, key: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(key);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(undefined), 1200);
    });
  };
  return [copied, copy] as const;
};
