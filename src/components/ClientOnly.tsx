"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";

import { skeletonFor } from "@/components/skeletons";

/** Pages that read no stored values: nothing to wait for. */
const STATIC_PAGES = ["/info"];

/**
 * `useSearchParams` makes Next leave the closest Suspense boundary out of the
 * static HTML (showing its fallback) and render it on the client.
 */
const SkipPrerender = () => {
  useSearchParams();
  return null;
};

/**
 * Renders `children` on the client only, with the page's skeleton in the
 * static HTML and until `children` have rendered. Pages without stored values
 * render as they are.
 *
 * The static HTML knows nothing of the URL, so a page rendered into it shows
 * default values until the real ones arrive. The stored atoms read the URL
 * (and localStorage) when they are created, so by the time `children` render
 * for the first time they already hold the real values.
 */
export function ClientOnly({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (STATIC_PAGES.includes(pathname)) return children;
  return (
    <Suspense fallback={skeletonFor(pathname)}>
      <SkipPrerender />
      {children}
    </Suspense>
  );
}
