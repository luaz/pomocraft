import { useState, type FormEvent } from 'react';
import { colorOf } from '../colors';
import { db, type Project, type Task } from '../db';
import { addProject } from '../tasks';
import { Dialog } from './Dialog';
import { Icon } from './Icon';

/** Files a task under an existing project or one created on the spot. */
export function ProjectPicker(props: { task: Task; projects: Project[]; onClose: () => void }) {
  const { task, onClose } = props;
  const [name, setName] = useState('');
  const projects = props.projects.filter((p) => p.active !== 0);
  const currentId = projects.some((p) => p.id === task.projectId) ? task.projectId : 0;

  const choose = async (projectId: number) => {
    await db.task.update(task.id, { projectId });
    onClose();
  };
  const create = async (e: FormEvent) => {
    e.preventDefault();
    if (name.trim()) await choose(await addProject(name.trim()));
  };

  return (
    <Dialog title="Set project" onClose={onClose}>
      <p>{task.name}</p>
      {projects.length > 0 && (
        <section className="choices" aria-label="Projects">
          {[...projects, undefined].map((p) => (
            <button
              key={p?.id ?? 0}
              aria-current={(p?.id ?? 0) === currentId || undefined}
              onClick={() => void choose(p?.id ?? 0)}
            >
              <i className="dot" style={{ background: colorOf(p) }} />
              {p?.name ?? 'No project'}
            </button>
          ))}
        </section>
      )}
      <form className="add" onSubmit={create}>
        <input
          aria-label="New project"
          placeholder="Create a new project"
          autoComplete="off"
          autoFocus={!projects.length}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button className="icon-button" aria-label="Create project">
          <Icon name="plus" />
        </button>
      </form>
    </Dialog>
  );
}
