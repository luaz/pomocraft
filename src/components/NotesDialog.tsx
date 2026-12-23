import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Task, Todo } from '../db';
import { addTodo, removeTodo, saveNote, updateTodo } from '../tasks';
import { Dialog } from './Dialog';
import { Icon } from './Icon';

/** The todos and the note of a task. Everything is saved as it is typed. */
export function NotesDialog({ task, onClose }: { task: Task; onClose: () => void }) {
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

  return (
    <Dialog title={task.name} className="notes" onClose={onClose}>
      <h3>Todos</h3>
      {todos.length > 0 && (
        <ul className="todos">
          {todos.map((todo) => (
            <TodoRow key={todo.id} taskId={task.id} todo={todo} />
          ))}
        </ul>
      )}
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
      <h3>Note</h3>
      <textarea
        aria-label="Note"
        placeholder="Links, ideas, where you stopped"
        rows={4}
        defaultValue={task.note}
        onChange={(e) => void saveNote(task.id, e.target.value)}
      />
    </Dialog>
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
