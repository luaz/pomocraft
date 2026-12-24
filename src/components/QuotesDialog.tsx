import { useState, type FormEvent } from 'react';
import { download } from '../download';
import {
  MAX_AUTHOR,
  MAX_LENGTH,
  missingOriginals,
  needsSystemFont,
  parseQuotes,
  type Quote,
} from '../quotes';
import { quotesFromCsv, quotesToCsv } from '../quotes-csv';
import { ownQuotes, useQuotes } from '../settings';
import { Dialog } from './Dialog';
import { Icon } from './Icon';

const count = (n: number) => `${n} ${n === 1 ? 'quote' : 'quotes'}`;

export function QuotesDialog({ onClose }: { onClose: () => void }) {
  const quotes = useQuotes();
  const [text, setText] = useState('');
  const [author, setAuthor] = useState('');
  const [removed, setRemoved] = useState<{ quote: Quote; index: number }>();
  const [imported, setImported] = useState<Quote[]>();
  const [message, setMessage] = useState('');
  const missing = missingOriginals(quotes);
  const added = imported?.filter((q) => !quotes.some(({ text }) => text === q.text)) ?? [];

  // New ones go first, where they can be seen, and are next to be shown.
  const add = (added: Quote[]) => ownQuotes.set([...added, ...quotes]);
  const change = (index: number, quote: Quote) =>
    ownQuotes.set(quotes.map((q, i) => (i === index ? quote : q)));
  const remove = (index: number) => {
    const quote = quotes[index];
    ownQuotes.set(quotes.filter((_, i) => i !== index));
    setRemoved(quote.text.trim() ? { quote, index } : undefined);
  };
  const undo = () => {
    if (removed) ownQuotes.set(quotes.toSpliced(removed.index, 0, removed.quote));
    setRemoved(undefined);
  };

  const choose = async (file?: File) => {
    setImported(undefined);
    setMessage('');
    if (!file) return;
    try {
      setImported(quotesFromCsv(new Uint8Array(await file.arrayBuffer())));
    } catch (error) {
      setMessage((error as Error).message);
    }
  };
  const finishImport = (list: Quote[], done: string) => {
    ownQuotes.set(list);
    setImported(undefined);
    setRemoved(undefined);
    setMessage(done);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const typed = author.trim()
      ? [{ text: text.trim(), author: author.trim() }].filter((q) => q.text)
      : parseQuotes(text);
    if (!typed.length) return;
    add(typed);
    setText('');
    setAuthor('');
    document.getElementById('new-quote')?.focus();
  };

  return (
    <Dialog title="Quotes" className="quotes-dialog" onClose={onClose}>
      <p>
        Each focus shows the next quote. To add many, import a CSV file with the columns “quote” and
        “author”. Or copy a few lines of text and paste them into “Add a quote”: each line becomes a
        quote.
      </p>
      <form className="new-quote" onSubmit={submit}>
        <input
          id="new-quote"
          aria-label="New quote"
          placeholder="Add a quote"
          autoComplete="off"
          maxLength={MAX_LENGTH}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onPaste={(e) => {
            const pasted = e.clipboardData.getData('text').trim();
            // One line is pasted as usual, to be looked at before it is added.
            if (!/[\r\n]/.test(pasted)) return;
            e.preventDefault();
            add(parseQuotes(pasted));
          }}
        />
        <input
          aria-label="Author of the new quote"
          placeholder="Author, if you like"
          autoComplete="off"
          maxLength={MAX_AUTHOR}
          value={author}
          onChange={(e) => setAuthor(e.target.value)}
        />
        <button className="icon-button" aria-label="Add quote">
          <Icon name="plus" />
        </button>
      </form>
      <div className="actions">
        <label className="button">
          Import CSV
          <input
            type="file"
            accept=".csv,text/csv"
            className="sr"
            onChange={(e) => {
              void choose(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
        <button
          disabled={!quotes.length}
          onClick={() => download('pomocraft-quotes.csv', 'text/csv', quotesToCsv(quotes))}
        >
          Export CSV
        </button>
      </div>
      {imported && (
        <div className="confirm" role="alert">
          <p>
            {count(imported.length)} in that file, {added.length} not in your list yet.
          </p>
          <div className="actions">
            <button
              onClick={() => finishImport(imported, `Your list now has ${count(imported.length)}.`)}
            >
              Replace my list
            </button>
            {added.length > 0 && (
              <button
                onClick={() => finishImport([...added, ...quotes], `${count(added.length)} added.`)}
              >
                Add the new ones
              </button>
            )}
            <button onClick={() => setImported(undefined)}>Cancel</button>
          </div>
        </div>
      )}
      {message && <p role="status">{message}</p>}
      <p className="removed" role="status">
        {removed && (
          <>
            Quote removed. <button onClick={undo}>Undo</button>
          </>
        )}
      </p>
      <ul className="quotes">
        {quotes.map((quote, i) => (
          <li key={i} className={needsSystemFont(quote) ? 'system-font' : undefined}>
            <textarea
              aria-label="Quote"
              rows={1}
              maxLength={MAX_LENGTH}
              value={quote.text}
              onChange={(e) => change(i, { ...quote, text: e.target.value.replace(/\n/g, ' ') })}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
                e.preventDefault();
                e.currentTarget.blur();
              }}
              onBlur={() => !quote.text.trim() && remove(i)}
            />
            <input
              aria-label="Author"
              placeholder="Author"
              autoComplete="off"
              maxLength={MAX_AUTHOR}
              value={quote.author ?? ''}
              onChange={(e) => change(i, { ...quote, author: e.target.value || undefined })}
            />
            <button
              className="icon-button"
              aria-label={`Remove “${quote.text}”`}
              title="Remove"
              onClick={() => remove(i)}
            >
              <Icon name="close" />
            </button>
          </li>
        ))}
      </ul>
      {!quotes.length && <p>No quotes. A focus shows the word “Focus” instead.</p>}
      {missing.length > 0 && (
        <div className="actions">
          <button onClick={() => ownQuotes.set([...quotes, ...missing])}>
            Bring back the original quotes
          </button>
        </div>
      )}
    </Dialog>
  );
}
