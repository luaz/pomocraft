// The sounds of touching the pond. They are on top of the music and water, which alerts.ts plays.
import croakUrl from '../assets/pond/croak.mp3';
import eatUrl from '../assets/pond/eat.mp3';
import feedUrl1 from '../assets/pond/feed-1.mp3';
import feedUrl2 from '../assets/pond/feed-2.mp3';
import feedUrl3 from '../assets/pond/feed-3.mp3';
import knockUrl from '../assets/pond/knock.mp3';
import leafUrl from '../assets/pond/leaf.mp3';
import ribbitUrl from '../assets/pond/ribbit.mp3';
import rippleUrl from '../assets/pond/ripple.mp3';
import rustleUrl from '../assets/pond/rustle.mp3';
import splashUrl from '../assets/pond/splash.mp3';

/** A list has versions of one sound, which take turns. */
const URLS = {
  ripple: rippleUrl,
  feed: [feedUrl1, feedUrl2, feedUrl3],
  eat: eatUrl,
  splash: splashUrl,
  leaf: leafUrl,
  rustle: rustleUrl,
  ribbit: ribbitUrl,
  croak: croakUrl,
  knock: knockUrl,
};
export type PondSound = keyof typeof URLS;

/** At least so many of one sound can overlap. */
const VOICES = 4;
/** A whole school eats at once. */
const EAT_GAP_MS = 150;

export function createPondSounds() {
  const voices = Object.fromEntries(
    Object.entries(URLS).map(([name, url]) => {
      const versions = [url].flat();
      const length = versions.length * Math.ceil(VOICES / versions.length);
      const audios = Array.from({ length }, (_, i) => {
        const audio = new Audio(versions[i % versions.length]);
        audio.preload = 'auto';
        return audio;
      });
      return [name, audios];
    }),
  ) as Record<PondSound, HTMLAudioElement[]>;
  let nextEating = 0;

  return function play(name: PondSound, volume: number) {
    if (volume <= 0) return;
    if (name === 'eat') {
      const now = performance.now();
      if (now < nextEating) return;
      nextEating = now + EAT_GAP_MS;
    }
    // The voice that has rested longest.
    const voice = voices[name].shift()!;
    voices[name].push(voice);
    voice.currentTime = 0;
    voice.volume = Math.min(1, volume);
    // No two sound quite the same.
    voice.preservesPitch = false;
    voice.playbackRate = 0.92 + Math.random() * 0.18;
    voice.play().catch(() => {});
  };
}
