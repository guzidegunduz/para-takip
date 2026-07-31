import { redirect } from "next/navigation";
import { Suspense } from "react";

import {
  createCategory,
  deleteCategory,
  updateCategory,
} from "./actions";
import { DeleteCategoryButton } from "@/components/delete-category-button";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/server";

type CategoriesPageProps = {
  searchParams: Promise<{
    error?: string;
    success?: string;
  }>;
};

async function CategoriesContent({
  searchParams,
}: CategoriesPageProps) {
  const messages = await searchParams;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const { data: categories, error: categoriesError } =
    await supabase
      .from("categories")
      .select("id, name, icon, direction")
      .eq("user_id", user.id)
      .order("name", { ascending: true });

  const expenseCategories =
    categories?.filter(
      (category) => category.direction === "expense",
    ) ?? [];

  const incomeCategories =
    categories?.filter(
      (category) => category.direction === "income",
    ) ?? [];

  const categoryGroups = [
    {
      key: "expense",
      title: "Gider kategorileri",
      description:
        "Yemek, ulaşım ve fatura gibi para çıkışları.",
      items: expenseCategories,
    },
    {
      key: "income",
      title: "Gelir kategorileri",
      description:
        "Maaş, burs ve iade gibi para girişleri.",
      items: incomeCategories,
    },
  ];

  return (
    <div className="w-full space-y-8">
      <div>
        <h1 className="text-3xl font-bold">
          Kategori yönetimi
        </h1>

        <p className="mt-2 text-muted-foreground">
          Gelir ve gider kategorilerini oluşturabilir,
          adlarını veya simgelerini değiştirebilirsin.
        </p>
      </div>

      {messages.error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300">
          {messages.error}
        </div>
      )}

      {messages.success && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-700 dark:text-emerald-300">
          {messages.success}
        </div>
      )}

      {categoriesError && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300">
          Kategoriler yüklenemedi: {categoriesError.message}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Yeni kategori oluştur</CardTitle>

          <CardDescription>
            Kategori adını, simgesini ve gelir veya gider
            türünü belirle.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form
            action={createCategory}
            className="grid gap-5 md:grid-cols-2"
          >
            <div className="space-y-2">
              <Label htmlFor="new-category-name">
                Kategori adı
              </Label>

              <Input
                id="new-category-name"
                name="name"
                placeholder="Örneğin: Evcil Hayvan"
                maxLength={60}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="new-category-icon">
                Simge
              </Label>

              <Input
                id="new-category-icon"
                name="icon"
                placeholder="Örneğin: 🐾"
                maxLength={16}
              />
            </div>

            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="new-category-direction">
                Kategori türü
              </Label>

              <select
                id="new-category-direction"
                name="direction"
                defaultValue="expense"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="expense">
                  Gider kategorisi
                </option>

                <option value="income">
                  Gelir kategorisi
                </option>
              </select>
            </div>

            <div className="md:col-span-2">
              <Button type="submit">
                Kategori oluştur
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {categoryGroups.map((group) => (
        <section key={group.key} className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold">
              {group.title}
            </h2>

            <p className="mt-1 text-sm text-muted-foreground">
              {group.description}
            </p>
          </div>

          {group.items.length === 0 ? (
            <p className="rounded-xl border p-5 text-sm text-muted-foreground">
              Bu türde henüz kategori bulunmuyor.
            </p>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {group.items.map((category) => (
                <Card key={category.id}>
                  <CardHeader>
                    <CardTitle className="text-lg">
                      {category.icon || "📦"}{" "}
                      {category.name}
                    </CardTitle>

                    <CardDescription>
                      {category.direction === "expense"
                        ? "Gider kategorisi"
                        : "Gelir kategorisi"}
                    </CardDescription>
                  </CardHeader>

                  <CardContent>
                    <form
                      action={updateCategory}
                      className="space-y-4"
                    >
                      <input
                        type="hidden"
                        name="category_id"
                        value={category.id}
                      />

                      <div className="space-y-2">
                        <Label
                          htmlFor={`category-name-${category.id}`}
                        >
                          Kategori adı
                        </Label>

                        <Input
                          id={`category-name-${category.id}`}
                          name="name"
                          defaultValue={category.name}
                          maxLength={60}
                          required
                        />
                      </div>

                      <div className="space-y-2">
                        <Label
                          htmlFor={`category-icon-${category.id}`}
                        >
                          Simge
                        </Label>

                        <Input
                          id={`category-icon-${category.id}`}
                          name="icon"
                          defaultValue={category.icon ?? ""}
                          placeholder="Örneğin: 🐾"
                          maxLength={16}
                        />
                      </div>

                      <Button type="submit" size="sm">
                        Değişiklikleri kaydet
                      </Button>
                    </form>

                    <div className="mt-4 border-t pt-4">
                      <form action={deleteCategory}>
                        <input
                          type="hidden"
                          name="category_id"
                          value={category.id}
                        />

                        <DeleteCategoryButton />
                      </form>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}

export default function CategoriesPage(
  props: CategoriesPageProps,
) {
  return (
    <Suspense
      fallback={
        <p className="p-5 text-sm text-muted-foreground">
          Kategoriler yükleniyor...
        </p>
      }
    >
      <CategoriesContent {...props} />
    </Suspense>
  );
}