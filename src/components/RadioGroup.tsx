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
    group: "flex w-fit rounded-lg bg-neutral-100 p-0.5 text-xs",
    option: "flex items-center gap-1.5 rounded-md px-2.5 py-1",
    on: "bg-white shadow-sm",
    off: "text-neutral-500 hover:text-neutral-800",
  },
  /** Full-width bordered buttons, in the brutalist style of /combinations. */
  bordered: {
    group: "grid auto-cols-fr grid-flow-col border border-neutral-900 text-sm",
    option:
      "flex items-center justify-center gap-2 px-3 py-2 [&:not(:first-child)]:border-l [&:not(:first-child)]:border-neutral-900",
    on: "bg-neutral-900 text-white",
    off: "not-disabled:hover:bg-neutral-100",
  },
};

/**
 * A row of mutually exclusive buttons (role=radiogroup). Arrow keys move the
 * selection, and only the selected option is a tab stop.
 */
export function RadioGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  highlighted = value,
  variant = "pill",
  className,
}: {
  /** Accessible name of the group. */
  label: string;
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
      aria-label={label}
      value={value}
      onChange={(next: T) => next !== value && onChange(next)}
      className={clsx(v.group, className)}
    >
      {options.map((o) => (
        <Radio
          key={o.value}
          value={o.value}
          title={o.title}
          disabled={o.disabled}
          className={clsx(
            v.option,
            "cursor-pointer outline-none data-[disabled]:cursor-not-allowed data-[disabled]:line-through data-[disabled]:opacity-60 data-[focus]:ring-2 data-[focus]:ring-inset data-[focus]:ring-blue-500",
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
