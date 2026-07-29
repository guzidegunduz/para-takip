import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Suspense } from "react";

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

async function updateTransaction(formData: FormData) {
  "use server";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const transactionId = String(formData.get("transaction_id") ?? "");
  const accountId = String(formData.get("account_id") ?? "");
  const categoryId = String(formData.get("category_id") ?? "");
  const direction = String(formData.get("direction") ?? "");
  const description = String(formData.get("description") ?? "").trim();
  const transactionDate = String(
    formData.get("transaction_date") ?? "",
  );

  const amount = Number(
    String(formData.get("amount") ?? "").replace(",", "."),
  );

  if (
    !transactionId ||
    !accountId ||
    !categoryId ||
    !description ||
    !transactionDate ||
    !["income", "expense"].includes(direction) ||
    !Number.isFinite(amount) ||
    amount <= 0
  ) {
    redirect(
      `/protected/transactions?error=${encodeURIComponent(
        "İşlem bilgileri eksik veya geçersiz.",
      )}`,
    );
  }

  const [{ data: account }, { data: category }] = await Promise.all([
    supabase
      .from("accounts")
      .select("id")
      .eq("id", accountId)
      .eq("user_id", user.id)
      .maybeSingle(),

    supabase
      .from("categories")
      .select("id, direction")
      .eq("id", categoryId)
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  if (!account || !category) {
    redirect(
      `/protected/transactions?error=${encodeURIComponent(
        "Hesap veya kategori bulunamadı.",
      )}`,
    );
  }

  if (category.direction !== direction) {
    redirect(
      `/protected/transactions?error=${encodeURIComponent(
        "Kategori, işlem türüyle uyuşmuyor.",
      )}`,
    );
  }

  const { error } = await supabase
    .from("transactions")
    .update({
      account_id: accountId,
      category_id: categoryId,
      transaction_date: transactionDate,
      description,
      amount,
      direction,
    })
    .eq("id", transactionId)
    .eq("user_id", user.id);

  if (error) {
    redirect(
      `/protected/transactions?error=${encodeURIComponent(
        `İşlem güncellenemedi: ${error.message}`,
      )}`,
    );
  }

  revalidatePath("/protected/transactions");
  revalidatePath("/protected");

  redirect(
    `/protected/transactions?success=${encodeURIComponent(
      "İşlem başarıyla güncellendi.",
    )}`,
  );
}

type EditTransactionPageProps = {
  params: Promise<{
    id: string;
  }>;
};

async function EditTransactionContent({
  params,
}: EditTransactionPageProps) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const [
    { data: transaction },
    { data: accounts },
    { data: categories },
  ] = await Promise.all([
    supabase
      .from("transactions")
      .select("*")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle(),

    supabase
      .from("accounts")
      .select("id, name")
      .order("created_at", { ascending: true }),

    supabase
      .from("categories")
      .select("id, name, icon, direction")
      .order("name", { ascending: true }),
  ]);

  if (!transaction) {
    redirect(
      `/protected/transactions?error=${encodeURIComponent(
        "Düzenlenecek işlem bulunamadı.",
      )}`,
    );
  }

  const expenseCategories =
    categories?.filter((category) => category.direction === "expense") ?? [];

  const incomeCategories =
    categories?.filter((category) => category.direction === "income") ?? [];

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold">İşlemi düzenle</h1>
        <p className="mt-2 text-muted-foreground">
          İşlem bilgilerini değiştirip yeniden kaydedebilirsin.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>İşlem bilgileri</CardTitle>
          <CardDescription>
            Değiştirmek istediğin alanları düzenle.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form action={updateTransaction} className="space-y-5">
            <input
              type="hidden"
              name="transaction_id"
              value={transaction.id}
            />

            <div className="space-y-2">
              <Label htmlFor="account_id">Hesap</Label>
              <select
                id="account_id"
                name="account_id"
                defaultValue={transaction.account_id}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                required
              >
                {accounts?.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="direction">İşlem türü</Label>
              <select
                id="direction"
                name="direction"
                defaultValue={transaction.direction}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                required
              >
                <option value="expense">Gider</option>
                <option value="income">Gelir</option>
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="amount">Tutar</Label>
              <Input
                id="amount"
                name="amount"
                type="number"
                min="0.01"
                step="0.01"
                defaultValue={transaction.amount}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="transaction_date">Tarih</Label>
              <Input
                id="transaction_date"
                name="transaction_date"
                type="date"
                defaultValue={transaction.transaction_date}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Açıklama</Label>
              <Input
                id="description"
                name="description"
                defaultValue={transaction.description}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="category_id">Kategori</Label>
              <select
                id="category_id"
                name="category_id"
                defaultValue={transaction.category_id}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                required
              >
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

            <div className="flex gap-3">
              <Button type="submit">Değişiklikleri kaydet</Button>

              <Button type="button" variant="outline" asChild>
                <a href="/protected/transactions">Vazgeç</a>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export default function EditTransactionPage(
  props: EditTransactionPageProps,
) {
  return (
    <Suspense
      fallback={
        <p className="p-5 text-sm text-muted-foreground">
          İşlem yükleniyor...
        </p>
      }
    >
      <EditTransactionContent {...props} />
    </Suspense>
  );
}