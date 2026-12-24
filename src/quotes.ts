// The quotes and how one is chosen, without storage. People's own list is in settings.ts.

import { COLLECTION } from './collection';

export interface Quote {
  text: string;
  author?: string;
}

/** The quotes that everyone starts with. Those without an author are from the pictures. */
export const QUOTES: Quote[] = [
  { text: 'Procrastination is the thief of time.', author: 'Edward Young' },
  { text: 'Focus is a skill. Train it like a muscle.' },
  { text: 'The only way to do great work is to love what you do.', author: 'Steve Jobs' },
  { text: '拖延是温柔的自毁' },
  {
    text: 'Success is the sum of small efforts repeated day in and day out.',
    author: 'Robert Collier',
  },
  { text: 'Scrolling won’t build the life you want.' },
  {
    text: 'The successful warrior is the average man, with laser-like focus.',
    author: 'Bruce Lee',
  },
  { text: 'Your brain wants dopamine. Give it progress instead.' },
  {
    text: 'You will never find time for anything. If you want time you must make it.',
    author: 'Charles Buxton',
  },
  { text: '一分心，就离目标远了一步' },
  { text: 'The best way to predict the future is to create it.', author: 'Peter Drucker' },
  { text: 'This moment is sacred. Honor it with focus.' },
  { text: 'Your future is created by what you do today, not tomorrow.', author: 'Robert Kiyosaki' },
  { text: 'Distraction: the saboteur disguised as harmless amusement.' },
  { text: 'Don’t wait. The time will never be just right.', author: 'Napoleon Hill' },
  { text: '道無常形，心無畏則行無礙' },
  {
    text: 'The key is not to prioritize what’s on your schedule, but to schedule your priorities.',
    author: 'Stephen Covey',
  },
  { text: 'Protect your focus like it’s your future, because it is.' },
  { text: 'The future depends on what you do today.', author: 'Mahatma Gandhi' },
  { text: 'Keep the progress flowing.' },
];

export const MAX_LENGTH = 300;

const isQuote = (q: unknown): q is Quote =>
  !!q &&
  typeof q === 'object' &&
  typeof (q as Quote).text === 'string' &&
  ['string', 'undefined'].includes(typeof (q as Quote).author);

export const isQuoteList = (list: unknown): list is Quote[] =>
  Array.isArray(list) && list.every(isQuote);

export interface QuoteTurn {
  /** The quote of this focus. A copy, so that it stays when the list is edited meanwhile. */
  current?: Quote;
  /** The texts that were shown since the last time that all had their turn. */
  shown: string[];
}

/** Those that were not shown yet. After the last one it starts over, but not with the one just shown. */
function unseen(quotes: Quote[], shown: string[]): { left: Quote[]; shown: string[] } {
  const left = quotes.filter((q) => !shown.includes(q.text));
  if (left.length) return { left, shown };
  const last = shown[shown.length - 1];
  const others = quotes.filter((q) => q.text !== last);
  return {
    left: others.length ? others : quotes,
    shown: shown.filter((text) => !quotes.some((q) => q.text === text)),
  };
}

/**
 * Without the collection, the first quote in the list that was not shown yet. With it, what the person added takes turns
 * with a random one from the collection, which the originals are then part of.
 */
export function nextQuote(
  list: Quote[],
  turn: QuoteTurn,
  collection: Quote[] = [],
  random = Math.random,
): QuoteTurn {
  const quotes = list.filter((q) => q.text.trim());
  const isOriginal = (q: Quote) => QUOTES.some((original) => original.text === q.text);
  const own = collection.length ? quotes.filter((q) => !isOriginal(q)) : quotes;
  const others = collection.length ? [...quotes.filter(isOriginal), ...collection] : [];
  const wasOwn = own.some((q) => q.text === turn.current?.text);
  const useOwn = own.length > 0 && (!wasOwn || !others.length);
  const { left, shown } = unseen(useOwn ? own : others, turn.shown);
  if (!left.length) return { shown: [] };
  const current = left[useOwn ? 0 : Math.floor(random() * left.length)];
  return { current, shown: [...shown, current.text] };
}

/** One quote per line, as typed or pasted. "Text — Author" is taken apart when it ends like a name. */
export function parseQuotes(input: string): Quote[] {
  return input
    .split(/[\r\n]+/)
    .map((line) => {
      const [, text, author] =
        /^(.*[^\s—–―-])\s*(?:[—–―]+|\s--?)\s*(\p{Lu}[^\s,;:!?]*(?: [^\s,;:!?]+){0,4}|\p{Script=Han}{2,6})$/u.exec(
          line.trim(),
        ) ?? [];
      const quote = author && !author.endsWith('.') ? { text, author } : { text: line.trim() };
      return {
        ...quote,
        text: quote.text.replace(/^["“「](.*)["”」]$/, '$1').slice(0, MAX_LENGTH),
      };
    })
    .filter((q) => q.text);
}

/** The originals that are not in the list any more. */
export const missingOriginals = (list: Quote[]) =>
  QUOTES.filter((original) => !list.some((q) => q.text === original.text));

const HAN = /\p{Script=Han}/gu;
const FONT_HAN = new Set(
  [...QUOTES, ...COLLECTION].flatMap(({ text, author = '' }) => (text + author).match(HAN) ?? []),
);

/** Our small Chinese font has only the characters of our own quotes. Others need the system's, for the whole quote. */
export const needsSystemFont = ({ text, author = '' }: Quote) =>
  ((text + author).match(HAN) ?? []).some((character) => !FONT_HAN.has(character));

/** Set smaller, to fit above the clock. A Chinese character is as wide as two or three letters. */
export const isLong = ({ text }: Quote) => text.length + 1.5 * (text.match(HAN)?.length ?? 0) > 86;
