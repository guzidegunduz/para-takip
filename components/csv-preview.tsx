"use client";

import Papa from "papaparse";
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
  direction: "income" | "expense";
  category: string;
  error?: string;
};
type AccountOption = {
  id: string;
  name: string;
  currency: string;
};

type CsvPreviewProps = {
  accounts: AccountOption[];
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

  if (cleaned.includes(",")) {
    cleaned = cleaned.replace(/\./g, "").replace(",", ".");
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
export function CsvPreview({ accounts }: CsvPreviewProps) {
  const [rows, setRows] = useState<PreviewRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [generalError, setGeneralError] = useState("");
  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [isSaving, setIsSaving] = useState(false);

const [saveResult, setSaveResult] = useState<{
  ok: boolean;
  message: string;
} | null>(null);

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
  const file = event.target.files?.[0];

  setRows([]);
  setGeneralError("");
  setSaveResult(null);

    if (!file) {
      setFileName("");
      return;
    }

    if (!file.name.toLocaleLowerCase("tr-TR").endsWith(".csv")) {
      setGeneralError("Lütfen CSV uzantılı bir dosya seç.");
      setFileName("");
      return;
    }

    setFileName(file.name);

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

const csvText = hasNumbersTableName
  ? lines.slice(1).join("\n")
  : fileText;

Papa.parse<Record<string, string>>(csvText, {
      header: true,
      skipEmptyLines: "greedy",

      complete(results) {
        if (results.errors.length > 0 && results.data.length === 0) {
          setGeneralError(
            "CSV dosyası okunamadı. Dosya biçimini kontrol et.",
          );
          return;
        }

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

          const rawDirection = findValue(row, [
            "tur",
            "islem turu",
            "borc/alacak",
            "direction",
          ]);

          const category =
            findValue(row, ["kategori", "category"]) || "Diğer";

          const date = parseDate(rawDate);
          const originalAmount = parseAmount(rawAmount);

          const direction = determineDirection(
            rawDirection,
            originalAmount,
          );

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
            direction,
            category,
            error:
              errors.length > 0 ? errors.join(", ") : undefined,
          };
        });

        setRows(parsedRows);
      },

      error() {
        setGeneralError("CSV dosyası okunurken bir hata oluştu.");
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
      message: "CSV işlemleri kaydedilirken beklenmeyen bir hata oluştu.",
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
        <h1 className="text-3xl font-bold">CSV yükle</h1>
        <p className="mt-2 text-muted-foreground">
          Banka hareketlerini CSV dosyasından okuyup ön izleyebilirsin.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Dosya seç</CardTitle>
          <CardDescription>
            CSV dosyasında tarih, açıklama ve tutar sütunları bulunmalıdır.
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
        CSV aktarımı için önce bir hesap oluşturmalısın.
      </p>
    )}
  </div>

  <div className="space-y-2">
    <Label htmlFor="csv-file">CSV dosyası</Label>
    <Input
      id="csv-file"
      type="file"
      accept=".csv,text/csv"
      onChange={handleFile}
    />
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

                      <td className="p-3">{row.category}</td>

                      <td className="p-3 text-right">
                        {Number.isFinite(row.amount)
                          ? new Intl.NumberFormat("tr-TR", {
                              style: "currency",
                              currency: "TRY",
                            }).format(row.amount)
                          : "Okunamadı"}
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