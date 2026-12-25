import { backToPlan, togglePause } from '../session';
import { updateSettings, type Settings } from '../settings';
import { isPaused, type TimerState } from '../timer';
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

/** The way to the plan, in the corner that the plan slides in from. A running session goes on. */
export function PlanControl({ onPlan }: { onPlan: () => void }) {
  return (
    <nav className="bar plan-bar" aria-label="Plan">
      <button aria-label="Back to plan" title="Back to plan (Esc)" onClick={onPlan}>
        <Icon name="back" />
        Plan
      </button>
    </nav>
  );
}

/** The buttons for a running timer. They sit under the clock. */
export function SessionControls({ state }: { state: TimerState }) {
  const paused = isPaused(state);
  return (
    <nav className="bar" aria-label="Timer controls">
      <Control
        icon={paused ? 'play' : 'pause'}
        label={paused ? 'Resume' : 'Pause'}
        onClick={togglePause}
      />
      <Control icon="stop" label="Stop" onClick={backToPlan} />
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
      {settings.scene === 'pond' && (
        <Control
          icon="frog"
          label="Frogs"
          pressed={settings.frogs}
          onClick={() => updateSettings({ frogs: !settings.frogs })}
        />
      )}
      {settings.scene === 'pond' && (
        <Control
          icon="fairy"
          label="Fairies"
          pressed={settings.fairies}
          onClick={() => updateSettings({ fairies: !settings.fairies })}
        />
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
