import { db, type Pomo, type Project, type Task } from './db';

export interface Backup {
  app: 'pomocraft';
  version: 1;
  exportedAt: string;
  pomo: Pomo[];
  task: Task[];
  project: Project[];
}

export async function createBackup(): Promise<Backup> {
  return db.transaction('r', db.pomo, db.task, db.project, async () => ({
    app: 'pomocraft' as const,
    version: 1 as const,
    exportedAt: new Date().toISOString(),
    pomo: await db.pomo.toArray(),
    task: await db.task.toArray(),
    project: await db.project.toArray(),
  }));
}

const isRow = (row: unknown): row is Record<string, unknown> =>
  !!row && typeof row === 'object' && Number.isInteger((row as { id?: unknown }).id);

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
    [...data.task, ...data.project].every((row) => typeof row.name === 'string');
  if (!ok) throw new Error('That file is not a PomoCraft backup.');
  return data;
}

/** Replaces everything in one step: if any row fails, nothing changes. */
export async function restoreBackup(backup: Backup): Promise<void> {
  await db.transaction('rw', db.pomo, db.task, db.project, async () => {
    await Promise.all([db.pomo.clear(), db.task.clear(), db.project.clear()]);
    await db.pomo.bulkAdd(backup.pomo);
    await db.task.bulkAdd(backup.task);
    await db.project.bulkAdd(backup.project);
  });
}
