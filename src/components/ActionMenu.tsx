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
  buttonClassName = "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 data-[open]:bg-zinc-100",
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
        <icons.EllipsisVertical />
      </MenuButton>
      <MenuItems
        anchor="bottom end"
        transition
        className="z-20 w-48 rounded-lg border bg-white p-1 text-sm text-zinc-900 shadow-lg transition duration-100 [--anchor-gap:4px] focus:outline-none data-[closed]:scale-95 data-[closed]:opacity-0"
      >
        {children}
      </MenuItems>
    </Menu>
  );
}

export function ActionMenuItem({
  onClick,
  disabled,
  danger,
  children,
}: {
  onClick?: () => void;
  disabled?: boolean;
  /** Destructive: drawn in red. */
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <MenuItem disabled={disabled}>
      <button
        className={clsx(
          "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left data-[focus]:bg-zinc-100 data-[disabled]:opacity-40",
          danger && "text-red-700",
        )}
        onClick={onClick}
      >
        {children}
      </button>
    </MenuItem>
  );
}

export const ActionMenuSeparator = () => (
  <MenuSeparator className="my-1 h-px bg-zinc-200" />
);
