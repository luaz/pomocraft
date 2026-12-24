import { useEffect, useRef } from 'react';
import { createFairies, GAMES, PRANKS, type Act } from '../pond/fairies';
import { FAIRIES_FIRST_MS, FAIRIES_GAP_MS } from '../settings';
import { isOver, isPaused, type TimerState } from '../timer';

/** Enough for them, and it saves power beside a pond that does so too. */
const CHILL_FPS = 30;

const box = (selector: string) => document.querySelector(selector)?.getBoundingClientRect();

function places() {
  const app = box('.clock')!;
  // The time, or "Focus done" in its place, or only the lotus while it is celebrated.
  const clock = box('.clock .time') ?? box('.clock strong') ?? app;
  return { stage: app, clock: clock.width ? clock : app };
}

/** What the fairies make of a change of the timer. */
function reaction(before: TimerState, now: TimerState, celebrating: boolean) {
  if (celebrating) return 'cheer';
  if (isPaused(now)) return 'ask';
  // Not a focus that ended long ago, while the page was closed.
  if (before.phase === 'focus' && now.phase === 'idle' && !isOver(before, Date.now()))
    return 'prank';
  if (before.phase === 'break' && now.phase === 'ready') return 'wave';
}

/** Fairies over the pond. They have a canvas of their own, because they also move while it rests. */
export function Fairies(props: {
  state: TimerState;
  /** A focus is done, and someone sees it. */
  celebrating: boolean;
  /** The pond is awake, so they may come out to play. */
  playing: boolean;
  smooth: boolean;
  /** One of them has kicked the clock. */
  onKick: () => void;
}) {
  const { state, celebrating, playing, smooth, onKick } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const troupe = useRef<{
    perform: (act: Act) => void;
    /** A game, unless someone is here for another reason. */
    play: (game: Act) => void;
    dismiss: () => void;
  }>(null);
  const before = useRef(state);
  /** Each game and prank has its turn. */
  const turn = useRef({ game: 0, prank: Math.floor(Math.random() * PRANKS.length) });
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    const element = canvas.current!;
    const ctx = element.getContext('2d')!;
    const fairies = createFairies({ places, kick: onKick, calm });
    let request = 0,
      last = 0;

    const frame = (now: number) => {
      request = requestAnimationFrame(frame);
      // A little early is fine, or a 60 Hz screen would skip two frames of three.
      if (!smooth && last && now - last < 1000 / CHILL_FPS - 4) return;
      fairies.update(last ? Math.min(0.1, (now - last) / 1000) : 0);
      last = now;
      const dpr = Math.min(devicePixelRatio, 2);
      const [width, height] = [Math.round(innerWidth * dpr), Math.round(innerHeight * dpr)];
      if (element.width !== width || element.height !== height)
        Object.assign(element, { width, height });
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      fairies.draw(ctx);
      element.dataset.act = fairies.fairies.map((f) => f.act).join(' ');
      // Nothing runs while nobody is here.
      if (!fairies.busy) stop();
    };
    const stop = () => {
      cancelAnimationFrame(request);
      request = last = 0;
    };
    const wake = () => {
      if (!request) request = requestAnimationFrame(frame);
    };
    // Before the pond hears of it. What lies over the pond keeps its clicks.
    const onPointer = (e: PointerEvent) => {
      const onPond = (e.target as Element).closest('.pond');
      if (onPond && fairies.poke(e.clientX, e.clientY)) e.stopPropagation();
    };
    window.addEventListener('pointerdown', onPointer, true);
    const perform = (act: Act) => {
      fairies.perform(act);
      wake();
    };
    troupe.current = {
      perform,
      play: (game) => fairies.busy || perform(game),
      dismiss: () => fairies.dismiss('joy'),
    };
    return () => {
      stop();
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      window.removeEventListener('pointerdown', onPointer, true);
    };
  }, [smooth, calm, onKick]);

  const paused = isPaused(state);
  useEffect(() => {
    const act = reaction(before.current, state, celebrating);
    before.current = state;
    if (act === 'prank')
      troupe.current!.perform(calm ? 'sulk' : PRANKS[turn.current.prank++ % PRANKS.length]);
    else if (act) troupe.current!.perform(act);
    else troupe.current!.dismiss();
    // Not on `state` itself, which also changes in ways that are nothing to react to.
  }, [state.phase, paused, celebrating]);

  useEffect(() => {
    if (!playing || calm) return;
    let timer: ReturnType<typeof setTimeout>;
    const wait = ([min, max]: readonly [number, number]) => {
      timer = setTimeout(
        () => {
          if (!document.hidden) troupe.current!.play(GAMES[turn.current.game++ % GAMES.length]);
          wait(FAIRIES_GAP_MS);
        },
        min + Math.random() * (max - min),
      );
    };
    wait(FAIRIES_FIRST_MS);
    return () => clearTimeout(timer);
  }, [playing, calm]);

  return <canvas ref={canvas} className="fairies" aria-hidden="true" />;
}
