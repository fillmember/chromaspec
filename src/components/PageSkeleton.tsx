/**
 * What the page area shows until the palette has been read from the URL and
 * computed: the static HTML cannot know the URL, so without this it would
 * show the default palette first. Shaped like the Scales table.
 */
export function PageSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="my-6 space-y-1 overflow-hidden motion-safe:animate-pulse"
    >
      <span className="sr-only">Loading palette</span>
      {Array.from({ length: 7 }, (_, row) => (
        <div
          key={row}
          aria-hidden
          className="grid grid-cols-[repeat(14,minmax(0,1fr))] gap-px md:grid-cols-[15rem_repeat(14,minmax(4rem,1fr))]"
        >
          <div className="h-24 rounded-sm bg-zinc-200 max-md:hidden" />
          {Array.from({ length: 14 }, (_, col) => (
            <div key={col} className="h-24 rounded-sm bg-zinc-100" />
          ))}
        </div>
      ))}
    </div>
  );
}
