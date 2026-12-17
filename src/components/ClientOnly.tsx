"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

/**
 * `useSearchParams` makes Next leave the closest Suspense boundary out of the
 * static HTML (showing its fallback) and render it on the client.
 */
const SkipPrerender = () => {
  useSearchParams();
  return null;
};

/**
 * Renders `children` on the client only, and `fallback` in the static HTML
 * and until `children` have rendered.
 *
 * The static HTML knows nothing of the URL, so a page rendered into it shows
 * default values until the real ones arrive. The stored atoms read the URL
 * (and localStorage) when they are created, so by the time `children` render
 * for the first time they already hold the real values.
 */
export function ClientOnly({
  fallback,
  children,
}: {
  fallback: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={fallback}>
      <SkipPrerender />
      {children}
    </Suspense>
  );
}
