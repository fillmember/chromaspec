# CLAUDE.md

Guidance for working in this repository.

## What this is

Chromaspec is a client-side color palette / design-token explorer. You define
color **scales** (a hue + a chroma curve) and a set of **levels** (lightness
steps), and the app computes OKLCH color ramps and exports them as SVG, CSS
variables, a Tailwind config, or JSON design tokens. There is no backend — all
state lives in the browser (mostly in the URL).

## Stack & tooling

- **Next.js 14** (App Router) + **React 18** + **TypeScript** (`strict: true`).
- **Tailwind CSS** for styling (+ `@tailwindcss/typography`, `clsx`).
- **Jotai** for state (`jotai`, `jotai-immer`, `immer`).
- **culori** for color math (OKLCH, gamut clamping, WCAG contrast/luminance).
- **lucide-react** for icons. **@headlessui/react** for UI primitives.
- **pnpm** is the package manager (Node 22, pinned via Volta).

### Commands

```bash
pnpm dev       # next dev
pnpm build     # next build (use this to verify everything compiles)
pnpm check     # oxlint + prettier --check  (run before finishing)
pnpm typecheck # tsc --noEmit (fast)
pnpm format    # prettier -w .  (also sorts imports)
pnpm lint      # oxlint + next lint
```

There are **no tests** and **no pre-commit hooks**. CI (`.github/workflows`)
runs lint, prettier, typecheck and build on pull requests.
Verify changes with `pnpm typecheck` and `pnpm check`, and by exercising the
routes. `pnpm build` writes to the same `.next/` as `pnpm dev`: running it
while the dev server is up breaks the dev server (every asset 404s) until it
is restarted, so stop the dev server first or leave the build to CI.

## Architecture

### State lives in atoms (`src/atoms/`)

- `userdata.ts` is the heart of the app. It defines the data model, the
  persisted atoms, the computed-color atom, and all export serializers.
- `chromaCurve.ts` is the chroma-curve math: chroma modes and multiplier
  steps, `chromaAt`, and the gamut-relative helpers.
- `useUserData.ts` is the hook for editing scales (update, insert, move,
  duplicate, delete).
- `defaultScales.ts` is the seed palette.

### Where other code goes

- `src/utils/` holds generic helpers with no app imports: `color.ts` (gamut
  clamping, hue helpers and gradients), `array.ts` (immer list helpers),
  `storage.ts` (URL and validated localStorage for `atomWithStorage`), and
  `hooks.ts` (generic React hooks; keep it a leaf that imports only React,
  and put hooks over atoms next to their atoms).
- `src/features/` holds domain rules: `harmonies.ts` (colour-wheel schemes and
  snapping) and `autoName.ts`. Features may import utils, never the reverse.

### Data model (important)

Two **source-of-truth** atoms, both persisted in the URL query string:

- `atomUserData` → `ScaleData[]` (key `s`): each scale = `{ name, hue, chroma:
{ multiplier, peak, steepness, mode? } }`. `mode` is `"relative"` (default:
  `multiplier` is a share of the widest P3 chroma at each level) or
  `"absolute"` (`multiplier` is the peak OKLCH chroma).
- `atomLevels` → `number[]` (key `l`): the lightness levels.

One **derived** atom:

- `allColors` → `ScaleDataWithComputedData[]`, where each scale gains
  `swatches: Swatch[]`. A `Swatch` is **self-describing**:
  `{ level, oklch, srgb, outsideSRGB, requestedChroma, hex, css, luminance }`. Always read
  computed color data from swatches — do **not** re-join a separate colors
  array with `levels` by index.
- `computeSwatch()` is the single place that builds a swatch. It centralizes
  gamut clamping and luminance, and `oklch.h` is never `undefined`. Put any new
  per-swatch derived value here.

The chroma curve is a Gaussian over level position (`chromaAt` in
`chromaCurve.ts`; level n sits at n / 100), clamped into P3 (`css`) and sRGB
(`hex`) by reducing chroma only (`clampToGamut` in `src/utils/color.ts`).
`gamutShare` / `withGamutShare` / `peakColor` describe a scale relative to its
gamut; the Palette page's wheel is built on them.

### Export serializers (all in `userdata.ts`)

`atomSVGAllScales`, `atomTailwindConfig`, `atomJSONDesignTokens`,
`atomCSSVariables`, and `exportScalesAsSVG()` all read `scale.swatches`. If you
add an export format, follow the same pattern (iterate swatches; each swatch
already knows its `level`).

### Persistence (`urlStorage` in `src/utils/storage.ts`)

Custom `atomWithStorage` storage that reads/writes the URL query string.
Encoding: levels are `_`-joined numbers; scales are JSON → JSONCrush →
`encodeURIComponent`. Some prefs (palette harmony, combo bg/fg selection)
use plain `localStorage` instead of the URL — so they are **not** included in
shareable links.

### Routes (`src/app/`)

`/` (scales editor) · `/levels` · `/palette` (hue × gamut-relative saturation
wheel, harmony guides) · `/combinations`
(WCAG contrast pairs) · `/export` · `/info`.

## Conventions

- Icons: import from `lucide-react` package, use namespace import.
- Components reading computed colors take `ScaleDataWithComputedData`; editing
  components take the raw `ScaleData`.
- Path alias `@/*` → `src/*`.
- Imports are sorted by Prettier (`@ianvs/prettier-plugin-sort-imports`):
  packages, then `@/` aliases, then relative paths. Run `pnpm format`
  rather than ordering them by hand.
- Mutating helpers use immer (`src/utils/array.ts`).

## Known sharp edges (don't reintroduce; fix carefully)

- `urlStorage` writes via raw `history.replaceState`, bypassing the
  Next router — `useSearchParams()` consumers can lag behind the actual data.
- Scales are identified by array index in some places and by `name` in others,
  and `name` is not unique — `keyBy`/`find` by name can collide silently.
- URL length is the ceiling on palette size; very large palettes can break
  shareable links.
