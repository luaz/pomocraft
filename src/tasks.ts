import { db, type Project, type Task, type Todo } from './db';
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

/** How many tasks a long list shows at first. */
export const RECENT_COUNT = 5;

/** Newest first, by when a task was last worked on or added. */
function sortByUse(tasks: Task[], lastSessions: Map<number, string>): Task[] {
  const usedAt = (t: Task) => {
    const session = lastSessions.get(t.id) ?? '';
    const created = t.createdAt ?? '';
    return session > created ? session : created;
  };
  return [...tasks].sort((a, b) => (usedAt(a) < usedAt(b) ? 1 : usedAt(a) > usedAt(b) ? -1 : 0));
}

/** The tasks last worked on or added, newest first. The chosen task is always among them. */
export function recentTasks(
  tasks: Task[],
  lastSessions: Map<number, string>,
  currentId: number | null,
): Task[] {
  const top = sortByUse(tasks, lastSessions).slice(0, RECENT_COUNT);
  const current = tasks.find((t) => t.id === currentId);
  return current && !top.includes(current) ? [...top, current] : top;
}

/** Tasks whose name and project together contain every word typed. */
export function findTasks(tasks: Task[], projects: Project[], text: string): Task[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const names = new Map(projects.map((p) => [p.id, p.name]));
  return tasks.filter((t) => {
    const project = names.get(t.projectId ?? 0);
    const all = `${t.name} ${project ? `#${project}` : ''}`.toLowerCase();
    return words.every((w) => all.includes(w));
  });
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
      createdAt: new Date().toISOString(),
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

export async function saveNote(taskId: number, note: string): Promise<void> {
  await db.task.update(taskId, { note: note.trim() ? note : '' });
}

/** Works on the stored todos, not those on screen: another tab may have changed them. */
async function changeTodos(taskId: number, change: (todos: Todo[]) => Todo[]): Promise<void> {
  await db.transaction('rw', db.task, async () => {
    const task = await db.task.get(taskId);
    if (task) await db.task.update(taskId, { todos: change(task.todos ?? []) });
  });
}

const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim();

const append = (todos: Todo[], text: string): Todo[] => [
  ...todos,
  { id: Math.max(0, ...todos.map((t) => t.id)) + 1, text, done: false },
];

export async function addTodo(taskId: number, text: string): Promise<void> {
  const line = oneLine(text);
  if (line) await changeTodos(taskId, (todos) => append(todos, line));
}

/** Those of `from` that are not in `todos` yet, whether done or not. */
export function newTodos(todos: Todo[] = [], from: Todo[] = []): Todo[] {
  const known = new Set(todos.map((t) => t.text.toLowerCase()));
  return from.filter((t) => {
    const text = t.text.toLowerCase();
    return !known.has(text) && known.add(text);
  });
}

/** Tasks to copy todos from: those of the same project first, then the last used. */
export function copySources(tasks: Task[], task: Task, lastSessions: Map<number, string>): Task[] {
  const near = (t: Task) => !!task.projectId && t.projectId === task.projectId;
  const sources = sortByUse(
    tasks.filter((t) => t.id !== task.id && t.todos?.length && sectionOf(t) !== 'deleted'),
    lastSessions,
  );
  return [...sources.filter(near), ...sources.filter((t) => !near(t))];
}

export async function addTodos(taskId: number, texts: string[]): Promise<void> {
  await changeTodos(taskId, (todos) => texts.reduce(append, todos));
}

export async function untickTodos(taskId: number): Promise<void> {
  await changeTodos(taskId, (todos) => todos.map((t) => ({ ...t, done: false })));
}

/** A text of nothing is ignored, so that the old one is there until the todo is removed. */
export async function updateTodo(
  taskId: number,
  todoId: number,
  changes: Partial<Omit<Todo, 'id'>>,
): Promise<void> {
  const next = { ...changes };
  if (next.text !== undefined) next.text = oneLine(next.text);
  if (next.text === '') return;
  await changeTodos(taskId, (todos) => todos.map((t) => (t.id === todoId ? { ...t, ...next } : t)));
}

export async function removeTodo(taskId: number, todoId: number): Promise<void> {
  await changeTodos(taskId, (todos) => todos.filter((t) => t.id !== todoId));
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
