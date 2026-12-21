import clsx from "clsx";
import { useAtom, useAtomValue } from "jotai/react";
import { isEqual } from "lodash";
import * as icons from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";

import { recommendedLevels } from "@/atoms/defaultLevels";
import {
  atomLevelModel,
  atomLevels,
  atomLuminanceCurve,
  atomStableQuantity,
} from "@/atoms/userdata";
import { RadioGroup } from "@/components/RadioGroup";
import { getModelId, type LevelCombination } from "@/features/levels";

interface CombinationSummary {
  name: string;
  description: ReactNode;
}

/** Links to the Combinations page, keeping the palette in the URL. */
function CombinationsLink() {
  const searchParams = useSearchParams();
  return (
    <Link
      className="underline"
      href={{ pathname: "/combinations", query: searchParams.toString() }}
    >
      Combinations
    </Link>
  );
}

/** What each combination is good and bad at, and what it suits. */
const combinationSummaries: Record<LevelCombination, CombinationSummary> = {
  "Y-eased": {
    name: "Consistent Luminance + Eased curve",
    description: (
      <>
        <p>
          Color scales produced by this setting give every hue the same contrast
          at the same pair of levels. Light shades get round level numbers, like
          5, 10 and 15.
        </p>
        <p>Trade-off: contrast is less predictable than with the Log curve.</p>
        <p>A balance between predictability and ease of use.</p>
      </>
    ),
  },
  "Y-log": {
    name: "Consistent Luminance + Log curve",
    description: (
      <>
        <p>
          Color scales produced by this setting make computing contrast easy:
          any two levels 50 apart (x and x + 50) give 4.5–4.6:1 in every scale.
        </p>
        <p>Trade-off: light shades get harder-to-remember level numbers.</p>
        <p>
          Suitable for data visualization, and systems where consistency and
          predictability are the top priority.
        </p>
      </>
    ),
  },
  "L-eased": {
    name: "Predictable Lightness + Eased curve",
    description: (
      <>
        <p>
          Color scales produced by this setting have L values that are simple to
          edit in their OKLCH expressions, with finely spaced light shades.
        </p>
        <p>
          Trade-off: contrast changes with both the hue and the position of a
          pair, so check the <CombinationsLink /> page for each pair.
        </p>
        <p>
          Suitable for systems that value simplicity and flexibility more than
          guaranteed contrast ratios, for example when the hues of the scales
          can change dynamically.
        </p>
      </>
    ),
  },
  "L-log": {
    name: "Predictable Lightness + Log curve",
    description: (
      <>
        <p>
          Color scales produced by this setting have L values that are simple to
          edit in their OKLCH expressions. This is the closest to
          Chromaspec&rsquo;s classic formula. In neutral and muted scales, any
          two levels 50 apart give about 4.58:1.
        </p>
        <p>
          Trade-off: saturated colors drift from the 50-apart rule, so check the{" "}
          <CombinationsLink /> page for their pairs.
        </p>
        <p>
          Suitable for systems whose text mostly sits on neutral or muted
          colors, where the 50-apart rule still holds, while hues stay easy to
          edit.
        </p>
      </>
    ),
  },
};

/**
 * The level model's two choices, in a drawer that opens below the toolbar and
 * pushes what follows down. Closed, it is hidden from focus and screen
 * readers too.
 */
export function LevelModelOptions({ id, open }: { id: string; open: boolean }) {
  const [stableQuantity, setStableQuantity] = useAtom(atomStableQuantity);
  const [luminanceCurve, setLuminanceCurve] = useAtom(atomLuminanceCurve);
  const levelModel = useAtomValue(atomLevelModel);
  const [levels, setLevels] = useAtom(atomLevels);
  const summary = combinationSummaries[getModelId(levelModel)];
  const levelsForSetup = recommendedLevels(levelModel);
  const usingLevelsForSetup = isEqual(levels, levelsForSetup);
  return (
    <div
      id={id}
      className={clsx(
        "grid transition-[grid-template-rows,visibility] duration-300 motion-reduce:transition-none",
        open ? "grid-rows-[1fr]" : "invisible grid-rows-[0fr]",
      )}
    >
      <div className="overflow-hidden">
        <div className="mt-4 grid gap-4 rounded-lg bg-neutral-10 p-4 md:grid-cols-[auto_1fr] md:gap-8">
          <div className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 self-start">
            <span
              className="text-sm whitespace-nowrap text-neutral-700"
              aria-hidden
            >
              Same across hues
            </span>
            <RadioGroup
              label="Same across hues"
              variant="pill"
              options={[
                {
                  value: "Y",
                  label: "Luminance",
                },
                {
                  value: "L",
                  label: "Lightness",
                },
              ]}
              value={stableQuantity}
              onChange={setStableQuantity}
            />
            <span
              className="text-sm whitespace-nowrap text-neutral-700"
              aria-hidden
            >
              Level spacing
            </span>
            <RadioGroup
              label="Level spacing"
              variant="pill"
              options={[
                {
                  value: "eased",
                  label: "Eased",
                },
                {
                  value: "log",
                  label: "Log",
                },
              ]}
              value={luminanceCurve}
              onChange={setLuminanceCurve}
            />
          </div>
          <div className="space-y-4">
            <div
              className="max-w-lg space-y-2 text-sm text-neutral-700"
              aria-live="polite"
            >
              <p className="font-medium text-neutral-950">{summary.name}</p>
              {summary.description}
            </div>
            <button
              type="button"
              className="btn btn-sm disabled:cursor-default disabled:hover:bg-neutral-20"
              disabled={usingLevelsForSetup}
              onClick={() => setLevels(levelsForSetup)}
            >
              {usingLevelsForSetup ? (
                <>
                  <icons.Check /> Using recommended levels
                </>
              ) : (
                <>
                  <icons.RefreshCcw /> Use recommended levels
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
