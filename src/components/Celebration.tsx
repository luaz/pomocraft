import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { LAYERS, lotus, lotusColors } from '../lotus';
import { focusTurn } from '../settings';
import { useStored } from '../stored';

/** How long the scene stays before the plan opens. */
export const CELEBRATION_MS = 9500;
/** The first as the lotus opens, the last as it lets go of its petals. */
const RIPPLES_AT_MS = [100, 1000, 1900, 2700];

/** One after the other, so that none returns before all were shown. */
const PRAISE = [
  'Time well spent',
  'Beautifully done',
  'One step closer',
  'A quiet victory',
  'Worth every minute',
  'Well done',
  'Deep work, still water',
  'Your effort is blooming',
  'Breathe, it is done',
  'Lovely work',
  'You are getting better',
  'Rest, you earned it',
  'Steady as water',
];
const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'];
const KING = 9;

/** Turns that never line up, so that the petals in the wind look scattered but are the same each time. */
const GOLDEN_ANGLE = 137.5;

/** Blown in from the right, at a height, size and speed of their own. */
const PETALS_IN_WIND = 16;
const wind = Array.from({ length: PETALS_IN_WIND }, (_, i) => ({
  layer: i % LAYERS,
  '--top': `${(i * 37) % 100}vh`,
  '--fall': `${((i * 23) % 40) - 12}vh`,
  '--size': `${26 + ((i * 7) % 22)}px`,
  '--lasts': `${26 + ((i * 5) % 17)}s`,
  '--sway': `${5 + (i % 4)}s`,
  '--turn': `${(i * GOLDEN_ANGLE) % 360}deg`,
}));
/** The first arrives as the last petals of the lotus fade. */
const FIRST_IN_WIND_S = 4;

/** The curve bulges to three quarters of where its handles are. */
const PetalShape = ({ layer, width = 24 }: { layer: number; width?: number }) => (
  <svg viewBox="-30 -100 60 100">
    <path
      className={`layer-${layer}`}
      d={`M0 0C${-width / 0.75}-30 ${-width / 0.75}-68 0-100C${width / 0.75}-68 ${width / 0.75}-30 0 0Z`}
    />
    <path className="vein" d="M0-12V-84M0-14C-13-36-14-58-6-78M0-14C13-36 14-58 6-78" />
  </svg>
);

/** The colours that every petal on the page refers to. */
export const PetalColors = ({ turn }: { turn: number }) => (
  <svg className="petal-colors" aria-hidden="true">
    {lotusColors(turn).map(([foot, tip], i) => (
      <linearGradient key={i} id={`petal-${i}`} x1="0" y1="1" x2="0" y2="0">
        <stop stopColor={foot} />
        <stop offset="1" stopColor={tip} />
      </linearGradient>
    ))}
  </svg>
);

/** Petals that blow over the pond from the end of a focus to the start of the next. */
export function PetalsInWind({ blowing, fresh }: { blowing: boolean; fresh: boolean }) {
  const [shown, setShown] = useState(false);
  /** They arrive one by one after a lotus. After a reload they are simply there. */
  const [arriving, setArriving] = useState(false);
  if (blowing && !shown) {
    setShown(true);
    setArriving(fresh);
  }
  if (!shown) return null;
  return (
    <div
      className={blowing ? 'wind' : 'wind over'}
      aria-hidden="true"
      onTransitionEnd={() => !blowing && setShown(false)}
    >
      {wind.map(({ layer, ...style }, i) => (
        <div
          key={i}
          style={
            {
              ...style,
              '--starts': arriving
                ? `${FIRST_IN_WIND_S + i * 1.7}s`
                : `calc(var(--lasts) * ${-i / PETALS_IN_WIND})`,
            } as CSSProperties
          }
        >
          <PetalShape layer={layer} />
        </div>
      ))}
    </div>
  );
}

/** A lotus that opens behind the clock, then lets its petals drift away over the scene. */
export function Lotus({ onRipple }: { onRipple: (x: number, y: number) => void }) {
  const middle = useRef<HTMLDivElement>(null);
  const turn = useStored(focusTurn);
  const { petals, width, lights } = useMemo(() => lotus(turn), [turn]);
  useEffect(() => {
    const timers = RIPPLES_AT_MS.map((ms) =>
      setTimeout(() => {
        const { x, y } = middle.current!.getBoundingClientRect();
        onRipple(x, y);
      }, ms),
    );
    return () => timers.forEach(clearTimeout);
  }, [onRipple]);

  return (
    <div className="lotus" ref={middle} aria-hidden="true">
      <div className="glow" />
      {petals.map((petal, i) => (
        <div
          key={i}
          className="petal"
          style={
            {
              '--angle': `${petal.angle}deg`,
              '--size': petal.size,
              '--opens': `${petal.opensAt}s`,
              '--leaves': `${petal.leavesAt}s`,
              '--far': `${petal.far * 100}vmax`,
              '--spin': `${petal.spin}deg`,
              '--bend': `${petal.bend}deg`,
            } as CSSProperties
          }
        >
          <PetalShape layer={petal.layer} width={width} />
        </div>
      ))}
      {lights.map((light, i) => (
        <i
          key={i}
          style={
            {
              '--angle': `${light.angle}deg`,
              '--size': `${light.size}px`,
              '--leaves': `${light.leavesAt}s`,
              '--far': `${light.far * 100}vmax`,
            } as CSSProperties
          }
        />
      ))}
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
  const words = PRAISE[useStored(focusTurn) % PRAISE.length].split(' ');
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
        <b>Time for a break.</b>
      </small>
    </div>
  );
}
