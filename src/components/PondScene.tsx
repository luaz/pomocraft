import { useEffect, useRef } from 'react';
import eatUrl from '../assets/pond/food-eaten.mp3';
import feedUrl from '../assets/pond/food-drop.mp3';
import rippleUrl from '../assets/pond/ripple.mp3';
import splashUrl from '../assets/pond/splash.mp3';
import { createPond, type Pond } from '../pond/engine';

const sounds = { eat: eatUrl, feed: feedUrl, ripple: rippleUrl, splash: splashUrl };

export function PondScene(props: {
  moving: boolean;
  hidden: boolean;
  koi: number;
  /** False until today's sessions are loaded, so koi don't all "arrive" on opening. */
  ready: boolean;
  bloom: number;
  feeding: boolean;
  effects: boolean;
  /** For frogs jumping in, 0 to 100. */
  splashVolume: number;
  smooth: boolean;
  frogs: boolean;
  /** Each new one makes a ripple there, without a sound. */
  drop?: { x: number; y: number };
}) {
  const water = useRef<HTMLCanvasElement>(null);
  const surface = useRef<HTMLCanvasElement>(null);
  const above = useRef<HTMLCanvasElement>(null);
  const pond = useRef<Pond>(null);
  const { moving, koi, ready, bloom, feeding, effects, smooth, frogs, splashVolume, drop } = props;

  useEffect(() => {
    pond.current = createPond({
      canvas: water.current!,
      surface: surface.current!,
      frogs: above.current!,
      koi: 0,
      sounds,
    });
    return () => pond.current?.destroy();
  }, []);

  useEffect(() => pond.current!.setMode(smooth ? 'performance' : 'chill'), [smooth]);
  useEffect(() => {
    if (!ready) return;
    const now = pond.current!;
    if (moving && now.koi > 0 && koi === now.koi + 1) now.welcomeKoi();
    else now.setKoi(koi);
  }, [koi, ready, moving]);
  useEffect(() => (moving ? pond.current!.start() : pond.current!.pause()), [moving]);
  useEffect(() => pond.current!.setBloom(bloom), [bloom]);
  useEffect(() => pond.current!.setFeeding(feeding), [feeding]);
  useEffect(() => pond.current!.setEffects(effects), [effects]);
  useEffect(() => pond.current!.setSplashVolume(splashVolume / 100), [splashVolume]);
  useEffect(() => pond.current!.setFrogs(frogs), [frogs]);
  useEffect(() => {
    if (drop) pond.current!.ripple(drop.x, drop.y);
  }, [drop]);

  return (
    <div className="pond" hidden={props.hidden}>
      <canvas ref={water} aria-label="Koi pond" />
      <canvas ref={surface} className="surface" aria-hidden="true" />
      <canvas ref={above} className="surface" aria-hidden="true" />
    </div>
  );
}
