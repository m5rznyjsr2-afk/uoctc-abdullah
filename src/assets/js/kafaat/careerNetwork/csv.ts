/*
 * Reading the Google Sheet's CSV export: RFC 4180 rows, digits typed in Arabic, and cells that
 * hold several values.
 */

/** The rows of a CSV text, each a list of cells. Quoted cells may hold commas, quotes and line breaks. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  // A byte order mark is not part of the first header.
  const source = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (quoted) {
      if (ch === '"') {
        if (source[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') {
      quoted = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && source[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

/** Arabic-Indic and Persian digits as Latin ones: «٢١٣٣» gives «2133». */
export function latinDigits(value: string): string {
  return value
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

/** The values of a cell that may hold several: separated by «،», «,», «؛», «;», «|» or a line break. */
export function splitValues(cell: string | undefined): string[] {
  return (cell ?? '')
    .split(/[،,؛;|\n\r]+/)
    .map((v) => v.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

/** A whole number written in the cell, in Latin or Arabic digits; undefined for anything else. */
export function cellNumber(cell: string | undefined): number | undefined {
  const text = latinDigits((cell ?? '').trim()).replace(/[٬,\s]/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(text)) return undefined;
  return Number(text);
}
