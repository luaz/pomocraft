import { isQuoteList, nextQuote, QUOTES, type Quote, type QuoteTurn } from './quotes';
import { stored, useStored } from './stored';

/** What a focus or a break can sound like. The names are stored, so keep them. */
export const MUSIC = {
  stillwater: 'Stillwater',
  piano: 'Felt piano',
  guitar: 'Garden guitar',
  kalimba: 'Two kalimbas',
};
export const AMBIENCE = {
  water: 'Pond water',
  birds: 'Birds and breeze',
  brook: 'Brook and chimes',
  crickets: 'Evening crickets',
};

export interface Settings {
  focusMinutes: number;
  breakMinutes: number;
  scene: 'pond' | 'pictures';
  music: boolean;
  ambience: boolean;
  focusMusic: keyof typeof MUSIC;
  focusAmbience: keyof typeof AMBIENCE;
  breakMusic: keyof typeof MUSIC;
  breakAmbience: keyof typeof AMBIENCE;
  /** Start, stop, finish and reminder sounds, and what the fairies say to them, or to their switch. */
  chimes: boolean;
  musicVolume: number;
  ambienceVolume: number;
  /** For what a click on the pond touches. Not part of the ambience, which can be off. */
  touchVolume: number;
  /** Up to 60 fps with soft shadows, in place of the low-power 16 fps. */
  smoothPond: boolean;
  /** The pond moves only while the timer does. Off, it never stops, not even between sessions. */
  syncPond: boolean;
  /** Frogs on the lily pads. */
  frogs: boolean;
  /** Fairies that play over the pond and react to the timer. */
  fairies: boolean;
}

export const DEFAULTS: Settings = {
  focusMinutes: 25,
  breakMinutes: 5,
  scene: 'pond',
  music: true,
  ambience: true,
  focusMusic: 'stillwater',
  focusAmbience: 'water',
  breakMusic: 'piano',
  breakAmbience: 'birds',
  chimes: true,
  musicVolume: 40,
  ambienceVolume: 30,
  touchVolume: 50,
  smoothPond: false,
  syncPond: true,
  frogs: true,
  fairies: true,
};

const SECOND = 1 / 60;

/** Focus and break minutes to choose from. */
export const PRESETS: (readonly [number, number])[] = [
  [25, 5],
  [50, 10],
  [15, 3],
];

/** For trying out what happens when a session ends, without the wait. Never true on the live site. */
const TESTING = import.meta.env.DEV || import.meta.env.MODE === 'preview';
if (TESTING) PRESETS.push([30 * SECOND, 10 * SECOND], [10 * SECOND, 5 * SECOND]);

/** While a finished session or break waits for the person: the first of a few sounds after this... */
export const REMIND_AFTER_MS = TESTING ? 8_000 : 20_000;
/** Once its notification was dismissed, the person knows: the sounds start over, soft, after this... */
export const REMIND_SOFTLY_AFTER_MS = TESTING ? 10_000 : 2 * 60_000;
export const SOFT_VOLUME = 0.4;
/** ...and otherwise the notification comes once more after this. */
export const NOTIFY_AFTER_MS = TESTING ? 25_000 : 5 * 60_000;

/** Fairies come out to play this long after the pond wakes up, at least and at most... */
export const FAIRIES_FIRST_MS = TESTING ? ([4000, 6000] as const) : ([60_000, 120_000] as const);
/** ...and then again and again after this. */
export const FAIRIES_GAP_MS = TESTING ? ([25_000, 30_000] as const) : ([150_000, 330_000] as const);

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

/** The person's own list of quotes, or null as long as they changed nothing. */
export const ownQuotes = stored<Quote[] | null>('pomocraft.quotes', (saved) =>
  isQuoteList(saved) ? saved : null,
);
export const useQuotes = () => useStored(ownQuotes) ?? QUOTES;

export const quoteTurn = stored<QuoteTurn>('pomocraft.quote', (saved) => {
  const { current, shown } = (saved ?? {}) as Partial<QuoteTurn>;
  return {
    current: isQuoteList([current]) ? current : undefined,
    shown: Array.isArray(shown) ? shown : [],
  };
});

/**
 * When the last focus ended, once it was celebrated, so that each is only once, in whichever tab.
 * Zero again from the start of the next focus.
 */
export const celebrated = stored<number>('pomocraft.celebrated', (saved) =>
  typeof saved === 'number' ? saved : 0,
);

/** Goes up by one with each focus and picks its picture, and the praise at its end. */
export const focusTurn = stored<number>('pomocraft.turn', (saved) =>
  Number.isSafeInteger(saved) && (saved as number) >= 0 ? (saved as number) : 0,
);

/** Each focus has another quote and picture. */
export function nextTurn() {
  focusTurn.set(focusTurn.get() + 1);
  quoteTurn.set(nextQuote(ownQuotes.get() ?? QUOTES, quoteTurn.get()));
}
