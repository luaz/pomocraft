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

/** Sessions a day over the given days, counting from the first day the app was used. */
export function averagePerDay(days: Day[], firstUse?: Date): number {
  const used = firstUse ? days.filter((d) => d.date >= startOfDay(firstUse)) : days;
  return used.length ? used.reduce((sum, d) => sum + d.count, 0) / used.length : 0;
}

export function formatDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
}
