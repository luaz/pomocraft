import { stored, useStored } from './stored';

export interface Settings {
  focusMinutes: number;
  breakMinutes: number;
  scene: 'pond' | 'pictures';
  music: boolean;
  ambience: boolean;
  /** Start, finish and progress sounds. */
  chimes: boolean;
  musicVolume: number;
  ambienceVolume: number;
  /** Up to 60 fps with soft shadows, in place of the low-power 16 fps. */
  smoothPond: boolean;
  /** The pond moves only while the timer does. Off, it never stops, not even between sessions. */
  syncPond: boolean;
  /** Frogs on the lily pads. */
  frogs: boolean;
}

export const DEFAULTS: Settings = {
  focusMinutes: 25,
  breakMinutes: 5,
  scene: 'pond',
  music: true,
  ambience: true,
  chimes: true,
  musicVolume: 40,
  ambienceVolume: 30,
  smoothPond: false,
  syncPond: true,
  frogs: true,
};

const FIVE_SECONDS = 5 / 60;

/** Focus and break minutes to choose from. */
export const PRESETS: (readonly [number, number])[] = [
  [25, 5],
  [50, 10],
  [15, 3],
];

/** For trying out what happens when a session ends, without the wait. Never true on the live site. */
const TESTING = import.meta.env.DEV || import.meta.env.MODE === 'preview';
if (TESTING) PRESETS.push([FIVE_SECONDS, FIVE_SECONDS]);

/** While a finished session or break waits for the person: the first of a few sounds after this... */
export const REMIND_AFTER_MS = TESTING ? 5_000 : 60_000;
/** ...and one notification after this. */
export const NOTIFY_AFTER_MS = TESTING ? 25_000 : 5 * 60_000;

export const clampMinutes = (n: number) => Math.min(180, Math.max(1, Math.round(n) || 1));

export const settings = stored<Settings>('pomocraft.settings', (saved) => ({
  ...DEFAULTS,
  ...(saved && typeof saved === 'object' ? saved : {}),
}));

export const updateSettings = (change: Partial<Settings>) =>
  settings.set({ ...settings.get(), ...change });

/** The chosen task's id. */
export const currentTask = stored<number | null>('pomocraft.task', (saved) =>
  typeof saved === 'number' ? saved : null,
);
export const useCurrentTaskId = () => useStored(currentTask);
