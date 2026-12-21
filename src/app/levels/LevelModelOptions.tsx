import { Description, Field, Fieldset, Label } from "@headlessui/react";
import clsx from "clsx";
import { useAtom, useAtomValue } from "jotai/react";
import { isEqual } from "lodash";
import * as icons from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Fragment, type ReactNode } from "react";

import { recommendedLevels } from "@/atoms/defaultLevels";
import {
  atomLevelModel,
  atomLevels,
  atomLevelScale,
  atomLuminanceCurve,
  atomStableQuantity,
} from "@/atoms/userdata";
import { RadioGroup } from "@/components/RadioGroup";
import {
  getModelId,
  isWithDecimalPoint,
  LevelScale,
  scaleNeededFor,
  type LevelCombination,
} from "@/features/levels";

interface Summary {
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

const levelScaleSummaries: Record<LevelScale, Summary> = {
  "100": {
    name: "Level Scale 0 to 100",
    description: (
      <>
        <p>
          0 to 100 is used by IBM Carbon, USWDS and Material. Only whole numbers
          fit, so light shades like 2.5, 5 and 7.5 are not all possible.
        </p>
        <p>Some prefer the sense of simplicity this scale offers.</p>
      </>
    ),
  },
  "1000": {
    name: "Level Scale 0 to 1000",
    description: (
      <>
        <p>
          0 to 1000 is used by Tailwind, Bootstrap and Atlassian. Light shades
          like 25, 50 and 75 stay whole numbers, and a new shade can sit between
          two existing ones without renaming anything.
        </p>
        <p>
          If you are adding new scales to your existing Tailwind setup, this
          might be the easiest choice.
        </p>
      </>
    ),
  },
};

/** What each combination is good and bad at, and what it suits. */
const combinationSummaries: Record<LevelCombination, Summary> = {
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
        <p>
          Trade-off: lighter shades are not as finely spaced as with the Eased
          curve.
        </p>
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

const clsControls =
  "grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 self-start";
const clsLabel = "text-sm whitespace-nowrap text-neutral-700";
const clsDescription = "max-w-lg space-y-2 text-sm text-neutral-800";
const clsDescriptionLeading = "font-medium text-neutral-950";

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
  const comboSummary = combinationSummaries[getModelId(levelModel)];
  const levelsForSetup = recommendedLevels(levelModel);
  const usingLevelsForSetup = isEqual(levels, levelsForSetup);
  const [levelScale, setLevelScale] = useAtom(atomLevelScale);
  const levelScaleSummary = levelScaleSummaries[levelScale];
  const needs1000 = scaleNeededFor(levels, 100) === 1000;
  const levelsWithDecimals = levels.filter(isWithDecimalPoint);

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
          <Field as={Fragment}>
            <div className={clsControls}>
              <Label className={clsLabel}>Level scale</Label>
              <RadioGroup
                variant="pill"
                options={[
                  {
                    value: "100",
                    label: "0–100",
                  },
                  { value: "1000", label: "0–1000" },
                ]}
                disabled={needs1000}
                value={`${levelScale}`}
                onChange={(value) =>
                  setLevelScale(value === "1000" ? 1000 : 100)
                }
              />
              {needs1000 && (
                <Description
                  as="div"
                  className="col-start-2 w-0 min-w-full text-sm text-yellow-800"
                >
                  0–100 cannot express {levelsWithDecimals.join(", ")}. Use
                  0–1000.
                </Description>
              )}
            </div>
            <Description as="div" className={clsDescription}>
              <p className={clsDescriptionLeading} aria-live="polite">
                {levelScaleSummary.name}
              </p>
              <p>
                Which scale to pick depends on the vocabulary you are used to
                and the design system you are extending.
              </p>
              {levelScaleSummary.description}
            </Description>
          </Field>
          <Fieldset className="contents">
            <div className={clsControls}>
              <Field as={Fragment}>
                <Label className={clsLabel} aria-hidden>
                  Same across hues
                </Label>
                <RadioGroup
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
              </Field>
              <Field as={Fragment}>
                <Label className={clsLabel} aria-hidden>
                  Level spacing
                </Label>
                <RadioGroup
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
              </Field>
            </div>
            <div className="space-y-4">
              <div className={clsDescription}>
                <p className={clsDescriptionLeading} aria-live="polite">
                  {comboSummary.name}
                </p>
                {comboSummary.description}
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
          </Fieldset>
        </div>
      </div>
    </div>
  );
}
