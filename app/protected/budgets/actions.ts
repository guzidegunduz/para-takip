"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

function getPeriod(formData: FormData) {
  const now = new Date();

  const yearValue = Number(formData.get("year"));
  const monthValue = Number(formData.get("month"));

  const year =
    Number.isInteger(yearValue) &&
    yearValue >= 2000 &&
    yearValue <= 2100
      ? yearValue
      : now.getFullYear();

  const month =
    Number.isInteger(monthValue) &&
    monthValue >= 1 &&
    monthValue <= 12
      ? monthValue
      : now.getMonth() + 1;

  return { year, month };
}

function getPagePath(year: number, month: number) {
  return `/protected/budgets?year=${year}&month=${month}`;
}

export async function saveBudget(formData: FormData) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const { year, month } = getPeriod(formData);
  const pagePath = getPagePath(year, month);

  const categoryId = String(
    formData.get("category_id") ?? "",
  );

  const amountText = String(
    formData.get("amount") ?? "",
  ).replace(",", ".");

  const amount = Number(amountText);

  if (!categoryId) {
    redirect(
      `${pagePath}&error=${encodeURIComponent(
        "Bir gider kategorisi seçmelisin.",
      )}`,
    );
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    redirect(
      `${pagePath}&error=${encodeURIComponent(
        "Bütçe tutarı sıfırdan büyük olmalıdır.",
      )}`,
    );
  }

  const { data: category } = await supabase
    .from("categories")
    .select("id, direction")
    .eq("id", categoryId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!category || category.direction !== "expense") {
    redirect(
      `${pagePath}&error=${encodeURIComponent(
        "Seçilen gider kategorisi bulunamadı.",
      )}`,
    );
  }
  const { data: userSettings } = await supabase
  .from("user_settings")
  .select("primary_currency")
  .eq("user_id", user.id)
  .maybeSingle();

const primaryCurrency =
  userSettings?.primary_currency ?? "TRY";

  const { error } = await supabase
    .from("budgets")
    .upsert(
      {
        user_id: user.id,
        category_id: categoryId,
        year,
        month,
        amount: Number(amount.toFixed(2)),
        currency: primaryCurrency,
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: "user_id,category_id,year,month",
      },
    );

  if (error) {
    redirect(
      `${pagePath}&error=${encodeURIComponent(
        `Bütçe kaydedilemedi: ${error.message}`,
      )}`,
    );
  }

  revalidatePath("/protected/budgets");
  revalidatePath("/protected");

  redirect(
    `${pagePath}&success=${encodeURIComponent(
      "Bütçe başarıyla kaydedildi.",
    )}`,
  );
}

export async function deleteBudget(formData: FormData) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const { year, month } = getPeriod(formData);
  const pagePath = getPagePath(year, month);

  const budgetId = String(formData.get("budget_id") ?? "");

  if (!budgetId) {
    redirect(
      `${pagePath}&error=${encodeURIComponent(
        "Silinecek bütçe bulunamadı.",
      )}`,
    );
  }

  const { error } = await supabase
    .from("budgets")
    .delete()
    .eq("id", budgetId)
    .eq("user_id", user.id);

  if (error) {
    redirect(
      `${pagePath}&error=${encodeURIComponent(
        `Bütçe silinemedi: ${error.message}`,
      )}`,
    );
  }

  revalidatePath("/protected/budgets");
  revalidatePath("/protected");

  redirect(
    `${pagePath}&success=${encodeURIComponent(
      "Bütçe kaldırıldı.",
    )}`,
  );
}