import { focusTurn, QUOTES } from '../quotes';
import { useStored } from '../stored';

/** A quote above the clock, the same one for the whole focus. */
export function QuoteLine() {
  const { text, author } = QUOTES[useStored(focusTurn) % QUOTES.length];
  return (
    <figure className="quote">
      <blockquote>{text}</blockquote> {author && <figcaption>{author}</figcaption>}
    </figure>
  );
}
