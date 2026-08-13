import Link from "next/link";
import { Suspense } from "react";
import { MobileNavigation } from "@/components/mobile-navigation";
import { AuthButton } from "@/components/auth-button";
import { ThemeSwitcher } from "@/components/theme-switcher";

const navigationLinks = [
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

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen">
      <nav className="border-b bg-background">
        <div className="mx-auto flex min-h-16 w-full max-w-5xl flex-wrap items-center gap-x-6 gap-y-3 px-5 py-3">
          <Link
            href="/protected"
            className="shrink-0 text-lg font-bold"
          >
            Para Takip
          </Link>

         <div className="hidden items-center gap-5 md:flex md:flex-1 md:justify-center">
            {navigationLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="whitespace-nowrap text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                {link.label}
              </Link>
            ))}
          </div>

          <div className="ml-auto shrink-0 md:ml-0">
  <Suspense
    fallback={
      <span className="text-sm text-muted-foreground">
        Yükleniyor...
      </span>
    }
  >
    <AuthButton />
  </Suspense>
</div>

<Suspense
  fallback={
    <div className="h-9 w-full md:hidden" />
  }
>
  <MobileNavigation />
</Suspense>
        </div>
      </nav>

      <div className="mx-auto w-full max-w-5xl px-5 py-8">
        {children}
      </div>

      <footer className="mt-12 border-t">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-5 py-8 text-sm text-muted-foreground">
          <p>Para Takip Uygulaması</p>
          <ThemeSwitcher />
        </div>
      </footer>
    </main>
  );
}