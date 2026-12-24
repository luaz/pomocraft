import { expect, test } from 'vitest';
import {
  addQuotes,
  formatQuotes,
  isLong,
  missingOriginals,
  needsSystemFont,
  nextQuote,
  parseQuotes,
  QUOTES,
} from '../src/quotes';

const list = (...texts: string[]) => texts.map((text) => ({ text }));

test('every quote is shown before one returns, and never the same twice in a row', () => {
  let turn: ReturnType<typeof nextQuote> = { shown: [] };
  const seen = Array.from({ length: 7 }, () => {
    turn = nextQuote(list('a', 'b', 'c'), turn);
    return turn.current!.text;
  });
  expect(seen.join('')).toBe('abcabca');
  expect(nextQuote(list('b', 'a'), { shown: ['a', 'b'] }).current!.text).toBe('a');
  expect(nextQuote(list('a'), { shown: ['a'] }).current!.text).toBe('a');
});

test('a new quote is next, and an empty one or an empty list shows nothing', () => {
  const turn = nextQuote(list('a', 'b', 'c'), { shown: [] });
  expect(nextQuote(list('new', 'a', 'b', 'c'), turn).current!.text).toBe('new');
  expect(nextQuote(list(' ', 'b'), turn).current!.text).toBe('b');
  expect(nextQuote([], turn)).toEqual({ shown: [] });
});

test('reads quotes and authors from pasted lines', () => {
  expect(
    parseQuotes(
      '“Well begun is half done.” — Aristotle\r\n\n  Slow is smooth \nLess is more - Ludwig Mies van der Rohe\n' +
        'Don’t wait — the time will never be right.\n千里之行，始于足下 —— 老子\nA well-known rule',
    ),
  ).toEqual([
    { text: 'Well begun is half done.', author: 'Aristotle' },
    { text: 'Slow is smooth' },
    { text: 'Less is more', author: 'Ludwig Mies van der Rohe' },
    { text: 'Don’t wait — the time will never be right.' },
    { text: '千里之行，始于足下', author: '老子' },
    { text: 'A well-known rule' },
  ]);
});

test('knows the missing originals, and what our Chinese font can show', () => {
  expect(missingOriginals(QUOTES.slice(2))).toEqual(QUOTES.slice(0, 2));
  expect(QUOTES.some(needsSystemFont)).toBe(false);
  expect(needsSystemFont({ text: '千里之行' })).toBe(true);
  expect(needsSystemFont({ text: 'Slow is smooth' })).toBe(false);
  expect(QUOTES.some(isLong)).toBe(false);
});

test('takes any dash, and an author on a line of its own', () => {
  for (const dash of [' — ', ' – ', ' - ', ' -- ', '—', ' ― ', ' ~ ', '——', ' −'])
    expect(parseQuotes(`Well begun is half done.${dash}Aristotle`)).toEqual([
      { text: 'Well begun is half done.', author: 'Aristotle' },
    ]);
  expect(
    parseQuotes(
      'Don’t wait.\n— Napoleon Hill\n\nGo far – Martin Luther King Jr.\nTurn up. — Lao Tzu, Tao Te Ching\n' +
        '“Stay — Always” — al-Ghazali\n“Yes” is not “No”\n学而时习之 —— 《论语》\nOnly a well-known rule - really',
    ),
  ).toEqual([
    { text: 'Don’t wait.', author: 'Napoleon Hill' },
    { text: 'Go far', author: 'Martin Luther King Jr.' },
    { text: 'Turn up.', author: 'Lao Tzu, Tao Te Ching' },
    { text: 'Stay — Always', author: 'al-Ghazali' },
    { text: '“Yes” is not “No”' },
    { text: '学而时习之', author: '《论语》' },
    { text: 'Only a well-known rule - really' },
  ]);
});

test('an exported list comes back as it was', () => {
  const quotes = [
    ...QUOTES,
    { text: 'Wait — Act Now' },
    { text: 'Wait — Act Now', author: 'someone I know, at work.' },
    { text: '— Dashes first' },
    { text: 'He said “go — Bob”', author: 'Ann' },
    { text: '“All of it”' },
  ];
  expect(parseQuotes(formatQuotes(quotes))).toEqual(quotes);
  expect(formatQuotes(quotes.slice(0, 2))).toBe(
    'Procrastination is the thief of time. — Edward Young\nFocus is a skill. Train it like a muscle.\n',
  );
});

test('adds only new quotes, and changes the author of the others', () => {
  const now = [{ text: 'a', author: 'Ann' }, { text: 'b' }];
  const typed = [{ text: 'c' }, { text: 'a' }, { text: 'b', author: 'Bob' }, { text: 'c' }];
  expect(addQuotes(now, typed)).toEqual({
    list: [{ text: 'c' }, { text: 'a', author: 'Ann' }, { text: 'b', author: 'Bob' }],
    added: 1,
    updated: 1,
  });
});
