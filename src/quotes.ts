// The quotes and how one is chosen, without storage. People's own list is in settings.ts.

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
export const MAX_AUTHOR = 80;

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

/** The first quote in the list that was not shown yet. After the last one it starts over. */
export function nextQuote(list: Quote[], { shown }: QuoteTurn): QuoteTurn {
  const quotes = list.filter((q) => q.text.trim());
  const current = quotes.find((q) => !shown.includes(q.text));
  if (current) return { current, shown: [...shown, current.text] };
  if (!quotes.length) return { shown: [] };
  // Not the same one twice in a row, unless there is no other.
  const last = shown[shown.length - 1];
  const first = quotes.find((q) => q.text !== last) ?? quotes[0];
  return { current: first, shown: [first.text] };
}

const LONG_DASH = '[‒–—―─－]+';
/** What stands between a quote and its author. Short dashes need a space before them, unlike the one in "well-known". */
const DASH = `(?:\\s*${LONG_DASH}|\\s(?:--?|[‐‑−~～]))\\s*`;
const NAME =
  '\\p{Lu}[^\\s,;:!?]*(?: [^\\s,;:!?]+){0,4}?(?:,? [JS]r\\.)?|\\p{Script=Han}{2,6}|\\p{Script=Han}+(?:[·・•‧]\\p{Script=Han}+)+|《[^》]+》';
const AFTER_MARKS = new RegExp(`^${DASH}(.+)$`, 'u');
const AFTER_SENTENCE = new RegExp(`^(.*[.!?…。！？])${DASH}([\\p{Lu}\\p{Lo}《].*)$`, 'u');
const BEFORE_NAME = new RegExp(`^(.*[^\\s‒–—―─－-])${DASH}(${NAME})$`, 'u');
const AUTHOR_LINE = new RegExp(`^${LONG_DASH}\\s*(.+)$`, 'u');
/** The last words of a sentence, and not of a name like "Martin Luther King Jr." */
const isSentence = (text: string) =>
  /[.!?。！？]$/.test(text) && !/\b(?:[JS]r|\p{Lu})\.$/u.test(text);

const MARKS: Record<string, string> = { '“': '”', '"': '"', '「': '」', '『': '』' };

/** Where the quotation mark at the start of the line is closed again, or -1. */
function closingMark(line: string): number {
  const open = line[0];
  const close = MARKS[open];
  if (!close) return -1;
  if (open === close) return line.split(open).length === 3 ? line.indexOf(open, 1) : -1;
  let depth = 0;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === open) depth++;
    else if (line[i] === close && --depth === 0) return i;
  }
  return -1;
}

function parseLine(line: string): Quote {
  // Quotation marks around the quote leave no doubt about what is its author.
  const end = closingMark(line);
  if (end > 0) {
    const text = line.slice(1, end).trim();
    const rest = line.slice(end + 1);
    if (!rest) return { text };
    const [, author] = AFTER_MARKS.exec(rest) ?? [];
    if (author) return { text, author };
  }
  for (const pattern of [AFTER_SENTENCE, BEFORE_NAME]) {
    const [, text, author] = pattern.exec(line) ?? [];
    if (author && author.length <= MAX_AUTHOR && !isSentence(author)) return { text, author };
  }
  return { text: line };
}

/** One quote on each line, as "Quote — Author" with any dash, or without an author. The author may have its own line. */
export function parseQuotes(input: string): Quote[] {
  const quotes: Quote[] = [];
  for (const line of input.split(/[\r\n]+/).map((l) => l.trim())) {
    if (!line) continue;
    const last = quotes[quotes.length - 1];
    const [, author] = AUTHOR_LINE.exec(line) ?? [];
    if (author && last && !last.author) last.author = author.slice(0, MAX_AUTHOR);
    else {
      const quote = parseLine(line);
      quote.text = quote.text.slice(0, MAX_LENGTH);
      if (quote.author) quote.author = quote.author.slice(0, MAX_AUTHOR);
      if (quote.text) quotes.push(quote);
    }
  }
  return quotes;
}

/** The same format again, for parseQuotes. Only a quote that would be misread gets quotation marks. */
export const formatQuotes = (quotes: Quote[]) =>
  quotes
    .map((q) => {
      const text = q.text.replace(/\s+/g, ' ').trim();
      const ending = q.author?.trim() ? ` — ${q.author.trim()}` : '';
      const read = parseLine(text + ending);
      const isClear =
        read.text === text &&
        ` — ${read.author}` === (ending || ' — undefined') &&
        !AUTHOR_LINE.test(text);
      return text && `${isClear ? text : `“${text}”`}${ending}\n`;
    })
    .join('');

/** New ones go first, where they can be seen, and are next to be shown. Those already there only get a new author. */
export function addQuotes(list: Quote[], typed: Quote[]) {
  const authors = new Map(typed.map((q) => [q.text, q.author]));
  const added = [...authors]
    .filter(([text]) => !list.some((q) => q.text === text))
    .map(([text, author]) => (author ? { text, author } : { text }));
  let updated = 0;
  const rest = list.map((q) => {
    const author = authors.get(q.text);
    if (!author || author === q.author) return q;
    updated++;
    return { ...q, author };
  });
  return { list: [...added, ...rest], added: added.length, updated };
}

/** The originals that are not in the list any more. */
export const missingOriginals = (list: Quote[]) =>
  QUOTES.filter((original) => !list.some((q) => q.text === original.text));

const HAN = /\p{Script=Han}/gu;
const ORIGINAL_HAN = new Set(QUOTES.flatMap((q) => q.text.match(HAN) ?? []));

/** Our small Chinese font has only the characters of the originals. Others need the system's, for the whole quote. */
export const needsSystemFont = ({ text, author = '' }: Quote) =>
  ((text + author).match(HAN) ?? []).some((character) => !ORIGINAL_HAN.has(character));

/** Set smaller, to fit above the clock. A Chinese character is as wide as two or three letters. */
export const isLong = ({ text }: Quote) => text.length + 1.5 * (text.match(HAN)?.length ?? 0) > 86;
