import { db, type Project, type Task } from './db';
import { nextColorId } from './colors';

export type Section = 'active' | 'keep' | 'completed' | 'deleted';

export const SECTIONS: { key: Section; label: string }[] = [
  { key: 'active', label: 'Active' },
  { key: 'keep', label: 'Keep' },
  { key: 'completed', label: 'Completed' },
  { key: 'deleted', label: 'Deleted' },
];

function tagsOf(task: Task): string[] {
  return task.tags ?? (task.completed === 1 ? ['completed'] : []);
}

export function sectionOf(task: Task): Section {
  if (task.active === 0) return 'deleted';
  const tags = tagsOf(task);
  if (tags.includes('completed')) return 'completed';
  if (tags.includes('keep')) return 'keep';
  return 'active';
}

const orderOf = (task: Task) =>
  Number.isFinite(task.sortOrder) ? (task.sortOrder as number) : Number.MAX_SAFE_INTEGER;

export function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort(
    (a, b) =>
      orderOf(a) - orderOf(b) ||
      (b.pomoCount ?? 0) - (a.pomoCount ?? 0) ||
      (a.name || '').localeCompare(b.name || ''),
  );
}

export function sortProjects(projects: Project[]): Project[] {
  return [...projects].sort(
    (a, b) =>
      (b.active ?? 0) - (a.active ?? 0) ||
      (b.pomoCount ?? 0) - (a.pomoCount ?? 0) ||
      (a.name || '').localeCompare(b.name || ''),
  );
}

/** Splits "Cut the intro #Travel vlog" into a name and a project. "Fix issue #12" is only a name. */
export function parseNewTask(text: string): { name: string; project?: string } {
  const trimmed = text.trim();
  const match = trimmed.match(/^(.*\S)\s+#(?!\d+$)([^#\s][^#]*)$/);
  return match ? { name: match[1], project: match[2].trim() } : { name: trimmed };
}

async function endOfSection(section: Section): Promise<number> {
  const tasks = await db.task.toArray();
  const orders = tasks
    .filter((t) => sectionOf(t) === section && Number.isFinite(t.sortOrder))
    .map((t) => t.sortOrder as number);
  return Math.max(0, ...orders) + 1;
}

export async function addProject(name: string): Promise<number> {
  return db.transaction('rw', db.project, async () => {
    const projects = await db.project.toArray();
    const same = projects.find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (same) {
      if (same.active === 0) await db.project.update(same.id, { active: 1 });
      return same.id;
    }
    return db.project.add({ name, active: 1, colorId: nextColorId(projects) });
  });
}

/** Adds a task from what was typed and returns its id, or undefined if nothing was typed. */
export async function addTask(text: string, defaultProjectId = 0): Promise<number | undefined> {
  const { name, project } = parseNewTask(text);
  if (!name) return undefined;
  return db.transaction('rw', db.task, db.project, async () =>
    db.task.add({
      name,
      projectId: project ? await addProject(project) : defaultProjectId,
      active: 1,
      tags: [],
      sortOrder: await endOfSection('active'),
    }),
  );
}

export async function moveToSection(task: Task, section: Section): Promise<void> {
  await db.transaction('rw', db.task, async () => {
    if (section === 'deleted') {
      // Tags stay, so restoring puts the task back where it was.
      await db.task.update(task.id, { active: 0, sortOrder: await endOfSection('deleted') });
      return;
    }
    const tags = tagsOf(task).filter((t) => t !== 'completed' && t !== 'keep');
    if (section !== 'active') tags.push(section);
    await db.task.update(task.id, { active: 1, tags, sortOrder: await endOfSection(section) });
  });
}

export async function restoreTask(task: Task): Promise<void> {
  await moveToSection(task, sectionOf({ ...task, active: 1 }));
}

/** Puts one item of a list where another one is. */
export function reorder<T extends { id: number }>(list: T[], id: number, targetId: number): T[] {
  const from = list.findIndex((t) => t.id === id);
  const to = list.findIndex((t) => t.id === targetId);
  if (from < 0 || to < 0 || from === to) return list;
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/** `sectionTasks` is the whole section in order, even when the screen shows one project of it. */
export async function moveTask(sectionTasks: Task[], id: number, targetId: number): Promise<void> {
  const next = reorder(sectionTasks, id, targetId);
  if (next === sectionTasks) return;
  await db.transaction('rw', db.task, () =>
    Promise.all(next.map((t, i) => db.task.update(t.id, { sortOrder: i + 1 }))),
  );
}
