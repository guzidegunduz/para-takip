"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

const pagePath = "/protected/categories";

function refreshCategoryPages() {
  revalidatePath("/protected/categories");
  revalidatePath("/protected/transactions");
  revalidatePath("/protected/import");
  revalidatePath("/protected/rules");
  revalidatePath("/protected/budgets");
  revalidatePath("/protected");
}

export async function createCategory(formData: FormData) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const name = String(formData.get("name") ?? "").trim();
  const icon = String(formData.get("icon") ?? "").trim();
  const direction = String(
    formData.get("direction") ?? "",
  );

  if (!name || name.length > 60) {
    redirect(
      `${pagePath}?error=${encodeURIComponent(
        "Kategori adı 1 ile 60 karakter arasında olmalıdır.",
      )}`,
    );
  }

  if (!["income", "expense"].includes(direction)) {
    redirect(
      `${pagePath}?error=${encodeURIComponent(
        "Kategori türü geçersiz.",
      )}`,
    );
  }

  if (icon.length > 16) {
    redirect(
      `${pagePath}?error=${encodeURIComponent(
        "Kategori simgesi çok uzun.",
      )}`,
    );
  }

  const { error } = await supabase
    .from("categories")
    .insert({
      user_id: user.id,
      name,
      icon: icon || null,
      direction,
    });

  if (error) {
    const message =
      error.code === "23505"
        ? "Bu isimde ve türde bir kategori zaten bulunuyor."
        : `Kategori oluşturulamadı: ${error.message}`;

    redirect(
      `${pagePath}?error=${encodeURIComponent(message)}`,
    );
  }

  refreshCategoryPages();

  redirect(
    `${pagePath}?success=${encodeURIComponent(
      "Kategori oluşturuldu.",
    )}`,
  );
}

export async function updateCategory(formData: FormData) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const categoryId = String(
    formData.get("category_id") ?? "",
  );

  const name = String(formData.get("name") ?? "").trim();
  const icon = String(formData.get("icon") ?? "").trim();

  if (!categoryId) {
    redirect(
      `${pagePath}?error=${encodeURIComponent(
        "Düzenlenecek kategori bulunamadı.",
      )}`,
    );
  }

  if (!name || name.length > 60) {
    redirect(
      `${pagePath}?error=${encodeURIComponent(
        "Kategori adı 1 ile 60 karakter arasında olmalıdır.",
      )}`,
    );
  }

  if (icon.length > 16) {
    redirect(
      `${pagePath}?error=${encodeURIComponent(
        "Kategori simgesi çok uzun.",
      )}`,
    );
  }

  const { error } = await supabase
    .from("categories")
    .update({
      name,
      icon: icon || null,
    })
    .eq("id", categoryId)
    .eq("user_id", user.id);

  if (error) {
    const message =
      error.code === "23505"
        ? "Bu isimde bir kategori zaten bulunuyor."
        : `Kategori güncellenemedi: ${error.message}`;

    redirect(
      `${pagePath}?error=${encodeURIComponent(message)}`,
    );
  }

  refreshCategoryPages();

  redirect(
    `${pagePath}?success=${encodeURIComponent(
      "Kategori güncellendi.",
    )}`,
  );
}

export async function deleteCategory(formData: FormData) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const categoryId = String(
    formData.get("category_id") ?? "",
  );

  if (!categoryId) {
    redirect(
      `${pagePath}?error=${encodeURIComponent(
        "Silinecek kategori bulunamadı.",
      )}`,
    );
  }

  const [
    transactionsResult,
    budgetsResult,
    rulesResult,
  ] = await Promise.all([
    supabase
      .from("transactions")
      .select("id", { count: "exact", head: true })
      .eq("category_id", categoryId),

    supabase
      .from("budgets")
      .select("id", { count: "exact", head: true })
      .eq("category_id", categoryId),

    supabase
      .from("category_rules")
      .select("id", { count: "exact", head: true })
      .eq("category_id", categoryId),
  ]);

  if (
    transactionsResult.error ||
    budgetsResult.error ||
    rulesResult.error
  ) {
    redirect(
      `${pagePath}?error=${encodeURIComponent(
        "Kategori kullanım bilgileri kontrol edilemedi.",
      )}`,
    );
  }

  const usageCount =
    (transactionsResult.count ?? 0) +
    (budgetsResult.count ?? 0) +
    (rulesResult.count ?? 0);

  if (usageCount > 0) {
    redirect(
      `${pagePath}?error=${encodeURIComponent(
        "Bu kategori işlem, bütçe veya kurallarda kullanıldığı için silinmedi.",
      )}`,
    );
  }

  const { error } = await supabase
    .from("categories")
    .delete()
    .eq("id", categoryId)
    .eq("user_id", user.id);

  if (error) {
    redirect(
      `${pagePath}?error=${encodeURIComponent(
        `Kategori silinemedi: ${error.message}`,
      )}`,
    );
  }

  refreshCategoryPages();

  redirect(
    `${pagePath}?success=${encodeURIComponent(
      "Kategori silindi.",
    )}`,
  );
}