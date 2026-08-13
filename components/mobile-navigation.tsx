"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";

const navigationLinks = [
  { href: "/protected", label: "Genel Bakış" },
  { href: "/protected/accounts", label: "Hesaplar" },
  { href: "/protected/categories", label: "Kategoriler" },
  { href: "/protected/transactions", label: "İşlemler" },
  { href: "/protected/import", label: "Ekstre Yükle" },
  { href: "/protected/rules", label: "Kurallar" },
  { href: "/protected/budgets", label: "Bütçeler" },
  { href: "/protected/settings", label: "Ayarlar" },
];

export function MobileNavigation() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="relative md:hidden">
      <Button
        type="button"
        variant="outline"
        size="icon"
        onClick={() => setIsOpen((current) => !current)}
        aria-expanded={isOpen}
        aria-controls="mobile-navigation-menu"
        aria-label={isOpen ? "Menüyü kapat" : "Menüyü aç"}
      >
        {isOpen ? (
          <X className="h-5 w-5" />
        ) : (
          <Menu className="h-5 w-5" />
        )}
      </Button>

      {isOpen && (
        <div
          id="mobile-navigation-menu"
          className="absolute left-0 top-full z-50 mt-2 grid w-64 gap-1 rounded-xl border bg-background p-2 shadow-xl"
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