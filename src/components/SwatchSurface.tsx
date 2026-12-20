import clsx from "clsx";
import { CSSProperties, HTMLAttributes } from "react";

import type { Swatch } from "@/atoms/userdata";

/**
 * A swatch's colour as shipped in `css`. When sRGB can't show it in full, a
 * strip along the bottom shows its sRGB fallback (`hex`) and a "P3" label
 * sits top left. What else the swatch shows goes in `children`.
 */
export function SwatchSurface({
  swatch,
  className,
  style,
  children,
  ...props
}: { swatch: Swatch } & HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={clsx("relative swatch", className)}
      style={{ "--swatch": swatch.css, ...style } as CSSProperties}
      {...props}
    >
      {swatch.outsideSRGB && (
        <>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 border-t border-(--swatch-fg-1)"
            style={{ background: swatch.hex }}
          />
          <span
            aria-hidden
            className="pointer-events-none absolute top-1 left-1.25 font-mono text-[9px] leading-none font-bold tracking-tighter text-(--swatch-fg-2)"
          >
            P3
          </span>
        </>
      )}
      {children}
    </div>
  );
}
