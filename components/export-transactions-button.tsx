"use client";

import { Button } from "@/components/ui/button";

type ExportRow = {
  date: string;
  direction: string;
  description: string;
  category: string;
  account: string;
  amount: number;
  currency: string;
};

type ExportTransactionsButtonProps = {
  rows: ExportRow[];
};

function escapeCsvValue(value: string | number) {
  const text = String(value ?? "");

  return `"${text.replaceAll('"', '""')}"`;
}

export function ExportTransactionsButton({
  rows,
}: ExportTransactionsButtonProps) {
  function exportTransactions() {
    const headers = [
      "Tarih",
      "İşlem Türü",
      "Açıklama",
      "Kategori",
      "Hesap",
      "Tutar",
      "Para Birimi",
    ];

    const csvRows = rows.map((row) => [
      row.date,
      row.direction === "income" ? "Gelir" : "Gider",
      row.description,
      row.category,
      row.account,
      row.amount.toFixed(2).replace(".", ","),
      row.currency,
    ]);

    const csvContent = [headers, ...csvRows]
      .map((row) => row.map(escapeCsvValue).join(";"))
      .join("\n");

    const fileContent = `\uFEFF${csvContent}`;
    const blob = new Blob([fileContent], {
      type: "text/csv;charset=utf-8",
    });

    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = downloadUrl;
    link.download = `para-takip-islemleri-${
      new Date().toISOString().slice(0, 10)
    }.csv`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(downloadUrl);
  }

  return (
    <Button
      type="button"
      variant="outline"
      onClick={exportTransactions}
      disabled={rows.length === 0}
    >
      CSV olarak indir
    </Button>
  );
}