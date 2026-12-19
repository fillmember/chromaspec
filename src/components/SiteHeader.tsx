"use client";

import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import clsx from "clsx";
import * as icons from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

const clsLink = (active: boolean) =>
  clsx(
    "rounded-sm px-2 -mx-0.5",
    active ? "bg-neutral-900 text-white" : "text-black hover:bg-neutral-100",
  );

const menuItems = [
  { label: "Levels", href: "/levels" },
  { label: "Palette", href: "/palette" },
  { label: "Scales", href: "/" },
  { label: "Combinations", href: "/combinations" },
  { label: "Export", href: "/export" },
  { label: "Info", href: "/info" },
];

export const SiteHeader = () => {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const fHRef = (pathname: string) => ({
    pathname,
    query: searchParams.toString(),
  });
  return (
    <header className="mb-2 flex items-center justify-between border-b border-neutral-700 pb-1">
      <h1 className="font-mono text-sm font-bold text-neutral-700 uppercase">
        Chromaspec
      </h1>
      <nav className="relative col-span-full hidden font-mono nav-sliding md:flex">
        {menuItems.map(({ label, href }) => (
          <Link
            className="nav-link -mx-0.5 rounded-sm px-2"
            aria-current={pathname === href ? "page" : undefined}
            href={fHRef(href)}
            key={href}
          >
            {label}
          </Link>
        ))}
        <span className="nav-hover" aria-hidden />
        <span className="nav-current" aria-hidden />
      </nav>
      <Menu>
        <MenuButton className="btn font-medium md:hidden">
          <icons.Menu />
          {menuItems.find(({ href }) => href === pathname)?.label ?? "Menu"}
          <MenuItems
            anchor="bottom end"
            className="xs:-translate-x-8 grid transform gap-2 rounded-lg border bg-white p-4 [--anchor-gap:4px]"
          >
            {menuItems.map(({ label, href }) => (
              <MenuItem key={href}>
                <Link
                  className={clsx(clsLink(pathname === href), "py-2")}
                  aria-current={pathname === href ? "page" : undefined}
                  href={fHRef(href)}
                >
                  {label}
                </Link>
              </MenuItem>
            ))}
          </MenuItems>
        </MenuButton>
      </Menu>
    </header>
  );
};
