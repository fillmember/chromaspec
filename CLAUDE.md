# CLAUDE.md

Chromaspec is a client-side OKLCH palette and design-token explorer. There is
no backend: state lives in the URL, plus a few local prefs in localStorage.

## Commands

```bash
pnpm dev        # dev server on :3000
pnpm check      # everything CI checks except the build (run before finishing)
pnpm format     # prettier -w . (also sorts imports)
```

`pnpm check` runs, in order and stopping at the first failure: `pnpm lint`
(oxlint, then `next lint`), `prettier --check`, `pnpm typecheck` (tsc) and
`pnpm test` (vitest, for pure helpers in `src/features/*.test.ts`). Each also
runs on its own. Judge it by its exit code, not by counting warnings. After it
passes, verify by using the affected pages in the browser. CI runs
`pnpm check`, then `pnpm build`.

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
