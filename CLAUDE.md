# CLAUDE.md

Chromaspec is a client-side OKLCH palette and design-token explorer. There is
no backend: state lives in the URL, plus a few local prefs in localStorage.

## Commands

```bash
pnpm dev        # dev server on :3000
pnpm typecheck  # tsc --noEmit
pnpm check      # oxlint + prettier --check (run before finishing)
pnpm test       # vitest: unit tests for pure helpers (src/features/*.test.ts)
pnpm format     # prettier -w . (also sorts imports)
```

Verify with `pnpm typecheck`, `pnpm check` and `pnpm test`, then by using
the affected pages in the browser. Judge `pnpm check` by its exit code: oxlint
reports errors as well as warnings. CI also runs `pnpm lint` and `pnpm build`.

`pnpm build` writes to the same `.next/` as `pnpm dev`, and running it while
the dev server is up breaks the dev server until it restarts. Stop the dev
server first, or leave the build to CI.

## Rules

- Read computed colour data from a scale's swatches; each swatch knows its
  level. Don't re-join colours with levels by index.
- Any new per-swatch derived value is computed once, where swatches are built.
- Gamut clamping reduces chroma only and keeps lightness and hue, because the
  contrast numbers depend on lightness.
- `src/utils/` is generic and imports nothing from the app. Domain rules go in
  `src/features/`, which may import utils but not the reverse.
- Icons: `import * as icons from "lucide-react"`.
- Don't order imports by hand; `pnpm format` does it.

## Sharp edges

- URL storage writes with raw `history.replaceState`, bypassing the Next
  router, so `useSearchParams()` can lag behind the data.
- Scales are identified by index in some places and by `name` in others, and
  names are not unique, so lookups by name can collide silently.
- Prefs kept in localStorage are not part of shareable links.
- URL length caps palette size; very large palettes can break shared links.
