"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getExchangeRate } from "@/lib/exchange-rate";
import { createClient } from "@/lib/supabase/server";

export type CsvImportRow = {
  date: string;
  description: string;
  amount: number;
  currency: string;
  direction: "income" | "expense";
  category: string;
};

export type CsvImportResult = {
  ok: boolean;
  message: string;
  insertedCount: number;
  skippedCount: number;
  invalidCount: number;
};

type TransactionInsert = {
  user_id: string;
  account_id: string;
  category_id: string;
  transaction_date: string;
  description: string;

  amount: number;
  original_amount: number;
  original_currency: string;
  exchange_rate: number;
  target_currency: string;

  direction: "income" | "expense";
  source: "csv";
  import_hash: string;
};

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

export async function saveCsvTransactions(
  accountId: string,
  rows: CsvImportRow[],
): Promise<CsvImportResult> {
  const emptyResult = {
    insertedCount: 0,
    skippedCount: 0,
    invalidCount: 0,
  };

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      message: "Oturum bulunamadı. Yeniden giriş yapmalısın.",
      ...emptyResult,
    };
  }

  if (!accountId) {
    return {
      ok: false,
      message: "Ekstre işlemlerinin kaydedileceği hesabı seçmelisin.",
      ...emptyResult,
    };
  }

  if (rows.length === 0) {
    return {
      ok: false,
      message: "Kaydedilecek geçerli işlem bulunamadı.",
      ...emptyResult,
    };
  }

  const { data: account, error: accountError } = await supabase
    .from("accounts")
    .select("id, currency")
    .eq("id", accountId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (accountError || !account) {
    return {
      ok: false,
      message: "Seçilen hesap bulunamadı veya bu kullanıcıya ait değil.",
      ...emptyResult,
    };
  }

  const { data: categories, error: categoriesError } = await supabase
    .from("categories")
    .select("id, name, direction")
    .eq("user_id", user.id);

  if (categoriesError || !categories) {
    return {
      ok: false,
      message: "Kategoriler veritabanından alınamadı.",
      ...emptyResult,
    };
  }
  const { data: categoryRules, error: rulesError } = await supabase
  .from("category_rules")
  .select("keyword, category_id, priority")
  .eq("user_id", user.id)
  .order("priority", { ascending: false })
  .order("created_at", { ascending: true });

if (rulesError) {
  return {
    ok: false,
    message: `Kategori kuralları alınamadı: ${rulesError.message}`,
    ...emptyResult,
  };
}
const targetCurrency = String(account.currency)
  .trim()
  .toUpperCase();

const rateCache = new Map<string, number>();

  const preparedRows: TransactionInsert[] = [];
  let invalidCount = 0;

  for (const row of rows) {
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(row.date);
    const validDescription = row.description.trim().length > 0;
    const validAmount =
      Number.isFinite(row.amount) && row.amount > 0;
    const validDirection =
      row.direction === "income" || row.direction === "expense";
      const validCurrency =
  /^[A-Z]{3}$/.test(
    row.currency.trim().toUpperCase(),
  );

    if (
      !validDate ||
      !validDescription ||
      !validAmount ||
!validDirection ||
!validCurrency
    ) {
      invalidCount += 1;
      continue;
    }

   const requestedCategory = normalizeText(row.category);
const normalizedDescription = normalizeText(row.description);

const matchedRule = (categoryRules ?? []).find((rule) =>
  normalizedDescription.includes(
    normalizeText(rule.keyword),
  ),
);

const categoryFromRule = matchedRule
  ? categories.find(
      (item) =>
        item.id === matchedRule.category_id &&
        item.direction === row.direction,
    )
  : undefined;

const fallbackCategoryName =
  row.direction === "income" ? "diger gelir" : "diger";

const category =
  categoryFromRule ??
  categories.find(
    (item) =>
      item.direction === row.direction &&
      normalizeText(item.name) === requestedCategory,
  ) ??
  categories.find(
    (item) =>
      item.direction === row.direction &&
      normalizeText(item.name) === fallbackCategoryName,
  );

    if (!category) {
      invalidCount += 1;
      continue;
    }
    const originalCurrency = row.currency
  .trim()
  .toUpperCase();

const rateCacheKey = [
  row.date,
  originalCurrency,
  targetCurrency,
].join("|");

let exchangeRate = rateCache.get(rateCacheKey);

if (exchangeRate === undefined) {
  try {
    exchangeRate = await getExchangeRate({
      from: originalCurrency,
      to: targetCurrency,
      date: row.date,
    });

    rateCache.set(rateCacheKey, exchangeRate);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Kur bilgisi alınamadı.";

    return {
      ok: false,
      message: `${row.date} tarihli işlem çevrilemedi: ${message}`,
      insertedCount: 0,
      skippedCount: 0,
      invalidCount,
    };
  }
}

const convertedAmount = Number(
  (row.amount * exchangeRate).toFixed(2),
);

    const hashParts = [
  user.id,
  accountId,
  row.date,
  normalizeText(row.description),
  row.amount.toFixed(2),
  row.direction,
];

if (originalCurrency !== targetCurrency) {
  hashParts.push(originalCurrency);
}

const importHash = createHash("sha256")
  .update(hashParts.join("|"))
  .digest("hex");

    preparedRows.push({
      user_id: user.id,
      account_id: accountId,
      category_id: category.id,
      transaction_date: row.date,
      description: row.description.trim(),
      amount: convertedAmount,
original_amount: Number(row.amount.toFixed(2)),
original_currency: originalCurrency,
exchange_rate: exchangeRate,
target_currency: targetCurrency,
      direction: row.direction,
      source: "csv",
      import_hash: importHash,
    });
  }

  if (preparedRows.length === 0) {
    return {
      ok: false,
      message: "Kaydedilebilecek geçerli satır bulunamadı.",
      insertedCount: 0,
      skippedCount: 0,
      invalidCount,
    };
  }

  const hashes = preparedRows.map((row) => row.import_hash);

  const { data: existingTransactions, error: existingError } =
    await supabase
      .from("transactions")
      .select("import_hash")
      .in("import_hash", hashes);

  if (existingError) {
    return {
      ok: false,
      message: `Tekrar eden kayıtlar kontrol edilemedi: ${existingError.message}`,
      insertedCount: 0,
      skippedCount: 0,
      invalidCount,
    };
  }

  const existingHashes = new Set(
    (existingTransactions ?? [])
      .map((transaction) => transaction.import_hash)
      .filter(Boolean),
  );

  const seenHashes = new Set(existingHashes);
let skippedCount = 0;

const newRows = preparedRows.filter((row) => {
  if (seenHashes.has(row.import_hash)) {
    skippedCount += 1;
    return false;
  }

  seenHashes.add(row.import_hash);
  return true;
});

  if (newRows.length > 0) {
    const { error: insertError } = await supabase
      .from("transactions")
      .insert(newRows);

    if (insertError) {
      return {
        ok: false,
        message: `Ekstre işlemleri kaydedilemedi: ${insertError.message}`,
        insertedCount: 0,
        skippedCount,
        invalidCount,
      };
    }
  }

  revalidatePath("/protected");
  revalidatePath("/protected/transactions");
  revalidatePath("/protected/import");

  return {
    ok: true,
    message: `${newRows.length} yeni işlem eklendi. ${skippedCount} tekrar eden işlem ve ${invalidCount} hatalı satır atlandı.`,
    insertedCount: newRows.length,
    skippedCount,
    invalidCount,
  };
}