"use client";

import { useAtom } from "jotai/react";

import { allColors } from "@/atoms/userdata";

export const MiniColorScales = () => {
  const [scales] = useAtom(allColors);
  return (
    <dl className="grid grid-cols-12 items-center text-sm text-neutral-700">
      {scales.map(({ name, swatches }, index) => (
        <div className="contents" key={index}>
          <dt>{name}</dt>
          <dd className="col-span-11 flex">
            {swatches.map((swatch, index) => (
              <div
                key={index}
                style={{ backgroundColor: swatch.css }}
                className="h-8 w-full"
              />
            ))}
          </dd>
        </div>
      ))}
    </dl>
  );
};
