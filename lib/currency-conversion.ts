import { getExchangeRate } from "@/lib/exchange-rate";

export type ExchangeRateCache = Map<
  string,
  Promise<number>
>;

type ConvertAmountOptions = {
  amount: number;
  fromCurrency: string;
  toCurrency: string;
  date: string;
  rateCache: ExchangeRateCache;
};

function normalizeCurrency(currency: string) {
  return currency.trim().toUpperCase();
}

export async function convertAmount({
  amount,
  fromCurrency,
  toCurrency,
  date,
  rateCache,
}: ConvertAmountOptions) {
  const sourceCurrency = normalizeCurrency(fromCurrency);
  const targetCurrency = normalizeCurrency(toCurrency);

  if (!Number.isFinite(amount)) {
    return 0;
  }

  if (sourceCurrency === targetCurrency) {
    return Number(amount.toFixed(2));
  }

  const cacheKey = [
    date,
    sourceCurrency,
    targetCurrency,
  ].join("|");

  let ratePromise = rateCache.get(cacheKey);

  if (!ratePromise) {
    ratePromise = getExchangeRate({
      from: sourceCurrency,
      to: targetCurrency,
      date,
    });

    rateCache.set(cacheKey, ratePromise);
  }

  const exchangeRate = await ratePromise;

  return Number((amount * exchangeRate).toFixed(2));
}