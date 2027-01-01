import type { Task } from '../db';
import { backToPlan, togglePause } from '../session';
import { PRESETS, quoteTurn, updateSettings, type Settings } from '../settings';
import { useStored } from '../stored';
import { isPaused, isRunning, type TimerState } from '../timer';
import { Lotus, Praise } from './Celebration';
import { SessionControls } from './Controls';
import { Icon } from './Icon';
import { NotesMark } from './NotesMark';
import { QuoteLine } from './QuoteLine';
import { Teacup } from './Teacup';

/** Whole minutes, except for the sessions of seconds for testing. */
const inWords = (minutes: number) =>
  minutes < 1 ? `${Math.round(minutes * 60)} second` : `${minutes} minute`;
const inShort = (minutes: number) =>
  minutes < 1 ? `${Math.round(minutes * 60)}s` : String(minutes);

export function Clock(props: {
  state: TimerState;
  clock: string;
  /** Koi in the pond today, when the pond is the scene. */
  koi?: number;
  task?: Task;
  settings: Settings;
  /** The plan is showing beside a session that goes on. */
  planOpen: boolean;
  /** A focus has just finished. */
  celebrating: boolean;
  /** A fairy has just kicked it. */
  kicked: boolean;
  onKickOver: () => void;
  /** Sessions finished today. */
  todayCount: number;
  onPrimary: () => void;
  /** Starts the next focus without the break. */
  onSkipBreak: () => void;
  onSwitch: () => void;
  onNotes: (taskId: number) => void;
  /** Asks for a ripple at a place in the window. */
  onRipple: (x: number, y: number) => void;
}) {
  const { state, koi, settings, task } = props;
  const { focusMinutes, breakMinutes } = settings;
  const pond = koi !== undefined;
  const status = {
    idle: pond ? `${koi} koi in the pond today` : 'Ready when you are',
    focus: isPaused(state) ? 'Paused' : 'Focus',
    done: pond ? 'Focus done. A new koi has joined the pond.' : 'Focus done. Good job!',
    break: isPaused(state)
      ? 'Break paused'
      : pond
        ? 'Break. Click the water to feed the koi.'
        : 'Break',
    ready: 'Ready for the next one?',
  }[state.phase];
  /** Takes the place of the time when the timer waits for the person. */
  const headline = { done: 'Time for a break', ready: 'Break over' }[
    state.phase as 'done' | 'ready'
  ];
  const primary = {
    idle: 'Start focus',
    done: `Take a ${inWords(breakMinutes)} break`,
    ready: 'Start next focus',
    focus: props.planOpen && 'Back to focus',
    break: props.planOpen && (pond ? 'Go to the pond' : 'Full view'),
  }[state.phase];
  const quote = useStored(quoteTurn).current;
  /** The quote, or the one in the picture, replaces the word "Focus", which stays for screen readers. */
  const quoted = state.phase === 'focus' && !isPaused(state) && (!pond || !!quote);
  const isPreset = PRESETS.some(([f, b]) => f === focusMinutes && b === breakMinutes);
  const lengths = isPreset ? PRESETS : [...PRESETS, [focusMinutes, breakMinutes] as const];

  return (
    <main className="clock">
      {props.celebrating && <Lotus onRipple={props.onRipple} />}
      {props.celebrating && !props.planOpen && <Praise count={props.todayCount} koi={koi} />}
      {(state.phase === 'break' || (state.phase === 'done' && !props.celebrating)) && <Teacup />}
      <div className={quoted ? 'status quoted' : 'status'}>
        <p role="status">
          {headline && <strong>{headline}</strong>} {status}
        </p>
        {/* The pictures have words of their own. */}
        {quoted && pond && quote && (
          <QuoteLine quote={quote} startedAt={state.startedAt} onSurface={props.onRipple} />
        )}
      </div>
      {!headline && (
        <div
          className={props.kicked ? 'time kicked' : 'time'}
          role="timer"
          aria-label="Time left"
          onAnimationEnd={(e) => e.animationName === 'knocked-over' && props.onKickOver()}
        >
          {[...props.clock].map((character, i) => (
            <span key={i} className={character === ':' ? 'colon' : undefined}>
              {character}
            </span>
          ))}
        </div>
      )}
      <div className="task-line">
        <button className="task-name" onClick={props.onSwitch} title="Switch task">
          {task?.name ?? 'Pick a task'}
        </button>
        {task && (
          <button
            className="task-notes"
            aria-label="Notes and todos"
            title="Notes and todos"
            onClick={() => props.onNotes(task.id)}
          >
            {task.todos?.length ? <NotesMark task={{ ...task, note: '' }} /> : <Icon name="note" />}
          </button>
        )}
      </div>
      {primary && (
        <button className="primary" onClick={props.onPrimary}>
          {primary}
        </button>
      )}
      {!props.planOpen && isRunning(state) && <SessionControls state={state} />}
      {(state.phase === 'done' || (props.planOpen && state.phase !== 'idle')) && (
        <div className="lengths">
          {state.phase === 'done' && (
            <button onClick={props.onSkipBreak} title="Start the next focus now">
              Skip break
            </button>
          )}
          {isRunning(state) && (
            <button onClick={togglePause}>{isPaused(state) ? 'Resume' : 'Pause'}</button>
          )}
          {props.planOpen && (
            <button onClick={backToPlan}>{isRunning(state) ? 'Stop' : 'Not now'}</button>
          )}
        </div>
      )}
      {state.phase === 'idle' && (
        <div className="lengths" role="group" aria-label="Focus and break minutes">
          {lengths.map(([focus, rest]) => (
            <button
              key={`${focus}/${rest}`}
              aria-label={`${inWords(focus)} focus, ${inWords(rest)} break`}
              aria-pressed={focus === focusMinutes && rest === breakMinutes}
              onClick={() => updateSettings({ focusMinutes: focus, breakMinutes: rest })}
            >
              {inShort(focus)} / {inShort(rest)}
            </button>
          ))}
        </div>
      )}
    </main>
  );
}
