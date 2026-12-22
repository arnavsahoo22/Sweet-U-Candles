// CSV export helpers (RFC 4180 quoting).
//
// Text cells that begin with = + - @ (or a tab / carriage return) are prefixed with an
// apostrophe so spreadsheet programs show them as text instead of running them as formulas
// ("CSV injection"). Numbers are written unquoted so they stay numeric.

export type CsvCell = string | number | boolean | null | undefined;

export function csvEscape(value: CsvCell): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  let text = value;
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(headers: string[], rows: CsvCell[][]): string {
  const lines = [headers, ...rows].map((row) => row.map(csvEscape).join(","));
  // Leading BOM so Excel opens UTF-8 correctly.
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
