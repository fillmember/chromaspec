import { InputProps } from "@headlessui/react";
import { KeyboardEvent, useRef, useState } from "react";

import {
  formatLevel,
  parseLevel,
  roundLevel,
  type LevelScale,
} from "@/features/levels";
import { tryAction } from "@/utils/react";

/**
 * Props for a number input that edits one level: applies on Enter or blur,
 * rejects numbers out of range or already taken (with a message), and
 * reverts on Escape or on a blur it can't apply.
 */
export function useLevelInput({
  level,
  levels,
  scale,
  onMove,
  onDone,
}: {
  level: number;
  levels: number[];
  scale: LevelScale;
  onMove: (from: number, to: number) => void;
  /** After the typed level is applied (or unchanged) with Enter or blur. */
  onDone?: () => void;
}): {
  error: string | undefined;
  inputProps: InputProps;
} {
  // Only what's being typed is state, so the shown number follows the level
  // and the scale when nothing is being typed.
  const [draft, setDraft] = useState<string>();
  const text = draft ?? String(formatLevel(level, scale));
  const [error, setError] = useState<string>();
  const skipBlur = useRef(false);

  const revert = () => {
    setDraft(undefined);
    setError(undefined);
  };

  /** Applies the typed level; Throw when the value can't be committed. */
  const commit = () => {
    const typedNumber = Number(text);
    if (
      text.trim() === "" ||
      !Number.isInteger(typedNumber) ||
      typedNumber < 0 ||
      typedNumber > scale
    ) {
      throw new Error(`Use a whole number from 0 to ${scale}.`);
    }
    const newLevel = roundLevel(parseLevel(typedNumber, scale));
    if (newLevel !== level) {
      if (levels.includes(newLevel)) {
        throw new Error(`Level ${typedNumber} already exists.`);
      }
      onMove(level, newLevel);
    }
    setDraft(undefined);
    onDone?.();
    return true;
  };

  return {
    error,
    inputProps: {
      type: "number",
      min: 0,
      max: scale,
      step: 1,
      value: text,
      invalid: !!error,
      title: error,
      onChange: (evt: { target: { value: string } }) => {
        setDraft(evt.target.value);
        setError(undefined);
      },
      onKeyDown: (evt: KeyboardEvent<HTMLInputElement>) => {
        if (evt.key === "Enter") {
          evt.preventDefault();
          tryAction(commit, {
            whenDone: () => {
              skipBlur.current = true;
              evt.currentTarget.blur();
            },
            setError,
          });
        } else if (evt.key === "Escape") {
          skipBlur.current = true;
          revert();
          evt.currentTarget.blur();
        }
      },
      onBlur: () => {
        if (skipBlur.current) {
          skipBlur.current = false;
        } else {
          tryAction(commit, { setError });
        }
      },
    },
  };
}
