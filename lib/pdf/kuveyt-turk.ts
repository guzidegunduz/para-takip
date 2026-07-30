import Papa from "papaparse";

type PositionedPdfText = {
  text: string;
  x: number;
  y: number;
};

type PdfLine = {
  y: number;
  items: PositionedPdfText[];
};

function normalizePdfText(value: string) {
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

export async function readKuveytTurkPdf(file: File) {
  const pdfjs = await import(
  "pdfjs-dist/legacy/build/pdf.mjs"
);

  pdfjs.GlobalWorkerOptions.workerSrc =
    "/pdf.worker.min.mjs";

  const fileBuffer = await file.arrayBuffer();

  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(fileBuffer),
  });

  const pdf = await loadingTask.promise;

  const tableRows: string[][] = [
    ["Tarih", "Açıklama", "Tutar"],
  ];

  const documentText: string[] = [];

  const datePattern = /^\d{2}\.\d{2}\.\d{4}$/;

  const moneyPattern =
    /^-?\d{1,3}(?:\.\d{3})*,\d{2}$/;

  for (
    let pageNumber = 1;
    pageNumber <= pdf.numPages;
    pageNumber += 1
  ) {
    const page = await pdf.getPage(pageNumber);
    const pageItems: PositionedPdfText[] = [];

const textReader =
  page.streamTextContent().getReader();

while (true) {
  const { value, done } = await textReader.read();

  if (done) {
    break;
  }

  for (const item of value.items) {
    if (!("str" in item) || !item.str.trim()) {
      continue;
    }

    const text = item.str.trim();

    documentText.push(text);

    pageItems.push({
      text,
      x: item.transform[4],
      y: item.transform[5],
    });
  }
}
    const lines: PdfLine[] = [];

    const sortedPageItems = [...pageItems].sort(
      (first, second) =>
        second.y - first.y || first.x - second.x,
    );

    for (const item of sortedPageItems) {
      let line = lines.find(
        (candidate) =>
          Math.abs(candidate.y - item.y) <= 2,
      );

      if (!line) {
        line = {
          y: item.y,
          items: [],
        };

        lines.push(line);
      }

      line.items.push(item);
    }

    for (const line of lines) {
      const sortedItems = [...line.items].sort(
        (first, second) => first.x - second.x,
      );

      const dateItem = sortedItems.find((item) =>
        datePattern.test(item.text),
      );

      if (!dateItem) {
        continue;
      }

      const moneyItems = sortedItems.filter(
        (item) =>
          item.x > 450 &&
          moneyPattern.test(item.text),
      );

      if (moneyItems.length < 2) {
        continue;
      }

      const transactionAmount =
        moneyItems[moneyItems.length - 2];

      const description = sortedItems
        .filter(
          (item) =>
            item.x >= 120 &&
            item.x < transactionAmount.x,
        )
        .map((item) => item.text)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();

      if (!description) {
        continue;
      }

      tableRows.push([
        dateItem.text,
        description,
        transactionAmount.text,
      ]);
    }
  }

  const normalizedDocumentText = normalizePdfText(
    documentText.join(" "),
  );

  const isKuveytTurkStatement =
    normalizedDocumentText.includes("kuveyt") &&
    normalizedDocumentText.includes("turk") &&
    normalizedDocumentText.includes("hesap ozeti");

  await loadingTask.destroy();

  if (!isKuveytTurkStatement) {
    throw new Error(
      "PDF, Kuveyt Türk hesap ekstresi olarak tanınamadı.",
    );
  }

  if (tableRows.length === 1) {
    throw new Error(
      "PDF içerisinde okunabilecek işlem bulunamadı.",
    );
  }

  return Papa.unparse(tableRows);
}