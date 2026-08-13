import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { DeleteRuleButton } from "@/components/delete-rule-button";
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
function getSingleRelation<T>(
  relation: T | T[] | null | undefined,
): T | null {
  if (Array.isArray(relation)) {
    return relation[0] ?? null;
  }

  return relation ?? null;
}

async function createRule(formData: FormData) {
  "use server";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const keyword = String(formData.get("keyword") ?? "").trim();
  const categoryId = String(formData.get("category_id") ?? "");
  const priorityValue = Number(formData.get("priority") ?? 0);

  if (!keyword) {
    redirect(
      `/protected/rules?error=${encodeURIComponent(
        "Aranacak kelime boş bırakılamaz.",
      )}`,
    );
  }

  if (!categoryId) {
    redirect(
      `/protected/rules?error=${encodeURIComponent(
        "Bir kategori seçmelisin.",
      )}`,
    );
  }

  const priority = Number.isFinite(priorityValue)
    ? Math.round(priorityValue)
    : 0;

  const { data: category } = await supabase
    .from("categories")
    .select("id")
    .eq("id", categoryId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!category) {
    redirect(
      `/protected/rules?error=${encodeURIComponent(
        "Seçilen kategori bulunamadı.",
      )}`,
    );
  }

  const { error } = await supabase.from("category_rules").insert({
    user_id: user.id,
    keyword,
    category_id: categoryId,
    priority,
  });

  if (error) {
    const message =
      error.code === "23505"
        ? "Bu kelime için zaten bir kural bulunuyor."
        : `Kural oluşturulamadı: ${error.message}`;

    redirect(
      `/protected/rules?error=${encodeURIComponent(message)}`,
    );
  }

  revalidatePath("/protected/rules");

  redirect(
    `/protected/rules?success=${encodeURIComponent(
      "Kategori kuralı oluşturuldu.",
    )}`,
  );
}

async function deleteRule(formData: FormData) {
  "use server";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const ruleId = String(formData.get("rule_id") ?? "");

  if (!ruleId) {
    redirect(
      `/protected/rules?error=${encodeURIComponent(
        "Silinecek kural bulunamadı.",
      )}`,
    );
  }

  const { error } = await supabase
    .from("category_rules")
    .delete()
    .eq("id", ruleId)
    .eq("user_id", user.id);

  if (error) {
    redirect(
      `/protected/rules?error=${encodeURIComponent(
        `Kural silinemedi: ${error.message}`,
      )}`,
    );
  }

  revalidatePath("/protected/rules");

  redirect(
    `/protected/rules?success=${encodeURIComponent(
      "Kategori kuralı silindi.",
    )}`,
  );
}

type RulesPageProps = {
  searchParams: Promise<{
    error?: string;
    success?: string;
  }>;
};

async function RulesContent({
  searchParams,
}: RulesPageProps) {
  const messages = await searchParams;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const [{ data: categories }, { data: rules, error: rulesError }] =
    await Promise.all([
      supabase
        .from("categories")
        .select("id, name, icon, direction")
        .order("name", { ascending: true }),

      supabase
        .from("category_rules")
        .select(`
          id,
          keyword,
          priority,
          created_at,
          categories (
            name,
            icon,
            direction
          )
        `)
        .order("priority", { ascending: false })
        .order("created_at", { ascending: true }),
    ]);

  const expenseCategories =
    categories?.filter(
      (category) => category.direction === "expense",
    ) ?? [];

  const incomeCategories =
    categories?.filter(
      (category) => category.direction === "income",
    ) ?? [];

  return (
    <div className="w-full space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Kategori kuralları</h1>
        <p className="mt-2 text-muted-foreground">
          İşlem açıklamalarındaki kelimelere göre otomatik kategori belirle.
        </p>
      </div>

      <div className="space-y-3 rounded-xl border border-blue-500/30 bg-blue-500/10 p-5 text-sm">
  <h2 className="font-semibold text-blue-700 dark:text-blue-300">
    Kategori kuralları nasıl çalışır?
  </h2>

  <p className="text-muted-foreground">
    İşlem açıklamasında belirlediğin kelime geçtiğinde uygulama işlemi
    otomatik olarak seçtiğin kategoriye atar.
  </p>

  <div className="rounded-lg bg-background/70 p-3">
    <p>
      Örnek: <strong>“Spotify”</strong> kelimesi için{" "}
      <strong>“Abonelik”</strong> kategorisini seçersen Spotify geçen
      işlemler otomatik olarak Abonelik kategorisine eklenir.
    </p>
  </div>

  <p className="text-xs text-muted-foreground">
    Birden fazla kural aynı işleme uyarsa öncelik değeri daha yüksek olan
    kural kullanılır. Büyük ve küçük harf farkı önemli değildir.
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

      <Card>
        <CardHeader>
          <CardTitle>Yeni kural oluştur</CardTitle>
          <CardDescription>
            İşlem açıklamasında aranacak kelimeyi ve atanacak kategoriyi seç.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form action={createRule} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="keyword">Aranacak kelime</Label>
              <Input
                id="keyword"
                name="keyword"
                placeholder="Örneğin: A101"
                required
              />
              <p className="text-xs text-muted-foreground">
                Büyük ve küçük harf farkı dikkate alınmayacaktır.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="category_id">Atanacak kategori</Label>
              <select
                id="category_id"
                name="category_id"
                defaultValue=""
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                required
              >
                <option value="">Kategori seç</option>

                <optgroup label="Gider kategorileri">
                  {expenseCategories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.icon} {category.name}
                    </option>
                  ))}
                </optgroup>

                <optgroup label="Gelir kategorileri">
                  {incomeCategories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.icon} {category.name}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="priority">Öncelik</Label>
              <Input
                id="priority"
                name="priority"
                type="number"
                defaultValue="0"
                step="1"
              />
              <p className="text-xs text-muted-foreground">
                Birden fazla kural eşleşirse büyük öncelik değeri önce
                uygulanır.
              </p>
            </div>

            <Button type="submit">Kuralı kaydet</Button>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <h2 className="text-xl font-semibold">Kayıtlı kurallar</h2>

        {rulesError && (
          <p className="text-sm text-red-600">
            Kurallar yüklenemedi: {rulesError.message}
          </p>
        )}

        {!rulesError && rules?.length === 0 && (
          <p className="rounded-xl border p-5 text-sm text-muted-foreground">
            Henüz bir kategori kuralı oluşturmadın.
          </p>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {rules?.map((rule) => (
            <Card key={rule.id}>
              <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="font-semibold">
                    “{rule.keyword}” içeriyorsa
                  </p>

                  <p className="mt-1 text-sm text-muted-foreground">
                    {getSingleRelation<{
  name: string;
  icon: string;
  direction: string;
}>(rule.categories)?.icon}{" "}
                    {getSingleRelation<{
  name: string;
  icon: string;
  direction: string;
}>(rule.categories)?.name || "Kategori bulunamadı"}
                  </p>

                  <p className="mt-2 text-xs text-muted-foreground">
                    Öncelik: {rule.priority}
                  </p>
                </div>

                <form action={deleteRule} className="self-start sm:self-auto">
                  <input
                    type="hidden"
                    name="rule_id"
                    value={rule.id}
                  />
                  <DeleteRuleButton />
                </form>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function RulesPage(props: RulesPageProps) {
  return (
    <Suspense
      fallback={
        <p className="p-5 text-sm text-muted-foreground">
          Kategori kuralları yükleniyor...
        </p>
      }
    >
      <RulesContent {...props} />
    </Suspense>
  );
}