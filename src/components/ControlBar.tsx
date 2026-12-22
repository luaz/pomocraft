import { backToPlan, togglePause } from '../session';
import { updateSettings, type Settings } from '../settings';
import { isPaused, isRunning, type TimerState } from '../timer';
import { Icon, type IconName } from './Icon';

function Control(props: { icon: IconName; label: string; pressed?: boolean; onClick: () => void }) {
  return (
    <button aria-label={props.label} aria-pressed={props.pressed} onClick={props.onClick}>
      <Icon name={props.icon} />
      <span>{props.label}</span>
    </button>
  );
}

function toggleFullscreen() {
  const change = document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen?.();
  change?.catch(() => {});
}

export function ControlBar(props: {
  state: TimerState;
  settings: Settings;
  feeding: boolean;
  onFeeding: () => void;
}) {
  const { state, settings } = props;
  const paused = isPaused(state);
  return (
    <nav className="bar" aria-label="Session controls">
      {isRunning(state) && (
        <Control
          icon={paused ? 'play' : 'pause'}
          label={paused ? 'Resume' : 'Pause'}
          onClick={togglePause}
        />
      )}
      {state.phase === 'focus' ? (
        <Control icon="stop" label="Stop" onClick={backToPlan} />
      ) : (
        <Control icon="plan" label="Back to plan" onClick={backToPlan} />
      )}
      <hr />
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
      {settings.scene === 'pond' && (
        <Control icon="fish" label="Feed" pressed={props.feeding} onClick={props.onFeeding} />
      )}
      <hr />
      <Control icon="fullscreen" label="Fullscreen" onClick={toggleFullscreen} />
    </nav>
  );
}
