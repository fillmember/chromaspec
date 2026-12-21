import { RadioGroup as HeadlessRadioGroup, Radio } from "@headlessui/react";
import clsx from "clsx";
import { ReactNode } from "react";

export interface RadioOption<T extends string> {
  value: T;
  label: ReactNode;
  /** Tooltip. */
  title?: string;
  icon?: ReactNode;
  disabled?: boolean;
}

const VARIANTS = {
  /** Small segmented control, for dense panels like the chroma popover. */
  pill: {
    group: clsx(
      "flex w-fit rounded-lg bg-neutral-50 p-0.5 text-xs",
      "data-disabled:bg-neutral-100",
    ),
    option: "flex items-center gap-1.5 rounded-md px-2.5 py-1",
    on: "bg-white shadow-xs data-disabled:bg-neutral-50 data-disabled:text-neutral-500",
    off: "text-neutral-500 not-data-disabled:hover:text-neutral-900",
  },
  /** Full-width bordered buttons, in the brutalist style of /combinations. */
  bordered: {
    group: clsx(
      "grid auto-cols-fr grid-flow-col border border-neutral-950 text-sm",
      "data-disabled:bg-neutral-200 data-disabled:border-neutral-500",
    ),
    option:
      "flex items-center justify-center gap-2 px-3 py-2 not-first:border-l not-first:border-neutral-950",
    on: "bg-neutral-950 text-white data-disabled:bg-neutral-700 data-disabled:text-neutral-50",
    off: "not-data-disabled:hover:bg-neutral-20",
  },
};

/**
 * A row of mutually exclusive buttons (role=radiogroup). Arrow keys move the
 * selection, and only the selected option is a tab stop.
 */
export function RadioGroup<T extends string>({
  options,
  value,
  disabled,
  onChange,
  highlighted = value,
  variant = "pill",
  className,
}: {
  disabled?: boolean;
  options: RadioOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /**
   * The option drawn as selected, when it should differ from `value` for a
   * moment (e.g. while a modifier key temporarily swaps it). Screen readers
   * still get `value`.
   */
  highlighted?: T;
  variant?: keyof typeof VARIANTS;
  className?: string;
}) {
  const v = VARIANTS[variant];
  return (
    <HeadlessRadioGroup
      disabled={disabled}
      value={value}
      onChange={(next: T) => next !== value && onChange(next)}
      className={clsx(v.group, className)}
      data-disabled={disabled}
    >
      {options.map((o) => (
        <Radio
          key={o.value}
          value={o.value}
          title={o.title}
          disabled={o.disabled}
          className={clsx(
            v.option,
            "cursor-pointer select-none data-disabled:cursor-not-allowed",
            "outline-hidden data-focus:ring-2 data-focus:ring-blue-500 data-focus:ring-inset",
            highlighted === o.value ? v.on : v.off,
          )}
        >
          {o.icon}
          {o.label}
        </Radio>
      ))}
    </HeadlessRadioGroup>
  );
}
