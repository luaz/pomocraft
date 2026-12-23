import { useCallback, useState, type CSSProperties, type FormEvent } from 'react';
import type { DialogName } from '../App';
import type { Project, Task } from '../db';
import { useLastSessions } from '../hooks';
import { currentTask, type Settings } from '../settings';
import { sessions, type Average, type Day } from '../stats';
import {
  addTask,
  findTasks,
  recentTasks,
  RECENT_COUNT,
  SECTIONS,
  sectionOf,
  type Section,
} from '../tasks';
import { Icon } from './Icon';
import { Menu, type MenuItem } from './Menu';
import { TaskList } from './TaskList';
import { Tomato } from './Tomato';

export function Plan(props: {
  hidden: boolean;
  tasks?: Task[];
  projects: Project[];
  days: Day[];
  average: Average;
  currentId: number | null;
  scene: Settings['scene'];
  onScene: () => void;
  onDialog: (name: DialogName) => void;
}) {
  const { tasks = [], projects } = props;
  const [section, setSection] = useState<Section>('active');
  const [showAll, setShowAll] = useState(false);
  const [draft, setDraft] = useState('');
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement>();
  const closeMenu = useCallback(() => setMenuAnchor(undefined), []);

  const inSection = tasks.filter((t) => sectionOf(t) === section);
  const lastSessions = useLastSessions(tasks);
  const finding = draft.trim() !== '';
  const long = section === 'active' && inSection.length > RECENT_COUNT;
  const short = long && !showAll && !finding;
  const visible = finding
    ? findTasks(inSection, projects, draft)
    : short
      ? recentTasks(inSection, lastSessions ?? new Map(), props.currentId)
      : inSection;

  const labelOf = (key: Section) =>
    `${SECTIONS.find((s) => s.key === key)!.label} ${tasks.filter((t) => sectionOf(t) === key).length}`;
  const menu: MenuItem[] = [
    ...SECTIONS.map(({ key }) => ({ label: labelOf(key), run: () => setSection(key) })),
    'divider',
    { label: 'Edit projects', run: () => props.onDialog('projects') },
  ];

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    // Typing the full name of a task picks it. A second one with that name is never what was meant.
    const typed = draft.trim().toLowerCase();
    const same = tasks.find(
      (t) => ['active', 'keep'].includes(sectionOf(t)) && t.name.trim().toLowerCase() === typed,
    );
    if (same) {
      currentTask.set(same.id);
      setSection(sectionOf(same));
      setDraft('');
      return;
    }
    const id = await addTask(draft);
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
          placeholder="Add or find a task, #project to file it"
          autoComplete="off"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && setDraft('')}
        />
        <button className="icon-button" aria-label="Add task">
          <Icon name="plus" />
        </button>
      </form>

      <div className="showing">
        <button
          className="section"
          aria-haspopup="menu"
          aria-label={`Showing ${labelOf(section)}`}
          onClick={(e) => setMenuAnchor(menuAnchor ? undefined : e.currentTarget)}
        >
          {labelOf(section)}
        </button>
        {short && <span>Recent first</span>}
        {menuAnchor && <Menu anchor={menuAnchor} items={menu} onClose={closeMenu} />}
      </div>

      <TaskList
        section={section}
        tasks={inSection}
        visible={visible}
        sortable={!finding && !short}
        roomy={short}
        empty={finding ? 'No task matches. Press Enter to add it.' : undefined}
        projects={projects}
        currentId={props.currentId}
        loading={!props.tasks || (short && !lastSessions)}
        footer={
          long && !finding ? (
            <button className="show-all" onClick={() => setShowAll(!showAll)}>
              {showAll ? 'Show recent only' : `Show all ${inSection.length} tasks`}
            </button>
          ) : undefined
        }
      />
      <Week days={props.days} average={props.average} />
    </section>
  );
}

/** Above this many, one tomato stands for all of them. */
const TOMATO_LIMIT = 6;

/** Today and the last 7 days against the average, which opens to charts. */
function Week({ days, average }: { days: Day[]; average: Average }) {
  const week = days.slice(-7);
  const today = week[6];
  const max = Math.max(1, average.count, ...week.map((d) => d.count));
  const usual = Math.max(1, today.count, Math.ceil(average.count));
  const tomatoes = usual > TOMATO_LIMIT ? 1 : usual;
  const periods = [
    { name: 'Today', length: 1 },
    { name: '7 days', length: 7 },
    { name: '30 days', length: 30 },
  ]
    // An average of fewer days than the period itself says nothing about it.
    .filter(({ length }) => average.count > 0 && average.days > length)
    .map(({ name, length }) => {
      const usual = average.count * length;
      return {
        name,
        count: sessions(days.slice(-length)),
        usual: length === 1 ? usual.toFixed(1) : `${Math.round(usual)}`,
        ratio: sessions(days.slice(-length)) / usual,
      };
    });
  const [day, sevenDays] = periods;
  // One scale for all, so that the average is the same line through every bar.
  const scale = Math.min(3, Math.max(1.4, ...periods.map((p) => p.ratio)));
  return (
    <details className="week">
      <summary>
        <span className="tomatoes" title="Faded tomatoes are what is left of an average day">
          {Array.from({ length: tomatoes }, (_, i) => (
            <Tomato key={i} faded={i >= today.count} />
          ))}
        </span>
        <span>
          <strong>{today.count} today</strong>
          {day && <small>average {day.usual}</small>}
        </span>
        <span className="when-closed">
          <b>{sessions(week)} in 7 days</b>
          {sevenDays && <small>average {sevenDays.usual}</small>}
        </span>
      </summary>
      <ol className="bars" aria-label="Sessions in the last 7 days">
        {week.map((d) => {
          const name = (weekday: 'long' | 'short') =>
            d === today ? 'Today' : d.date.toLocaleDateString(undefined, { weekday });
          const label = `${name('long')}: ${d.count} ${d.count === 1 ? 'session' : 'sessions'}`;
          return (
            <li key={d.date.getTime()} title={label}>
              <span className="sr">{label}</span>
              <span className="plot" aria-hidden="true">
                {d.count > 0 && <b>{d.count}</b>}
                <i style={{ height: `${(d.count / max) * 100}%` }} />
              </span>
              <span aria-hidden="true">{name('short')}</span>
            </li>
          );
        })}
        {average.count > 0 && (
          <li
            className="average"
            aria-hidden="true"
            style={{ '--level': average.count / max } as CSSProperties}
          />
        )}
      </ol>
      {periods.length > 0 && (
        <table
          className="versus"
          aria-label={`Sessions against the average of the last ${average.days} days`}
          style={{ '--average': 1 / scale } as CSSProperties}
        >
          <tbody>
            {periods.map((p) => (
              <tr key={p.name}>
                <th scope="row">{p.name}</th>
                <td>{p.count}</td>
                <td aria-hidden="true">
                  <i style={{ width: `${Math.min(1, p.ratio / scale) * 100}%` }} />
                </td>
                <td>average {p.usual}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </details>
  );
}
