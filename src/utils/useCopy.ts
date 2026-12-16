import { useEffect, useRef, useState } from "react";

/**
 * Copy text to the clipboard and remember what was copied (by `key`) for a
 * moment, so the UI can confirm it.
 */
export const useCopy = () => {
  const [copied, setCopied] = useState<string>();
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = (text: string, key: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(key);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(undefined), 1200);
    });
  };
  return [copied, copy] as const;
};
