import {
  AlertTriangle,
  CheckCircle2,
  WalletCards,
} from "lucide-react";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import {
  deleteBudget,
  saveBudget,
} from "@/app/protected/budgets/actions";
import { DeleteBudgetButton } from "@/components/delete-budget-button";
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

const months = [
  { value: 1, name: "Ocak" },
  { value: 2, name: "Şubat" },
  { value: 3, name: "Mart" },
  { value: 4, name: "Nisan" },
  { value: 5, name: "Mayıs" },
  { value: 6, name: "Haziran" },
  { value: 7, name: "Temmuz" },
  { value: 8, name: "Ağustos" },
  { value: 9, name: "Eylül" },
  { value: 10, name: "Ekim" },
  { value: 11, name: "Kasım" },
  { value: 12, name: "Aralık" },
];

type BudgetsPageProps = {
  searchParams: Promise<{
    year?: string;
    month?: string;
    error?: string;
    success?: string;
  }>;
};

async function BudgetsContent({
  searchParams,
}: BudgetsPageProps) {
  const messages = await searchParams;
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

  const requestedYear = Number(messages.year);
  const requestedMonth = Number(messages.month);

  const selectedYear =
    Number.isInteger(requestedYear) &&
    requestedYear >= 2000 &&
    requestedYear <= 2100
      ? requestedYear
      : now.getFullYear();

  const selectedMonth =
    Number.isInteger(requestedMonth) &&
    requestedMonth >= 1 &&
    requestedMonth <= 12
      ? requestedMonth
      : now.getMonth() + 1;

  const monthStart = `${selectedYear}-${String(
    selectedMonth,
  ).padStart(2, "0")}-01`;

  const nextMonthDate = new Date(
    selectedYear,
    selectedMonth,
    1,
  );

  const nextMonthStart = `${nextMonthDate.getFullYear()}-${String(
    nextMonthDate.getMonth() + 1,
  ).padStart(2, "0")}-01`;

  const periodName = new Intl.DateTimeFormat("tr-TR", {
    month: "long",
    year: "numeric",
  }).format(new Date(selectedYear, selectedMonth - 1, 1));

  const [
  { data: expenseCategories },
  { data: rawBudgets, error: budgetsError },
  { data: rawExpenses, error: expensesError },
] = await Promise.all([
  supabase
    .from("categories")
    .select("id, name, icon")
    .eq("direction", "expense")
    .order("name", { ascending: true }),

  supabase
    .from("budgets")
    .select(`
      id,
      category_id,
      amount,
      currency,
      year,
      month,
      categories (
        name,
        icon
      )
    `)
    .eq("year", selectedYear)
    .eq("month", selectedMonth)
    .order("created_at", { ascending: true }),

  supabase
    .from("transactions")
    .select(`
      category_id,
      amount,
      target_currency,
      transaction_date
    `)
    .eq("direction", "expense")
    .gte("transaction_date", monthStart)
    .lt("transaction_date", nextMonthStart),
]);

const rateCache: ExchangeRateCache = new Map();

const [budgets, expenses] = await Promise.all([
  Promise.all(
    (rawBudgets ?? []).map(async (budget) => ({
      ...budget,
      amount: await convertAmount({
        amount: Number(budget.amount),
        fromCurrency: budget.currency ?? "TRY",
        toCurrency: primaryCurrency,
        date: monthStart,
        rateCache,
      }),
    })),
  ),

  Promise.all(
    (rawExpenses ?? []).map(async (expense) => ({
      ...expense,
      amount: await convertAmount({
        amount: Number(expense.amount),
        fromCurrency:
          expense.target_currency ?? "TRY",
        toCurrency: primaryCurrency,
        date: expense.transaction_date,
        rateCache,
      }),
    })),
  ),
]);

  const spentByCategory = new Map<string, number>();

  expenses?.forEach((expense) => {
    if (!expense.category_id) {
      return;
    }

    const currentAmount =
      spentByCategory.get(expense.category_id) ?? 0;

    spentByCategory.set(
      expense.category_id,
      currentAmount + Number(expense.amount),
    );
  });

  const totalBudget =
    budgets?.reduce(
      (total, budget) => total + Number(budget.amount),
      0,
    ) ?? 0;

  const totalBudgetedSpending =
    budgets?.reduce(
      (total, budget) =>
        total +
        (spentByCategory.get(budget.category_id) ?? 0),
      0,
    ) ?? 0;

  const totalRemaining =
    totalBudget - totalBudgetedSpending;

  return (
    <div className="w-full space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Aylık bütçeler</h1>
        <p className="mt-2 capitalize text-muted-foreground">
          {periodName} dönemi için harcama limitlerini yönet.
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

      {(budgetsError || expensesError) && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300">
          Bütçe veya harcama bilgileri yüklenemedi.
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Dönem seç</CardTitle>
          <CardDescription>
            Görmek ve düzenlemek istediğin bütçe dönemini seç.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form
            method="get"
            className="grid gap-4 sm:grid-cols-3"
          >
            <div className="space-y-2">
              <Label htmlFor="period-month">Ay</Label>
              <select
                id="period-month"
                name="month"
                defaultValue={selectedMonth}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
              >
                {months.map((month) => (
                  <option key={month.value} value={month.value}>
                    {month.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="period-year">Yıl</Label>
              <Input
                id="period-year"
                name="year"
                type="number"
                min="2000"
                max="2100"
                defaultValue={selectedYear}
              />
            </div>

            <div className="flex items-end">
              <Button type="submit">Dönemi göster</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Toplam bütçe</CardDescription>
            <CardTitle className="text-2xl">
              {formatMoney(totalBudget)}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Bütçeli harcama</CardDescription>
            <CardTitle className="text-2xl">
              {formatMoney(totalBudgetedSpending)}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Kalan bütçe</CardDescription>
            <CardTitle
              className={
                totalRemaining >= 0
                  ? "text-2xl text-emerald-600"
                  : "text-2xl text-red-600"
              }
            >
              {formatMoney(totalRemaining)}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Bütçe belirle</CardTitle>
          <CardDescription>
            Aynı kategori için yeniden kayıt yaparsan mevcut bütçe
            güncellenir.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form action={saveBudget} className="space-y-5">
            <input
              type="hidden"
              name="year"
              value={selectedYear}
            />
            <input
              type="hidden"
              name="month"
              value={selectedMonth}
            />

            <div className="space-y-2">
              <Label htmlFor="category_id">Gider kategorisi</Label>
              <select
                id="category_id"
                name="category_id"
                defaultValue=""
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                required
              >
                <option value="">Kategori seç</option>

                {expenseCategories?.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.icon} {category.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="amount">
  Aylık bütçe tutarı ({primaryCurrency})
</Label>
              <Input
                id="amount"
                name="amount"
                type="number"
                min="0.01"
                step="0.01"
                placeholder="Örneğin: 5000"
                required
              />
              <p className="text-sm text-muted-foreground">
  Yeni bütçe {primaryCurrency} para birimiyle kaydedilir.
</p>
            </div>

            <Button type="submit">
              <WalletCards className="mr-2 h-4 w-4" />
              Bütçeyi kaydet
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <h2 className="text-xl font-semibold">
          {periodName} bütçeleri
        </h2>

        {!budgetsError && budgets?.length === 0 && (
          <p className="rounded-xl border p-5 text-sm text-muted-foreground">
            Bu dönem için henüz bütçe belirlemedin.
          </p>
        )}

        <div className="grid gap-5 md:grid-cols-2">
          {budgets?.map((budget) => {
            const budgetAmount = Number(budget.amount);
            const category = getSingleRelation<{
  name: string;
  icon: string;
}>(budget.categories);

            const spentAmount =
              spentByCategory.get(budget.category_id) ?? 0;

            const percentage =
              budgetAmount > 0
                ? (spentAmount / budgetAmount) * 100
                : 0;

            const remainingAmount =
              budgetAmount - spentAmount;

            const exceeded = percentage >= 100;
            const warning = percentage >= 80 && !exceeded;

            const progressColor = exceeded
              ? "bg-red-500"
              : warning
                ? "bg-amber-500"
                : "bg-emerald-500";

            return (
              <Card key={budget.id}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <CardTitle>
                        {category?.icon}{" "}
{category?.name}
                      </CardTitle>
                      <CardDescription className="mt-2">
                        {formatMoney(spentAmount)} /{" "}
                        {formatMoney(budgetAmount)}
                      </CardDescription>
                    </div>

                    {exceeded ? (
                      <AlertTriangle className="h-6 w-6 text-red-500" />
                    ) : (
                      <CheckCircle2 className="h-6 w-6 text-emerald-500" />
                    )}
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="h-3 overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full rounded-full transition-all ${progressColor}`}
                      style={{
                        width: `${Math.min(percentage, 100)}%`,
                      }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-sm">
                    <span>
                      Kullanım: %{percentage.toFixed(1)}
                    </span>

                    <span
                      className={
                        remainingAmount >= 0
                          ? "font-medium text-emerald-600"
                          : "font-medium text-red-600"
                      }
                    >
                      {remainingAmount >= 0
                        ? `${formatMoney(remainingAmount)} kaldı`
                        : `${formatMoney(
                            Math.abs(remainingAmount),
                          )} aşıldı`}
                    </span>
                  </div>

                  {warning && (
                    <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-300">
                      Bu bütçenin %80’inden fazlasını kullandın.
                    </div>
                  )}

                  {exceeded && (
                    <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-300">
                      Bütçe limitini aştın.
                    </div>
                  )}

                  <form action={deleteBudget}>
                    <input
                      type="hidden"
                      name="budget_id"
                      value={budget.id}
                    />
                    <input
                      type="hidden"
                      name="year"
                      value={selectedYear}
                    />
                    <input
                      type="hidden"
                      name="month"
                      value={selectedMonth}
                    />

                    <DeleteBudgetButton />
                  </form>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function BudgetsPage(
  props: BudgetsPageProps,
) {
  return (
    <Suspense
      fallback={
        <p className="p-5 text-sm text-muted-foreground">
          Bütçeler yükleniyor...
        </p>
      }
    >
      <BudgetsContent {...props} />
    </Suspense>
  );
}