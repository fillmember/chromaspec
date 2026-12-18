/*
 * What each page shows until its stored values are read and it has rendered.
 * The static HTML cannot know the URL, so without these it would show default
 * values first. Rough shapes only: they cannot know how many scales or levels
 * the URL holds.
 */
import clsx from "clsx";

const Bone = ({ className }: { className?: string }) => (
  <div aria-hidden className={clsx("rounded-sm bg-zinc-100", className)} />
);

const Skeleton = ({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) => (
  <div
    role="status"
    aria-busy="true"
    className={clsx("motion-safe:animate-pulse", className)}
  >
    <span className="sr-only">Loading</span>
    {children}
  </div>
);

const rows = (n: number) => Array.from({ length: n }, (_, i) => i);

/** The site header, with its static parts real. */
export const HeaderSkeleton = () => (
  <header className="mb-2 flex items-center justify-between border-b border-zinc-700 pb-1">
    <h1 className="font-mono text-sm font-bold uppercase text-zinc-700">
      Chromaspec
    </h1>
    <div aria-hidden className="hidden gap-2 md:flex">
      {rows(6).map((i) => (
        <Bone key={i} className="h-5 w-16" />
      ))}
    </div>
    <Bone className="h-9 w-28 md:hidden" />
  </header>
);

const ScalesSkeleton = () => (
  <Skeleton className="my-6 space-y-1 overflow-hidden">
    {rows(7).map((row) => (
      <div
        key={row}
        className="grid grid-cols-[repeat(14,minmax(0,1fr))] gap-px md:grid-cols-[15rem_repeat(14,minmax(4rem,1fr))]"
      >
        <Bone className="h-24 bg-zinc-200 max-md:hidden" />
        {rows(14).map((col) => (
          <Bone key={col} className="h-24" />
        ))}
      </div>
    ))}
  </Skeleton>
);

const PaletteSkeleton = () => (
  <Skeleton className="my-6 grid items-center gap-x-12 gap-y-8 lg:grid-cols-2">
    <div className="space-y-6 px-4">
      <Bone className="mx-auto aspect-square w-full max-w-md rounded-full" />
      <Bone className="h-10" />
    </div>
    <div className="grid gap-px">
      {rows(7).map((row) => (
        <Bone key={row} className="h-14" />
      ))}
    </div>
  </Skeleton>
);

const LevelsSkeleton = () => (
  <Skeleton className="my-8 space-y-6">
    <div className="h-9" />
    <Bone className="ml-6 mt-6 h-72 md:h-96" />
    <div className="flex gap-2 pt-6">
      <Bone className="h-8 w-32" />
      <Bone className="h-8 w-36" />
    </div>
    <div className="flex flex-wrap gap-2">
      {rows(14).map((i) => (
        <Bone key={i} className="h-28 w-32 rounded-lg" />
      ))}
    </div>
  </Skeleton>
);

const CombinationsSkeleton = () => (
  <Skeleton className="my-8 space-y-12">
    <Bone className="h-48" />
    <Bone className="h-64" />
  </Skeleton>
);

const ExportSkeleton = () => (
  <Skeleton className="mt-8 space-y-4">
    <div className="flex justify-between gap-2">
      <Bone className="h-8 w-48" />
      <Bone className="h-8 w-64" />
    </div>
    <Bone className="h-24" />
    <Bone className="h-8 w-2/3" />
    <Bone className="h-96 bg-zinc-200" />
  </Skeleton>
);

const skeletons: Record<string, () => React.ReactNode> = {
  "/": ScalesSkeleton,
  "/palette": PaletteSkeleton,
  "/levels": LevelsSkeleton,
  "/combinations": CombinationsSkeleton,
  "/export": ExportSkeleton,
};

/** The skeleton for the page at `pathname`. */
export const skeletonFor = (pathname: string) => {
  const Page = skeletons[pathname] ?? ScalesSkeleton;
  return <Page />;
};
