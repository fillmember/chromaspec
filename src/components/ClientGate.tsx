"use client";

import { useStore } from "jotai/react";
import { startTransition, useEffect, useRef, useState } from "react";

import { atomLevels, atomUserData } from "@/atoms/userdata";

/**
 * Shows `fallback` until the palette is read from the URL and the page's
 * colours are computed, then swaps in `children`.
 *
 * The static HTML knows nothing of the URL, so `children` only ever render on
 * the client, after the URL-backed atoms have been mounted (which is what
 * reads them). The swap is a transition: React renders `children` in the
 * background, computing their colours, and keeps showing `fallback` until
 * that is done, so the page never shows default values or half-computed ones.
 */
export function ClientGate({
  fallback,
  children,
}: {
  fallback: React.ReactNode;
  children: React.ReactNode;
}) {
  const store = useStore();
  const [ready, setReady] = useState(false);
  const holds = useRef<(() => void)[]>([]);

  const release = () => {
    holds.current.forEach((unsub) => unsub());
    holds.current = [];
  };

  useEffect(() => {
    holds.current = [atomUserData, atomLevels].map((atom) =>
      store.sub(atom, () => {}),
    );
    startTransition(() => setReady(true));
    return release;
  }, [store]);

  // `children` have mounted and hold the atoms themselves. Letting go here,
  // not keeping them mounted for good, means each page still re-reads the URL
  // when it mounts, as it did before.
  useEffect(() => {
    if (ready) release();
  }, [ready]);

  return ready ? children : fallback;
}
