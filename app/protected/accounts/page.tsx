import { Suspense } from "react";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { DeleteAccountButton } from "@/components/delete-account-button";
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

async function createAccount(formData: FormData) {
  "use server";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const name = String(formData.get("name") ?? "").trim();
  const bankName = String(formData.get("bank_name") ?? "").trim();
  const accountType = String(formData.get("account_type") ?? "bank");
  const currency = String(
  formData.get("currency") ?? "TRY",
)
  .trim()
  .toUpperCase();
  const openingBalance = Number(formData.get("opening_balance") ?? 0);

  const validAccountTypes = ["bank", "cash", "credit_card"];
  const validCurrencies = [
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

  if (!name) {
    redirect(
      `/protected/accounts?error=${encodeURIComponent(
        "Hesap adı boş bırakılamaz.",
      )}`,
    );
  }

  if (!validAccountTypes.includes(accountType)) {
    redirect(
      `/protected/accounts?error=${encodeURIComponent(
        "Geçerli bir hesap türü seçmelisin.",
      )}`,
    );
  }
  if (!validCurrencies.includes(currency)) {
  redirect(
    `/protected/accounts?error=${encodeURIComponent(
      "Geçerli bir para birimi seçmelisin.",
    )}`,
  );
}

  if (!Number.isFinite(openingBalance)) {
    redirect(
      `/protected/accounts?error=${encodeURIComponent(
        "Başlangıç bakiyesi geçerli bir sayı olmalıdır.",
      )}`,
    );
  }

  const { error } = await supabase.from("accounts").insert({
    user_id: user.id,
    name,
    bank_name: bankName || null,
    account_type: accountType,
    currency,
    opening_balance: openingBalance,
  });

  if (error) {
    const message =
      error.code === "23505"
        ? "Bu isimde bir hesabın zaten var."
        : `Hesap kaydedilemedi: ${error.message}`;

    redirect(
      `/protected/accounts?error=${encodeURIComponent(message)}`,
    );
  }

  revalidatePath("/protected/accounts");

  redirect(
    `/protected/accounts?success=${encodeURIComponent(
      "Hesap başarıyla oluşturuldu.",
    )}`,
  );
}
async function updateAccount(formData: FormData) {
  "use server";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const accountId = String(formData.get("account_id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const bankName = String(
    formData.get("bank_name") ?? "",
  ).trim();
  const accountType = String(
    formData.get("account_type") ?? "",
  );
  const openingBalance = Number(
    formData.get("opening_balance") ?? 0,
  );

  const validAccountTypes = [
    "bank",
    "cash",
    "credit_card",
  ];

  if (!accountId) {
    redirect(
      `/protected/accounts?error=${encodeURIComponent(
        "Düzenlenecek hesap bulunamadı.",
      )}`,
    );
  }

  if (!name) {
    redirect(
      `/protected/accounts?error=${encodeURIComponent(
        "Hesap adı boş bırakılamaz.",
      )}`,
    );
  }

  if (!validAccountTypes.includes(accountType)) {
    redirect(
      `/protected/accounts?error=${encodeURIComponent(
        "Geçerli bir hesap türü seçmelisin.",
      )}`,
    );
  }

  if (!Number.isFinite(openingBalance)) {
    redirect(
      `/protected/accounts?error=${encodeURIComponent(
        "Başlangıç bakiyesi geçerli bir sayı olmalıdır.",
      )}`,
    );
  }

  const { error } = await supabase
    .from("accounts")
    .update({
      name,
      bank_name: bankName || null,
      account_type: accountType,
      opening_balance: openingBalance,
    })
    .eq("id", accountId)
    .eq("user_id", user.id);

  if (error) {
    const message =
      error.code === "23505"
        ? "Bu isimde başka bir hesabın zaten var."
        : `Hesap güncellenemedi: ${error.message}`;

    redirect(
      `/protected/accounts?error=${encodeURIComponent(
        message,
      )}`,
    );
  }

  revalidatePath("/protected/accounts");
  revalidatePath("/protected");
  revalidatePath("/protected/transactions");

  redirect(
    `/protected/accounts?success=${encodeURIComponent(
      "Hesap bilgileri güncellendi.",
    )}`,
  );
}

async function deleteAccount(formData: FormData) {
  "use server";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const accountId = String(
    formData.get("account_id") ?? "",
  );

  if (!accountId) {
    redirect(
      `/protected/accounts?error=${encodeURIComponent(
        "Silinecek hesap bulunamadı.",
      )}`,
    );
  }

  const {
    count: transactionCount,
    error: transactionCountError,
  } = await supabase
    .from("transactions")
    .select("id", {
      count: "exact",
      head: true,
    })
    .eq("account_id", accountId)
    .eq("user_id", user.id);

  if (transactionCountError) {
    redirect(
      `/protected/accounts?error=${encodeURIComponent(
        "Hesabın işlemleri kontrol edilemedi.",
      )}`,
    );
  }

  if ((transactionCount ?? 0) > 0) {
    redirect(
      `/protected/accounts?error=${encodeURIComponent(
        "Bu hesapta kayıtlı işlemler bulunduğu için hesap silinemez. Önce hesaba ait işlemleri silmelisin.",
      )}`,
    );
  }

  const { error } = await supabase
    .from("accounts")
    .delete()
    .eq("id", accountId)
    .eq("user_id", user.id);

  if (error) {
    redirect(
      `/protected/accounts?error=${encodeURIComponent(
        `Hesap silinemedi: ${error.message}`,
      )}`,
    );
  }

  revalidatePath("/protected/accounts");
  revalidatePath("/protected");

  redirect(
    `/protected/accounts?success=${encodeURIComponent(
      "Hesap başarıyla silindi.",
    )}`,
  );
}
type AccountsPageProps = {
  searchParams: Promise<{
    error?: string;
    success?: string;
  }>;
};

async function AccountsContent({
  searchParams,
}: AccountsPageProps) {
  const messages = await searchParams;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const { data: accounts, error: accountsError } = await supabase
    .from("accounts")
    .select("*")
    .order("created_at", { ascending: false });
    const { data: accountTransactions, error: transactionsError } =
  await supabase
    .from("transactions")
    .select("account_id, amount, direction");

const transactionTotalsByAccount = new Map<string, number>();

for (const transaction of accountTransactions ?? []) {
  const signedAmount =
    transaction.direction === "income"
      ? Number(transaction.amount)
      : -Number(transaction.amount);

  const previousTotal =
    transactionTotalsByAccount.get(transaction.account_id) ?? 0;

  transactionTotalsByAccount.set(
    transaction.account_id,
    previousTotal + signedAmount,
  );
}

  const accountTypeNames: Record<string, string> = {
    bank: "Banka hesabı",
    cash: "Nakit",
    credit_card: "Kredi kartı",
  };

  return (
    <div className="w-full space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Hesaplarım</h1>
        <p className="mt-2 text-muted-foreground">
          Banka, nakit ve kredi kartı hesaplarını buradan yönetebilirsin.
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

      <Card>
        <CardHeader>
          <CardTitle>Yeni hesap oluştur</CardTitle>
          <CardDescription>
            Para hareketlerini takip edeceğin hesabı ekle.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form action={createAccount} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="name">Hesap adı</Label>
              <Input
                id="name"
                name="name"
                placeholder="Örneğin: Maaş hesabım"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="bank_name">Banka adı</Label>
              <Input
                id="bank_name"
                name="bank_name"
                placeholder="Örneğin: Ziraat Bankası"
              />
              <p className="text-xs text-muted-foreground">
                Nakit hesabı oluşturuyorsan boş bırakabilirsin.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="account_type">Hesap türü</Label>
              <select
                id="account_type"
                name="account_type"
                defaultValue="bank"
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
              >
                <option value="bank">Banka hesabı</option>
                <option value="cash">Nakit</option>
                <option value="credit_card">Kredi kartı</option>
              </select>
            </div>

            <div className="space-y-2">
              <div className="space-y-2">
  <Label htmlFor="currency">Hesap para birimi</Label>

  <select
    id="currency"
    name="currency"
    defaultValue="TRY"
    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
  >
    <option value="TRY">Türk lirası (TRY)</option>
    <option value="USD">Amerikan doları (USD)</option>
    <option value="EUR">Euro (EUR)</option>
    <option value="GBP">İngiliz sterlini (GBP)</option>
    <option value="CHF">İsviçre frangı (CHF)</option>
    <option value="JPY">Japon yeni (JPY)</option>
    <option value="CAD">Kanada doları (CAD)</option>
    <option value="AUD">Avustralya doları (AUD)</option>
    <option value="SAR">
      Suudi Arabistan riyali (SAR)
    </option>
    <option value="AED">
      Birleşik Arap Emirlikleri dirhemi (AED)
    </option>
  </select>

  <p className="text-xs text-muted-foreground">
    Bu hesabın gerçek para birimini seç.
  </p>
</div>
              <Label htmlFor="opening_balance">Başlangıç bakiyesi</Label>
              <Input
                id="opening_balance"
                name="opening_balance"
                type="number"
                step="0.01"
                defaultValue="0"
                required
              />
              <p className="text-xs text-muted-foreground">
                Hesabında şu anda bulunan para miktarını yaz.
              </p>
            </div>

            <Button type="submit">Hesabı kaydet</Button>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <h2 className="text-xl font-semibold">Kayıtlı hesaplar</h2>

        {accountsError && (
          <p className="text-sm text-red-600">
            Hesaplar yüklenemedi: {accountsError.message}
          </p>
        )}
        {transactionsError && (
  <p className="text-sm text-red-600">
    Hesap hareketleri yüklenemedi: {transactionsError.message}
  </p>
)}

        {!accountsError && accounts?.length === 0 && (
          <p className="rounded-md border p-4 text-sm text-muted-foreground">
            Henüz bir hesap oluşturmadın.
          </p>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {accounts?.map((account) => (
            <Card key={account.id}>
              <CardHeader>
                <CardTitle>{account.name}</CardTitle>
                <CardDescription>
                  {account.bank_name || "Banka belirtilmedi"}
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-5">
  <div className="space-y-2">
    <p className="text-sm">
      Tür:{" "}
      {accountTypeNames[account.account_type] ??
        account.account_type}
    </p>

    <p className="text-sm text-muted-foreground">
      Para birimi: {account.currency}
    </p>

    <p className="text-2xl font-bold">
      {new Intl.NumberFormat("tr-TR", {
        style: "currency",
        currency: account.currency,
      }).format(
        Number(account.opening_balance) +
          (transactionTotalsByAccount.get(account.id) ?? 0),
      )}
    </p>
  </div>

  <div className="border-t pt-5">
    <form action={updateAccount} className="space-y-4">
      <input
        type="hidden"
        name="account_id"
        value={account.id}
      />

      <div className="space-y-2">
        <Label htmlFor={`account-name-${account.id}`}>
          Hesap adı
        </Label>

        <Input
          id={`account-name-${account.id}`}
          name="name"
          defaultValue={account.name}
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor={`bank-name-${account.id}`}>
          Banka adı
        </Label>

        <Input
          id={`bank-name-${account.id}`}
          name="bank_name"
          defaultValue={account.bank_name ?? ""}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor={`account-type-${account.id}`}>
          Hesap türü
        </Label>

        <select
          id={`account-type-${account.id}`}
          name="account_type"
          defaultValue={account.account_type}
          className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
          required
        >
          <option value="bank">Banka hesabı</option>
          <option value="cash">Nakit</option>
          <option value="credit_card">
            Kredi kartı
          </option>
        </select>
      </div>

      <div className="space-y-2">
        <Label htmlFor={`opening-balance-${account.id}`}>
          Başlangıç bakiyesi
        </Label>

        <Input
          id={`opening-balance-${account.id}`}
          name="opening_balance"
          type="number"
          step="0.01"
          defaultValue={account.opening_balance}
          required
        />
      </div>

      <p className="text-xs text-muted-foreground">
        Hesabın para birimi, kayıtlı işlemlerin tutarlarını
        bozmamak için sonradan değiştirilemez.
      </p>

      <Button type="submit" size="sm">
        Değişiklikleri kaydet
      </Button>
    </form>

    <form action={deleteAccount} className="mt-3">
      <input
        type="hidden"
        name="account_id"
        value={account.id}
      />

      <DeleteAccountButton />
    </form>
  </div>
</CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
export default function AccountsPage(props: AccountsPageProps) {
  return (
    <Suspense
      fallback={
        <p className="p-5 text-sm text-muted-foreground">
          Hesaplar yükleniyor...
        </p>
      }
    >
      <AccountsContent {...props} />
    </Suspense>
  );
}