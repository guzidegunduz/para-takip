"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";

const navigationLinks = [
  {
    href: "/protected",
    label: "Genel Bakış",
  },
  {
    href: "/protected/accounts",
    label: "Hesaplar",
  },
  {
    href: "/protected/categories",
    label: "Kategoriler",
  },
  {
    href: "/protected/transactions",
    label: "İşlemler",
  },
  {
    href: "/protected/import",
    label: "Ekstre Yükle",
  },
  {
    href: "/protected/rules",
    label: "Kurallar",
  },
  {
    href: "/protected/budgets",
    label: "Bütçeler",
  },
  {
    href: "/protected/settings",
    label: "Ayarlar",
  },
];

export function MobileNavigation() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="w-full md:hidden">
      <Button
        type="button"
        variant="outline"
        className="w-full justify-between"
        onClick={() => setIsOpen((current) => !current)}
        aria-expanded={isOpen}
        aria-controls="mobile-navigation-menu"
      >
        <span>Menü</span>
        <span aria-hidden="true">
          {isOpen ? "Kapat" : "Aç"}
        </span>
      </Button>

      {isOpen && (
        <div
          id="mobile-navigation-menu"
          className="mt-2 grid gap-1 rounded-xl border bg-background p-2 shadow-lg"
        >
          {navigationLinks.map((link) => {
            const isActive =
              link.href === "/protected"
                ? pathname === link.href
                : pathname.startsWith(link.href);

            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setIsOpen(false)}
                className={
                  isActive
                    ? "rounded-lg bg-muted px-4 py-3 text-sm font-semibold text-foreground"
                    : "rounded-lg px-4 py-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                }
              >
                {link.label}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}