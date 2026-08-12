"use client";

import Papa from "papaparse";
import * as XLSX from "xlsx";
import { readKuveytTurkPdf } from "@/lib/pdf/kuveyt-turk";
import { readGarantiPdf } from "../lib/pdf/garanti";
import { ChangeEvent, useState } from "react";
import { saveCsvTransactions } from "@/app/protected/import/actions";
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

type PreviewRow = {
  rowNumber: number;
  date: string;
  description: string;
  amount: number;
  currency: string;
  direction: "income" | "expense";
  category: string;
  error?: string;
};
type AccountOption = {
  id: string;
  name: string;
  currency: string;
};
type CategoryOption = {
  id: string;
  name: string;
  direction: string;
  icon: string | null;
};

type CsvPreviewProps = {
  accounts: AccountOption[];
  categories: CategoryOption[];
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

function findValue(
  row: Record<string, string>,
  possibleNames: string[],
) {
  const entry = Object.entries(row).find(([columnName]) =>
    possibleNames.includes(normalizeText(columnName)),
  );

  return entry?.[1]?.trim() ?? "";
}
function detectCurrency(
  currencyValue: string,
  amountValue: string,
  fallbackCurrency: string,
) {
  const text = `${currencyValue} ${amountValue}`
    .trim()
    .toLocaleUpperCase("tr-TR");

  const currencyPatterns = [
    { currency: "USD", pattern: /(?:USD|\$)/ },
    { currency: "EUR", pattern: /(?:EUR|€)/ },
    { currency: "GBP", pattern: /(?:GBP|£)/ },
    { currency: "CHF", pattern: /(?:CHF)/ },
    { currency: "JPY", pattern: /(?:JPY|¥)/ },
    { currency: "CAD", pattern: /(?:CAD)/ },
    { currency: "AUD", pattern: /(?:AUD)/ },
    { currency: "SAR", pattern: /(?:SAR)/ },
    { currency: "AED", pattern: /(?:AED)/ },
    {
      currency: "TRY",
      pattern: /(?:TRY|₺|(?:^|\s)TL(?:\s|$))/,
    },
  ];

  const match = currencyPatterns.find((item) =>
    item.pattern.test(text),
  );

  return (
  match?.currency ||
  fallbackCurrency.trim().toUpperCase() ||
  "TRY"
);
}

function parseDate(value: string) {
  const cleaned = value.trim();

  if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) {
    return cleaned;
  }

  const match = cleaned.match(
    /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/,
  );

  if (!match) {
    return "";
  }

  const day = match[1].padStart(2, "0");
  const month = match[2].padStart(2, "0");
  const year = match[3];

  return `${year}-${month}-${day}`;
}

function parseAmount(value: string) {
  let cleaned = value
    .replace(/\s/g, "")
    .replace(/₺/g, "")
    .replace(/TL/gi, "")
    .replace(/[^\d,.-]/g, "");

  const lastComma = cleaned.lastIndexOf(",");
  const lastDot = cleaned.lastIndexOf(".");

  if (lastComma !== -1 && lastDot !== -1) {
    if (lastComma > lastDot) {
      // Türkçe biçim: 1.760,00
      cleaned = cleaned
        .replace(/\./g, "")
        .replace(",", ".");
    } else {
      // İngilizce biçim: 1,760.00
      cleaned = cleaned.replace(/,/g, "");
    }
  } else if (/^-?\d{1,3}(,\d{3})+$/.test(cleaned)) {
  // İngilizce binlik biçim: 1,760
  cleaned = cleaned.replace(/,/g, "");
} else if (lastComma !== -1) {
  // Türkçe ondalık biçim: 1760,50
  cleaned = cleaned.replace(",", ".");
} else if (/^-?\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    // Türkçe binlik biçim: 1.760
    cleaned = cleaned.replace(/\./g, "");
  }

  return Number(cleaned);
}

function determineDirection(
  directionText: string,
  originalAmount: number,
): "income" | "expense" {
  const normalized = normalizeText(directionText);

  if (
    normalized.includes("gelir") ||
    normalized.includes("alacak") ||
    normalized.includes("income")
  ) {
    return "income";
  }

  if (
    normalized.includes("gider") ||
    normalized.includes("borc") ||
    normalized.includes("expense")
  ) {
    return "expense";
  }

  return originalAmount < 0 ? "expense" : "income";
}
function predictCategory(
  description: string,
  direction: "income" | "expense",
) {
  const normalized = normalizeText(description);

  const isMoneyTransfer =
  [
    "fast para transferi",
    "para transferi",
    "eft",
    "havale",
  ].some((keyword) =>
    normalized.includes(keyword),
  ) ||
  /(?:^|[^a-z])fast(?:[^a-z]|$)/.test(normalized);

  if (direction === "income") {
    if (normalized.includes("maas")) {
      return "Maaş";
    }

    if (normalized.includes("burs")) {
      return "Burs";
    }

    if (
      normalized.includes("iade") ||
      normalized.includes("refund")
    ) {
      return "İade";
    }

    if (isMoneyTransfer) {
      return "Gelen Para Transferi";
    }

    return "Diğer Gelir";
  }

  if (isMoneyTransfer) {
    return "Giden Para Transferi";
  }

  if (/(?:^|[-_\s])fat[0-9]/.test(normalized)) {
    return "Fatura";
  }

  const waterUtilityCodes = [
  "aski",
  "asat",
  "baski",
  "buski",
  "deski",
  "diski",
  "eski",
  "gaski",
  "hatsu",
  "iski",
  "izsu",
  "kaski",
  "isu",
  "koski",
  "maski",
  "marsu",
  "meski",
  "muski",
  "oski",
  "saski",
  "suski",
  "teski",
  "tiski",
  "vaski",
  "maraskaski",
  "manisasu",
];

const waterBillPhrases = [
  "su faturasi",
  "su tahsilati",
  "su bedeli",
  "su aboneligi",
  "su abonelik",
  "su ve kanalizasyon",
  "su kanalizasyon",
  "belediye su",
  "belediyesi su",
  "icme suyu",
];

const hasWaterUtilityCode = waterUtilityCodes.some((code) =>
  new RegExp(`(?:^|[^a-z])${code}(?:[^a-z]|$)`).test(
    normalized,
  ),
);

const hasWaterBillPhrase = waterBillPhrases.some((phrase) =>
  normalized.includes(phrase),
);

if (hasWaterUtilityCode || hasWaterBillPhrase) {
  return "Fatura";
}

  const patterns = [
    {
  category: "Kredi Kartı Ödemesi",
  keywords: [
    "kredi karti odeme tahsilati",
    "kredi karti odemesi",
    "kredi karti odeme",
    "k.karti odeme",
    "kk odeme",
    "kk tahsilat",
    "kredi karti borc odemesi",
  ],
},
{
  category: "Vergi",
  keywords: [
    "vergi",
    "vergi odemesi",
    "vergi tahsilati",
    "gelir idaresi",
    "gib.gov.tr",
    "motorlu tasitlar vergisi",
    "mtv odemesi",
  ],
},
    {
      category: "Yemek",
      keywords: [
        "yemeksepeti",
        "coffee",
        "kahve",
        "doner",
        "pilav",
        "pizza",
        "bowl",
        "trendyol yemek",
        "getir",
        "restoran",
        "restaurant",
        "cafe",
        "kahve",
        "burger",
        "popeyes",
        "mcdonalds",
        "pasta",
        "tatli",
        "cay",
      ],
    },
    {
      category: "Market",
      keywords: [
        "a101",
        "gida",
        "sarkuteri",
        "bufe",
        "bakkal",
        "manav",
        "gross",
        "bim",
        "migros",
        "sok market",
        "carrefour",
        "gida market",
        "file market",
        "macrocenter",
        "market",
      ],
    },
    {
      category: "Ulaşım",
      keywords: [
        "metro",
        "ulas",
        "ulasim",
        "otobus",
        "taksi",
        "uber",
        "kentkart",
        "ulasim",
        "obilet",
        "marti",
        "tcdd",
        "istanbulkart",
        "akbil",
      ],
    },
    {
      category: "Abonelik",
      keywords: [
        "spotify",
        "premium",
        "netflix",
        "youtube premium",
        "hbo max",
        "hbo",
        "exxen",
        "prime video",
        "apple.com/bill",
        "google play",
      ],
    },
    {
      category: "Sağlık",
      keywords: [
        "eczane",
        "hastane",
        "klinik",
        "medikal",
      ],
    },
    {
      category: "Fatura",
      keywords: [
        "elektrik",
        "dogalgaz",
        "su faturasi",
        "turkcell",
        "trkcll",
        "vodafone",
        "vodafo",
      
        "turk telekom",
        "kurum odemesi",
        "kurum tahsilati",
      ],
    },
    {
      category: "Eğitim",
      keywords: [
        "udemy",
        "osym",
        "olcme secme ve yer",
        "kurs",
        "kitap",
        "okul",
        "universite",
        "yurt odemesi",
        "yurt tahsilatlari",
      ],
    },
    {
      category: "Giyim",
      keywords: [
        "lc waikiki",
        "defacto",
        "koton",
        "zara",
        "hm.com",
        "bershka",
        "stradivarius",
        "trendyolmilla",
        "pullbear",
        "pull&bear",

      ],
    },
    {
      category: "Eğlence",
      keywords: [
        "sinema",
        "cinema",
        "tiyatro",
        "biletix",
        "paribu",
        "cinemaximum",
        "oyun",
      ],
    },
    {
      category: "Kira",
      keywords: ["kira"],
    },
    {
  category: "Alışveriş",
  keywords: [
    "gratis",
    "trendyol",
    "watsons",
    "rossmann",
    "sephora",
    "hepsiburada",
    "n11",
    "amazon",
    "boyner",
    "satis",
    "pos satis",
    "kartli satis",
    "vending",
  ],
},
  ];

  return (
    patterns.find((pattern) =>
      pattern.keywords.some((keyword) =>
        normalized.includes(keyword),
      ),
    )?.category ?? "Diğer"
  );
}
export function CsvPreview({
  accounts,
  categories,
}: CsvPreviewProps) {
  const [rows, setRows] = useState<PreviewRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [generalError, setGeneralError] = useState("");
  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [isSaving, setIsSaving] = useState(false);

const [saveResult, setSaveResult] = useState<{
  ok: boolean;
  message: string;
} | null>(null);
async function handleFile(
  event: ChangeEvent<HTMLInputElement>,
) {
  const file = event.target.files?.[0];

  setRows([]);
  setGeneralError("");
  setSaveResult(null);

  if (!file) {
    setFileName("");
    return;
  }

  const lowerFileName = file.name.toLocaleLowerCase("tr-TR");

const isCsv = lowerFileName.endsWith(".csv");

const isExcel =
  lowerFileName.endsWith(".xlsx") ||
  lowerFileName.endsWith(".xls");

const isPdf = lowerFileName.endsWith(".pdf");

if (!isCsv && !isExcel && !isPdf) {
  setGeneralError(
    "Lütfen PDF, CSV, XLS veya XLSX uzantılı bir ekstre seç.",
  );
  setFileName("");
  return;
}

setFileName(file.name);

let csvText = "";

try {
  if (isPdf) {
  try {
    csvText = await readKuveytTurkPdf(file);
  } catch {
    csvText = await readGarantiPdf(file);
  }
} else if (isExcel) {
    const fileBuffer = await file.arrayBuffer();
    const workbook = XLSX.read(fileBuffer);

    const firstSheetName = workbook.SheetNames[0];
    const firstSheet = firstSheetName
      ? workbook.Sheets[firstSheetName]
      : undefined;

    if (!firstSheet) {
      setGeneralError(
        "Excel dosyasında okunabilecek bir çalışma sayfası bulunamadı.",
      );
      return;
    }

    const excelRows = XLSX.utils.sheet_to_json<
  (string | number)[]
>(firstSheet, {
  header: 1,
  defval: "",
  raw: false,
});

const headerRowIndex = excelRows.findIndex((row) => {
  const columnNames = row.map((value) =>
    normalizeText(String(value)),
  );

  const hasDate = columnNames.some((name) =>
    ["tarih", "islem tarihi", "date"].includes(name),
  );

  const hasDescription = columnNames.some((name) =>
    [
      "aciklama",
      "islem aciklamasi",
      "description",
    ].includes(name),
  );

  const hasAmount = columnNames.some((name) =>
    ["tutar", "islem tutari", "amount"].includes(name),
  );

  return hasDate && hasDescription && hasAmount;
});

if (headerRowIndex === -1) {
  setGeneralError(
    "Excel dosyasında tarih, açıklama ve tutar başlıkları bulunamadı.",
  );
  return;
}

const transactionTable = excelRows.slice(headerRowIndex);

csvText = Papa.unparse(transactionTable);

  } else {
    const fileText = await file.text();
    const lines = fileText.split(/\r?\n/);

    const firstLine = lines[0]?.trim() ?? "";
    const secondLine = lines[1]?.trim() ?? "";

    const firstLineHasSeparator =
      firstLine.includes(";") || firstLine.includes(",");

    const secondLineHasSeparator =
      secondLine.includes(";") || secondLine.includes(",");

    const hasNumbersTableName =
      !firstLineHasSeparator && secondLineHasSeparator;

    csvText = hasNumbersTableName
      ? lines.slice(1).join("\n")
      : fileText;
  }
} catch (error) {
  setGeneralError(
    error instanceof Error
      ? error.message
      : "Ekstre dosyası okunamadı. Dosyanın bozuk olmadığını kontrol et.",
  );
  return;
}

Papa.parse<Record<string, string>>(csvText, {
      header: true,
      skipEmptyLines: "greedy",

      complete(results) {
        if (results.errors.length > 0 && results.data.length === 0) {
          setGeneralError(
            "Ekstre dosyası okunamadı. Dosya biçimini kontrol et.",
          );
          return;
        }

        const selectedAccountCurrency =
  accounts.find(
    (account) =>
      account.id === selectedAccountId,
  )?.currency ?? "TRY";

        const parsedRows = results.data.map((row, index) => {
          const rawDate = findValue(row, [
            "tarih",
            "islem tarihi",
            "date",
          ]);

          const description = findValue(row, [
            "aciklama",
            "islem aciklamasi",
            "description",
          ]);

          const rawAmount = findValue(row, [
            "tutar",
            "islem tutari",
            "amount",
          ]);
          const rawCurrency = findValue(row, [
  "para birimi",
  "doviz cinsi",
  "doviz turu",
  "doviz",
  "currency",
]);

          const rawDirection = findValue(row, [
            "tur",
            "islem turu",
            "borc/alacak",
            "direction",
          ]);

          const date = parseDate(rawDate);
          const originalAmount = parseAmount(rawAmount);
          const currency = detectCurrency(
  rawCurrency,
  rawAmount,
  selectedAccountCurrency,
);

          const direction = determineDirection(
            rawDirection,
            originalAmount,
          );
          const importedCategory = findValue(row, [
  "kategori",
  "category",
]);

const category =
  importedCategory ||
  predictCategory(description, direction);

          const amount = Math.abs(originalAmount);

          const errors: string[] = [];

          if (!date) {
            errors.push("Tarih geçersiz");
          }

          if (!description) {
            errors.push("Açıklama eksik");
          }

          if (!Number.isFinite(amount) || amount <= 0) {
            errors.push("Tutar geçersiz");
          }

          return {
            rowNumber: index + 2,
            date,
            description,
            amount,
currency,
direction,
            category,
            error:
              errors.length > 0 ? errors.join(", ") : undefined,
          };
        });

        setRows(
  parsedRows.filter(
    (row) => Boolean(row.date || row.description),
  ),
);
      },

      error() {
        setGeneralError("Ekstre dosyası okunurken bir hata oluştu.");
      },
    });
  }
  async function handleSave() {
  setSaveResult(null);

  if (!selectedAccountId) {
    setSaveResult({
      ok: false,
      message: "Önce kaydedilecek hesabı seçmelisin.",
    });
    return;
  }

  const validRows = rows
    .filter((row) => !row.error)
    .map((row) => ({
      date: row.date,
      description: row.description,
      amount: row.amount,
currency: row.currency,
direction: row.direction,
category: row.category,
    }));

  if (validRows.length === 0) {
    setSaveResult({
      ok: false,
      message: "Kaydedilecek geçerli satır bulunamadı.",
    });
    return;
  }

  setIsSaving(true);

  try {
    const result = await saveCsvTransactions(
      selectedAccountId,
      validRows,
    );

    setSaveResult({
      ok: result.ok,
      message: result.message,
    });
  } catch {
    setSaveResult({
      ok: false,
      message: "Ekstre işlemleri kaydedilirken beklenmeyen bir hata oluştu.",
    });
  } finally {
    setIsSaving(false);
  }
}

  const validRowCount = rows.filter((row) => !row.error).length;
  const invalidRowCount = rows.filter((row) => row.error).length;

  return (
    <div className="w-full space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Ekstre yükle</h1>
<p className="mt-2 text-muted-foreground">
  Banka ekstrelerini PDF, Excel veya CSV dosyasından okuyup ön izleyebilirsin.
</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Dosya seç</CardTitle>
          <CardDescription>
            PDF, Excel veya CSV formatındaki banka ekstreni seç.
          </CardDescription>
        </CardHeader>

         <CardContent className="space-y-4">
  <div className="space-y-2">
    <Label htmlFor="csv-account">Kaydedilecek hesap</Label>

    <select
      id="csv-account"
      value={selectedAccountId}
      onChange={(event) =>
        setSelectedAccountId(event.target.value)
      }
      className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
    >
      <option value="">Hesap seç</option>

      {accounts.map((account) => (
        <option key={account.id} value={account.id}>
          {account.name}
        </option>
      ))}
    </select>

    {accounts.length === 0 && (
      <p className="text-sm text-red-600">
       Ekstre yüklemek için önce bir hesap oluşturmalısın.
      </p>
    )}
  </div>

  <div className="space-y-2">
    <Label htmlFor="csv-file">Ekstre dosyası</Label>
    <Input
      id="csv-file"
      type="file"
      accept=".pdf,.csv,.xls,.xlsx,application/pdf,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      onChange={handleFile}
    />

    <p className="text-xs text-muted-foreground">
  Desteklenen dosya türleri: PDF, CSV ve Excel
  (.xls, .xlsx). PDF desteği, uyumlu banka ekstreleri
  için geçerlidir.
</p>
  </div>
  
          {fileName && (
            <p className="text-sm text-muted-foreground">
              Seçilen dosya: {fileName}
            </p>
          )}

          {generalError && (
            <p className="rounded-md border border-red-300 bg-red-50 p-4 text-sm text-red-700">
              {generalError}
            </p>
          )}
        </CardContent>
      </Card>

      {rows.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Dosya önizlemesi</CardTitle>
            <CardDescription>
              {validRowCount} geçerli, {invalidRowCount} hatalı satır bulundu.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <div className="overflow-x-auto">
                            <table className="w-full min-w-[750px] text-left text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="p-3">Satır</th>
                    <th className="p-3">Tarih</th>
                    <th className="p-3">Açıklama</th>
                    <th className="p-3">Tür</th>
                    <th className="p-3">Kategori</th>
                    <th className="p-3">Para birimi</th>
                    <th className="p-3 text-right">Tutar</th>
                    <th className="p-3">Durum</th>
                  </tr>
                </thead>

                <tbody>
                  {rows.map((row) => (
                    <tr key={row.rowNumber} className="border-b">
                      <td className="p-3">{row.rowNumber}</td>

                      <td className="p-3">
                        {row.date || "Okunamadı"}
                      </td>

                      <td className="p-3">
                        {row.description || "Okunamadı"}
                      </td>

                      <td className="p-3">
                        {row.direction === "income"
                          ? "Gelir"
                          : "Gider"}
                      </td>

                      <td className="p-3">
  <select
    value={row.category}
    disabled={Boolean(row.error)}
    onChange={(event) => {
      const selectedCategory = event.target.value;

      setRows((currentRows) =>
        currentRows.map((currentRow) =>
          currentRow.rowNumber === row.rowNumber
            ? {
                ...currentRow,
                category: selectedCategory,
              }
            : currentRow,
        ),
      );
    }}
    className="h-9 min-w-44 rounded-md border border-input bg-background px-2 text-sm disabled:opacity-50"
  >
    {!categories.some(
      (category) =>
        category.direction === row.direction &&
        category.name === row.category,
    ) && (
      <option value={row.category}>
        {row.category}
      </option>
    )}

    {categories
      .filter(
        (category) =>
          category.direction === row.direction,
      )
      .map((category) => (
        <option
          key={category.id}
          value={category.name}
        >
          {category.icon
            ? `${category.icon} ${category.name}`
            : category.name}
        </option>
      ))}
  </select>
</td>
<td className="p-3">
  <select
    value={row.currency}
    disabled={Boolean(row.error)}
    onChange={(event) => {
      const selectedCurrency =
        event.target.value;

      setRows((currentRows) =>
        currentRows.map((currentRow) =>
          currentRow.rowNumber ===
          row.rowNumber
            ? {
                ...currentRow,
                currency: selectedCurrency,
              }
            : currentRow,
        ),
      );
    }}
    className="h-9 min-w-24 rounded-md border border-input bg-background px-2 text-sm disabled:opacity-50"
  >
    <option value="TRY">TRY</option>
    <option value="USD">USD</option>
    <option value="EUR">EUR</option>
    <option value="GBP">GBP</option>
    <option value="CHF">CHF</option>
    <option value="JPY">JPY</option>
    <option value="CAD">CAD</option>
    <option value="AUD">AUD</option>
    <option value="SAR">SAR</option>
    <option value="AED">AED</option>
  </select>
</td>

                      <td className="p-3">
  <div className="flex min-w-36 items-center gap-2">
    <Input
      type="number"
      min="0.01"
      step="0.01"
      value={
        Number.isFinite(row.amount)
          ? row.amount
          : ""
      }
      disabled={Boolean(row.error)}
      onChange={(event) => {
        const newAmount = Number(event.target.value);

        setRows((currentRows) =>
          currentRows.map((currentRow) =>
            currentRow.rowNumber === row.rowNumber
              ? {
                  ...currentRow,
                  amount: newAmount,
                }
              : currentRow,
          ),
        );
      }}
      className="w-28 text-right"
      aria-label={`${row.rowNumber}. satırın tutarı`}
    />

    <span className="text-xs font-medium text-muted-foreground">
      {row.currency}
    </span>
  </div>
</td>

                      <td className="p-3">
                        {row.error ? (
                          <span className="text-red-600">
                            {row.error}
                          </span>
                        ) : (
                          <span className="text-green-600">
                            Hazır
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
                        <div className="mt-6 space-y-4">
              <Button
                type="button"
                onClick={handleSave}
                disabled={
                  isSaving ||
                  !selectedAccountId ||
                  validRowCount === 0
                }
              >
                {isSaving
                  ? "İşlemler kaydediliyor..."
                  : "Geçerli işlemleri kaydet"}
              </Button>

              {saveResult && (
                <div
                  className={
                    saveResult.ok
                      ? "rounded-md border border-green-300 bg-green-50 p-4 text-sm text-green-700"
                      : "rounded-md border border-red-300 bg-red-50 p-4 text-sm text-red-700"
                  }
                >
                  <p>{saveResult.message}</p>

                  {saveResult.ok && (
                    <a
                      href="/protected/transactions"
                      className="mt-2 inline-block font-medium underline"
                    >
                      İşlemler sayfasına git
                    </a>
                  )}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}