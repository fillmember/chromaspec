import clsx from "clsx";
import { useAtom, useAtomValue } from "jotai/react";
import { isEqual } from "lodash";
import * as icons from "lucide-react";

import { recommendedLevels } from "@/atoms/defaultLevels";
import {
  atomLevelModel,
  atomLevels,
  atomLuminanceCurve,
  atomStableQuantity,
} from "@/atoms/userdata";
import { RadioGroup } from "@/components/RadioGroup";
import { combinationOf, type LevelCombination } from "@/features/levels";

interface CombinationSummary {
  name: string;
  strengths: string;
  weaknesses: string;
  suitableFor: string;
}

/**
 * What each combination is good and bad at, written to one template so the
 * four read alike and only their differences stand out.
 */
const combinationSummaries: Record<LevelCombination, CombinationSummary> = {
  "Y-eased": {
    name: "Stable Y + Eased curve",
    strengths:
      "gives every hue the same contrast at the same pair of levels, with finely spaced light shades",
    weaknesses:
      "how much contrast a gap gives depends on where it sits, and hues lose some of their character, such as yellows turning olive",
    suitableFor:
      "designers who pick pairs from a contrast table and need subtle light shades",
  },
  "Y-log": {
    name: "Stable Y + Log curve",
    strengths:
      "gives every hue the same contrast at the same pair of levels, and every gap the same contrast wherever it sits: levels 50 apart are always 4.58:1",
    weaknesses:
      "light shades are few and far apart, and hues lose some of their character, such as yellows turning olive",
    suitableFor: "teams who want one rule to remember for accessible pairs",
  },
  "L-eased": {
    name: "Stable L + Eased curve",
    strengths:
      "looks equally light across hues, keeps each hue's character and stays on its level when hue or chroma is edited by hand, with finely spaced light shades",
    weaknesses:
      "contrast changes with both hue and position, so every pair needs checking",
    suitableFor:
      "teams who check contrast anyway and guard against misuse with semantic tokens",
  },
  "L-log": {
    name: "Stable L + Log curve",
    strengths:
      "looks equally light across hues, keeps each hue's character and stays on its level when hue or chroma is edited by hand",
    weaknesses:
      "contrast at the same pair of levels varies from hue to hue, and light shades are few and far apart",
    suitableFor: "engineers building themes on CSS variables",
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
  const summary = combinationSummaries[combinationOf(levelModel)];
  const levelsForSetup = recommendedLevels(levelModel);
  const usingLevelsForSetup = isEqual(levels, levelsForSetup);
  return (
    <div
      id={id}
      className={clsx(
        "grid transition-[grid-template-rows,visibility] duration-200 motion-reduce:transition-none",
        open ? "grid-rows-[1fr]" : "invisible grid-rows-[0fr]",
      )}
    >
      <div className="overflow-hidden">
        <div className="mt-4 space-y-4 rounded-lg border border-neutral-10 p-4">
          <div className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3">
            <span className="text-sm text-neutral-700" aria-hidden>
              Stable
            </span>
            <RadioGroup
              label="Stable"
              variant="pill"
              options={[
                {
                  value: "Y",
                  label: "Y (luminance)",
                },
                {
                  value: "L",
                  label: "L (lightness)",
                },
              ]}
              value={stableQuantity}
              onChange={setStableQuantity}
            />
            <span className="text-sm text-neutral-700" aria-hidden>
              Curve
            </span>
            <RadioGroup
              label="Curve"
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
          <p
            className="max-w-prose text-sm text-neutral-700"
            aria-live="polite"
          >
            <strong className="font-medium text-neutral-950">
              {summary.name}
            </strong>{" "}
            will create a color system that {summary.strengths}, but{" "}
            {summary.weaknesses}. This combination is suitable for{" "}
            {summary.suitableFor}.
          </p>
          <button
            type="button"
            className="btn btn-sm disabled:cursor-default disabled:hover:bg-neutral-20"
            disabled={usingLevelsForSetup}
            onClick={() => setLevels(levelsForSetup)}
          >
            {usingLevelsForSetup ? (
              <>
                <icons.Check /> Using the levels recommended for this setup
              </>
            ) : (
              <>
                <icons.RefreshCcw /> Use levels recommended for this setup
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
