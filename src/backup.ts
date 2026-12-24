import { isQuoteList, type Quote } from './quotes';
import { db, type Pomo, type Project, type Task } from './db';

export interface Backup {
  app: 'pomocraft';
  version: 1;
  exportedAt: string;
  pomo: Pomo[];
  task: Task[];
  project: Project[];
  /** The person's own list, or null for the original one. Missing in backups made before version 2.6. */
  quotes?: Quote[] | null;
}

export async function createBackup(quotes: Quote[] | null = null): Promise<Backup> {
  return db.transaction('r', db.pomo, db.task, db.project, async () => ({
    app: 'pomocraft' as const,
    version: 1 as const,
    exportedAt: new Date().toISOString(),
    pomo: await db.pomo.toArray(),
    task: await db.task.toArray(),
    project: await db.project.toArray(),
    quotes,
  }));
}

const isRow = (row: unknown): row is Record<string, unknown> =>
  !!row && typeof row === 'object' && Number.isInteger((row as { id?: unknown }).id);

/** Notes and todos are missing from backups made before version 2.3. */
const hasValidNotes = ({ note, todos }: Task) =>
  (note === undefined || typeof note === 'string') &&
  (todos === undefined ||
    (Array.isArray(todos) &&
      todos.every((t) => isRow(t) && typeof t.text === 'string' && typeof t.done === 'boolean')));

/** Throws an Error with a message for the person when the file is not a PomoCraft backup. */
export function parseBackup(text: string): Backup {
  let data: Backup;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('That file is not a PomoCraft backup.');
  }
  const ok =
    data?.app === 'pomocraft' &&
    data.version === 1 &&
    [data.pomo, data.task, data.project].every(
      (rows) => Array.isArray(rows) && rows.every(isRow),
    ) &&
    data.pomo.every(
      (p) =>
        typeof p.timestamp === 'string' &&
        !Number.isNaN(Date.parse(p.timestamp)) &&
        Number.isFinite(p.pomoCount) &&
        Number.isFinite(p.secondCount),
    ) &&
    [...data.task, ...data.project].every((row) => typeof row.name === 'string') &&
    data.task.every(hasValidNotes) &&
    (data.quotes == null || isQuoteList(data.quotes));
  if (!ok) throw new Error('That file is not a PomoCraft backup.');
  return data;
}

/** Replaces the tasks and history in one step: if any row fails, nothing changes. Quotes are up to the caller. */
export async function restoreBackup(backup: Backup): Promise<void> {
  await db.transaction('rw', db.pomo, db.task, db.project, async () => {
    await Promise.all([db.pomo.clear(), db.task.clear(), db.project.clear()]);
    await db.pomo.bulkAdd(backup.pomo);
    await db.task.bulkAdd(backup.task);
    await db.project.bulkAdd(backup.project);
  });
}
