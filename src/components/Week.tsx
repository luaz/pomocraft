import { useState, type CSSProperties } from 'react';
import type { Project } from '../db';
import {
  formatDuration,
  formatHours,
  sessions,
  startOfDay,
  type Average,
  type Day,
} from '../stats';
import { ProjectRing } from './ProjectRing';
import { Ring } from './Ring';
import { Tomato } from './Tomato';

/** Above this many, one tomato stands for all of them. */
const TOMATO_LIMIT = 6;

const PERIODS: [name: string, days?: number][] = [
  ['7 days', 7],
  ['30 days', 30],
  ['1 year', 365],
  ['All'],
];

/** Today and the last 7 days against the average, which opens to charts by day or by project. */
export function Week(props: { days: Day[]; average: Average; projects: Project[] }) {
  const { days, average } = props;
  const [byProject, setByProject] = useState(false);
  const [length, setLength] = useState<number | undefined>(7);
  const week = days.slice(-7);
  const today = week[6];
  const max = Math.max(1, average.count, ...week.map((d) => d.count));
  const usual = Math.max(1, today.count, Math.ceil(average.count));
  const tomatoes = usual > TOMATO_LIMIT ? 1 : usual;
  const periods = [7, 30]
    // An average of fewer days than the period itself says nothing about it.
    .filter((length) => average.count > 0 && average.days > length)
    .map((length) => {
      const count = sessions(days.slice(-length));
      const usual = average.count * length;
      return { name: `${length} days`, count, usual: Math.round(usual), ratio: count / usual };
    });
  const [sevenDays] = periods;
  return (
    <details className="week">
      <summary>
        <span className="tomatoes" title="Faded tomatoes are what is left of an average day">
          {Array.from({ length: tomatoes }, (_, i) => (
            <Tomato key={i} faded={i >= today.count} />
          ))}
        </span>
        <span className="today">
          <strong>
            {/* Closed, the tomatoes say it, unless one stands for all. */}
            <span className={usual > TOMATO_LIMIT ? undefined : 'counted'}>{today.count} </span>
            today
          </strong>
          {today.seconds > 0 && (
            <small className="when-open" title={formatDuration(today.seconds)}>
              {formatHours(today.seconds)}
            </small>
          )}
        </span>
        {sevenDays && (
          <span
            className="when-closed"
            title={`${sevenDays.count} in 7 days, average ${sevenDays.usual}`}
          >
            <Ring ratio={sevenDays.ratio} />
            <span className="sr">{sevenDays.count} in </span>7 days
            <span className="sr">, average {sevenDays.usual}</span>
          </span>
        )}
      </summary>
      <div className="views">
        <div className="tabs" role="group" aria-label="Show">
          <button aria-pressed={!byProject} onClick={() => setByProject(false)}>
            Trend
          </button>
          <button aria-pressed={byProject} onClick={() => setByProject(true)}>
            Projects
          </button>
        </div>
        {byProject && (
          <div className="periods" role="group" aria-label="Period">
            {PERIODS.map(([name, days]) => (
              <button key={name} aria-pressed={length === days} onClick={() => setLength(days)}>
                {name}
              </button>
            ))}
          </div>
        )}
      </div>
      {byProject ? (
        <ProjectRing
          projects={props.projects}
          from={length ? startOfDay(today.date, 1 - length) : undefined}
        />
      ) : (
        <>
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
            <ul
              className="rings"
              aria-label={`Against the average of the last ${average.days} days`}
            >
              {periods.map((p) => (
                <li key={p.name}>
                  <Ring ratio={p.ratio} label={`${p.count}`} />
                  <span>
                    <b>
                      <span className="sr">{p.count} in </span>
                      {p.name}
                    </b>
                    <small>Average {p.usual}</small>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </details>
  );
}
