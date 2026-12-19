"use client";

import { KeyboardEvent, useRef, useState } from "react";

import {
  formatLevel,
  parseLevel,
  roundLevel,
  type LevelScale,
} from "@/features/levels";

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
}) {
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

  /** Applies the typed level; false (with a message) when it can't be. */
  const commit = () => {
    const typedNumber = Number(text);
    if (
      text.trim() === "" ||
      !Number.isInteger(typedNumber) ||
      typedNumber < 0 ||
      typedNumber > scale
    ) {
      setError(`Use a whole number from 0 to ${scale}.`);
      return false;
    }
    const newLevel = roundLevel(parseLevel(typedNumber, scale));
    if (newLevel !== level) {
      if (levels.includes(newLevel)) {
        setError(`Level ${typedNumber} already exists.`);
        return false;
      }
      onMove(level, newLevel);
    }
    setDraft(undefined);
    onDone?.();
    return true;
  };

  const onKeyDown = (evt: KeyboardEvent<HTMLInputElement>) => {
    if (evt.key === "Enter") {
      evt.preventDefault();
      if (commit()) {
        skipBlur.current = true;
        evt.currentTarget.blur();
      }
    } else if (evt.key === "Escape") {
      skipBlur.current = true;
      revert();
      evt.currentTarget.blur();
    }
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
      onKeyDown,
      onBlur: () => {
        if (skipBlur.current) skipBlur.current = false;
        else if (!commit()) revert();
      },
    },
  };
}
