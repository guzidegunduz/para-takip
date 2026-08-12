import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import Link from "next/link";
import { getExchangeRate } from "@/lib/exchange-rate";
import { DeleteTransactionButton } from "@/components/delete-transaction-button";
import { ExportTransactionsButton } from "@/components/export-transactions-button";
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

function normalizeText(value: string) {
  return value
    .toLocaleLowerCase("tr-TR")
    .replaceAll("ı", "i")
    .replaceAll("ş", "s")
    .replaceAll("ğ", "g")
    .replaceAll("ü", "u")
    .replaceAll("ö", "o")
    .replaceAll("ç", "c")
    .trim();
}
function getSingleRelation<T>(
  relation: T | T[] | null | undefined,
): T | null {
  if (Array.isArray(relation)) {
    return relation[0] ?? null;
  }

  return relation ?? null;
}
async function createTransaction(formData: FormData) {
  "use server";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const accountId = String(formData.get("account_id") ?? "");
  const categoryId = String(formData.get("category_id") ?? "");
  const direction = String(formData.get("direction") ?? "");
  const description = String(formData.get("description") ?? "").trim();
  const transactionDate = String(
    formData.get("transaction_date") ?? "",
  );
  const transactionCurrency = String(
  formData.get("transaction_currency") ?? "",
)
  .trim()
  .toUpperCase();

  const amountText = String(formData.get("amount") ?? "").replace(",", ".");
  const amount = Number(amountText);

  if (!accountId) {
    redirect(
      `/protected/transactions?error=${encodeURIComponent(
        "Bir hesap seçmelisin.",
      )}`,
    );
  }

  if (!["income", "expense"].includes(direction)) {
    redirect(
      `/protected/transactions?error=${encodeURIComponent(
        "Gelir veya gider türünü seçmelisin.",
      )}`,
    );
  }

  if (!description) {
    redirect(
      `/protected/transactions?error=${encodeURIComponent(
        "İşlem açıklaması boş bırakılamaz.",
      )}`,
    );
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    redirect(
      `/protected/transactions?error=${encodeURIComponent(
        "Tutar sıfırdan büyük olmalıdır.",
      )}`,
    );
  }

  if (!transactionDate) {
    redirect(
      `/protected/transactions?error=${encodeURIComponent(
        "İşlem tarihini seçmelisin.",
      )}`,
    );
  }
  if (!/^[A-Z]{3}$/.test(transactionCurrency)) {
  redirect(
    `/protected/transactions?error=${encodeURIComponent(
      "İşlemin para birimini seçmelisin.",
    )}`,
  );
}

  const { data: account } = await supabase
    .from("accounts")
    .select("id, currency")
    .eq("id", accountId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!account) {
    redirect(
      `/protected/transactions?error=${encodeURIComponent(
        "Seçilen hesap bulunamadı.",
      )}`,
    );
  }
  const targetCurrency = String(account.currency)
  .trim()
  .toUpperCase();

let exchangeRate = 1;

try {
  exchangeRate = await getExchangeRate({
    from: transactionCurrency,
    to: targetCurrency,
    date: transactionDate,
  });
} catch (error) {
  const message =
    error instanceof Error
      ? error.message
      : "Kur bilgisi alınamadı.";

  redirect(
    `/protected/transactions?error=${encodeURIComponent(
      message,
    )}`,
  );
}

const convertedAmount = Number(
  (amount * exchangeRate).toFixed(2),
);

  const {
  data: availableCategories,
  error: categoriesError,
} = await supabase
  .from("categories")
  .select("id, name, direction")
  .eq("user_id", user.id);

if (categoriesError || !availableCategories) {
  redirect(
    `/protected/transactions?error=${encodeURIComponent(
      "Kategoriler alınamadı.",
    )}`,
  );
}

let category = categoryId
  ? availableCategories.find(
      (item) => item.id === categoryId,
    )
  : undefined;

if (!categoryId) {
  const { data: categoryRules, error: rulesError } = await supabase
    .from("category_rules")
    .select("keyword, category_id, priority")
    .eq("user_id", user.id)
    .order("priority", { ascending: false })
    .order("created_at", { ascending: true });

  if (rulesError) {
    redirect(
      `/protected/transactions?error=${encodeURIComponent(
        "Kategori kuralları alınamadı.",
      )}`,
    );
  }

  const normalizedDescription = normalizeText(description);

  const matchedRule = (categoryRules ?? []).find((rule) =>
    normalizedDescription.includes(
      normalizeText(rule.keyword),
    ),
  );

  category = matchedRule
    ? availableCategories.find(
        (item) =>
          item.id === matchedRule.category_id &&
          item.direction === direction,
      )
    : undefined;

  if (!category) {
    const fallbackName =
      direction === "income" ? "diger gelir" : "diger";

    category = availableCategories.find(
      (item) =>
        item.direction === direction &&
        normalizeText(item.name) === fallbackName,
    );
  }
}

if (!category) {
  redirect(
    `/protected/transactions?error=${encodeURIComponent(
      "Uygun kategori bulunamadı.",
    )}`,
  );
}

if (category.direction !== direction) {
  redirect(
    `/protected/transactions?error=${encodeURIComponent(
      "Kategori, seçilen işlem türüyle uyuşmuyor.",
    )}`,
  );
}

  const { error } = await supabase
  .from("transactions")
  .insert({
    user_id: user.id,
    account_id: accountId,
    category_id: category.id,
    transaction_date: transactionDate,
    description,

    amount: convertedAmount,
    original_amount: Number(amount.toFixed(2)),
    original_currency: transactionCurrency,
    exchange_rate: exchangeRate,
    target_currency: targetCurrency,

    direction,
    source: "manual",
  });

  if (error) {
    redirect(
      `/protected/transactions?error=${encodeURIComponent(
        `İşlem kaydedilemedi: ${error.message}`,
      )}`,
    );
  }

  revalidatePath("/protected/transactions");
  revalidatePath("/protected");

  redirect(
    `/protected/transactions?success=${encodeURIComponent(
      "İşlem başarıyla kaydedildi.",
    )}`,
  );
}
async function deleteTransaction(formData: FormData) {
  "use server";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const transactionId = String(
    formData.get("transaction_id") ?? "",
  );

  if (!transactionId) {
    redirect(
      `/protected/transactions?error=${encodeURIComponent(
        "Silinecek işlem bulunamadı.",
      )}`,
    );
  }

  const { error } = await supabase
    .from("transactions")
    .delete()
    .eq("id", transactionId)
    .eq("user_id", user.id);

  if (error) {
    redirect(
      `/protected/transactions?error=${encodeURIComponent(
        `İşlem silinemedi: ${error.message}`,
      )}`,
    );
  }

  revalidatePath("/protected/transactions");
  revalidatePath("/protected");

  redirect(
    `/protected/transactions?success=${encodeURIComponent(
      "İşlem başarıyla silindi.",
    )}`,
  );
}
type TransactionsPageProps = {
  searchParams: Promise<{
    error?: string;
    success?: string;
    account?: string;
    category?: string;
    direction?: string;
    start?: string;
    end?: string;
    query?: string;
  }>;
};

async function TransactionsContent({
  searchParams,
}: TransactionsPageProps) {
  const messages = await searchParams;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const { data: accounts } = await supabase
    .from("accounts")
    .select("id, name, currency")
    .order("created_at", { ascending: true });

  const { data: categories } = await supabase
    .from("categories")
    .select("id, name, icon, direction")
    .order("name", { ascending: true });

  let transactionsQuery = supabase
  .from("transactions")
  .select(`
    id,
    transaction_date,
    description,
    amount,
    original_amount,
    original_currency,
    exchange_rate,
    target_currency,
    direction,
    created_at,
    accounts (
    name,
    currency
    ),
    categories (
      name,
      icon
    )
  `);

if (messages.account) {
  transactionsQuery = transactionsQuery.eq(
    "account_id",
    messages.account,
  );
}

if (messages.category) {
  transactionsQuery = transactionsQuery.eq(
    "category_id",
    messages.category,
  );
}

if (
  messages.direction === "income" ||
  messages.direction === "expense"
) {
  transactionsQuery = transactionsQuery.eq(
    "direction",
    messages.direction,
  );
}

if (messages.start) {
  transactionsQuery = transactionsQuery.gte(
    "transaction_date",
    messages.start,
  );
}

if (messages.end) {
  transactionsQuery = transactionsQuery.lte(
    "transaction_date",
    messages.end,
  );
}

const { data: transactions, error: transactionsError } =
  await transactionsQuery
    .order("transaction_date", { ascending: false })
    .order("created_at", { ascending: false });
    const searchQuery = normalizeText(messages.query ?? "");
    const visibleTransactions = (transactions ?? []).filter(
  (transaction) => {
    if (
      messages.start &&
      transaction.transaction_date < messages.start
    ) {
      return false;
    }

    if (
      messages.end &&
      transaction.transaction_date > messages.end
    ) {
      return false;
    }
    if (
  searchQuery &&
  !normalizeText(transaction.description).includes(searchQuery)
) {
  return false;
}

    return true;
  },
);
const exportRows = visibleTransactions.map((transaction) => {
  const account = getSingleRelation<{
    name: string;
    currency: string;
  }>(transaction.accounts);

  const category = getSingleRelation<{
    name: string;
    icon: string;
  }>(transaction.categories);

  return {
    date: transaction.transaction_date,
    direction: transaction.direction,
    description: transaction.description,
    category: category?.name ?? "Kategorisiz",
    account: account?.name ?? "Hesap bulunamadı",
    amount: Number(transaction.amount),
    currency:
      transaction.target_currency ||
      account?.currency ||
      "TRY",
  };
});

  const expenseCategories =
    categories?.filter((category) => category.direction === "expense") ?? [];

  const incomeCategories =
    categories?.filter((category) => category.direction === "income") ?? [];

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="w-full space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Gelir ve giderler</h1>
        <p className="mt-2 text-muted-foreground">
          Para girişlerini ve harcamalarını buradan kaydedebilirsin.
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

      {!accounts || accounts.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Önce hesap oluşturmalısın</CardTitle>
            <CardDescription>
              Gelir veya gider eklemek için en az bir hesabın bulunmalıdır.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <a
              href="/protected/accounts"
              className="text-sm font-medium underline"
            >
              Hesap oluşturma sayfasına git
            </a>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Yeni işlem ekle</CardTitle>
            <CardDescription>
              Gelir veya gider bilgilerini aşağıdaki forma yaz.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form action={createTransaction} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="account_id">Hesap</Label>
                <select
                  id="account_id"
                  name="account_id"
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                  required
                >
                  {accounts.map((account) => (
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
                  defaultValue="expense"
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
                  placeholder="Örneğin: 250"
                  required
                />
              </div>
              <div className="space-y-2">
  <Label htmlFor="transaction_currency">
    İşlemin para birimi
  </Label>

  <select
    id="transaction_currency"
    name="transaction_currency"
    defaultValue={accounts[0]?.currency ?? "TRY"}
    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
    required
  >
    <option value="TRY">Türk lirası (TRY)</option>
    <option value="USD">Amerikan doları (USD)</option>
    <option value="EUR">Euro (EUR)</option>
    <option value="GBP">İngiliz sterlini (GBP)</option>
    <option value="CHF">İsviçre frangı (CHF)</option>
    <option value="JPY">Japon yeni (JPY)</option>
    <option value="CAD">Kanada doları (CAD)</option>
    <option value="AUD">Avustralya doları (AUD)</option>
    <option value="SAR">Suudi Arabistan riyali (SAR)</option>
    <option value="AED">BAE dirhemi (AED)</option>
  </select>

  <p className="text-xs text-muted-foreground">
    Hesabın para biriminden farklıysa tutar işlem tarihindeki
    referans kurla otomatik çevrilir.
  </p>
</div>

              <div className="space-y-2">
                <Label htmlFor="transaction_date">Tarih</Label>
                <Input
                  id="transaction_date"
                  name="transaction_date"
                  type="date"
                  defaultValue={today}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Açıklama</Label>
                <Input
                  id="description"
                  name="description"
                  placeholder="Örneğin: Market alışverişi"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="category_id">Kategori</Label>
                <select
                  id="category_id"
                  name="category_id"
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                  
                >
                  <option value="">✨ Otomatik belirle</option>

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

                <p className="text-xs text-muted-foreground">
                  Otomatik belirle seçilirse işlem açıklamasına uygun kategori kuralı uygulanır.
                </p>
              </div>

              <Button type="submit">İşlemi kaydet</Button>
            </form>
          </CardContent>
        </Card>
      )}
<Card>
  <CardHeader>
    <CardTitle>İşlemleri filtrele</CardTitle>
    <CardDescription>
      Görmek istediğin işlemleri hesap, kategori, tür veya tarihe göre seç.
    </CardDescription>
  </CardHeader>

  <CardContent>
    <form method="get" className="grid gap-4 md:grid-cols-2">
      <div className="space-y-2 md:col-span-2">
  <Label htmlFor="filter-query">İşlem ara</Label>

  <Input
    id="filter-query"
    name="query"
    type="search"
    defaultValue={messages.query || ""}
    placeholder="Örneğin: Spotify, market veya FAST"
  />

  <p className="text-xs text-muted-foreground">
    İşlem açıklamasında geçen bir kelimeyi yazabilirsin.
  </p>
</div>
      <div className="space-y-2">
        <Label htmlFor="filter-account">Hesap</Label>
        <select
          id="filter-account"
          name="account"
          defaultValue={messages.account || ""}
          className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
        >
          <option value="">Tüm hesaplar</option>

          {accounts?.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="filter-category">Kategori</Label>
        <select
          id="filter-category"
          name="category"
          defaultValue={messages.category || ""}
          className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
        >
          <option value="">Tüm kategoriler</option>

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
        <Label htmlFor="filter-direction">İşlem türü</Label>
        <select
          id="filter-direction"
          name="direction"
          defaultValue={messages.direction || ""}
          className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
        >
          <option value="">Gelir ve giderler</option>
          <option value="expense">Sadece giderler</option>
          <option value="income">Sadece gelirler</option>
        </select>
      </div>

      <div />

      <div className="space-y-2">
        <Label htmlFor="filter-start">Başlangıç tarihi</Label>
        <Input
          id="filter-start"
          name="start"
          type="date"
          defaultValue={messages.start || ""}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="filter-end">Bitiş tarihi</Label>
        <Input
          id="filter-end"
          name="end"
          type="date"
          defaultValue={messages.end || ""}
        />
      </div>

      <div className="flex gap-3 md:col-span-2">
        <Button type="submit">Filtrele</Button>

        <Button type="button" variant="outline" asChild>
          <Link href="/protected/transactions">
            Filtreleri temizle
          </Link>
        </Button>
      </div>
    </form>
  </CardContent>
</Card>

      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
  <h2 className="text-xl font-semibold">İşlem sonuçları</h2>

  <ExportTransactionsButton rows={exportRows} />
</div>

        {transactionsError && (
          <p className="text-sm text-red-600">
            İşlemler yüklenemedi: {transactionsError.message}
          </p>
        )}

        {!transactionsError && visibleTransactions.length === 0 && (
          <p className="rounded-md border p-4 text-sm text-muted-foreground">
            Seçilen filtrelere uygun işlem bulunamadı.
          </p>
        )}

        <div className="space-y-3">
          {visibleTransactions.map((transaction) => (
            <Card key={transaction.id}>
              <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <p className="break-words font-medium">
                    {getSingleRelation<{
  name: string;
  icon: string;
}>(transaction.categories)?.icon}{" "}
{transaction.description}
                  </p>

                  <p className="text-sm text-muted-foreground">
                    {getSingleRelation<{
  name: string;
  icon: string;
}>(transaction.categories)?.name || "Kategorisiz"}
                    {" · "}
                    {getSingleRelation<{
  name: string;
  currency: string;
}>(transaction.accounts)?.name || "Hesap bulunamadı"}
                    {" · "}
                    {new Intl.DateTimeFormat("tr-TR").format(
                      new Date(
                        `${transaction.transaction_date}T12:00:00`,
                      ),
                    )}
                  </p>
                </div>

       <div className="flex w-full items-center justify-between gap-3 sm:w-auto sm:flex-col sm:items-end">
  <p
    className={
      transaction.direction === "income"
        ? "font-bold text-green-600"
        : "font-bold text-red-600"
    }
  >
    {transaction.direction === "income" ? "+" : "-"}
    {new Intl.NumberFormat("tr-TR", {
      style: "currency",currency:
  getSingleRelation<{
    name: string;
    currency: string;
  }>(transaction.accounts)?.currency || "TRY",
      
    }).format(Number(transaction.amount))}
  </p>
  {transaction.original_currency &&
  transaction.target_currency &&
  transaction.original_currency !==
    transaction.target_currency &&
  transaction.original_amount !== null &&
  transaction.original_amount !== undefined && (
    <p className="text-xs text-muted-foreground">
      Asıl tutar:{" "}
      {new Intl.NumberFormat("tr-TR", {
        style: "currency",
        currency: transaction.original_currency,
      }).format(Number(transaction.original_amount))}
      {transaction.exchange_rate && (
        <>
          {" · "}
          Kur:{" "}
          {Number(
            transaction.exchange_rate,
          ).toLocaleString("tr-TR", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 6,
          })}
        </>
      )}
    </p>
  )}

  <div className="flex items-center gap-2">
  <Button asChild type="button" variant="outline" size="sm">
    <Link
      href={`/protected/transactions/${transaction.id}/edit`}
    >
      Düzenle
    </Link>
  </Button>

  <form action={deleteTransaction}>
    <input
      type="hidden"
      name="transaction_id"
      value={transaction.id}
    />
    <DeleteTransactionButton />
  </form>
</div>
</div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function TransactionsPage(
  props: TransactionsPageProps,
) {
  return (
    <Suspense
      fallback={
        <p className="p-5 text-sm text-muted-foreground">
          İşlemler yükleniyor...
        </p>
      }
    >
      <TransactionsContent {...props} />
    </Suspense>
  );
}