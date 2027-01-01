import completeUrl from './assets/sounds/complete.mp3';
import fairyByeUrl from './assets/sounds/fairy-bye.mp3';
import fairyCompleteUrl from './assets/sounds/fairy-complete.mp3';
import fairyKickUrl from './assets/sounds/fairy-kick.mp3';
import fairyPauseUrl from './assets/sounds/fairy-pause.mp3';
import fairySplashUrl from './assets/sounds/fairy-splash.mp3';
import fairyStartUrl from './assets/sounds/fairy-start.mp3';
import fairySulkUrl from './assets/sounds/fairy-sulk.mp3';
import lotusUrl1 from './assets/sounds/lotus-1.mp3';
import lotusUrl2 from './assets/sounds/lotus-2.mp3';
import lotusUrl3 from './assets/sounds/lotus-3.mp3';
import overUrl from './assets/sounds/over.mp3';
import pingUrl from './assets/sounds/ping.mp3';
import startUrl from './assets/sounds/start.mp3';
import stopUrl from './assets/sounds/stop.mp3';
import frogsUrl from './assets/pond/frogs.mp3';
import birdsUrl from './assets/pond/ambience-birds.mp3';
import brookUrl from './assets/pond/ambience-brook.mp3';
import cricketsUrl from './assets/pond/ambience-crickets.mp3';
import guitarUrl from './assets/pond/music-guitar.mp3';
import kalimbaUrl from './assets/pond/music-kalimba.mp3';
import pianoUrl from './assets/pond/music-piano.mp3';
import stillwaterUrl from './assets/pond/music.mp3';
import waterUrl from './assets/pond/water-ambience.mp3';
import { AMBIENCE, MUSIC, settings } from './settings';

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
  return playUntilStopped(lotuses[turn % lotuses.length]);
}

/** Each goes with what a fairy does on the screen, and leaves room for the timer's own sound. */
const fairies = {
  start: new Audio(fairyStartUrl),
  ask: new Audio(fairyPauseUrl),
  sulk: new Audio(fairySulkUrl),
  splash: new Audio(fairySplashUrl),
  kick: new Audio(fairyKickUrl),
  cheer: new Audio(fairyCompleteUrl),
  hello: new Audio(fairyStartUrl),
  bye: new Audio(fairyByeUrl),
};
for (const audio of Object.values(fairies)) audio.preload = 'auto';

/** Plays what a fairy says to a change of the timer, or to being switched on or off. Returns what fades it out, for the next change. */
export function playFairy(name: keyof typeof fairies): () => void {
  if (!settings.get().chimes) return () => {};
  return playUntilStopped(fairies[name]);
}

const fading = new Map<HTMLAudioElement, ReturnType<typeof setInterval>>();

/** Returns what fades it out. */
function playUntilStopped(audio: HTMLAudioElement): () => void {
  const volume = 0.7;
  clearInterval(fading.get(audio));
  audio.currentTime = 0;
  audio.volume = volume;
  audio.play().catch(() => {});
  return () => {
    if (audio.paused) return;
    const steps = 12;
    let step = 0;
    const timer = setInterval(() => {
      step++;
      audio.volume = volume * (1 - step / steps);
      if (step < steps) return;
      clearInterval(timer);
      audio.pause();
    }, FADE_MS / steps);
    fading.set(audio, timer);
  };
}

/** Background sounds. All loop, and none starts or stops at once. */
const urls: Record<keyof typeof MUSIC | keyof typeof AMBIENCE | 'frogs', string> = {
  stillwater: stillwaterUrl,
  piano: pianoUrl,
  guitar: guitarUrl,
  kalimba: kalimbaUrl,
  water: waterUrl,
  birds: birdsUrl,
  brook: brookUrl,
  crickets: cricketsUrl,
  frogs: frogsUrl,
};
interface Loop {
  audio: HTMLAudioElement;
  on: boolean;
  /** How far it is faded in, 0 to 1. */
  level: number;
  volume: number;
}
const loops = new Map<keyof typeof urls, Loop>();
/** Between focus and break. */
const SLOW_FADE_MS = 4000;
let fadeMs = FADE_MS;
let fader: ReturnType<typeof setInterval> | undefined;

function setLoop(name: keyof typeof urls, on: boolean, volume: number) {
  let loop = loops.get(name);
  if (!loop) {
    if (!on) return;
    const audio = new Audio(urls[name]);
    audio.loop = true;
    loops.set(name, (loop = { audio, on, level: 0, volume }));
  }
  loop.on = on;
  loop.volume = volume / 100;
  applyVolume(loop);
  // After a reload the browser may refuse until the next click; callers try again then.
  if (on && loop.audio.paused) loop.audio.play().catch(() => {});
  // Switched off before it was heard: there is nothing to fade.
  if (!on && loop.level === 0) loop.audio.pause();
}

/** The curve keeps the sum of two sounds equally loud while one takes over from the other. */
function applyVolume({ audio, level, volume }: Loop) {
  audio.volume = volume * Math.sin((level * Math.PI) / 2);
}

/** Moves every loop towards on or off, by the time that passed: a background tab may be slow. */
function fade() {
  clearInterval(fader);
  let last = Date.now();
  fader = setInterval(() => {
    const now = Date.now();
    const step = Math.max(0, now - last) / fadeMs;
    last = now;
    let busy = false;
    for (const loop of loops.values()) {
      const { audio, on } = loop;
      if (loop.level === (on ? 1 : 0)) continue;
      // Refused by the browser, or still loading: it would come in halfway.
      const silent = audio.paused || audio.readyState < audio.HAVE_FUTURE_DATA;
      if (!on || !silent) loop.level = Math.min(1, Math.max(0, loop.level + (on ? step : -step)));
      applyVolume(loop);
      if (!on && loop.level === 0) audio.pause();
      // One that was refused waits for the click that tries again.
      else if (!audio.paused) busy = true;
    }
    if (busy) return;
    clearInterval(fader);
    fadeMs = FADE_MS;
  }, 50);
}

const names = <T extends object>(options: T) => Object.keys(options) as (keyof T)[];

type Playing = 'focus' | 'break' | undefined;
let playing: Playing;
let lastHeard: Playing;

/**
 * Plays the sounds of a focus or of a break to match the settings, or none.
 * `ended` tells that the session ran out, rather than was paused or stopped.
 */
export function syncBackgroundSound(place: Playing, ended = false) {
  const s = settings.get();
  if (place !== playing) {
    // A click on Pause, Resume or Stop is answered soon. Everything else takes its time.
    fadeMs = (place ? place !== lastHeard : ended) ? SLOW_FADE_MS : FADE_MS;
    playing = place;
    if (place || ended) lastHeard = place;
  }
  const [music, ambience] =
    place === 'break' ? [s.breakMusic, s.breakAmbience] : [s.focusMusic, s.focusAmbience];
  for (const name of names(MUSIC))
    setLoop(name, !!place && s.music && name === music, s.musicVolume);
  for (const name of names(AMBIENCE))
    setLoop(name, !!place && s.ambience && name === ambience, s.ambienceVolume);
  // Part of the ambience, and only where the frogs can be seen. A recording rather than calls from
  // the frogs themselves, because the pond stands still in a background tab.
  const frogs = s.ambience && s.frogs && s.scene === 'pond';
  setLoop('frogs', !!place && frogs, s.ambienceVolume);
  fade();
}

/** Whether the browser lets us show notifications; 'default' until the person was asked. */
export const notificationPermission = (): NotificationPermission | 'unsupported' =>
  'Notification' in window ? Notification.permission : 'unsupported';

/** Must run from a click, or browsers ignore it. */
export async function primeNotifications() {
  if (notificationPermission() === 'default') await Notification.requestPermission();
}

let shown: Notification | undefined;

/** Takes away the last notification, once it no longer applies. */
export function clearNotification() {
  shown?.close();
  shown = undefined;
}

/** `onDismiss` runs when the person closes it, or clicks it. */
export function notify(
  title: string,
  body: string,
  {
    icon = 'icon-192.png',
    onClick,
    onDismiss,
  }: { icon?: string; onClick?: () => void; onDismiss?: () => void } = {},
) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  // Replacing it through a shared tag would be silent.
  clearNotification();
  try {
    const n = new Notification(title, {
      body,
      icon: import.meta.env.BASE_URL + icon,
      // Stays until it is clicked or closed, or the next session starts. Otherwise it is gone after
      // some seconds, and whoever looked away never sees it.
      requireInteraction: true,
    });
    shown = n;
    n.onclick = () => {
      window.focus();
      clearNotification();
      onDismiss?.();
      onClick?.();
    };
    n.onclose = () => {
      // Not when we closed it ourselves. And where it cannot stay (Firefox), it may close by itself,
      // which tells nothing about the person.
      if (shown !== n || !n.requireInteraction) return;
      shown = undefined;
      onDismiss?.();
    };
  } catch {
    // Some mobile browsers only allow notifications from a service worker.
  }
}
