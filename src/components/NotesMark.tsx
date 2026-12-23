import type { Task } from '../db';
import { Icon } from './Icon';

/** What a task holds: how many of its todos are done, and whether it has a note. */
export function NotesMark({ task }: { task: Task }) {
  const todos = task.todos ?? [];
  return (
    <>
      {todos.length > 0 && (
        <>
          <Icon name="todo" />
          {todos.filter((t) => t.done).length}/{todos.length}
        </>
      )}
      {task.note && <Icon name="note" />}
    </>
  );
}
