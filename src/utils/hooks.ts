"use client";

/*
 * Generic React hooks. Keep this a leaf: import React only, nothing from
 * the app (hooks over atoms live next to their atoms).
 */
import { useEffect, useRef, useState } from "react";

/**
 * Follows `target`, counting through the values in between (1.00 → 0.99 →
 * 0.98 …) with an ease-out over `duration` ms. Jumps straight to the target
 * when the user prefers reduced motion.
 */
export function useCountingNumber(target: number, duration = 450) {
  const [value, setValue] = useState(target);
  const current = useRef(target);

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
