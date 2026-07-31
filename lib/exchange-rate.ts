type ExchangeRateResponse = {
  date: string;
  base: string;
  quote: string;
  rate: number;
};

type GetExchangeRateOptions = {
  from: string;
  to: string;
  date: string;
};

function normalizeCurrency(currency: string) {
  return currency.trim().toUpperCase();
}

export async function getExchangeRate({
  from,
  to,
  date,
}: GetExchangeRateOptions) {
  const baseCurrency = normalizeCurrency(from);
  const targetCurrency = normalizeCurrency(to);

  if (
    !/^[A-Z]{3}$/.test(baseCurrency) ||
    !/^[A-Z]{3}$/.test(targetCurrency)
  ) {
    throw new Error("Para birimi kodu geçersiz.");
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error("Kur tarihi geçersiz.");
  }

  if (baseCurrency === targetCurrency) {
    return 1;
  }

  const url = new URL(
    `https://api.frankfurter.dev/v2/rate/${baseCurrency}/${targetCurrency}`,
  );

  url.searchParams.set("date", date);

  const response = await fetch(url, {
    next: {
      revalidate: 86400,
    },
  });

  if (!response.ok) {
    throw new Error(
      `${baseCurrency}/${targetCurrency} kuru alınamadı.`,
    );
  }

  const data =
    (await response.json()) as ExchangeRateResponse;

  if (
    !Number.isFinite(data.rate) ||
    data.rate <= 0
  ) {
    throw new Error("Geçerli kur bilgisi alınamadı.");
  }

  return data.rate;
}