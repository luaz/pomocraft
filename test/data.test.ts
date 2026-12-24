import 'fake-indexeddb/auto';
import { beforeEach, expect, test } from 'vitest';
import { createBackup, parseBackup, restoreBackup } from '../src/backup';
import { nextColorId, PICK_ORDER, PROJECT_COLORS } from '../src/colors';
import { db, type Project, type Task } from '../src/db';
import { recordSession } from '../src/record';
import * as tasks from '../src/tasks';

beforeEach(() => Promise.all([db.pomo.clear(), db.task.clear(), db.project.clear()]));

const names = async (section: tasks.Section) =>
  tasks
    .sortTasks(await db.task.toArray())
    .filter((t) => tasks.sectionOf(t) === section)
    .map((t) => t.name);
const find = async (name: string) => (await db.task.filter((t) => t.name === name).first())!;

test('reads a project from the end of a new task', () => {
  expect(tasks.parseNewTask(' Cut intro #Travel vlog ')).toEqual({
    name: 'Cut intro',
    project: 'Travel vlog',
  });
  expect(tasks.parseNewTask('Fix issue #12')).toEqual({ name: 'Fix issue #12' });
  expect(tasks.parseNewTask('Learn C# basics')).toEqual({ name: 'Learn C# basics' });
  expect(tasks.parseNewTask('#Admin')).toEqual({ name: '#Admin' });
});

test('adding a task reuses, creates and restores projects', async () => {
  await tasks.addTask('One #Vlog');
  const [vlog] = await db.project.toArray();
  await db.project.update(vlog.id, { active: 0 });
  await tasks.addTask('Two #vlog');
  await tasks.addTask('Three', vlog.id);
  expect(await db.project.count()).toBe(1);
  expect((await db.project.get(vlog.id))!.active).toBe(1);
  expect((await db.task.toArray()).map((t) => t.projectId)).toEqual([vlog.id, vlog.id, vlog.id]);
  expect(await tasks.addTask('   ')).toBeUndefined();
});

test('new projects take every colour once before any comes back', () => {
  const projects: Project[] = [];
  for (const id of PICK_ORDER)
    projects.push({ id: projects.length, name: id, active: 1, colorId: nextColorId(projects) });
  expect(projects.map((p) => p.colorId)).toEqual(PICK_ORDER);
  expect([...PICK_ORDER].sort()).toEqual(Object.keys(PROJECT_COLORS).sort());
  expect(Object.keys(PROJECT_COLORS)).toContain(nextColorId(projects));
});

test('tasks move between sections, and restoring returns them to where they were', async () => {
  for (const n of ['A', 'B', 'C']) await tasks.addTask(n);
  await tasks.moveToSection(await find('A'), 'keep');
  await tasks.moveToSection(await find('A'), 'deleted');
  expect(await names('deleted')).toEqual(['A']);
  await tasks.restoreTask(await find('A'));
  expect(await names('keep')).toEqual(['A']);
  await tasks.moveToSection(await find('A'), 'active');
  expect(await names('active')).toEqual(['B', 'C', 'A']);
});

test('reordering keeps the new order', async () => {
  for (const n of ['A', 'B', 'C']) await tasks.addTask(n);
  const list = tasks.sortTasks(await db.task.toArray());
  await tasks.moveTask(list, list[0].id, list[2].id);
  expect(await names('active')).toEqual(['B', 'C', 'A']);
});

test('reads the oldest rows, which have no tags or order', () => {
  const old = { id: 1, name: 'x', active: 1 } as Task;
  expect(tasks.sectionOf(old)).toBe('active');
  expect(tasks.sectionOf({ ...old, completed: 1 })).toBe('completed');
});

test('a finished session counts once, on the task and its project', async () => {
  const id = (await tasks.addTask('One #Vlog'))!;
  const end = Date.UTC(2026, 0, 1, 10);
  await Promise.all([recordSession(end, 1500, id), recordSession(end, 1500, id)]);
  await recordSession(end + 1, 1500, id);
  expect(await db.pomo.count()).toBe(2);
  expect(await db.task.get(id)).toMatchObject({ pomoCount: 2, secondCount: 3000 });
  expect((await db.project.toArray())[0]).toMatchObject({ pomoCount: 2, secondCount: 3000 });
});

test('a backup restores everything and replaces what was there', async () => {
  const id = (await tasks.addTask('One #Vlog'))!;
  await recordSession(Date.now(), 1500, id);
  const saved = await createBackup();
  await tasks.addTask('Later');
  await restoreBackup(parseBackup(JSON.stringify(saved)));
  expect({ ...(await createBackup()), exportedAt: '' }).toEqual({ ...saved, exportedAt: '' });
});

test('todos are added, ticked, renamed and removed', async () => {
  const id = (await tasks.addTask('One'))!;
  const todos = async () => (await db.task.get(id))!.todos;
  // At once, as from two tabs: none is lost.
  await Promise.all(['a', ' b\nc ', '  '].map((text) => tasks.addTodo(id, text)));
  expect(await todos()).toEqual([
    { id: 1, text: 'a', done: false },
    { id: 2, text: 'b c', done: false },
  ]);
  await tasks.updateTodo(id, 2, { done: true });
  await tasks.updateTodo(id, 2, { text: ' ' });
  await tasks.removeTodo(id, 1);
  expect(await todos()).toEqual([{ id: 2, text: 'b c', done: true }]);
});

test('todos are copied from other tasks, those of the same project first', async () => {
  for (const n of ['A #X', 'B', 'C #X', 'Gone', 'Empty', 'Mine #X']) await tasks.addTask(n);
  for (const n of ['A', 'B', 'C', 'Gone']) {
    const { id } = await find(n);
    await tasks.addTodo(id, 'Cut');
    await tasks.addTodo(id, `Only ${n}`);
  }
  await tasks.moveToSection(await find('Gone'), 'deleted');
  await tasks.moveToSection(await find('A'), 'completed');
  const mine = await find('Mine');
  const last = new Map([
    [(await find('A')).id, '2999-01-02'],
    [(await find('B')).id, '2999-01-03'],
    [(await find('C')).id, '2999-01-01'],
  ]);
  const sources = tasks.copySources(await db.task.toArray(), mine, last);
  expect(sources.map((t) => t.name)).toEqual(['A', 'C', 'B']);

  await tasks.addTodo(mine.id, 'cut');
  await tasks.updateTodo(mine.id, 1, { done: true });
  const copied = tasks.newTodos((await find('Mine')).todos, sources[0].todos);
  expect(copied.map((t) => t.text)).toEqual(['Only A']);
  await tasks.addTodos(mine.id, ['Only A', 'More']);
  expect((await find('Mine')).todos).toEqual([
    { id: 1, text: 'cut', done: true },
    { id: 2, text: 'Only A', done: false },
    { id: 3, text: 'More', done: false },
  ]);
  await tasks.untickTodos(mine.id);
  expect((await find('Mine')).todos!.some((t) => t.done)).toBe(false);
});

test('a backup holds notes and todos, and older ones without them still open', async () => {
  const id = (await tasks.addTask('One'))!;
  const old = JSON.stringify(await createBackup());
  await tasks.addTodo(id, 'a');
  await tasks.saveNote(id, 'line 1\nline 2');
  const saved = JSON.stringify(await createBackup());
  await restoreBackup(parseBackup(old));
  expect((await db.task.get(id))!.todos).toBeUndefined();
  await restoreBackup(parseBackup(saved));
  expect(await db.task.get(id)).toMatchObject({
    note: 'line 1\nline 2',
    todos: [{ id: 1, text: 'a', done: false }],
  });
  expect(() => parseBackup(saved.replace('"text":"a"', '"text":1'))).toThrow();
});

test('a backup holds the own quotes', async () => {
  const quotes = [{ text: 'a', author: 'B' }, { text: 'c' }];
  const saved = JSON.stringify(await createBackup(quotes));
  expect(parseBackup(saved).quotes).toEqual(quotes);
  expect(parseBackup(JSON.stringify(await createBackup())).quotes).toBeNull();
  expect(() => parseBackup(saved.replace('"text":"c"', '"text":1'))).toThrow();
});

test('refuses files that are not backups', () => {
  const good = { app: 'pomocraft', version: 1, exportedAt: '', pomo: [], task: [], project: [] };
  expect(() => parseBackup('nope')).toThrow('not a PomoCraft backup');
  expect(() => parseBackup('null')).toThrow('not a PomoCraft backup');
  expect(() => parseBackup(JSON.stringify({ ...good, task: [{ id: 1 }] }))).toThrow();
  expect(() =>
    parseBackup(JSON.stringify({ ...good, pomo: [{ id: 1, timestamp: 'x' }] })),
  ).toThrow();
});

test('a restore that fails changes nothing', async () => {
  await tasks.addTask('Mine');
  const row = { id: 1, name: 'dup', active: 1 };
  const bad = {
    app: 'pomocraft',
    version: 1,
    exportedAt: '',
    pomo: [],
    task: [row, row],
    project: [],
  };
  await expect(restoreBackup(parseBackup(JSON.stringify(bad)))).rejects.toThrow();
  expect(await names('active')).toEqual(['Mine']);
});
