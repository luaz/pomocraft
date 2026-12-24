import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { isLong, needsSystemFont, type Quote } from '../quotes';

/** The words surface one by one only when a focus has just begun, not after a pause or a reload. */
const OPENING_MS = 3000;
/** The plan has slid away by then. */
const DROP_AFTER_MS = 900;

/** Words, or single characters where there are no spaces, each with the punctuation that follows it. */
const split = (text: string) =>
  text.match(/\p{Script=Han}[^\p{Script=Han}\s\w]*|[^\p{Script=Han}\s]+|\s+/gu) ?? [];

/** A quote above the clock, the same one for the whole focus. */
export function QuoteLine(props: {
  quote: Quote;
  startedAt: number;
  /** Where the middle of the quote is as it starts to surface, for a ripple there. */
  onSurface: (x: number, y: number) => void;
}) {
  const { text, author } = props.quote;
  const [opening] = useState(() => Date.now() - props.startedAt < OPENING_MS);
  const line = useRef<HTMLQuoteElement>(null);
  const { onSurface } = props;

  useEffect(() => {
    if (!opening) return;
    const timer = setTimeout(() => {
      const box = line.current!.getBoundingClientRect();
      if (box.width) onSurface(box.x + box.width / 2, box.y + box.height / 2);
    }, DROP_AFTER_MS);
    return () => clearTimeout(timer);
  }, [opening, onSurface]);

  const className = [
    'quote',
    opening && 'opening',
    isLong(props.quote) && 'long',
    needsSystemFont(props.quote) && 'system-font',
  ]
    .filter(Boolean)
    .join(' ');
  const parts = split(text);
  let words = 0;
  return (
    <figure
      className={className}
      style={{ '--words': parts.filter((part) => part.trim()).length } as CSSProperties}
    >
      <blockquote ref={line}>
        {parts.map((part, i) =>
          part.trim() ? (
            <span key={i} style={{ '--word': words++ } as CSSProperties}>
              {part}
            </span>
          ) : (
            part
          ),
        )}
      </blockquote>{' '}
      {author && <figcaption>{author}</figcaption>}
    </figure>
  );
}
