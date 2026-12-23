import { backToPlan, togglePause } from '../session';
import { updateSettings, type Settings } from '../settings';
import { isPaused, isRunning, type TimerState } from '../timer';
import { Icon, type IconName } from './Icon';

function Control(props: {
  icon: IconName;
  label: string;
  /** Shows the label only on hover. */
  iconOnly?: boolean;
  pressed?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      aria-label={props.label}
      aria-pressed={props.pressed}
      title={props.iconOnly ? props.label : undefined}
      onClick={props.onClick}
    >
      <Icon name={props.icon} />
      {!props.iconOnly && <span>{props.label}</span>}
    </button>
  );
}

function toggleFullscreen() {
  const change = document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen?.();
  change?.catch(() => {});
}

/** The buttons for the timer. They sit under the clock. */
export function SessionControls(props: {
  state: TimerState;
  /** Shows the plan. A running session goes on. */
  onPlan: () => void;
}) {
  const { state } = props;
  const paused = isPaused(state);
  return (
    <nav className="bar" aria-label="Timer controls">
      {isRunning(state) && (
        <>
          <Control
            icon={paused ? 'play' : 'pause'}
            label={paused ? 'Resume' : 'Pause'}
            onClick={togglePause}
          />
          <Control icon="stop" label="Stop" onClick={backToPlan} />
        </>
      )}
      <Control icon="plan" label="Back to plan" onClick={props.onPlan} />
    </nav>
  );
}

/** The buttons for the pond or picture and its sound. They sit at the bottom of the window. */
export function SceneControls(props: {
  settings: Settings;
  feeding: boolean;
  onFeeding: () => void;
  onSettings: () => void;
}) {
  const { settings } = props;
  return (
    <nav className="bar scene-bar" aria-label="Scene controls">
      {settings.scene === 'pond' && (
        <Control icon="fish" label="Feed" pressed={props.feeding} onClick={props.onFeeding} />
      )}
      <Control
        icon="music"
        label="Music"
        pressed={settings.music}
        onClick={() => updateSettings({ music: !settings.music })}
      />
      <Control
        icon="water"
        label="Ambience"
        pressed={settings.ambience}
        onClick={() => updateSettings({ ambience: !settings.ambience })}
      />
      <Control icon="settings" label="Settings" iconOnly onClick={props.onSettings} />
      <Control icon="fullscreen" label="Fullscreen" iconOnly onClick={toggleFullscreen} />
    </nav>
  );
}
