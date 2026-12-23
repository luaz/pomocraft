import { colorOf } from '../colors';
import type { Project } from '../db';
import { useProjectTotals } from '../hooks';
import { formatDuration, formatHours, type ProjectTotal } from '../stats';

/** More than this do not fit beside the ring, so the smallest are taken together. */
const ROWS = 8;

function shares(totals: ProjectTotal[], projects: Project[]) {
  const all = totals.map((total) => {
    const project = projects.find((p) => p.id === total.projectId);
    return { ...total, name: project?.name ?? 'No project', color: colorOf(project) };
  });
  if (all.length <= ROWS) return all;
  const others = all.slice(ROWS - 1);
  return [
    ...all.slice(0, ROWS - 1),
    {
      projectId: -1,
      name: `${others.length} others`,
      color: '#4f7774',
      count: others.reduce((sum, o) => sum + o.count, 0),
      seconds: others.reduce((sum, o) => sum + o.seconds, 0),
    },
  ];
}

/** The time spent on each project since a day, or ever, as parts of a ring. */
export function ProjectRing({ projects, from }: { projects: Project[]; from?: Date }) {
  const totals = useProjectTotals(projects, from);
  if (!totals) return <div className="by-project" />;
  if (!totals.length) return <p className="by-project">No sessions in this time.</p>;

  const parts = shares(totals, projects);
  const seconds = parts.reduce((sum, p) => sum + p.seconds, 0);
  const count = parts.reduce((sum, p) => sum + p.count, 0);
  const gap = parts.length > 1 ? 1.2 : 0;
  let start = 0;
  return (
    <div className="by-project">
      <svg viewBox="0 0 92 92" aria-hidden="true">
        <g transform="rotate(-90 46 46)">
          {parts.map((p) => {
            const share = (p.seconds / seconds) * 100;
            const offset = -start;
            start += share;
            return (
              <circle
                key={p.projectId}
                cx="46"
                cy="46"
                r="39"
                pathLength="100"
                stroke={p.color}
                strokeDasharray={`${Math.max(0.5, share - gap)} 100`}
                strokeDashoffset={offset}
              >
                <title>{`${p.name}: ${formatDuration(p.seconds)}`}</title>
              </circle>
            );
          })}
        </g>
        <text x="46" y="46" dy=".35em">
          {formatHours(seconds)}
        </text>
      </svg>
      <ul aria-label={`${formatDuration(seconds)} in ${count} sessions`}>
        {parts.map((p) => (
          <li
            key={p.projectId}
            title={`${formatDuration(p.seconds)} in ${p.count} ${p.count === 1 ? 'session' : 'sessions'}`}
          >
            <i className="dot" style={{ background: p.color }} />
            <span>{p.name}</span>
            <b>{formatHours(p.seconds)}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}
