import { redirect } from "next/navigation";
import { Suspense } from "react";
import { DeleteAccountCard } from "@/components/delete-account-card";
import { saveSettings } from "./actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/server";

const currencies = [
  { code: "TRY", name: "Türk lirası" },
  { code: "USD", name: "Amerikan doları" },
  { code: "EUR", name: "Euro" },
  { code: "GBP", name: "İngiliz sterlini" },
  { code: "CHF", name: "İsviçre frangı" },
  { code: "JPY", name: "Japon yeni" },
  { code: "CAD", name: "Kanada doları" },
  { code: "AUD", name: "Avustralya doları" },
  { code: "SAR", name: "Suudi Arabistan riyali" },
  { code: "AED", name: "Birleşik Arap Emirlikleri dirhemi" },
];

type SettingsPageProps = {
  searchParams: Promise<{
    error?: string;
    success?: string;
  }>;
};

async function SettingsContent({
  searchParams,
}: SettingsPageProps) {
  const messages = await searchParams;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const { data: settings, error: settingsError } =
    await supabase
      .from("user_settings")
      .select("primary_currency")
      .eq("user_id", user.id)
      .maybeSingle();

  const primaryCurrency =
    settings?.primary_currency ?? "TRY";

  return (
    <div className="w-full space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Ayarlar</h1>

        <p className="mt-2 text-muted-foreground">
          Uygulamanın para birimi tercihlerini buradan
          yönetebilirsin.
        </p>
      </div>

      {messages.error && (
        <div className="rounded-md border border-red-300 bg-red-50 p-4 text-sm text-red-700">
          {messages.error}
        </div>
      )}

      {messages.success && (
        <div className="rounded-md border border-green-300 bg-green-50 p-4 text-sm text-green-700">
          {messages.success}
        </div>
      )}

      {settingsError && (
        <div className="rounded-md border border-red-300 bg-red-50 p-4 text-sm text-red-700">
          Ayarlar yüklenemedi: {settingsError.message}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Ana para birimi</CardTitle>

          <CardDescription>
            Dashboard, rapor ve toplamların gösterileceği para
            birimini seç.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form action={saveSettings} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="primary_currency">
                Para birimi
              </Label>

              <select
                id="primary_currency"
                name="primary_currency"
                defaultValue={primaryCurrency}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                {currencies.map((currency) => (
                  <option
                    key={currency.code}
                    value={currency.code}
                  >
                    {currency.name} ({currency.code})
                  </option>
                ))}
              </select>

              <p className="text-sm text-muted-foreground">
                Farklı para birimindeki işlemler seçtiğin para
                birimine çevrilerek gösterilecek.
              </p>
            </div>

            <Button type="submit">
              Ayarı kaydet
            </Button>
          </form>
        </CardContent>
      </Card>
            <DeleteAccountCard email={user.email ?? ""} />
    </div>
  );
}

export default function SettingsPage(
  props: SettingsPageProps,
) {
  return (
    <Suspense
      fallback={
        <p className="text-sm text-muted-foreground">
          Ayarlar yükleniyor...
        </p>
      }
    >
      <SettingsContent {...props} />
    </Suspense>
  );
}