import { useState, type FormEvent } from 'react';
import { colorOf } from '../colors';
import type { Project, Task } from '../db';
import { useLastSessions } from '../hooks';
import { addTodos, copySources, newTodos } from '../tasks';
import { Dialog } from './Dialog';
import { Icon } from './Icon';

const inWords = (count: number) => `${count} ${count === 1 ? 'todo' : 'todos'}`;

/** Copies todos from another task: first which task, then which of its todos. */
export function CopyTodosDialog(props: {
  task: Task;
  tasks: Task[];
  projects: Project[];
  onCopied: () => void;
  onClose: () => void;
}) {
  const { task, tasks } = props;
  const [sourceId, setSourceId] = useState<number>();
  /** The todos of the source to leave out. */
  const [without, setWithout] = useState<number[]>([]);
  const lastSessions = useLastSessions(tasks.filter((t) => t.todos?.length));
  const source = tasks.find((t) => t.id === sourceId);

  if (!source) {
    return (
      <Dialog title="Copy todos from" onClose={props.onClose}>
        <section className="choices" aria-label="Tasks with todos">
          {lastSessions &&
            copySources(tasks, task, lastSessions).map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  setSourceId(t.id);
                  setWithout([]);
                }}
              >
                <i
                  className="dot"
                  style={{ background: colorOf(props.projects.find((p) => p.id === t.projectId)) }}
                />
                <span>{t.name}</span>
                <small>{inWords(t.todos!.length)}</small>
              </button>
            ))}
        </section>
      </Dialog>
    );
  }

  const offered = newTodos(task.todos, source.todos);
  const chosen = offered.filter((t) => !without.includes(t.id));
  const skipped = source.todos!.length - offered.length;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    await addTodos(
      task.id,
      chosen.map((t) => t.text),
    );
    props.onCopied();
  };

  return (
    <Dialog title={`Copy from ${source.name}`} onClose={props.onClose}>
      <form className="copy" onSubmit={submit}>
        {offered.map((todo) => (
          <label key={todo.id}>
            <input
              type="checkbox"
              checked={!without.includes(todo.id)}
              onChange={(e) =>
                setWithout(
                  e.target.checked ? without.filter((id) => id !== todo.id) : [...without, todo.id],
                )
              }
            />
            {todo.text}
          </label>
        ))}
        {skipped > 0 && <p>{inWords(skipped)} left out, already on this task.</p>}
        <div>
          <button type="button" onClick={() => setSourceId(undefined)}>
            <Icon name="back" />
            Other tasks
          </button>
          <button className="submit" disabled={!chosen.length}>
            Add {inWords(chosen.length)}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
