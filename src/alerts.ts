import completeUrl from './assets/sounds/complete.mp3';
import lotusUrl1 from './assets/sounds/lotus-1.mp3';
import lotusUrl2 from './assets/sounds/lotus-2.mp3';
import lotusUrl3 from './assets/sounds/lotus-3.mp3';
import overUrl from './assets/sounds/over.mp3';
import pingUrl from './assets/sounds/ping.mp3';
import startUrl from './assets/sounds/start.mp3';
import stopUrl from './assets/sounds/stop.mp3';
import frogsUrl from './assets/pond/frogs.mp3';
import musicUrl from './assets/pond/music.mp3';
import ambienceUrl from './assets/pond/water-ambience.mp3';
import { settings } from './settings';

// Loaded with the page, so that each one sounds at the moment of the click.
const chimes = {
  start: new Audio(startUrl),
  stop: new Audio(stopUrl),
  complete: new Audio(completeUrl),
  breakOver: new Audio(overUrl),
  remind: new Audio(pingUrl),
};
for (const audio of Object.values(chimes)) audio.preload = 'auto';

export function playChime(name: keyof typeof chimes, volume = 0.7) {
  if (!settings.get().chimes) return;
  const audio = chimes[name];
  audio.currentTime = 0;
  audio.volume = volume;
  audio.play().catch(() => {});
}

/** Each goes with the lotus on the screen, and leaves room for the finish sound at the start. */
const lotuses = [lotusUrl1, lotusUrl2, lotusUrl3].map((url) => new Audio(url));
for (const audio of lotuses) audio.preload = 'auto';
const FADE_MS = 600;

/** Plays one of the lotus sounds. Returns what fades it out, for when the lotus is cut short. */
export function playLotus(turn: number): () => void {
  if (!settings.get().chimes) return () => {};
  const audio = lotuses[turn % lotuses.length];
  const volume = 0.7;
  audio.currentTime = 0;
  audio.volume = volume;
  audio.play().catch(() => {});
  return () => {
    const steps = 12;
    let step = 0;
    const timer = setInterval(() => {
      step++;
      audio.volume = volume * (1 - step / steps);
      if (step < steps) return;
      clearInterval(timer);
      audio.pause();
    }, FADE_MS / steps);
  };
}

type Loop = 'music' | 'ambience' | 'frogs';
const loops: Partial<Record<Loop, HTMLAudioElement>> = {};

function setLoop(name: Loop, url: string, on: boolean, volume: number) {
  let audio = loops[name];
  if (!audio) {
    if (!on) return;
    audio = loops[name] = new Audio(url);
    audio.loop = true;
  }
  audio.volume = volume / 100;
  if (!on) audio.pause();
  // After a reload the browser may refuse until the next click; callers try again then.
  else if (audio.paused) audio.play().catch(() => {});
}

/** Plays or stops the background sound to match the settings. */
export function syncBackgroundSound(live: boolean) {
  const s = settings.get();
  setLoop('music', musicUrl, live && s.music, s.musicVolume);
  setLoop('ambience', ambienceUrl, live && s.ambience, s.ambienceVolume);
  // Part of the ambience, and only where the frogs can be seen. A recording rather than calls from
  // the frogs themselves, because the pond stands still in a background tab.
  const frogs = s.ambience && s.frogs && s.scene === 'pond';
  setLoop('frogs', frogsUrl, live && frogs, s.ambienceVolume);
}

/** Must run from a click, or browsers ignore it. */
export function primeNotifications() {
  if ('Notification' in window && Notification.permission === 'default') {
    void Notification.requestPermission();
  }
}

let shown: Notification | undefined;

/** Takes away the last notification, once it no longer applies. */
export function clearNotification() {
  shown?.close();
  shown = undefined;
}

export function notify(title: string, body: string, onClick?: () => void) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  // Replacing it through a shared tag would be silent.
  clearNotification();
  try {
    const n = new Notification(title, {
      body,
      icon: `${import.meta.env.BASE_URL}icon-192.png`,
    });
    shown = n;
    n.onclick = () => {
      window.focus();
      clearNotification();
      onClick?.();
    };
  } catch {
    // Some mobile browsers only allow notifications from a service worker.
  }
}
