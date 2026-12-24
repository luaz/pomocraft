// Quotes as a CSV file, to edit them in a spreadsheet: one per row, with the columns "quote" and "author".

import { MAX_AUTHOR, MAX_LENGTH, type Quote } from './quotes';

const cell = (text: string) => (/[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text);

/** Starts with a byte order mark, without which Excel garbles Chinese and curly quotation marks. */
export const quotesToCsv = (quotes: Quote[]) =>
  '\uFEFF' +
  [{ text: 'quote', author: 'author' }, ...quotes]
    .map(({ text, author = '' }) => `${cell(text)},${cell(author)}\r\n`)
    .join('');

/** Spreadsheets save UTF-8, or UTF-16 as "Unicode text", or the old Windows encoding. */
function decode(bytes: Uint8Array): string {
  const utf16 = bytes[0] === 0xff && bytes[1] === 0xfe;
  try {
    return new TextDecoder(utf16 ? 'utf-16le' : 'utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

function readRows(csv: string): string[][] {
  // Some countries' spreadsheets separate with semicolons, and Unicode text has tabs.
  const firstLine = csv.replace(/"[^"]*"/g, '').split(/[\r\n]/, 1)[0];
  const separator = [',', ';', '\t'].find((s) => firstLine.includes(s)) ?? ',';
  const rows: string[][] = [[]];
  let text = '';
  let quoted = false;
  for (let i = 0; i < csv.length; i++) {
    const c = csv[i];
    if (quoted) {
      if (c !== '"') text += c;
      else if (csv[i + 1] === '"') text += csv[++i];
      else quoted = false;
    } else if (c === '"' && !text) quoted = true;
    else if (c === separator || c === '\n') {
      rows[rows.length - 1].push(text);
      text = '';
      if (c === '\n') rows.push([]);
    } else if (c !== '\r') text += c;
  }
  rows[rows.length - 1].push(text);
  return rows;
}

/** Each quote once. Throws an Error with a message for the person when there are none in the file. */
export function quotesFromCsv(bytes: Uint8Array): Quote[] {
  const csv = decode(bytes);
  // An Excel file or a picture, for example.
  if (csv.includes('\0')) throw new Error('That file is not a CSV file.');
  const rows = readRows(csv);
  const titles = rows[0].map((title) => title.trim().toLowerCase());
  const textColumn = titles.findIndex((title) => ['quote', 'quotes', 'text'].includes(title));
  const authorColumn = titles.indexOf('author');
  const hasTitles = textColumn >= 0;
  const quotes = new Map<string, Quote>();
  for (const row of hasTitles ? rows.slice(1) : rows) {
    const read = (column: number, max: number) =>
      (row[column] ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
    const text = read(hasTitles ? textColumn : 0, MAX_LENGTH);
    const author = read(hasTitles ? authorColumn : 1, MAX_AUTHOR);
    if (text && !quotes.has(text)) quotes.set(text, author ? { text, author } : { text });
  }
  if (!quotes.size) throw new Error('There are no quotes in that file.');
  return [...quotes.values()];
}
