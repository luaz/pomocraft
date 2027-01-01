import { useEffect, useRef } from 'react';
import { playFairy } from '../alerts';
import { createFairies, GAMES, PRANKS, type Act } from '../pond/fairies';
import { loadPaint } from '../pond/fairy';
import { FAIRIES_FIRST_MS, FAIRIES_GAP_MS } from '../settings';
import { isMine } from '../session';
import { isOver, isPaused, type TimerState } from '../timer';

/** Enough for them, and it saves power beside a pond that does so too. */
const CHILL_FPS = 30;

const box = (selector: string) => document.querySelector(selector)?.getBoundingClientRect();

function places() {
  const app = box('.clock')!;
  // The time, or "Time for a break" in its place, or only the lotus while it is celebrated.
  const clock = box('.clock .time') ?? box('.clock strong') ?? app;
  const button = box('.scene-bar [aria-label="Fairies"]');
  return { stage: app, clock: clock.width ? clock : app, button };
}

/** What the fairies make of a change of the timer. */
function reaction(before: TimerState, now: TimerState, celebrating: boolean) {
  if (celebrating) return 'cheer';
  if (isPaused(now)) return 'ask';
  if (before.phase !== 'focus' && now.phase === 'focus') return 'start';
  // Not a focus that ended long ago, while the page was closed.
  if (before.phase === 'focus' && now.phase === 'idle' && !isOver(before, Date.now()))
    return 'prank';
  if (before.phase === 'break' && now.phase === 'ready') return 'wave';
}

/** Fairies over the pond. They have a canvas of their own, because they also move while it rests. */
export function Fairies(props: {
  /** They are switched on. */
  on: boolean;
  state: TimerState;
  /** A focus is done, and someone sees it. */
  celebrating: boolean;
  /** The pond is awake, so they may come out to play. */
  playing: boolean;
  smooth: boolean;
  /** One of them has kicked the clock. */
  onKick: () => void;
}) {
  const { on, state, celebrating, playing, smooth, onKick } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const troupe = useRef<{
    perform: (act: Act) => void;
    /** A game, unless someone is here for another reason. */
    play: (game: Act) => void;
    dismiss: () => void;
  }>(null);
  const before = useRef(state);
  const wasOn = useRef(on);
  /** Each game and prank has its turn. */
  const turn = useRef({ game: 0, prank: Math.floor(Math.random() * PRANKS.length) });
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    const element = canvas.current!;
    const ctx = element.getContext('2d')!;
    const fairies = createFairies({ places, kick: onKick, calm });
    // Without it their colours are plain.
    loadPaint().catch(() => {});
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
      play: (game) => fairies.fairies.length || perform(game),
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
    const was = before.current;
    before.current = state;
    const change = reaction(was, state, celebrating);
    if (!on) return;
    if (!change) return troupe.current!.dismiss();
    const act =
      change !== 'prank' ? change : calm ? 'sulk' : PRANKS[turn.current.prank++ % PRANKS.length];
    troupe.current!.perform(act);
    // They are heard only now, never while they play. A page that opens during a pause stays silent,
    // and so does the end of a break, which has a sound of its own.
    const reopened = act === 'ask' && isPaused(was);
    if (act !== 'wave' && !reopened && isMine(state)) return playFairy(act);
    // Not on `state` itself, which also changes in ways that are nothing to react to.
  }, [state.phase, paused, celebrating]);

  useEffect(() => {
    if (on === wasOn.current) return;
    wasOn.current = on;
    const act = on ? 'hello' : 'bye';
    troupe.current!.perform(act);
    return playFairy(act);
  }, [on]);

  useEffect(() => {
    if (!on || !playing || calm) return;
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
  }, [on, playing, calm]);

  return <canvas ref={canvas} className="fairies" aria-hidden="true" />;
}
