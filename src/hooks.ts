import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Project, type Task } from './db';
import { AVERAGE_DAYS, projectTotals, startOfDay } from './stats';
import { sortProjects, sortTasks } from './tasks';

export const useTasks = () => useLiveQuery(async () => sortTasks(await db.task.toArray()));
export const useProjects = () => useLiveQuery(async () => sortProjects(await db.project.toArray()));

/** When each of these tasks was last worked on. */
export function useLastSessions(tasks: Task[]): Map<number, string> | undefined {
  const ids = tasks.map((t) => t.id);
  return useLiveQuery(async () => {
    const last = await Promise.all(ids.map((id) => db.pomo.where('taskId').equals(id).last()));
    return new Map(last.filter((p) => !!p).map((p) => [p.taskId, p.timestamp]));
  }, [ids.join()]);
}

const onVisibility = (listener: () => void) => {
  document.addEventListener('visibilitychange', listener);
  return () => document.removeEventListener('visibilitychange', listener);
};
/** Whether the tab is in front. */
export const useVisible = () => useSyncExternalStore(onVisibility, () => !document.hidden);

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

/** Sessions of the days that make up the average, and the day of the very first one. */
export function useRecentPomos(today: Date) {
  return useLiveQuery(async () => {
    const [pomos, first] = await Promise.all([
      db.pomo
        .where('timestamp')
        .aboveOrEqual(startOfDay(today, 1 - AVERAGE_DAYS).toISOString())
        .toArray(),
      db.pomo.orderBy('timestamp').first(),
    ]);
    return { pomos, firstUse: first && new Date(first.timestamp) };
  }, [today]);
}

/** Sessions and time for each project since a day, or ever. */
export function useProjectTotals(projects: Project[], from?: Date) {
  const since = from?.toISOString() ?? '';
  return useLiveQuery(
    async () =>
      projectTotals(await db.pomo.where('timestamp').aboveOrEqual(since).toArray(), projects),
    [since, projects],
  );
}

/**
 * True after a few seconds without the mouse or keyboard, which hides the controls.
 * The tap that brings them back never presses one: Stop would discard the session unseen.
 */
export function useIdle(enabled: boolean): boolean {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout>;
    let hidden = false;
    let pressedHidden = false;
    const wake = (e?: Event) => {
      if (e?.type === 'pointerdown') pressedHidden = hidden;
      hidden = false;
      setIdle(false);
      clearTimeout(timer);
      timer = setTimeout(() => {
        hidden = true;
        setIdle(true);
      }, 4000);
    };
    const onClick = (e: MouseEvent) => {
      // Clicks from the keyboard have no detail.
      if (pressedHidden && e.detail && (e.target as Element).closest('.bar')) e.stopPropagation();
      pressedHidden = false;
    };
    wake();
    window.addEventListener('click', onClick, true);
    const events = ['pointermove', 'pointerdown', 'keydown'] as const;
    events.forEach((e) => window.addEventListener(e, wake));
    return () => {
      clearTimeout(timer);
      setIdle(false);
      window.removeEventListener('click', onClick, true);
      events.forEach((e) => window.removeEventListener(e, wake));
    };
  }, [enabled]);
  return idle;
}
