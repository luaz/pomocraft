import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Task, Todo } from '../db';
import { addTodo, removeTodo, saveNote, updateTodo } from '../tasks';
import { Icon } from './Icon';

/** The note of a task, then its todos. Everything is saved as it is typed. */
export function Notes({ task }: { task: Task }) {
  const [text, setText] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const todos = task.todos ?? [];
  const empty = !todos.length && !task.note;

  // Only when there is nothing to read, because on a phone this brings up the keyboard.
  useEffect(() => {
    if (empty) input.current?.focus();
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void addTodo(task.id, text);
    setText('');
  };

  const rows = (done: boolean) =>
    todos
      .filter((t) => t.done === done)
      .map((todo) => <TodoRow key={todo.id} taskId={task.id} todo={todo} />);

  return (
    <div className="notes">
      <h3>Note</h3>
      <textarea
        className="note"
        aria-label="Note"
        placeholder="Note: links, ideas, where you stopped"
        rows={4}
        defaultValue={task.note}
        onChange={(e) => void saveNote(task.id, e.target.value)}
      />
      <h3>Todos</h3>
      <ul className="todos">
        {/* One list, so that a todo keeps the focus when it moves. A new one appears above the box. */}
        {[
          ...rows(false),
          <li key="new">
            <form className="add" onSubmit={submit}>
              <input
                ref={input}
                aria-label="New todo"
                placeholder="Add a todo"
                autoComplete="off"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <button className="icon-button" aria-label="Add todo">
                <Icon name="plus" />
              </button>
            </form>
          </li>,
          ...rows(true),
        ]}
      </ul>
    </div>
  );
}

function TodoRow({ taskId, todo }: { taskId: number; todo: Todo }) {
  return (
    <li className={todo.done ? 'done' : undefined}>
      <label>
        <input
          type="checkbox"
          aria-label={todo.text}
          checked={todo.done}
          onChange={(e) => void updateTodo(taskId, todo.id, { done: e.target.checked })}
        />
      </label>
      {/* Not an input, so that a long todo wraps. */}
      <textarea
        aria-label="Todo"
        rows={1}
        defaultValue={todo.text}
        onChange={(e) => void updateTodo(taskId, todo.id, { text: e.target.value })}
        onBlur={(e) => {
          if (!e.target.value.trim()) void removeTodo(taskId, todo.id);
        }}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
          e.preventDefault();
          e.currentTarget.blur();
        }}
      />
      <button
        className="icon-button"
        aria-label={`Remove ${todo.text}`}
        onClick={() => void removeTodo(taskId, todo.id)}
      >
        <Icon name="close" />
      </button>
    </li>
  );
}
