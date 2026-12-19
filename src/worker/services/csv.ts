function sanitizeCsvCell(raw: string | number | null | undefined): string {
  const value = raw === null || raw === undefined ? '' : String(raw);
  // Prevent CSV spreadsheet formula injection
  const formulaSafe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  const escaped = formulaSafe.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildCsvDocument(headers: string[], rows: Array<Array<string | number | null | undefined>>): string {
  const headerLine = headers.map((h) => sanitizeCsvCell(h)).join(',');
  const dataLines = rows.map((row) => row.map((cell) => sanitizeCsvCell(cell)).join(','));
  // UTF-8 BOM ensures Traditional Chinese opens cleanly in Excel
  return '\uFEFF' + [headerLine, ...dataLines].join('\r\n');
}
