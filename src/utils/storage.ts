import { createJSONStorage } from "jotai/utils";
import _ from "lodash";
import * as purify from "purify-ts";

/*
 * Storage for `atomWithStorage`: the URL query string (shareable state) and
 * validated localStorage (local UI prefs).
 */

const updateHistory = (params: URLSearchParams) => {
  history.replaceState(
    null,
    "",
    window.location.pathname + "?" + params.toString(),
  );
};

const setItem = _.debounce((key: string, value: string) => {
  const params = new URLSearchParams(window.location.search);
  params.set(key, value);
  updateHistory(params);
}, 100);

const getItem = <T = unknown>(
  key: string,
  initialValue: T,
  {
    encode,
    decode,
  }: {
    encode: (x: T) => string;
    decode: (x: string) => purify.Either<string, T>;
  },
): T => {
  const existingParams = new URLSearchParams(window.location.search);
  const existingData = existingParams.get(key);
  if (!existingData) {
    setItem(key, encode(initialValue));
    return initialValue;
  }
  return decode(existingData).orDefault(initialValue);
};

const remove = (key: string) => {
  const params = new URLSearchParams(window.location.search);
  params.delete(key);
  updateHistory(params);
};

/** The URL query string; values are encoded by the caller. */
export const urlStorage = { getItem, setItem, remove };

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
