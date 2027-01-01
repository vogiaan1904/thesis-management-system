/**
 * Format one value as a quoted CSV cell.
 * Spreadsheets run cells that start with these characters as formulas, so they
 * are prefixed with an apostrophe to keep them as text.
 */
export function toCsvCell(value: string | null | undefined): string {
  const text = value ?? '';
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}
