import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { startOfDay } from './stats';
import { sortProjects, sortTasks } from './tasks';

export const useTasks = () => useLiveQuery(async () => sortTasks(await db.task.toArray()));
export const useProjects = () => useLiveQuery(async () => sortProjects(await db.project.toArray()));

/** The start of today, moving on at midnight even if the page stays open. */
export function useToday(): Date {
  const [today, setToday] = useState(() => startOfDay(Date.now()).getTime());
  useEffect(() => {
    const check = () => setToday(startOfDay(Date.now()).getTime());
    const timer = setInterval(check, 30_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);
  return useMemo(() => new Date(today), [today]);
}

/** Sessions of the last 30 days, and the day of the very first one. */
export function useRecentPomos(today: Date) {
  return useLiveQuery(async () => {
    const [pomos, first] = await Promise.all([
      db.pomo.where('timestamp').aboveOrEqual(startOfDay(today, -29).toISOString()).toArray(),
      db.pomo.orderBy('timestamp').first(),
    ]);
    return { pomos, firstUse: first && new Date(first.timestamp) };
  }, [today]);
}

/** True after a few seconds without the mouse or keyboard. */
export function useIdle(enabled: boolean): boolean {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout>;
    const wake = () => {
      setIdle(false);
      clearTimeout(timer);
      timer = setTimeout(() => setIdle(true), 4000);
    };
    wake();
    const events = ['pointermove', 'pointerdown', 'keydown'] as const;
    events.forEach((e) => window.addEventListener(e, wake));
    return () => {
      clearTimeout(timer);
      setIdle(false);
      events.forEach((e) => window.removeEventListener(e, wake));
    };
  }, [enabled]);
  return idle;
}
