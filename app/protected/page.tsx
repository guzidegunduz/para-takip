import { redirect } from "next/navigation";
import { Suspense } from "react";
import Link from "next/link";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  convertAmount,
  type ExchangeRateCache,
} from "@/lib/currency-conversion";
import { createClient } from "@/lib/supabase/server";

function getSingleRelation<T>(
  relation: T | T[] | null | undefined,
): T | null {
  if (Array.isArray(relation)) {
    return relation[0] ?? null;
  }

  return relation ?? null;
}

type DashboardPageProps = {
  searchParams: Promise<{
    year?: string;
    month?: string;
  }>;
};

async function DashboardContent({
  searchParams,
}: DashboardPageProps) {
  const filters = await searchParams;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }
  const { data: userSettings } = await supabase
  .from("user_settings")
  .select("primary_currency")
  .eq("user_id", user.id)
  .maybeSingle();

const primaryCurrency =
  userSettings?.primary_currency ?? "TRY";

const formatMoney = (value: number) =>
  new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: primaryCurrency,
  }).format(value);

  const now = new Date();

const requestedYear = Number(filters.year);
const requestedMonth = Number(filters.month);

const year =
  Number.isInteger(requestedYear) &&
  requestedYear >= 2000 &&
  requestedYear <= 2100
    ? requestedYear
    : now.getFullYear();

const monthNumber =
  Number.isInteger(requestedMonth) &&
  requestedMonth >= 1 &&
  requestedMonth <= 12
    ? requestedMonth
    : now.getMonth() + 1;

const month = monthNumber - 1;
const selectedDate = new Date(year, month, 1);

const monthStart = `${year}-${String(monthNumber).padStart(2, "0")}-01`;

const nextMonth = new Date(year, month + 1, 1);

const nextMonthStart = `${nextMonth.getFullYear()}-${String(
  nextMonth.getMonth() + 1,
).padStart(2, "0")}-01`;

const monthEndDate = new Date(year, month + 1, 0);

const monthEnd = `${monthEndDate.getFullYear()}-${String(
  monthEndDate.getMonth() + 1,
).padStart(2, "0")}-${String(
  monthEndDate.getDate(),
).padStart(2, "0")}`;

const previousMonth = new Date(year, month - 1, 1);

const previousMonthStart = `${previousMonth.getFullYear()}-${String(
  previousMonth.getMonth() + 1,
).padStart(2, "0")}-01`;

const previousMonthName = new Intl.DateTimeFormat("tr-TR", {
  month: "long",
  year: "numeric",
}).format(previousMonth);

const historyStartDate = new Date(year, month - 5, 1);

const historyStart = `${historyStartDate.getFullYear()}-${String(
  historyStartDate.getMonth() + 1,
).padStart(2, "0")}-01`;

const monthName = new Intl.DateTimeFormat("tr-TR", {
  month: "long",
  year: "numeric",
}).format(selectedDate);

const monthOptions = [
  "Ocak",
  "Şubat",
  "Mart",
  "Nisan",
  "Mayıs",
  "Haziran",
  "Temmuz",
  "Ağustos",
  "Eylül",
  "Ekim",
  "Kasım",
  "Aralık",
];

const yearOptions = Array.from(
  new Set([
    ...Array.from(
      { length: 8 },
      (_, index) => now.getFullYear() - 6 + index,
    ),
    year,
  ]),
).sort((first, second) => first - second);

  const { data: accounts } = await supabase
    .from("accounts")
    .select("id");

  const {
  data: rawTransactions,
  error: transactionsError,
} = await supabase
  .from("transactions")
  .select(`
    id,
    transaction_date,
    description,
    amount,
    target_currency,
    direction,
    created_at,
    categories (
  id,
  name,
  icon
),
    accounts (
      name
    )
  `)
  .is("transfer_group_id", null)
  .gte("transaction_date", monthStart)
  .lt("transaction_date", nextMonthStart)
  .order("transaction_date", { ascending: false })
  .order("created_at", { ascending: false });

const {
  data: rawPreviousMonthExpenses,
  error: previousMonthError,
} = await supabase
  .from("transactions")
  .select("amount, target_currency, transaction_date")
  .eq("direction", "expense")
  .is("transfer_group_id", null)
  .gte("transaction_date", previousMonthStart)
  .lt("transaction_date", monthStart);

const {
  data: rawExpenseHistory,
  error: expenseHistoryError,
} = await supabase
  .from("transactions")
  .select(`
    id,
    description,
    amount,
    target_currency,
    transaction_date
  `)
  .eq("direction", "expense")
  .is("transfer_group_id", null)
  .gte("transaction_date", historyStart)
  .lt("transaction_date", nextMonthStart)
  .order("transaction_date", { ascending: false });

const rateCache: ExchangeRateCache = new Map();

const [
  transactions,
  previousMonthExpenses,
  expenseHistory,
] = await Promise.all([
  Promise.all(
    (rawTransactions ?? []).map(async (transaction) => ({
      ...transaction,
      amount: await convertAmount({
        amount: Number(transaction.amount),
        fromCurrency:
          transaction.target_currency ?? "TRY",
        toCurrency: primaryCurrency,
        date: transaction.transaction_date,
        rateCache,
      }),
    })),
  ),

  Promise.all(
    (rawPreviousMonthExpenses ?? []).map(
      async (transaction) => ({
        ...transaction,
        amount: await convertAmount({
          amount: Number(transaction.amount),
          fromCurrency:
            transaction.target_currency ?? "TRY",
          toCurrency: primaryCurrency,
          date: transaction.transaction_date,
          rateCache,
        }),
      }),
    ),
  ),

  Promise.all(
    (rawExpenseHistory ?? []).map(async (transaction) => ({
      ...transaction,
      amount: await convertAmount({
        amount: Number(transaction.amount),
        fromCurrency:
          transaction.target_currency ?? "TRY",
        toCurrency: primaryCurrency,
        date: transaction.transaction_date,
        rateCache,
      }),
    })),
  ),
]);

  const totalIncome =
    transactions
      ?.filter((transaction) => transaction.direction === "income")
      .reduce(
        (total, transaction) => total + Number(transaction.amount),
        0,
      ) ?? 0;

  const totalExpense =
    transactions
      ?.filter((transaction) => transaction.direction === "expense")
      .reduce(
        (total, transaction) => total + Number(transaction.amount),
        0,
      ) ?? 0;

      const previousMonthTotalExpense =
  previousMonthExpenses?.reduce(
    (total, transaction) =>
      total + Number(transaction.amount),
    0,
  ) ?? 0;

const expenseDifference =
  totalExpense - previousMonthTotalExpense;

const expenseChangePercentage =
  previousMonthTotalExpense > 0
    ? (Math.abs(expenseDifference) /
        previousMonthTotalExpense) *
      100
    : null;

  const netAmount = totalIncome - totalExpense;

  const categoryMap = new Map<
    string,
    {
  id: string | null;
  name: string;
  icon: string;
  total: number;
  count: number;
}
  >();

  transactions
    ?.filter((transaction) => transaction.direction === "expense")
    .forEach((transaction) => {
      const category = getSingleRelation<{
  id: string;
  name: string;
  icon: string;
}>(transaction.categories);

const categoryName = category?.name || "Kategorisiz";
const categoryIcon = category?.icon || "📦";

      const existing = categoryMap.get(categoryName);

      if (existing) {
  existing.total += Number(transaction.amount);
  existing.count += 1;
} else {
        categoryMap.set(categoryName, {
  id: category?.id ?? null,
  name: categoryName,
  icon: categoryIcon,
  total: Number(transaction.amount),
  count: 1,
});
      }
    });

  const categoryTotals = Array.from(categoryMap.values()).sort(
    (first, second) => second.total - first.total,
  );
  const categoryColors = [
  "#3b82f6",
  "#ef4444",
  "#22c55e",
  "#f59e0b",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
  "#f97316",
  "#84cc16",
  "#6366f1",
];

let pieProgress = 0;

const categoryChartItems = categoryTotals.map(
  (category, index) => {
    const percentage =
      totalExpense > 0
        ? (category.total / totalExpense) * 100
        : 0;

    const start = pieProgress;
    const end = pieProgress + percentage;
    pieProgress = end;

    return {
      ...category,
      percentage,
      start,
      end,
      color: categoryColors[index % categoryColors.length],
    };
  },
);

const pieBackground =
  categoryChartItems.length > 0
    ? `conic-gradient(${categoryChartItems
        .map(
          (category) =>
            `${category.color} ${category.start}% ${category.end}%`,
        )
        .join(", ")})`
    : "transparent";

  const merchantMap = new Map<
  string,
  {
    name: string;
    total: number;
    count: number;
  }
>();

transactions
  ?.filter((transaction) => transaction.direction === "expense")
  .forEach((transaction) => {
    const merchantName =
      transaction.description.trim() || "Açıklamasız işlem";

    const merchantKey =
      merchantName.toLocaleLowerCase("tr-TR");

    const existingMerchant = merchantMap.get(merchantKey);

    if (existingMerchant) {
      existingMerchant.total += Number(transaction.amount);
      existingMerchant.count += 1;
    } else {
      merchantMap.set(merchantKey, {
        name: merchantName,
        total: Number(transaction.amount),
        count: 1,
      });
    }
  });

const topMerchants = Array.from(merchantMap.values())
  .sort((first, second) => second.total - first.total)
  .slice(0, 5);
  const recurringPaymentMap = new Map<
  string,
  {
    name: string;
    amounts: number[];
    months: Set<string>;
    latestDate: string;
  }
>();

expenseHistory?.forEach((transaction) => {
  const paymentName = transaction.description
    .replace(/\s+/g, " ")
    .trim();

  if (!paymentName) {
    return;
  }

  const paymentKey =
    paymentName.toLocaleLowerCase("tr-TR");

  const paymentMonth =
    transaction.transaction_date.slice(0, 7);

  const existingPayment =
    recurringPaymentMap.get(paymentKey);

  if (existingPayment) {
    existingPayment.amounts.push(Number(transaction.amount));
    existingPayment.months.add(paymentMonth);

    if (
      transaction.transaction_date >
      existingPayment.latestDate
    ) {
      existingPayment.latestDate =
        transaction.transaction_date;
    }
  } else {
    recurringPaymentMap.set(paymentKey, {
      name: paymentName,
      amounts: [Number(transaction.amount)],
      months: new Set([paymentMonth]),
      latestDate: transaction.transaction_date,
    });
  }
});

const recurringPayments = Array.from(
  recurringPaymentMap.values(),
)
  .map((payment) => {
    const averageAmount =
      payment.amounts.reduce(
        (total, amount) => total + amount,
        0,
      ) / payment.amounts.length;

    const allowedDifference = averageAmount * 0.15;

    const amountsAreSimilar = payment.amounts.every(
      (amount) =>
        Math.abs(amount - averageAmount) <= allowedDifference,
    );

    return {
      name: payment.name,
      averageAmount,
      monthCount: payment.months.size,
      latestDate: payment.latestDate,
      amountsAreSimilar,
    };
  })
  .filter(
    (payment) =>
      payment.monthCount >= 2 && payment.amountsAreSimilar,
  )
  .sort(
    (first, second) =>
      second.averageAmount - first.averageAmount,
  )
  .slice(0, 5);

  const latestTransactions = transactions?.slice(0, 5) ?? [];

  return (
    <div className="w-full space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Genel bakış</h1>
        <p className="mt-2 capitalize text-muted-foreground">
          {monthName} ayının para özeti
        </p>
      </div>
      <form
  method="get"
  className="flex flex-col gap-4 rounded-xl border p-4 sm:flex-row sm:items-end"
>
  <div className="w-full space-y-2 sm:max-w-52">
    <label
      htmlFor="dashboard-month"
      className="text-sm font-medium"
    >
      Ay
    </label>

    <select
      id="dashboard-month"
      name="month"
      defaultValue={String(monthNumber)}
      className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
    >
      {monthOptions.map((monthLabel, index) => (
        <option key={monthLabel} value={index + 1}>
          {monthLabel}
        </option>
      ))}
    </select>
  </div>

  <div className="w-full space-y-2 sm:max-w-40">
    <label
      htmlFor="dashboard-year"
      className="text-sm font-medium"
    >
      Yıl
    </label>

    <select
      id="dashboard-year"
      name="year"
      defaultValue={String(year)}
      className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
    >
      {yearOptions.map((yearOption) => (
        <option key={yearOption} value={yearOption}>
          {yearOption}
        </option>
      ))}
    </select>
  </div>

  <button
    type="submit"
    className="h-10 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground"
  >
    Dönemi göster
  </button>
</form>

      {transactionsError && (
        <div className="rounded-md border border-red-300 bg-red-50 p-4 text-sm text-red-700">
          Veriler yüklenemedi: {transactionsError.message}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Bu ay gelen</CardDescription>
            <CardTitle className="text-2xl text-green-600">
              {formatMoney(totalIncome)}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Bu ay giden</CardDescription>
            <CardTitle className="text-2xl text-red-600">
              {formatMoney(totalExpense)}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Bu ay net</CardDescription>
            <CardTitle
              className={
                netAmount >= 0
                  ? "text-2xl text-green-600"
                  : "text-2xl text-red-600"
              }
            >
              {formatMoney(netAmount)}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Hesap sayısı</CardDescription>
            <CardTitle className="text-2xl">
              {accounts?.length ?? 0}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

<Card>
  <CardHeader>
    <CardTitle>Geçen aya göre harcama</CardTitle>
    <CardDescription className="capitalize">
      {previousMonthName} ile bu ayın karşılaştırması
    </CardDescription>
  </CardHeader>

  <CardContent>
    {previousMonthError ? (
      <p className="text-sm text-red-600">
        Önceki ayın giderleri yüklenemedi.
      </p>
    ) : previousMonthTotalExpense === 0 ? (
      <p className="text-sm text-muted-foreground">
        {previousMonthName} döneminde karşılaştırılabilecek gider
        bulunmuyor.
      </p>
    ) : (
      <div className="space-y-2">
        <p
          className={
            expenseDifference > 0
              ? "text-2xl font-bold text-red-600"
              : expenseDifference < 0
                ? "text-2xl font-bold text-emerald-600"
                : "text-2xl font-bold"
          }
        >
          {expenseDifference > 0
            ? `%${expenseChangePercentage?.toFixed(1)} daha fazla`
            : expenseDifference < 0
              ? `%${expenseChangePercentage?.toFixed(1)} daha az`
              : "Harcama değişmedi"}
        </p>

        <p className="text-sm text-muted-foreground">
          Geçen ay {formatMoney(previousMonthTotalExpense)}, bu ay{" "}
          {formatMoney(totalExpense)} harcadın.
        </p>
      </div>
    )}
  </CardContent>
</Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Kategori harcamaları</CardTitle>
            <CardDescription>
              Bu ay paranı hangi kategorilerde kullandın?
            </CardDescription>
          </CardHeader>

          <CardContent>
            {categoryTotals.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Bu ay için kayıtlı gider bulunmuyor.
              </p>
            ) : (
              <div className="space-y-5">
                <div className="relative mx-auto h-52 w-52">
  <div
    className="h-full w-full rounded-full"
    style={{ background: pieBackground }}
    role="img"
    aria-label="Kategori harcamaları pasta grafiği"
  />

  <div className="absolute inset-12 flex flex-col items-center justify-center rounded-full bg-card text-center">
    <span className="text-xs text-muted-foreground">
      Toplam gider
    </span>

    <span className="mt-1 text-sm font-bold">
      {formatMoney(totalExpense)}
    </span>
  </div>
</div>
                {categoryChartItems.map((category) => (
  <div key={category.name} className="space-y-2">
    <div className="flex items-center justify-between gap-4">
      {category.id ? (
        <Link
          href={`/protected/transactions?category=${encodeURIComponent(
            category.id,
          )}&direction=expense&start=${monthStart}&end=${monthEnd}`}
          className="group"
        >
          <span className="flex items-center gap-2 text-sm font-medium group-hover:underline">
            <span
              className="h-3 w-3 shrink-0 rounded-full"
              style={{
                backgroundColor: category.color,
              }}
            />

            <span>
              {category.icon} {category.name}
            </span>
          </span>

          <span className="mt-1 block text-xs text-muted-foreground">
            {category.count} işlem · Ayrıntıları gör
          </span>
        </Link>
      ) : (
        <span className="flex items-center gap-2 text-sm font-medium">
          <span
            className="h-3 w-3 shrink-0 rounded-full"
            style={{
              backgroundColor: category.color,
            }}
          />

          <span>
            {category.icon} {category.name}
          </span>
        </span>
      )}

      <span className="text-sm font-semibold">
        {formatMoney(category.total)}
      </span>
    </div>

    <div className="h-2 overflow-hidden rounded-full bg-muted">
      <div
        className="h-full rounded-full"
        style={{
          width: `${Math.min(category.percentage, 100)}%`,
          backgroundColor: category.color,
        }}
      />
    </div>

    <p className="text-xs text-muted-foreground">
      Toplam giderin %{category.percentage.toFixed(1)} kadarı
    </p>
  </div>
))}
                   </div>
                )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Son işlemler</CardTitle>
            <CardDescription>
              Bu ay eklediğin son beş işlem
            </CardDescription>
          </CardHeader>

          <CardContent>
            {latestTransactions.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Bu ay için kayıtlı işlem bulunmuyor.
              </p>
            ) : (
              <div className="space-y-4">
                {latestTransactions.map((transaction) => (
                  <div
                    key={transaction.id}
                    className="flex items-center justify-between gap-4 border-b pb-4 last:border-b-0 last:pb-0"
                  >
                                        <div>
                      <p className="font-medium">
                        {getSingleRelation<{
  name: string;
  icon: string;
}>(transaction.categories)?.icon}{" "}
                        {transaction.description}
                      </p>

                      <p className="text-sm text-muted-foreground">
                        {getSingleRelation<{
  name: string;
}>(transaction.accounts)?.name}
                        {" · "}
                        {new Intl.DateTimeFormat("tr-TR").format(
                          new Date(
                            `${transaction.transaction_date}T12:00:00`,
                          ),
                        )}
                      </p>
                    </div>

                    <p
                      className={
                        transaction.direction === "income"
                          ? "font-bold text-green-600"
                          : "font-bold text-red-600"
                      }
                    >
                      {transaction.direction === "income" ? "+" : "-"}
                      {formatMoney(Number(transaction.amount))}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
                <Card>
          <CardHeader>
            <CardTitle>En çok harcanan yerler</CardTitle>
            <CardDescription>
              Bu ay en fazla para harcadığın beş yer
            </CardDescription>
          </CardHeader>

          <CardContent>
            {topMerchants.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Bu ay için kayıtlı gider bulunmuyor.
              </p>
            ) : (
              <div className="space-y-4">
                {topMerchants.map((merchant, index) => (
                  <Link
  key={merchant.name.toLocaleLowerCase("tr-TR")}
  href={`/protected/transactions?query=${encodeURIComponent(
    merchant.name,
  )}&direction=expense&start=${monthStart}&end=${monthEnd}`}
  className="flex items-center justify-between gap-4 rounded-lg border-b p-2 pb-4 transition-colors hover:bg-muted/50 last:border-b-0 last:pb-2"
>
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-sm font-bold">
                        {index + 1}
                      </div>

                      <div>
                        <p className="font-medium">
                          {merchant.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {merchant.count} işlem
                        </p>
                      </div>
                    </div>

                    <p className="font-bold text-red-600">
                      {formatMoney(merchant.total)}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
                </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Olası tekrarlayan ödemeler</CardTitle>
          <CardDescription>
            Son altı ayda farklı aylarda benzer tutarlarla yapılan
            ödemeler
          </CardDescription>
        </CardHeader>

        <CardContent>
          {expenseHistoryError ? (
            <p className="text-sm text-red-600">
              Geçmiş giderler yüklenemedi.
            </p>
          ) : recurringPayments.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Henüz tekrarlayan bir ödeme tespit edilmedi.
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {recurringPayments.map((payment) => (
                <div
                  key={payment.name.toLocaleLowerCase("tr-TR")}
                  className="rounded-xl border p-4"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-semibold">
                        🔁 {payment.name}
                      </p>

                      <p className="mt-1 text-sm text-muted-foreground">
                        {payment.monthCount} farklı ayda görüldü
                      </p>
                    </div>

                    <p className="font-bold">
                      {formatMoney(payment.averageAmount)}
                    </p>
                  </div>

                  <p className="mt-3 text-xs text-muted-foreground">
                    Son ödeme:{" "}
                    {new Intl.DateTimeFormat("tr-TR").format(
                      new Date(
                        `${payment.latestDate}T12:00:00`,
                      ),
                    )}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function DashboardPage(
  props: DashboardPageProps,
) {
  return (
    <Suspense
      fallback={
        <p className="p-5 text-sm text-muted-foreground">
          Dashboard yükleniyor...
        </p>
      }
    >
      <DashboardContent searchParams={props.searchParams} />
    </Suspense>
  );
}