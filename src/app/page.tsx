"use client";

import { allColors, atomLevels } from "@/atoms/userdata";
import { RowScale } from "@/components/RowScale";
import { useUserData } from "@/utils/useUserData";
import { useAtom } from "jotai/react";
import * as icons from "lucide-react";
import { CSSProperties } from "react";

export default function Page() {
  const { addNewScale, updateScale, deleteScale, duplicateScale } =
    useUserData();
  const [data] = useAtom(allColors);
  const [levels] = useAtom(atomLevels);
  return (
    <div className="my-6 space-y-4">
      <div className="overflow-x-auto">
        <div
          role="table"
          aria-label="Scales"
          className="grid grid-cols-[repeat(var(--n),minmax(0,1fr))] gap-px md:grid-cols-[15rem_repeat(var(--n),minmax(4rem,1fr))]"
          style={{ "--n": levels.length } as CSSProperties}
        >
          <div className="contents" role="row">
            <div className="max-md:hidden" />
            {levels.map((level) => (
              <div
                key={level}
                role="columnheader"
                className="pb-1 text-center font-mono text-xs text-zinc-500 md:text-sm"
              >
                {level}
              </div>
            ))}
          </div>
          {data.map((scale, index) => (
            <RowScale
              key={index}
              scale={scale}
              updateScale={(partialData) => updateScale(index, partialData)}
              deleteScale={() => deleteScale(index)}
              duplicateScale={() => duplicateScale(index)}
            />
          ))}
        </div>
      </div>
      <button className="btn" onClick={addNewScale}>
        <icons.Plus />
        Add scale
      </button>
    </div>
  );
}
