import { colorOf } from '../colors';
import type { Project, Task } from '../db';
import { currentTask, useCurrentTaskId } from '../settings';
import { sectionOf } from '../tasks';
import { Dialog } from './Dialog';

export function SwitchTaskDialog(props: {
  tasks: Task[];
  projects: Project[];
  onClose: () => void;
}) {
  const currentId = useCurrentTaskId();
  const groups = [
    { label: 'Active', tasks: props.tasks.filter((t) => sectionOf(t) === 'active') },
    { label: 'Keep', tasks: props.tasks.filter((t) => sectionOf(t) === 'keep') },
  ].filter((g) => g.tasks.length);
  return (
    <Dialog title="Pick a task" onClose={props.onClose}>
      {!groups.length && <p>No active tasks. Add one on the plan first.</p>}
      {groups.map((group) => (
        <section key={group.label} className="choices" aria-label={group.label}>
          <h3>{group.label}</h3>
          {group.tasks.map((task) => (
            <button
              key={task.id}
              aria-current={task.id === currentId || undefined}
              onClick={() => {
                currentTask.set(task.id);
                props.onClose();
              }}
            >
              <i
                className="dot"
                style={{ background: colorOf(props.projects.find((p) => p.id === task.projectId)) }}
              />
              {task.name}
            </button>
          ))}
        </section>
      ))}
    </Dialog>
  );
}
