"use client";

import { useAtom } from "jotai/react";
import * as icons from "lucide-react";
import { CSSProperties, Fragment, PointerEvent, useRef, useState } from "react";

import { useFormatLevel } from "@/atoms/useFormatLevel";
import { allColors, atomLevels } from "@/atoms/userdata";
import { useUserData } from "@/atoms/useUserData";
import { NewScaleFromColor } from "@/components/NewScaleFromColor";
import { RowScale } from "@/components/RowScale";

export default function Page() {
  const {
    addNewScale,
    insertScale,
    moveScale,
    updateScale,
    deleteScale,
    duplicateScale,
  } = useUserData();
  const [data] = useAtom(allColors);
  const [levels] = useAtom(atomLevels);
  const format = useFormatLevel();
  const gridRef = useRef<HTMLDivElement>(null);
  // Row being dragged, and the gap (0 = before the first row) it would drop into.
  const [drag, setDrag] = useState<{ from: number; slot: number }>();

  const slotAt = (clientY: number) => {
    const headers = gridRef.current?.querySelectorAll("[role=rowheader]");
    let slot = 0;
    headers?.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (clientY > r.top + r.height / 2) slot++;
    });
    return slot;
  };

  const grip = (index: number) => ({
    onPointerDown: (evt: PointerEvent<HTMLButtonElement>) => {
      evt.currentTarget.setPointerCapture(evt.pointerId);
      setDrag({ from: index, slot: index });
    },
    onPointerMove: (evt: PointerEvent<HTMLButtonElement>) => {
      if (drag?.from !== index) return;
      const slot = slotAt(evt.clientY);
      if (slot !== drag.slot) setDrag({ from: index, slot });
    },
    onPointerUp: () => {
      if (drag?.from === index)
        moveScale(index, drag.slot > index ? drag.slot - 1 : drag.slot);
      setDrag(undefined);
    },
    onPointerCancel: () => setDrag(undefined),
  });

  // Dropping into the gap on either side of the dragged row moves nothing.
  const showDropAt = (slot: number) =>
    drag !== undefined &&
    drag.slot === slot &&
    slot !== drag.from &&
    slot !== drag.from + 1;
  const dropLine = (slot: number) =>
    showDropAt(slot) && (
      <div className="relative col-span-full h-0" aria-hidden>
        <div className="absolute inset-x-0 -top-px h-0.5 rounded-full bg-neutral-900" />
      </div>
    );

  return (
    <div className="my-6 overflow-x-auto">
      <div
        ref={gridRef}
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
              className="pb-1 text-center font-mono text-xs text-neutral-500 md:text-sm"
            >
              {format(level)}
            </div>
          ))}
        </div>
        {data.map((scale, index) => (
          <Fragment key={index}>
            {dropLine(index)}
            <RowScale
              scale={scale}
              updateScale={(partialData) => updateScale(index, partialData)}
              deleteScale={() => deleteScale(index)}
              duplicateScale={() => duplicateScale(index)}
              addAbove={() => insertScale(index)}
              addBelow={() => insertScale(index + 1)}
              moveUp={index > 0 ? () => moveScale(index, index - 1) : undefined}
              moveDown={
                index < data.length - 1
                  ? () => moveScale(index, index + 1)
                  : undefined
              }
              grip={grip(index)}
              dragging={drag?.from === index}
            />
          </Fragment>
        ))}
        {dropLine(data.length)}
        <div className="col-span-full flex flex-wrap gap-2 pt-3">
          <button className="btn" onClick={addNewScale}>
            <icons.Plus />
            Add scale
          </button>
          <NewScaleFromColor />
        </div>
      </div>
    </div>
  );
}
