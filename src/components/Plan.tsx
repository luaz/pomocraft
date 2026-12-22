import { useState, type FormEvent } from 'react';
import type { DialogName } from '../App';
import { colorOf } from '../colors';
import type { Project, Task } from '../db';
import { currentTask, type Settings } from '../settings';
import { formatDuration, type Day } from '../stats';
import { addTask, SECTIONS, sectionOf, type Section } from '../tasks';
import { Icon } from './Icon';
import { TaskList } from './TaskList';

export function Plan(props: {
  hidden: boolean;
  tasks?: Task[];
  projects: Project[];
  days: Day[];
  average: number;
  currentId: number | null;
  scene: Settings['scene'];
  onScene: () => void;
  onDialog: (name: DialogName) => void;
}) {
  const { tasks = [], projects } = props;
  const [section, setSection] = useState<Section>('active');
  const [filter, setFilter] = useState<number | null>(null);
  const [draft, setDraft] = useState('');

  const activeProjects = projects.filter((p) => p.active !== 0);
  const projectId = activeProjects.some((p) => p.id === filter) ? filter : null;
  const inSection = tasks.filter((t) => sectionOf(t) === section);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const id = await addTask(draft, projectId ?? 0);
    if (id === undefined) return;
    setDraft('');
    setSection('active');
    if (currentTask.get() === null) currentTask.set(id);
  };

  return (
    <section className="plan" aria-label="Plan" inert={props.hidden}>
      <header>
        <h1>PomoCraft</h1>
        <div>
          <button onClick={props.onScene}>
            Scene: {props.scene === 'pond' ? 'Koi pond' : 'Pictures'}
          </button>
          <button
            className="icon-button"
            aria-label="Settings"
            onClick={() => props.onDialog('settings')}
          >
            <Icon name="settings" />
          </button>
        </div>
      </header>

      <form className="add" onSubmit={submit}>
        <input
          id="new-task"
          aria-label="New task"
          placeholder="Add a task, #project to file it"
          autoComplete="off"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button className="icon-button" aria-label="Add task">
          <Icon name="plus" />
        </button>
      </form>

      <div className="tabs" role="group" aria-label="Task status">
        {SECTIONS.map(({ key, label }) => (
          <button key={key} aria-pressed={key === section} onClick={() => setSection(key)}>
            {label} {tasks.filter((t) => sectionOf(t) === key).length}
          </button>
        ))}
      </div>

      <div className="chips" role="group" aria-label="Projects">
        <button aria-pressed={projectId === null} onClick={() => setFilter(null)}>
          All projects
        </button>
        {activeProjects.map((p) => (
          <button key={p.id} aria-pressed={projectId === p.id} onClick={() => setFilter(p.id)}>
            <i className="dot" style={{ background: colorOf(p) }} />
            {p.name}
          </button>
        ))}
        <button onClick={() => props.onDialog('projects')}>Edit projects</button>
      </div>

      <TaskList
        section={section}
        tasks={inSection}
        visible={
          projectId === null ? inSection : inSection.filter((t) => t.projectId === projectId)
        }
        projects={projects}
        currentId={props.currentId}
        loading={!props.tasks}
      />
      <Week days={props.days} average={props.average} />
    </section>
  );
}

function Week({ days, average }: { days: Day[]; average: number }) {
  const week = days.slice(-7);
  const [yesterday, today] = week.slice(-2);
  const total = week.reduce((sum, d) => sum + d.count, 0);
  const seconds = week.reduce((sum, d) => sum + d.seconds, 0);
  const max = Math.max(1, ...week.map((d) => d.count));
  return (
    <div className="week">
      <p>
        <strong>{today.count} today</strong>
        {today.count > 0 && <>{formatDuration(today.seconds)} focused, </>}
        {yesterday.count} yesterday
        <br />
        {total} in 7 days ({formatDuration(seconds)})
        <br />
        {average.toFixed(1)} a day over 30 days
      </p>
      <ol className="bars" aria-label="Sessions in the last 7 days">
        {week.map((d) => {
          const name = d.date.toLocaleDateString(undefined, { weekday: 'long' });
          const label = `${name}: ${d.count} sessions, ${formatDuration(d.seconds)}`;
          return (
            <li key={d.date.getTime()} title={label}>
              <span className="sr">{label}</span>
              <i style={{ height: `${(d.count / max) * 100}%` }} />
              <span aria-hidden="true">
                {d.date.toLocaleDateString(undefined, { weekday: 'narrow' })}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
