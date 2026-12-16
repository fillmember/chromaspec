"use client";

import { allColors, atomLevels } from "@/atoms/userdata";
import { Cell, ContrastPicker, Pair } from "@/components/ContrastPicker";
import { LevelContrastTable } from "@/components/LevelContrastTable";
import { useAtom } from "jotai";
import { atomWithStorage } from "jotai/utils";
import { clamp } from "lodash";
import Link from "next/link";

// localStorage, like the other UI prefs: not part of shareable links.
// Scales are stored by index, so this is clamped to whatever exists.
const defaultPair: Pair = { bg: [0, 1], fg: [0, 10] };
const atomPair = atomWithStorage<Pair>("chromaspec-contrast-pair", defaultPair);

// localStorage is not validated by jotai; a malformed value (a hand edit,
// an older shape) falls back to the default instead of crashing the page.
const isCell = (x: unknown): x is Cell =>
  Array.isArray(x) &&
  x.length === 2 &&
  x.every((n) => Number.isInteger(n) && n >= 0);
const isPair = (x: unknown): x is Pair =>
  typeof x === "object" &&
  x !== null &&
  isCell((x as Pair).bg) &&
  isCell((x as Pair).fg);

export default function PageCombinations() {
  const [scales] = useAtom(allColors);
  const [levels] = useAtom(atomLevels);
  const [stored, setPair] = useAtom(atomPair);

  if (scales.length === 0 || levels.length === 0) {
    return (
      <section className="my-8">
        <h2 className="text-xl">No Scales Available</h2>
        <Link href="/" className="text-lg text-blue-800 underline">
          Go back to Scales
        </Link>
      </section>
    );
  }

  const fit = ([s, l]: Cell): Cell => [
    clamp(s, 0, scales.length - 1),
    clamp(l, 0, levels.length - 1),
  ];
  const pair: Pair = isPair(stored)
    ? { bg: fit(stored.bg), fg: fit(stored.fg) }
    : { bg: fit(defaultPair.bg), fg: fit(defaultPair.fg) };

  return (
    <div className="my-8 space-y-12">
      <ContrastPicker
        scales={scales}
        levels={levels}
        pair={pair}
        setPair={setPair}
      />
      <LevelContrastTable
        scales={scales}
        levels={levels}
        selected={[pair.bg[1], pair.fg[1]]}
        selectedColors={{
          bg: scales[pair.bg[0]].swatches[pair.bg[1]].css,
          fg: scales[pair.fg[0]].swatches[pair.fg[1]].css,
        }}
        onSelect={(bgLevel, fgLevel) =>
          setPair({
            bg: [pair.bg[0], bgLevel],
            fg: [pair.fg[0], fgLevel],
          })
        }
      />
    </div>
  );
}
