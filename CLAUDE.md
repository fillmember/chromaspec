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
`pnpm test` (vitest, for pure helpers in `*.test.ts` next to the code they
test). Each also runs on its own. Judge it by its exit code, not by counting
warnings. After it passes, verify by using the affected pages in the browser.
CI runs `pnpm check`, then `pnpm build`.

`pnpm build` writes to the same `.next/` as `pnpm dev`, and running it while
the dev server is up breaks the dev server until it restarts. Stop the dev
server first, or leave the build to CI.

## Rules

- Read computed colour data from a scale's swatches; each swatch knows its
  level. Don't re-join colours with levels by index.
- Values derived from a swatch (such as `swatchGamutShare`) are computed in
  `computeSwatch` in `src/atoms/userdata.ts` and stored on the `Swatch`
  interface. Components read them; they don't recompute them during render.
- Code lives as close as possible to where it's used:
  - Components, hooks and helpers used by only one page go in that page's
    route folder, next to its `page.tsx` (e.g. `src/app/levels/`), with
    pure helpers in a `utils.ts` there. Next.js only turns special files
    such as `page.tsx` into routes, so other files there are just modules.
  - Code shared by several pages goes in `src/components/` (components) or
    `src/features/` (domain rules, such as `features/levels.ts`).
  - `src/utils/` is generic and imports nothing from the app.
  - Imports only point outwards: a route folder may import `components/`,
    `features/` and `utils/`; `features/` may import `utils/`; never the
    reverse, and never from another route's folder. When a second page
    needs something from a route folder, move it out to a shared folder.

## Notes on Code Quality

### Set A

These should always be observed when working in the repo:

- Import icons with `import * as icons from "lucide-react"` to avoid long or multi-line import statement.
- When committing code, check what should be staged and commit in each commit and write sensible commit messages to avoid committing unrelated work.
- Don't use opacity to make colors lighter or elements less prominence.
- Avoid exporting memebers in a module that are not used outside of that module.

### Set B

These rules apply when adding new code or refactoring existing code, or when user explicitly ask for code quality improvements.

AI does not have to proactively seek out violations on these rules to fix these. Existing code that is not in scope of change do not have to follow these rules yet

- Use descriptive names that are more than just one verb or noun.
