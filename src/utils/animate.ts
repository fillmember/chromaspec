"use client";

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
      set(from + (target - from) * (1 - Math.pow(1 - p, 3)));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);

  return value;
}
