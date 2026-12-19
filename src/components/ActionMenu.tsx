"use client";

import {
  Menu,
  MenuButton,
  MenuItem,
  MenuItems,
  MenuSeparator,
} from "@headlessui/react";
import clsx from "clsx";
import * as icons from "lucide-react";
import { ReactNode } from "react";

/** A "⋮" button that opens a menu of actions. */
export function ActionMenu({
  label,
  buttonClassName = "text-neutral-500 hover:bg-neutral-20 hover:text-neutral-950 data-open:bg-neutral-950 data-open:text-white",
  children,
}: {
  /** Accessible name of the button. */
  label: string;
  /** Colours of the button, replacing the default ones. */
  buttonClassName?: string;
  children: ReactNode;
}) {
  return (
    <Menu>
      <MenuButton
        className={clsx("shrink-0 rounded-lg p-2", buttonClassName)}
        aria-label={label}
      >
        <icons.EllipsisVertical className="fill-current" />
      </MenuButton>
      <MenuItems
        anchor="bottom end"
        transition
        className="z-20 w-48 rounded-lg border bg-white p-1 text-sm text-neutral-950 shadow-lg transition duration-100 [--anchor-gap:4px] focus:outline-hidden data-closed:scale-95 data-closed:opacity-0"
      >
        {children}
      </MenuItems>
    </Menu>
  );
}

/** Colours of a menu item, at rest and when focused. */
const menuItemVariantClasses = {
  default: "data-focus:bg-neutral-800 data-focus:text-neutral-50",
  /** Destructive: drawn in red. */
  danger: "text-red-700 data-focus:bg-red-800 data-focus:text-red-50",
};

export function ActionMenuItem({
  onClick,
  disabled,
  variant = "default",
  children,
}: {
  onClick?: () => void;
  disabled?: boolean;
  variant?: keyof typeof menuItemVariantClasses;
  children: ReactNode;
}) {
  return (
    <MenuItem disabled={disabled}>
      <button
        className={clsx(
          "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left data-disabled:opacity-40",
          menuItemVariantClasses[variant],
        )}
        onClick={onClick}
      >
        {children}
      </button>
    </MenuItem>
  );
}

export const ActionMenuSeparator = () => (
  <MenuSeparator className="my-1 h-px bg-neutral-100" />
);
