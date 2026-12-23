import { clearNotification, notify, playChime, primeNotifications } from './alerts';
import { recordSession } from './record';
import { currentTask, NOTIFY_AFTER_MS, REMIND_AFTER_MS, settings } from './settings';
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
  clearNotification();
  session.set({ ...state, tab: TAB });
}

export function startFocus() {
  primeNotifications();
  playChime('start');
  lastPing = 0;
  update(timer.begin('focus', settings.get().focusMinutes, Date.now()));
}

export const startBreak = () =>
  update(timer.begin('break', settings.get().breakMinutes, Date.now()));

export function togglePause() {
  const s = session.get();
  update(timer.isPaused(s) ? timer.resume(s, Date.now()) : timer.pause(s, Date.now()));
}

export const backToPlan = () => update({ phase: 'idle' });

const breakFromNotification = () => {
  if (session.get().phase === 'done') startBreak();
};

let reminded = { at: 0, sounds: 0, notified: false };

/** Calls the person back while a finished session or break waits for them. */
function remind(s: Session & { at: number }, now: number) {
  const waited = now - s.at;
  if (waited > timer.STALE_MS) return;
  const due = {
    at: s.at,
    sounds: timer.remindersDue(waited, REMIND_AFTER_MS),
    notified: waited >= NOTIFY_AFTER_MS,
  };
  const before = reminded;
  reminded = due;
  // The first look, perhaps after a reload, only notes what has already passed.
  if (before.at !== s.at || !isMine(s)) return;
  if (due.sounds > before.sounds) playChime('ping', timer.reminderVolume(due.sounds));
  if (due.notified && !before.notified) {
    if (s.phase === 'done')
      notify('Your break is waiting', 'Click to start it.', breakFromNotification);
    else notify('Your break is over', 'Start the next focus when you are ready.');
  }
}

let finishing = false;
let lastPing = -1;

/** Called several times a second while a session runs, and once on load. */
export async function tick() {
  const s = session.get();
  const now = Date.now();
  if (s.phase === 'focus' && !timer.isPaused(s)) {
    // A quiet ping at every fifth of the session, but not for the part that passed before a reload.
    const fifth = Math.floor(timer.progress(s, now) * 5);
    if (lastPing >= 0 && fifth > lastPing && fifth < 5 && isMine(s)) playChime('ping');
    lastPing = fifth;
  }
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
    playChime(next.phase === 'done' ? 'complete' : 'start');
    if (next.phase === 'done') {
      notify('Focus session finished', 'Click to start your break.', breakFromNotification);
    } else notify('Break over', 'Ready for the next one?');
  } finally {
    finishing = false;
  }
}
