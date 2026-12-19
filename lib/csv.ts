import Papa from "papaparse";

export interface CsvRow {
  [key: string]: string;
}

export function parseCsv(text: string): CsvRow[] {
  const result = Papa.parse<CsvRow>(text.trim(), {
    header: true,
    skipEmptyLines: true,
    transformHeader: (header) => header.trim().toLowerCase().replace(/\s+/g, ""),
  });
  // Ragged rows (too few / too many fields) are handled per-row by the caller,
  // so they must not abort the whole import. Only structural errors are fatal.
  const fatal = result.errors.find(
    (error) => error.code !== "TooFewFields" && error.code !== "TooManyFields",
  );
  if (fatal) {
    throw new Error(`Invalid CSV: ${fatal.message}`);
  }
  return result.data.map((row) =>
    Object.fromEntries(
      Object.entries(row).map(([key, value]) => [key, (value ?? "").trim()]),
    ),
  );
}

export function toCsv(rows: Array<Record<string, unknown>>): string {
  return Papa.unparse(rows);
}
