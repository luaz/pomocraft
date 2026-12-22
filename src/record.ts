import { db, type Pomo } from './db';

/**
 * Saves a finished session and adds it to its task and project totals. The end time identifies the
 * session, so a second tab or a reload cannot count it twice.
 */
export async function recordSession(endedAt: number, seconds: number, taskId: number) {
  const timestamp = new Date(endedAt).toISOString();
  await db.transaction('rw', db.pomo, db.task, db.project, async () => {
    if (await db.pomo.where('timestamp').equals(timestamp).count()) return;
    const task = await db.task.get(taskId);
    const pomo: Pomo = {
      timestamp,
      taskId,
      projectId: task?.projectId ?? 0,
      pomoCount: 1,
      secondCount: seconds,
    };
    await db.pomo.add(pomo);
    const add = (row: { pomoCount?: number; secondCount?: number }) => ({
      pomoCount: (row.pomoCount ?? 0) + 1,
      secondCount: (row.secondCount ?? 0) + seconds,
    });
    if (task) await db.task.update(task.id, add(task));
    const project = pomo.projectId ? await db.project.get(pomo.projectId) : undefined;
    if (project) await db.project.update(project.id, add(project));
  });
}
