"use client";

import { useAtom } from "jotai";
import { atomWithStorage } from "jotai/utils";
import { clamp } from "lodash";
import Link from "next/link";

import { allColors, atomLevels } from "@/atoms/userdata";
import { validatedJSONStorage } from "@/utils/storage";

import { ContrastPicker, isPair, Pair, SwatchPosition } from "./ContrastPicker";
import { LevelContrastTable } from "./LevelContrastTable";
import {
  columnOfLevel,
  constructExtendedSwatches,
  levelIndexOfColumn,
  swatchAt,
} from "./utils";

// v2: cells became columns, with white and black columns at the ends.
const atomPair = atomWithStorage<Pair>(
  "chromaspec-contrast-pair-v2",
  { bg: [0, 1], fg: [0, 10] },
  validatedJSONStorage(isPair),
  { getOnInit: true },
);

export default function PageCombinations() {
  const [scales] = useAtom(allColors);
  const [levels] = useAtom(atomLevels);
  const [stored, setPair] = useAtom(atomPair);

  if (scales.length === 0 || levels.length === 0) {
    return (
      <section className="my-8">
        <h2 className="text-xl">No Scales Available</h2>
        <Link href="/" className="text-lg text-blue-800 underline">
          Go to Scales page
        </Link>
      </section>
    );
  }

  const columns = constructExtendedSwatches(levels);
  const clampToPalette = ([
    scaleIndex,
    columnIndex,
  ]: SwatchPosition): SwatchPosition => [
    clamp(scaleIndex, 0, scales.length - 1),
    clamp(columnIndex, 0, columns.length - 1),
  ];
  const pair: Pair = {
    bg: clampToPalette(stored.bg),
    fg: clampToPalette(stored.fg),
  };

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
        selected={[
          levelIndexOfColumn(columns, pair.bg[1]),
          levelIndexOfColumn(columns, pair.fg[1]),
        ]}
        selectedColors={{
          bg: swatchAt(scales, columns, pair.bg).css,
          fg: swatchAt(scales, columns, pair.fg).css,
        }}
        onSelect={(bgLevel, fgLevel) =>
          setPair({
            bg: [pair.bg[0], columnOfLevel(columns, bgLevel)],
            fg: [pair.fg[0], columnOfLevel(columns, fgLevel)],
          })
        }
      />
    </div>
  );
}
