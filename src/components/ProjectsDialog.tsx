import { useState, type FormEvent } from 'react';
import { colorOf, PROJECT_COLORS } from '../colors';
import { db, type Project } from '../db';
import { formatDuration, formatHours } from '../stats';
import { addProject } from '../tasks';
import { Dialog } from './Dialog';
import { Icon } from './Icon';

export function ProjectsDialog({
  projects,
  onClose,
}: {
  projects: Project[];
  onClose: () => void;
}) {
  const [name, setName] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await addProject(name.trim());
    setName('');
  };
  return (
    <Dialog title="Projects" onClose={onClose}>
      <form className="add" onSubmit={submit}>
        <input
          aria-label="New project"
          placeholder="Add a project"
          autoComplete="off"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button className="icon-button" aria-label="Add project">
          <Icon name="plus" />
        </button>
      </form>
      <ul className="projects">
        {projects.map((p) => (
          <ProjectRow key={p.id} project={p} />
        ))}
      </ul>
    </Dialog>
  );
}

function ProjectRow({ project }: { project: Project }) {
  const [picking, setPicking] = useState(false);
  const deleted = project.active === 0;
  const rename = (input: HTMLInputElement) => {
    const name = input.value.trim();
    if (!name) input.value = project.name;
    else if (name !== project.name) void db.project.update(project.id, { name });
  };
  return (
    <li className={deleted ? 'deleted' : undefined}>
      <button
        className="icon-button"
        aria-label={`Colour of ${project.name}`}
        aria-expanded={picking}
        disabled={deleted}
        onClick={() => setPicking(!picking)}
      >
        <i className="dot" style={{ background: colorOf(project) }} />
      </button>
      <input
        aria-label="Project name"
        defaultValue={project.name}
        disabled={deleted}
        onBlur={(e) => rename(e.currentTarget)}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />
      {!!project.pomoCount && (
        <span
          title={`${formatDuration(project.secondCount ?? 0)} in ${project.pomoCount} sessions`}
        >
          {formatHours(project.secondCount ?? 0)}
        </span>
      )}
      <button onClick={() => void db.project.update(project.id, { active: deleted ? 1 : 0 })}>
        {deleted ? 'Restore' : 'Delete'}
      </button>
      {picking && !deleted && (
        <div className="swatches">
          {Object.entries(PROJECT_COLORS).map(([colorId, color]) => (
            <button
              key={colorId}
              aria-label={colorId.replace('-500', '')}
              aria-pressed={project.colorId === colorId}
              style={{ background: color }}
              onClick={() => {
                void db.project.update(project.id, { colorId });
                setPicking(false);
              }}
            />
          ))}
        </div>
      )}
    </li>
  );
}
