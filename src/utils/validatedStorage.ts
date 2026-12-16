import { createJSONStorage } from "jotai/utils";

/**
 * JSON localStorage for `atomWithStorage` that only lets through values
 * passing `isValid`, both when the atom first reads and when another tab
 * changes the key. Anything else (a hand edit, an older shape) is replaced
 * by the atom's initial value instead of reaching the component.
 */
export const validatedJSONStorage = <Value>(
  isValid: (value: unknown) => value is Value,
) => {
  const storage = createJSONStorage<unknown>();
  const check = (value: unknown, initialValue: Value) =>
    isValid(value) ? value : initialValue;
  return {
    getItem: (key: string, initialValue: Value) =>
      check(storage.getItem(key, initialValue), initialValue),
    setItem: (key: string, value: Value) => storage.setItem(key, value),
    removeItem: (key: string) => storage.removeItem(key),
    subscribe: (
      key: string,
      callback: (value: Value) => void,
      initialValue: Value,
    ) =>
      storage.subscribe?.(
        key,
        (value) => callback(check(value, initialValue)),
        initialValue,
      ) ?? (() => {}),
  };
};
