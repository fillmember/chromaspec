import { autoName, ReferenceColor, referenceColors } from "@/utils/autoName";
import { clampChroma, formatHex } from "culori";

const hues = Array.from({ length: 24 }, (_, i) => i * 15);

// Sample rows: what autoName returns for a scale whose most saturated
// swatch has this lightness and chroma, at each hue.
const rows = [
  { label: "vivid, mid", l: 0.6, c: 0.18 },
  { label: "vivid, light", l: 0.87, c: 0.15 },
  { label: "muted", l: 0.62, c: 0.06 },
  { label: "tinted gray", l: 0.64, c: 0.015 },
];

const swatch = (l: number, c: number, h: number) =>
  formatHex(clampChroma({ mode: "oklch", l, c, h }, "oklch"));

// Gray and muted references only have a hue; draw them with a typical
// chroma for their group.
const GROUP_CHROMA = { gray: 0.015, muted: 0.06, vivid: 0.2 };
const referenceSwatch = (ref: ReferenceColor) =>
  swatch(ref.l ?? 0.62, GROUP_CHROMA[ref.group], ref.h);

export default function DebugAutoNamePage() {
  return (
    <div className="my-8 space-y-8 text-xs">
      <section className="space-y-2">
        <h2 className="text-lg">Reference names</h2>
        <ul className="flex flex-wrap gap-2">
          {referenceColors.map((ref) => (
            <li key={ref.name} className="flex items-center gap-1">
              <span
                className="inline-block size-4"
                style={{ background: referenceSwatch(ref) }}
              />
              {ref.name}{" "}
              <span className="tabular-nums text-zinc-500">
                {Math.round(ref.h)}°
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className="space-y-2 overflow-x-auto">
        <h2 className="text-lg">Names by hue</h2>
        <table className="border-collapse">
          <thead>
            <tr>
              <th />
              {hues.map((h) => (
                <th key={h} className="p-1 font-normal tabular-nums">
                  {h}°
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}>
                <th className="whitespace-nowrap p-1 text-left font-normal">
                  {row.label}
                </th>
                {hues.map((h) => (
                  <td key={h} className="p-0.5">
                    <div
                      className="flex h-10 w-16 items-end p-1"
                      style={{
                        background: swatch(row.l, row.c, h),
                        color: row.l > 0.7 ? "#18181b" : "white",
                      }}
                    >
                      {autoName(h, row)}
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
