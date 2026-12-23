import type { Pomo, Project } from './db';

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

/** What counts as usual: long enough to be more than the 30 days it is compared with. */
export const AVERAGE_DAYS = 90;

export interface Average {
  /** How many days it covers. */
  days: number;
  /** Sessions on one average day. */
  count: number;
}

/** The average of the given days, counting from the first day the app was used. */
export function averageDay(days: Day[], firstUse?: Date): Average {
  const used = firstUse ? days.filter((d) => d.date >= startOfDay(firstUse)) : days;
  return { days: used.length, count: used.length ? sessions(used) / used.length : 0 };
}

export function sessions(days: Day[]): number {
  return days.reduce((sum, d) => sum + d.count, 0);
}

export interface ProjectTotal {
  /** 0 for sessions without a project. */
  projectId: number;
  count: number;
  seconds: number;
}

/** Each session counts for the project its task had when it was saved. Most time first. */
export function projectTotals(pomos: Pomo[], projects: Project[]): ProjectTotal[] {
  const known = new Set(projects.map((p) => p.id));
  const totals = new Map<number, ProjectTotal>();
  for (const pomo of pomos) {
    const projectId = known.has(pomo.projectId) ? pomo.projectId : 0;
    const total = totals.get(projectId) ?? { projectId, count: 0, seconds: 0 };
    total.count += pomo.pomoCount;
    total.seconds += pomo.secondCount;
    totals.set(projectId, total);
  }
  return [...totals.values()].sort((a, b) => b.seconds - a.seconds);
}

/** Whole hours, for a quick look. Less than an hour stays in minutes, or it would read as none. */
export function formatHours(seconds: number): string {
  return seconds < 3600 ? formatDuration(seconds) : `${Math.round(seconds / 3600)}h`;
}

export function formatDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
}
