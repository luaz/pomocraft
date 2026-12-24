import { useState, type FormEvent } from 'react';
import { download } from '../download';
import {
  addQuotes,
  formatQuotes,
  MAX_AUTHOR,
  MAX_LENGTH,
  missingOriginals,
  needsSystemFont,
  parseQuotes,
  type Quote,
} from '../quotes';
import { ownQuotes, useQuotes } from '../settings';
import { Dialog } from './Dialog';
import { Icon } from './Icon';

const count = (n: number) => `${n} ${n === 1 ? 'quote' : 'quotes'}`;

export function QuotesDialog({ onClose }: { onClose: () => void }) {
  const quotes = useQuotes();
  const [text, setText] = useState('');
  const [notice, setNotice] = useState<{ message: string; before?: Quote[] }>();
  const missing = missingOriginals(quotes);
  const typed = parseQuotes(text);

  const change = (index: number, quote: Quote) => {
    ownQuotes.set(quotes.map((q, i) => (i === index ? quote : q)));
    setNotice(undefined);
  };
  const remove = (index: number) => {
    ownQuotes.set(quotes.filter((_, i) => i !== index));
    setNotice(
      quotes[index].text.trim() ? { message: 'Quote removed.', before: quotes } : undefined,
    );
  };

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (!typed.length) return;
    const { list, added, updated } = addQuotes(quotes, typed);
    const parts = [added && `${count(added)} added`, updated && `${count(updated)} updated`];
    const message = parts.filter(Boolean).join(', ');
    if (message) {
      ownQuotes.set(list);
      setNotice({ message: `${message}.`, before: quotes });
    } else setNotice({ message: 'Already in your list.' });
    setText('');
    document.getElementById('new-quote')?.focus();
  };

  return (
    <Dialog title="Quotes" className="quotes-dialog" onClose={onClose}>
      <p>
        Each focus shows the next quote. Write or paste one on each line, with its author after a
        dash if you like.
      </p>
      <form onSubmit={submit}>
        <textarea
          id="new-quote"
          className="new-quote"
          aria-label="New quotes"
          placeholder="Well begun is half done. — Aristotle"
          rows={Math.min(8, text.split('\n').length)}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            submit();
          }}
        />
        <div className="actions">
          <button disabled={!typed.length}>
            {typed.length > 1 ? `Add ${count(typed.length)}` : 'Add quote'}
          </button>
          <button
            type="button"
            className="export"
            disabled={!quotes.length}
            onClick={() => download('pomocraft-quotes.txt', 'text/plain', formatQuotes(quotes))}
          >
            Export
          </button>
        </div>
      </form>
      <p className="notice" role="status">
        {notice && (
          <>
            {notice.message}{' '}
            {notice.before && (
              <button
                onClick={() => {
                  ownQuotes.set(notice.before!);
                  setNotice(undefined);
                }}
              >
                Undo
              </button>
            )}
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
