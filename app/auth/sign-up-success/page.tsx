import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function Page() {
  return (
    <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
      <div className="w-full max-w-sm">
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">
              Kaydın oluşturuldu
            </CardTitle>

            <CardDescription>
              E-posta adresini doğrulaman gerekiyor.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            <p className="text-sm text-muted-foreground">
              Sana gönderdiğimiz doğrulama bağlantısına tıkladıktan
              sonra hesabına giriş yapabilirsin. E-posta görünmüyorsa
              gereksiz veya spam klasörünü de kontrol et.
            </p>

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