// The timer as plain data. It stores when a session ends instead of counting down, so a refresh,
// a sleeping laptop or a throttled background tab cannot make it drift.

export type Running = {
  phase: 'focus' | 'break';
  startedAt: number;
  durationMs: number;
  /** When it ends, while running. */
  endsAt: number;
  /** Set while paused: the time that was left. */
  pausedMs?: number;
};

export type TimerState =
  | { phase: 'idle' }
  | Running
  /** Focus finished and saved; the break has not started. */
  | { phase: 'done'; at: number; startedAt: number }
  /** Break finished. */
  | { phase: 'ready'; at: number };

/** After this long, a finished session no longer greets you when you come back. */
export const STALE_MS = 30 * 60_000;

export const isRunning = (s: TimerState): s is Running =>
  s.phase === 'focus' || s.phase === 'break';
export const isPaused = (s: TimerState) => isRunning(s) && s.pausedMs !== undefined;

export function begin(phase: Running['phase'], minutes: number, now: number): Running {
  const durationMs = minutes * 60_000;
  return { phase, startedAt: now, durationMs, endsAt: now + durationMs };
}

export function remainingMs(s: Running, now: number): number {
  return Math.min(s.durationMs, Math.max(0, s.pausedMs ?? s.endsAt - now));
}

export function progress(s: TimerState, now: number): number {
  return isRunning(s) ? 1 - remainingMs(s, now) / s.durationMs : 1;
}

export function pause(s: TimerState, now: number): TimerState {
  return isRunning(s) && !isPaused(s) ? { ...s, pausedMs: remainingMs(s, now) } : s;
}

export function resume(s: TimerState, now: number): TimerState {
  if (!isRunning(s) || s.pausedMs === undefined) return s;
  const { pausedMs, ...rest } = s;
  return { ...rest, endsAt: now + pausedMs };
}

export const isOver = (s: TimerState, now: number): s is Running =>
  isRunning(s) && s.pausedMs === undefined && s.endsAt <= now;

/** What follows a session that is over. */
export function finish(s: Running, now: number): TimerState {
  if (now - s.endsAt > STALE_MS) return { phase: 'idle' };
  return s.phase === 'focus'
    ? { phase: 'done', at: s.endsAt, startedAt: s.startedAt }
    : { phase: 'ready', at: s.endsAt };
}

/** The reminder that is as loud as they get. */
const LOUDEST_REMINDER = 6;
const REMINDER_GAP_GROWTH = 1.6;

/** How many reminders are due after waiting this long. Each gap is 60% longer than the last. */
export function remindersDue(waited: number, firstGap: number): number {
  let due = 0;
  let gap = firstGap;
  for (let next = gap; waited >= next; next += gap) {
    due++;
    gap *= REMINDER_GAP_GROWTH;
  }
  return due;
}

/** Starts as loud as the sound of the ending itself, and is at full volume from the sixth reminder. */
export const reminderVolume = (reminder: number) =>
  0.7 + (0.3 * (Math.min(reminder, LOUDEST_REMINDER) - 1)) / (LOUDEST_REMINDER - 1);

export function formatClock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}
