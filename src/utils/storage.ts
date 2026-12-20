import { createJSONStorage } from "jotai/utils";
import { debounce } from "lodash";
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

/** Writes waiting for the next flush, so one key can't drop another's. */
const pending = new Map<string, string>();

const flush = debounce(() => {
  const params = new URLSearchParams(window.location.search);
  pending.forEach((value, key) => params.set(key, value));
  pending.clear();
  updateHistory(params);
}, 100);

const setItem = (key: string, value: string) => {
  pending.set(key, value);
  flush();
};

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
  // Atoms that read on init are created when their module loads, which also
  // happens on the server, where there is no URL.
  if (typeof window === "undefined") return initialValue;
  const existingParams = new URLSearchParams(window.location.search);
  // A write that has not reached the URL yet is newer than the URL.
  const existingData = pending.get(key) ?? existingParams.get(key);
  if (!existingData) {
    setItem(key, encode(initialValue));
    return initialValue;
  }
  return decode(existingData).orDefault(initialValue);
};

/**
 * The raw value of `key`, or null; unlike `getItem`, a missing key stays
 * missing instead of being written.
 */
const peekRawParam = (key: string): string | null => {
  if (typeof window === "undefined") return null;
  return (
    pending.get(key) ?? new URLSearchParams(window.location.search).get(key)
  );
};

const remove = (key: string) => {
  pending.delete(key);
  const params = new URLSearchParams(window.location.search);
  params.delete(key);
  updateHistory(params);
};

/** The URL query string; values are encoded by the caller. */
export const urlStorage = { getItem, setItem, peekRawParam, remove };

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
