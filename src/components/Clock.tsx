import { PRESETS, updateSettings, type Settings } from '../settings';
import { isPaused, type TimerState } from '../timer';

export function Clock(props: {
  state: TimerState;
  clock: string;
  /** Koi in the pond today, when the pond is the scene. */
  koi?: number;
  taskName?: string;
  settings: Settings;
  onPrimary: () => void;
  onSwitch: () => void;
}) {
  const { state, koi, settings } = props;
  const { focusMinutes, breakMinutes } = settings;
  const pond = koi !== undefined;
  const status = {
    idle: pond ? `${koi} koi in the pond today` : 'Ready when you are',
    focus: isPaused(state) ? 'Paused' : 'Focus',
    done: pond ? 'Done. A new koi has joined the pond.' : 'Done. Good job!',
    break: isPaused(state)
      ? 'Break paused'
      : pond
        ? 'Break. Click the water to feed the koi.'
        : 'Break',
    ready: 'Break over',
  }[state.phase];
  const primary = {
    idle: 'Start focus',
    done: `Take a ${breakMinutes} minute break`,
    ready: 'Start next focus',
    focus: undefined,
    break: undefined,
  }[state.phase];
  const isPreset = PRESETS.some(([f, b]) => f === focusMinutes && b === breakMinutes);
  const lengths = isPreset ? PRESETS : [...PRESETS, [focusMinutes, breakMinutes] as const];

  return (
    <main className="clock">
      <p role="status">{status}</p>
      <div className="time" role="timer" aria-label="Time left">
        {props.clock}
      </div>
      <button className="task-name" onClick={props.onSwitch} title="Switch task">
        {props.taskName ?? 'Pick a task'}
      </button>
      {primary && (
        <button className="primary" onClick={props.onPrimary}>
          {primary}
        </button>
      )}
      {state.phase === 'idle' && (
        <div className="lengths" role="group" aria-label="Focus and break minutes">
          {lengths.map(([focus, rest]) => (
            <button
              key={`${focus}/${rest}`}
              aria-label={`${focus} minutes focus, ${rest} minutes break`}
              aria-pressed={focus === focusMinutes && rest === breakMinutes}
              onClick={() => updateSettings({ focusMinutes: focus, breakMinutes: rest })}
            >
              {focus} / {rest}
            </button>
          ))}
        </div>
      )}
    </main>
  );
}
