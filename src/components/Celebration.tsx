import { useEffect, useRef, type CSSProperties } from 'react';

/** How long the scene stays before the plan opens. */
export const CELEBRATION_MS = 9500;
/** The first as the lotus opens, the last as it lets go of its petals. */
const RIPPLES_AT_MS = [100, 1000, 1900, 2700];

const PRAISE = ['Well done', 'Beautifully done', 'Time well spent', 'Lovely work'];
const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'];
const KING = 9;

/** Turns that never line up, so that petals and lights look scattered but are the same each time. */
const GOLDEN_ANGLE = 137.5;

/** The lotus from outside to inside: petals, and their length in parts of the whole. */
const LAYERS = [
  { petals: 13, size: 1 },
  { petals: 10, size: 0.76 },
  { petals: 7, size: 0.5 },
];
const petals = LAYERS.flatMap(({ petals, size }, layer) =>
  Array.from({ length: petals }, (_, i) => ({
    layer,
    '--angle': `${(i / petals) * 360 + layer * 17}deg`,
    '--size': size,
    '--opens': `${layer * 0.22}s`,
    '--leaves': `${2.5 + ((i * 5) % petals) * 0.09}s`,
    '--far': `${24 + ((i * 7 + layer * 11) % 26)}vmax`,
    '--spin': `${(i % 2 ? 1 : -1) * (70 + ((i * 47) % 130))}deg`,
  })),
);
const lights = Array.from({ length: 26 }, (_, i) => ({
  '--angle': `${i * GOLDEN_ANGLE}deg`,
  '--far': `${8 + ((i * 11) % 34)}vmax`,
  '--size': `${4 + (i % 4) * 2}px`,
  '--leaves': `${1.6 + (i % 7) * 0.3}s`,
}));

/** A lotus that opens behind the clock, then lets its petals drift away over the scene. */
export function Lotus({ onRipple }: { onRipple: (x: number, y: number) => void }) {
  const lotus = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const timers = RIPPLES_AT_MS.map((ms) =>
      setTimeout(() => {
        const { x, y } = lotus.current!.getBoundingClientRect();
        onRipple(x, y);
      }, ms),
    );
    return () => timers.forEach(clearTimeout);
  }, [onRipple]);

  return (
    <div className="lotus" ref={lotus} aria-hidden="true">
      <div className="glow" />
      {petals.map(({ layer, ...style }, i) => (
        <div key={i} className="petal" style={style as CSSProperties}>
          <svg viewBox="-30 -100 60 100">
            <path className={`layer-${layer}`} d="M0 0C-32-30-32-68 0-100C32-68 32-30 0 0Z" />
            <path className="vein" d="M0-12V-84M0-14C-13-36-14-58-6-78M0-14C13-36 14-58 6-78" />
          </svg>
        </div>
      ))}
      {lights.map((style, i) => (
        <i key={i} style={style as CSSProperties} />
      ))}
      <svg width="0" height="0">
        {['#e58fae #ffd9e4', '#eea6bf #ffe6ec', '#f6cf9a #fff3e2'].map((colors, i) => (
          <linearGradient key={i} id={`petal-${i}`} x1="0" y1="1" x2="0" y2="0">
            <stop stopColor={colors.split(' ')[0]} />
            <stop offset="1" stopColor={colors.split(' ')[1]} />
          </linearGradient>
        ))}
      </svg>
    </div>
  );
}

const todayInWords = (count: number) => {
  if (count < 1) return '';
  const ordinal = ORDINALS[count - 1];
  return ordinal ? `Your ${ordinal} focus today. ` : `${count} focuses today. `;
};

/** What surfaces where the lotus was. */
export function Praise({ count, koi }: { count: number; koi?: number }) {
  const words = PRAISE[Math.max(0, count - 1) % PRAISE.length].split(' ');
  return (
    // The status says the same to screen readers.
    <div className="praise" aria-hidden="true">
      <p>
        {words.map((word, i) => (
          <span key={i} style={{ '--word': i } as CSSProperties}>
            {word}{' '}
          </span>
        ))}
      </p>
      <small>
        {todayInWords(count)}
        {koi !== undefined && `${koi === KING ? 'The king koi' : 'A new koi'} has joined the pond.`}
      </small>
    </div>
  );
}
