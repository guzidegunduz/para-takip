"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

const supportedCurrencies = [
  "TRY",
  "USD",
  "EUR",
  "GBP",
  "CHF",
  "JPY",
  "CAD",
  "AUD",
  "SAR",
  "AED",
];

export async function saveSettings(formData: FormData) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const primaryCurrency = String(
    formData.get("primary_currency") ?? "",
  )
    .trim()
    .toUpperCase();

  if (!supportedCurrencies.includes(primaryCurrency)) {
    redirect(
      `/protected/settings?error=${encodeURIComponent(
        "Geçerli bir para birimi seçmelisin.",
      )}`,
    );
  }

  const { error } = await supabase
    .from("user_settings")
    .upsert(
      {
        user_id: user.id,
        primary_currency: primaryCurrency,
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: "user_id",
      },
    );

  if (error) {
    redirect(
      `/protected/settings?error=${encodeURIComponent(
        `Ayar kaydedilemedi: ${error.message}`,
      )}`,
    );
  }

  revalidatePath("/protected");
  revalidatePath("/protected/settings");
  revalidatePath("/protected/transactions");
  revalidatePath("/protected/budgets");

  redirect(
    `/protected/settings?success=${encodeURIComponent(
      "Ana para birimi kaydedildi.",
    )}`,
  );
}