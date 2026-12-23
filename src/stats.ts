import type { Pomo } from './db';

export interface Day {
  date: Date;
  count: number;
  seconds: number;
}

export function startOfDay(time: number | Date, offsetDays = 0): Date {
  const d = new Date(time);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  return d;
}

/** The last `length` local days, oldest first, ending today. */
export function dailyTotals(pomos: Pomo[], now: number | Date, length: number): Day[] {
  const days: Day[] = Array.from({ length }, (_, i) => ({
    date: startOfDay(now, i - length + 1),
    count: 0,
    seconds: 0,
  }));
  const byDate = new Map(days.map((d) => [d.date.getTime(), d]));
  for (const pomo of pomos) {
    const day = byDate.get(startOfDay(new Date(pomo.timestamp)).getTime());
    if (!day) continue;
    day.count += pomo.pomoCount;
    day.seconds += pomo.secondCount;
  }
  return days;
}

export interface Average {
  /** How many days it covers. */
  days: number;
  /** Sessions and time on one average day. */
  count: number;
  seconds: number;
}

/** The average of the given days, counting from the first day the app was used. */
export function averageDay(days: Day[], firstUse?: Date): Average {
  const used = firstUse ? days.filter((d) => d.date >= startOfDay(firstUse)) : days;
  const mean = (of: (d: Day) => number) =>
    used.length ? used.reduce((sum, d) => sum + of(d), 0) / used.length : 0;
  return { days: used.length, count: mean((d) => d.count), seconds: mean((d) => d.seconds) };
}

export function formatDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
}
