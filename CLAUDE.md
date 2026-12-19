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
- Values derived from a swatch (such as `swatchGamutShare`) are computed in
  `computeSwatch` in `src/atoms/userdata.ts` and stored on the `Swatch`
  interface. Components read them; they don't recompute them during render.
- `src/utils/` is generic and imports nothing from the app. Domain rules go in
  `src/features/`, which may import utils but not the reverse.

## Notes on Code Quality

### Set A

These should always be observed when working in the repo:

- Import icons with `import * as icons from "lucide-react"` to avoid long or multi-line import statement.
- When committing code, check what should be staged and commit in each commit and write sensible commit messages to avoid committing unrelated work.
- Don't use opacity to make colors lighter or elements less prominence.

### Set B

These rules apply when adding new code or refactoring existing code, or when user explicitly ask for code quality improvements.

AI does not have to proactively seek out violations on these rules to fix these. Existing code that is not in scope of change do not have to follow these rules yet

- Use descriptive names that are more than just one verb or noun.
