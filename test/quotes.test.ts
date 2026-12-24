import { expect, test } from 'vitest';
import { COLLECTION } from '../src/collection';
import {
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

test('with the collection, quotes are random, and take turns with the own ones', () => {
  const collection = list('x', 'y', 'z');
  let turn: ReturnType<typeof nextQuote> = { shown: [] };
  const show = (quotes: { text: string }[], count: number) =>
    Array.from({ length: count }, () => {
      turn = nextQuote(quotes, turn, collection, () => 0.99);
      return turn.current!.text;
    });
  expect(show(list('a', 'b'), 7).join('')).toBe('azbyaxb');
  // All of the collection was shown, so it starts over.
  expect(show(list('a', 'b'), 1)).toEqual(['z']);
  // The originals are not the person's own, so they are among the random ones.
  const rest = show(QUOTES, 23);
  expect(new Set(rest).size).toBe(23);
  expect(show([], 6).filter((text) => 'xyz'.includes(text))).toHaveLength(6);
});

test('the collection has no doubles, and nothing too long', () => {
  const texts = [...QUOTES, ...COLLECTION].map((q) => q.text);
  expect(new Set(texts).size).toBe(texts.length);
  expect(COLLECTION.filter((q) => q.text.length > 110)).toEqual([]);
  expect(COLLECTION.some(needsSystemFont)).toBe(false);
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
  expect(needsSystemFont({ text: '龟虽寿' })).toBe(true);
  expect(needsSystemFont({ text: 'Slow is smooth' })).toBe(false);
  expect(QUOTES.some(isLong)).toBe(false);
});
