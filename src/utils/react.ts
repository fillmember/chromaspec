import { SetStateAction } from "react";

export function tryAction(
  action: VoidFunction,
  {
    setError,
    whenDone,
  }: {
    whenDone?: VoidFunction;
    setError: (value: SetStateAction<string | undefined>) => void;
  },
) {
  try {
    action();
    whenDone?.();
  } catch (caught: unknown) {
    if (caught instanceof Error) {
      setError(caught.message);
    }
  }
}
