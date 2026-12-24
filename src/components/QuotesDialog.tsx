import { useState, type FormEvent } from 'react';
import { COLLECTION } from '../collection';
import { MAX_LENGTH, missingOriginals, needsSystemFont, parseQuotes, type Quote } from '../quotes';
import { ownQuotes, settings, updateSettings, useQuotes } from '../settings';
import { useStored } from '../stored';
import { Dialog } from './Dialog';
import { Icon } from './Icon';

export function QuotesDialog({ onClose }: { onClose: () => void }) {
  const quotes = useQuotes();
  const { moreQuotes } = useStored(settings);
  const [text, setText] = useState('');
  const [author, setAuthor] = useState('');
  const [removed, setRemoved] = useState<{ quote: Quote; index: number }>();
  const missing = missingOriginals(quotes);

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
      <div className="fields">
        <label>
          Surprise me with quotes from the collection
          <input
            type="checkbox"
            checked={moreQuotes}
            onChange={(e) => updateSettings({ moreQuotes: e.target.checked })}
          />
        </label>
      </div>
      <p>
        {moreQuotes
          ? `Each focus picks one of ${COLLECTION.length} good quotes from the internet at random. Those you add take turns with them.`
          : 'Each focus shows the next one of this list.'}{' '}
        To add several at once, paste them with one quote on each line.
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
          maxLength={80}
          value={author}
          onChange={(e) => setAuthor(e.target.value)}
        />
        <button className="icon-button" aria-label="Add quote">
          <Icon name="plus" />
        </button>
      </form>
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
              maxLength={80}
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
      {!quotes.length && !moreQuotes && <p>No quotes. A focus shows the word “Focus” instead.</p>}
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
