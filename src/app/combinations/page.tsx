"use client";

import { useAtom } from "jotai";
import { atomWithStorage } from "jotai/utils";
import { clamp } from "lodash";
import Link from "next/link";

import { allColors, atomLevels } from "@/atoms/userdata";
import {
  Cell,
  ContrastPicker,
  isPair,
  Pair,
} from "@/components/ContrastPicker";
import { LevelContrastTable } from "@/components/LevelContrastTable";
import {
  columnOfLevel,
  pickerColumns,
  swatchAt,
} from "@/features/pickerColumns";
import { validatedJSONStorage } from "@/utils/storage";

const atomPair = atomWithStorage<Pair>(
  "chromaspec-contrast-pair",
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

  const columns = pickerColumns(levels);
  const fit = ([s, c]: Cell): Cell => [
    clamp(s, 0, scales.length - 1),
    clamp(c, 0, columns.length - 1),
  ];
  const pair: Pair = { bg: fit(stored.bg), fg: fit(stored.fg) };
  /** The level index of a column; -1 for white and black. */
  const levelIndex = (c: number) => {
    const column = columns[c];
    return column.kind === "level" ? column.index : -1;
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
        selected={[levelIndex(pair.bg[1]), levelIndex(pair.fg[1])]}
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
