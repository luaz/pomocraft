import { settings, updateSettings } from '../settings';
import { useStored } from '../stored';
import { Dialog } from './Dialog';
import { Icon } from './Icon';

type VolumeName = 'musicVolume' | 'ambienceVolume' | 'touchVolume';

function Volume({ label, name }: { label: string; name: VolumeName }) {
  return (
    <label>
      {label}
      <input
        type="range"
        min={0}
        max={100}
        value={useStored(settings)[name]}
        onChange={(e) => updateSettings({ [name]: e.target.valueAsNumber })}
      />
    </label>
  );
}

/** Opens just above the scene controls, so that changes to the pond can be seen. */
export function SceneSettingsDialog({
  onClose,
  onQuotes,
}: {
  onClose: () => void;
  onQuotes: () => void;
}) {
  const { scene, smoothPond, syncPond, fairies } = useStored(settings);
  const pond = scene === 'pond';
  return (
    <Dialog
      title={pond ? 'Pond settings' : 'Sound settings'}
      className="scene-settings"
      onClose={onClose}
    >
      <div className="fields">
        <Volume label="Music volume" name="musicVolume" />
        <Volume label="Ambience volume" name="ambienceVolume" />
        {pond && <Volume label="Touch volume" name="touchVolume" />}
        {pond && (
          <label>
            Pause the pond with the timer
            <input
              type="checkbox"
              checked={syncPond}
              onChange={(e) => updateSettings({ syncPond: e.target.checked })}
            />
          </label>
        )}
        {pond && (
          <label>
            Fairies
            <input
              type="checkbox"
              checked={fairies}
              onChange={(e) => updateSettings({ fairies: e.target.checked })}
            />
          </label>
        )}
        {pond && (
          <div className="modes" role="group" aria-label="Pond mode">
            <button
              aria-pressed={!smoothPond}
              onClick={() => updateSettings({ smoothPond: false })}
            >
              Chill<small>Saves power</small>
            </button>
            <button aria-pressed={smoothPond} onClick={() => updateSettings({ smoothPond: true })}>
              Performance<small>Smooth and sharp</small>
            </button>
          </div>
        )}
        {pond && (
          <button className="to-quotes" onClick={onQuotes}>
            Edit quotes
            <Icon name="next" />
          </button>
        )}
      </div>
    </Dialog>
  );
}
