import { expect, test } from 'vitest';
import { QUOTES } from '../src/quotes';
import { quotesFromCsv, quotesToCsv } from '../src/quotes-csv';

const read = (csv: string) => quotesFromCsv(new TextEncoder().encode(csv));

test('quotes come back from their own CSV as they were', () => {
  const quotes = [
    ...QUOTES,
    { text: 'She said "yes", then left' },
    { text: '上善若水', author: '老子' },
  ];
  expect(read(quotesToCsv(quotes))).toEqual(quotes);
});

test('reads what spreadsheets and people write', () => {
  const expected = [{ text: 'One, two', author: 'Ada' }, { text: 'Three' }];
  expect(read('"One, two",Ada\nThree')).toEqual(expected);
  expect(read('id;Author;Quote\r\n1;Ada;One, two\r\n2;;Three\r\n;;\r\n')).toEqual(expected);
  // Line breaks inside a quote, spaces and doubles.
  expect(read('quote,author\n"One,\r\n two", Ada \n\nThree,\nThree,Someone\n')).toEqual(expected);
  // Excel's "Unicode text", and its old CSV.
  const utf16 = new Uint8Array(
    new Uint16Array([...'\uFEFFquote\tauthor\n水\t老子'].map((c) => c.charCodeAt(0))).buffer,
  );
  expect(quotesFromCsv(utf16)).toEqual([{ text: '水', author: '老子' }]);
  expect(quotesFromCsv(Uint8Array.from([0x44, 0x6f, 0x6e, 0x92, 0x74]))).toEqual([
    { text: 'Don’t' },
  ]);
});

test('says when there is nothing to read', () => {
  expect(() => read('')).toThrow('no quotes');
  expect(() => read('quote,author\n,Ada\n')).toThrow('no quotes');
  expect(() => read('PK\0\0')).toThrow('not a CSV');
});
