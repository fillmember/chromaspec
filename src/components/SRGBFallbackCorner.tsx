import clsx from "clsx";

/**
 * A corner of a swatch filled with its sRGB fallback (`hex`), for a colour
 * that only Display P3 can show in full. Size it with `className`.
 */
export function SRGBFallbackCorner({
  hex,
  className,
}: {
  hex: string;
  className?: string;
}) {
  return (
    <svg
      className={clsx(
        "pointer-events-none absolute right-0 bottom-0",
        className,
      )}
      viewBox="0 0 10 10"
      aria-hidden
    >
      <polygon points="10,0 10,10 0,10" fill={hex} />
      <line
        x1="10"
        y1="0"
        x2="0"
        y2="10"
        stroke="currentColor"
        strokeOpacity="0.35"
        strokeWidth="0.4"
      />
    </svg>
  );
}
