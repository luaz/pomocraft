import { useEffect, useRef, useState, type ComponentProps, type FormEvent } from 'react';
import type { Task, Todo } from '../db';
import { addTodo, removeTodo, saveNote, updateTodo } from '../tasks';
import { Icon } from './Icon';

/** The note of a task, then its todos. Everything is saved as it is typed. */
export function Notes(props: {
  task: Task;
  /** What to start writing. Without todos, the box for a new one is there only when asked for. */
  start?: 'note' | 'todo';
  /** Whether to have buttons to add to it. The plan has those in the options of the task. */
  canAdd?: boolean;
}) {
  const { task, start } = props;
  const [text, setText] = useState('');
  const [withNote, setWithNote] = useState(!!task.note || start === 'note');
  const [withBox, setWithBox] = useState(start === 'todo');
  const box = useRef<HTMLInputElement>(null);
  const todos = task.todos ?? [];

  // Ready for the next todo, except on touch screens, where that would bring up the keyboard.
  useEffect(() => {
    if (!start && matchMedia('(hover: hover)').matches) box.current?.focus({ preventScroll: true });
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void addTodo(task.id, text);
    setText('');
  };

  return (
    <div className="notes">
      {withNote || task.note ? (
        <SavedText
          className="note"
          aria-label="Note"
          placeholder="Links, ideas, where you stopped"
          autoFocus={start === 'note' || !task.note}
          value={task.note ?? ''}
          onSave={(value) => {
            // Stays when all of it is deleted.
            setWithNote(true);
            void saveNote(task.id, value);
          }}
        />
      ) : (
        props.canAdd && (
          <button className="add-part" onClick={() => setWithNote(true)}>
            <Icon name="plus" />
            Add note
          </button>
        )
      )}
      {todos.length > 0 && (
        <ul className="todos">
          {/* What is done goes last. One list, so that a todo keeps the focus when it moves. */}
          {[...todos.filter((t) => !t.done), ...todos.filter((t) => t.done)].map((todo) => (
            <TodoRow key={todo.id} taskId={task.id} todo={todo} />
          ))}
        </ul>
      )}
      {withBox || todos.length > 0 ? (
        <form className="add" onSubmit={submit}>
          <input
            ref={box}
            aria-label="New todo"
            placeholder="Add a todo"
            autoComplete="off"
            value={text}
            onChange={(e) => setText(e.target.value)}
            autoFocus={withBox}
          />
          <button className="icon-button" aria-label="Save todo">
            <Icon name="plus" />
          </button>
        </form>
      ) : (
        props.canAdd && (
          <button className="add-part" onClick={() => setWithBox(true)}>
            <Icon name="plus" />
            Add todo
          </button>
        )
      )}
    </div>
  );
}

/**
 * A text that is saved on every change. What is stored arrives a moment later, so it replaces the
 * text only while the person is not writing: never under their hands, but also never left out of date.
 */
function SavedText({
  value,
  onSave,
  onBlur,
  ...rest
}: Omit<ComponentProps<'textarea'>, 'value'> & {
  value: string;
  onSave: (value: string) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const writing = useRef(false);
  useEffect(() => {
    const area = ref.current!;
    if (writing.current || area.value === value) return;
    area.value = value;
  }, [value]);
  // To go on writing after what is there.
  useEffect(() => {
    const area = ref.current!;
    if (document.activeElement === area) area.setSelectionRange(value.length, value.length);
  }, []);
  return (
    <textarea
      {...rest}
      ref={ref}
      defaultValue={value}
      onChange={(e) => {
        writing.current = true;
        onSave(e.target.value);
      }}
      onBlur={(e) => {
        writing.current = false;
        onBlur?.(e);
      }}
    />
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
      <SavedText
        aria-label="Todo"
        rows={1}
        value={todo.text}
        onSave={(text) => void updateTodo(taskId, todo.id, { text })}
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
