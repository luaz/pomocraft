import { clearNotification, notify, playChime, primeNotifications } from './alerts';
import { recordSession } from './record';
import {
  celebrated,
  currentTask,
  nextTurn,
  NOTIFY_AFTER_MS,
  REMIND_AFTER_MS,
  REMIND_SOFTLY_AFTER_MS,
  settings,
  SOFT_VOLUME,
} from './settings';
import { stored } from './stored';
import * as timer from './timer';
import type { TimerState } from './timer';

// Runs the timer: turns button presses and ticks into state changes, and saves finished sessions.

type Session = TimerState & {
  /** The tab that plays sound and shows notifications, so two open tabs don't double them. */
  tab?: string;
};

const PHASES = ['idle', 'focus', 'break', 'done', 'ready'];

export const session = stored<Session>('pomocraft.timer', (saved) => {
  const s = saved as Session | null;
  return s && PHASES.includes(s.phase) ? s : { phase: 'idle' };
});

const TAB = (() => {
  const fresh = Math.random().toString(36).slice(2);
  try {
    const id = sessionStorage.getItem('pomocraft.tab') ?? fresh;
    sessionStorage.setItem('pomocraft.tab', id);
    return id;
  } catch {
    return fresh;
  }
})();

export const isMine = (s: Session) => s.tab === TAB;
function update(state: TimerState) {
  const before = session.get();
  if (before.phase === 'done') celebrated.set(before.at);
  clearNotification();
  session.set({ ...state, tab: TAB });
}

export function startFocus() {
  void primeNotifications();
  playChime('start');
  nextTurn();
  update(timer.begin('focus', settings.get().focusMinutes, Date.now()));
  // After the update, which counts a focus whose break is skipped as celebrated.
  celebrated.set(0);
}

export const startBreak = () =>
  update(timer.begin('break', settings.get().breakMinutes, Date.now()));

export function togglePause() {
  const s = session.get();
  update(timer.isPaused(s) ? timer.resume(s, Date.now()) : timer.pause(s, Date.now()));
}

export function backToPlan() {
  if (timer.isRunning(session.get())) playChime('stop');
  update({ phase: 'idle' });
}

const breakFromNotification = () => {
  if (session.get().phase === 'done') startBreak();
};

/** The ending whose notification the person dismissed without going on, and when. */
let dismissed = { at: 0, since: 0 };

function notifyEnding(s: Session & { at: number }, title: string, body: string) {
  notify(title, body, {
    icon: s.phase === 'done' ? 'break-192.png' : undefined,
    onClick: s.phase === 'done' ? breakFromNotification : undefined,
    onDismiss: () => (dismissed = { at: s.at, since: Date.now() }),
  });
}

let reminded = { since: 0, sounds: 0, notified: false };

/** Calls the person back while a finished session or break waits for them. */
function remind(s: Session & { at: number }, now: number) {
  const waited = now - s.at;
  if (waited > timer.STALE_MS) return;
  // Whoever dismissed the notification knows, but may forget again.
  const softly = dismissed.at === s.at;
  const since = softly ? dismissed.since : s.at;
  const due = {
    since,
    sounds: timer.remindersDue(now - since, softly ? REMIND_SOFTLY_AFTER_MS : REMIND_AFTER_MS),
    notified: waited >= NOTIFY_AFTER_MS,
  };
  const before = reminded;
  reminded = due;
  // The first look, perhaps after a reload, only notes what has already passed.
  if (before.since !== since || !isMine(s)) return;
  if (due.sounds > before.sounds)
    playChime('remind', softly ? SOFT_VOLUME : timer.reminderVolume(due.sounds));
  if (due.notified && !before.notified && !softly) {
    if (s.phase === 'done') notifyEnding(s, 'Your break is waiting', 'Click to start it.');
    else notifyEnding(s, 'Your break is over', 'Start the next focus when you are ready.');
  }
}

let finishing = false;

/** Called several times a second while a session runs, and once on load. */
export async function tick() {
  const s = session.get();
  const now = Date.now();
  if (s.phase === 'done' || s.phase === 'ready') remind(s, now);
  if (finishing || !timer.isOver(s, now)) return;
  finishing = true;
  try {
    // Save first: if the page closes here, the next load finds the session still over and saves it.
    if (s.phase === 'focus') {
      await recordSession(s.endsAt, s.durationMs / 1000, currentTask.get() ?? 0);
    }
    const latest = session.get();
    if (!timer.isRunning(latest) || latest.endsAt !== s.endsAt) return;
    const next = timer.finish(s, now);
    session.set({ ...next, tab: s.tab });
    if (next.phase === 'done' || next.phase === 'ready') remind(next, now);
    if (!isMine(s) || next.phase === 'idle') return;
    playChime(next.phase === 'done' ? 'complete' : 'breakOver');
    if (next.phase === 'done') {
      notifyEnding(next, 'Time for a break', 'Your focus is done. Click to start the break.');
    } else if (next.phase === 'ready') notifyEnding(next, 'Break over', 'Ready for the next one?');
  } finally {
    finishing = false;
  }
}
