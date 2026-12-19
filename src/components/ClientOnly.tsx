"use client";

import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";

import { skeletonFor } from "@/components/skeletons";

/** Pages that read no stored values: nothing to wait for. */
const STATIC_PAGES = ["/info"];

const subscribe = () => () => {};

/**
 * True on the client, false on the server and while hydrating, so the first
 * client render matches the server's HTML.
 */
const useOnClient = () =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

/**
 * Renders `children` on the client only, with the page's skeleton in the
 * server's HTML and until `children` have rendered. Pages without stored
 * values render as they are.
 *
 * The server knows nothing of the URL or localStorage, so a page rendered
 * there would show default values, and stay unresponsive, until the client
 * has computed the real page and hydrated it. The stored atoms read the URL
 * (and localStorage) when they are created, so by the time `children` render
 * for the first time they already hold the real values.
 */
export function ClientOnly({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const onClient = useOnClient();
  if (STATIC_PAGES.includes(pathname)) return children;
  return onClient ? children : skeletonFor(pathname);
}
