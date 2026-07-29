import Link from "next/link";
import { Suspense } from "react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

async function ErrorContent({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;

  return (
    <p className="text-sm text-muted-foreground">
      {params.error
        ? `Hata ayrıntısı: ${params.error}`
        : "Beklenmeyen bir doğrulama hatası oluştu."}
    </p>
  );
}

export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
      <div className="w-full max-w-sm">
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">
              Bir sorun oluştu
            </CardTitle>
          </CardHeader>

          <CardContent className="space-y-5">
            <Suspense
              fallback={
                <p className="text-sm text-muted-foreground">
                  Hata bilgisi yükleniyor...
                </p>
              }
            >
              <ErrorContent searchParams={searchParams} />
            </Suspense>

            <Button asChild className="w-full">
              <Link href="/auth/login">
                Giriş sayfasına dön
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}