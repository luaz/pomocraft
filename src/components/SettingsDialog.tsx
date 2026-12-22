import { useState } from 'react';
import { createBackup, parseBackup, restoreBackup, type Backup } from '../backup';
import { clampMinutes, currentTask, settings, updateSettings, type Settings } from '../settings';
import { useStored } from '../stored';
import { Dialog } from './Dialog';

type KeysOf<T> = { [K in keyof Settings]: Settings[K] extends T ? K : never }[keyof Settings];

function Minutes({ label, name }: { label: string; name: 'focusMinutes' | 'breakMinutes' }) {
  const saved = useStored(settings)[name];
  return (
    <label>
      {label}
      <input
        key={saved}
        type="number"
        inputMode="numeric"
        min={1}
        max={180}
        defaultValue={saved}
        onBlur={(e) => {
          const value = clampMinutes(e.target.valueAsNumber);
          e.target.value = String(value);
          updateSettings({ [name]: value });
        }}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />
    </label>
  );
}

function Toggle({ label, name }: { label: string; name: KeysOf<boolean> }) {
  return (
    <label>
      {label}
      <input
        type="checkbox"
        checked={useStored(settings)[name]}
        onChange={(e) => updateSettings({ [name]: e.target.checked })}
      />
    </label>
  );
}

function Volume({ label, name }: { label: string; name: 'musicVolume' | 'ambienceVolume' }) {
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

export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const [backup, setBackup] = useState<Backup>();
  const [message, setMessage] = useState('');

  const download = async () => {
    const data = await createBackup();
    const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `pomocraft-${data.exportedAt.slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const choose = async (file?: File) => {
    setBackup(undefined);
    setMessage('');
    if (!file) return;
    try {
      setBackup(parseBackup(await file.text()));
    } catch (error) {
      setMessage((error as Error).message);
    }
  };

  const restore = async () => {
    try {
      await restoreBackup(backup!);
      currentTask.set(null);
      setMessage('Backup restored.');
    } catch {
      setMessage('The backup could not be restored. Nothing was changed.');
    }
    setBackup(undefined);
  };

  return (
    <Dialog title="Settings" onClose={onClose}>
      <div className="fields">
        <Minutes label="Focus minutes" name="focusMinutes" />
        <Minutes label="Break minutes" name="breakMinutes" />
        <Toggle label="Start, progress and finish chimes" name="chimes" />
        <Volume label="Music volume" name="musicVolume" />
        <Volume label="Ambience volume" name="ambienceVolume" />
        <Toggle label="Smoother pond (uses more power)" name="smoothPond" />
      </div>
      <h3>Your data</h3>
      <p>Everything is stored in this browser only. Download a backup now and then.</p>
      <div className="actions">
        <button onClick={download}>Download backup</button>
        <label className="button">
          Restore backup
          <input
            type="file"
            accept="application/json,.json"
            className="sr"
            onChange={(e) => {
              void choose(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
      </div>
      {backup && (
        <div className="confirm" role="alert">
          <p>
            Replace everything in this browser with {backup.pomo.length} sessions and{' '}
            {backup.task.length} tasks from {new Date(backup.exportedAt).toLocaleDateString()}?
          </p>
          <div className="actions">
            <button onClick={restore}>Replace everything</button>
            <button onClick={() => setBackup(undefined)}>Cancel</button>
          </div>
        </div>
      )}
      <p role="status">{message}</p>
      <p className="version">PomoCraft {__APP_VERSION__}</p>
    </Dialog>
  );
}
