import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { colorOf } from '../colors';
import { db, type Project, type Task } from '../db';
import { currentTask } from '../settings';
import { formatDuration } from '../stats';
import {
  copySources,
  moveTask,
  moveToSection,
  restoreTask,
  untickTodos,
  type Section,
} from '../tasks';
import { CopyTodosDialog } from './CopyTodosDialog';
import { Icon } from './Icon';
import { Menu, type MenuItem } from './Menu';
import { Notes } from './Notes';
import { NotesMark } from './NotesMark';
import { ProjectPicker } from './ProjectPicker';
import { Tomato } from './Tomato';

const EMPTY: Record<Section, string> = {
  active: 'No tasks here. Add one above to get started.',
  keep: 'Keep recurring work here, such as email or reading.',
  completed: 'Completed tasks appear here.',
  deleted: 'Deleted tasks appear here and can be restored.',
};

interface Opened {
  id: number;
  /** What to start writing. */
  start?: 'note' | 'todo';
  at: number;
}

export function TaskList(props: {
  section: Section;
  /** The whole section, in order. */
  tasks: Task[];
  /** Those of every section, to copy todos from. */
  allTasks: Task[];
  /** The part of the section to show. */
  visible: Task[];
  /** Whether they are in the person's own order, so that moving them makes sense. */
  sortable: boolean;
  /** Taller rows, for a short list. */
  roomy: boolean;
  /** What to say when nothing is visible, in place of the section's own words. */
  empty?: string;
  /** Whether there is any task, in any section. */
  hasTasks: boolean;
  /** Shown below the last task. */
  footer?: ReactNode;
  projects: Project[];
  currentId: number | null;
  loading: boolean;
}) {
  const { section, tasks, visible, projects } = props;
  const [menu, setMenu] = useState<{ task: Task; anchor: HTMLElement }>();
  const [editingId, setEditingId] = useState<number>();
  /** One at a time, so that the list stays short. */
  const [opened, setOpened] = useState<Opened>();
  const [copyingId, setCopyingId] = useState<number>();
  const [filingId, setFilingId] = useState<number>();
  const [dragId, setDragId] = useState<number>();
  const [overId, setOverId] = useState<number>();
  const closeMenu = useCallback(() => setMenu(undefined), []);
  const copying = tasks.find((t) => t.id === copyingId);
  const filing = tasks.find((t) => t.id === filingId);
  const canPick = section === 'active' || section === 'keep';
  const canDrag = props.sortable && section !== 'deleted';

  const itemsFor = (task: Task): MenuItem[] => {
    if (section === 'deleted') return [{ label: 'Restore', run: () => void restoreTask(task) }];
    const at = visible.findIndex((t) => t.id === task.id);
    const open = (start: Opened['start']) => () =>
      setOpened({ id: task.id, start, at: Date.now() });
    const items: MenuItem[] = [
      { label: task.note ? 'Edit note' : 'Add note', run: open('note') },
      { label: 'Add todo', run: open('todo') },
    ];
    if (copySources(props.allTasks, task, new Map()).length)
      items.push({ label: 'Copy todos from…', run: () => setCopyingId(task.id) });
    if (task.todos?.some((t) => t.done))
      items.push({ label: 'Untick all todos', run: () => void untickTodos(task.id) });
    items.push('divider');
    items.push({ label: 'Rename', run: () => setEditingId(task.id) });
    items.push({ label: 'Set project', run: () => setFilingId(task.id) });
    const move = (label: string, target?: Task) =>
      target && items.push({ label, run: () => void moveTask(tasks, task.id, target.id) });
    if (props.sortable) {
      move('Move up', visible[at - 1]);
      move('Move down', visible[at + 1]);
    }
    const put = (label: string, to: Section) =>
      to !== section && items.push({ label, run: () => void moveToSection(task, to) });
    items.push('divider');
    put('Mark active', 'active');
    put('Keep', 'keep');
    put('Mark completed', 'completed');
    put('Delete', 'deleted');
    return items;
  };

  const rename = (task: Task, value: string) => {
    setEditingId(undefined);
    const name = value.trim();
    if (name && name !== task.name) void db.task.update(task.id, { name });
  };

  if (!visible.length) {
    return (
      <div className="tasks empty">
        {props.loading ? '' : (props.empty ?? EMPTY[section])}
        {/* For someone new, and for search engines, which find the page through this link. */}
        {!props.loading && !props.hasTasks && (
          <p>
            New here? <a href="/about">See how PomoCraft works</a>
          </p>
        )}
      </div>
    );
  }

  return (
    <>
      <ul className={props.roomy ? 'tasks roomy' : 'tasks'}>
        {visible.map((task) => {
          const project = projects.find((p) => p.id === task.projectId);
          const current = task.id === props.currentId;
          const open = task.id === opened?.id && section !== 'deleted';
          const hasNotes = !!task.note || !!task.todos?.length;
          const className = [
            current && 'current',
            open && 'open',
            menu?.task.id === task.id && 'menu-open',
            overId === task.id && dragId !== task.id && 'over',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <li
              key={task.id}
              className={className}
              // Dragging would get in the way of selecting text in the note.
              draggable={canDrag && !open && editingId !== task.id}
              onDragStart={(e) => {
                setDragId(task.id);
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', task.name);
              }}
              onDragOver={(e) => {
                if (dragId === undefined) return;
                e.preventDefault();
                setOverId(task.id);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragId !== undefined) void moveTask(tasks, dragId, task.id);
              }}
              onDragEnd={() => {
                setDragId(undefined);
                setOverId(undefined);
              }}
            >
              <div className="row">
                {editingId === task.id ? (
                  <input
                    aria-label="Task name"
                    defaultValue={task.name}
                    autoFocus
                    onBlur={(e) => rename(task, e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') e.currentTarget.blur();
                      if (e.key === 'Escape') setEditingId(undefined);
                    }}
                  />
                ) : (
                  <>
                    <i className="dot" style={{ background: colorOf(project) }} />
                    <div className="name">
                      {canPick ? (
                        <button
                          className="pick"
                          aria-current={current || undefined}
                          onClick={() => currentTask.set(task.id)}
                        >
                          {task.name}
                        </button>
                      ) : (
                        <span>{task.name}</span>
                      )}
                      {section === 'deleted' ? (
                        <small>{project?.name ?? 'No project'}</small>
                      ) : (
                        <button
                          className={project ? 'project' : 'project none'}
                          aria-label={`Project of ${task.name}: ${project?.name ?? 'none'}`}
                          onClick={() => setFilingId(task.id)}
                        >
                          {/* A project with the task's own name would only repeat it. */}
                          {project?.name === task.name ? '' : (project?.name ?? 'Set project')}
                        </button>
                      )}
                      {section !== 'deleted' && (hasNotes || open) && (
                        <button
                          className="mark"
                          aria-label={`Notes and todos of ${task.name}`}
                          aria-expanded={open}
                          title="Notes and todos"
                          onClick={() =>
                            setOpened(open ? undefined : { id: task.id, at: Date.now() })
                          }
                        >
                          <NotesMark task={task} />
                          <Icon name="down" />
                        </button>
                      )}
                    </div>
                    {!!task.pomoCount && (
                      <span className="count" title={formatDuration(task.secondCount ?? 0)}>
                        {task.pomoCount}
                        <span className="sr"> {task.pomoCount === 1 ? 'session' : 'sessions'}</span>
                        <Tomato />
                      </span>
                    )}
                  </>
                )}
                <button
                  className="icon-button options"
                  aria-label={`Options for ${task.name}`}
                  aria-haspopup="menu"
                  onClick={(e) =>
                    setMenu(
                      menu?.task.id === task.id ? undefined : { task, anchor: e.currentTarget },
                    )
                  }
                >
                  <Icon name="more" />
                </button>
              </div>
              {open && (
                <OpenNotes
                  // Asking to add something starts over, with the focus there.
                  key={opened.at}
                  task={task}
                  start={opened.start}
                  onClose={() => setOpened(undefined)}
                />
              )}
            </li>
          );
        })}
        {props.footer && <li className="footer">{props.footer}</li>}
        {menu && <Menu anchor={menu.anchor} items={itemsFor(menu.task)} onClose={closeMenu} />}
      </ul>
      {copying && (
        <CopyTodosDialog
          task={copying}
          tasks={props.allTasks}
          projects={projects}
          onCopied={() => {
            setCopyingId(undefined);
            setOpened({ id: copying.id, at: Date.now() });
          }}
          onClose={() => setCopyingId(undefined)}
        />
      )}
      {filing && (
        <ProjectPicker task={filing} projects={projects} onClose={() => setFilingId(undefined)} />
      )}
    </>
  );
}

/** The todos and the note under their task. */
function OpenNotes(props: Pick<Opened, 'start'> & { task: Task; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    void ref.current!.scrollIntoView({ block: 'nearest' });
  }, []);
  return (
    <div
      ref={ref}
      onKeyDown={(e) => {
        // While composing, Escape only cancels what is being composed.
        if (e.key === 'Escape' && !e.nativeEvent.isComposing) props.onClose();
      }}
    >
      <Notes task={props.task} start={props.start} />
    </div>
  );
}
