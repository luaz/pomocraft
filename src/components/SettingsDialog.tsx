import { useState } from 'react';
import { createBackup, parseBackup, restoreBackup, type Backup } from '../backup';
import { clampMinutes, currentTask, ownQuotes, settings, updateSettings } from '../settings';
import { useStored } from '../stored';
import { Dialog } from './Dialog';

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

export function SettingsDialog({
  onClose,
  onQuotes,
}: {
  onClose: () => void;
  onQuotes: () => void;
}) {
  const { chimes } = useStored(settings);
  const [backup, setBackup] = useState<Backup>();
  const [message, setMessage] = useState('');

  const download = async () => {
    const data = await createBackup(ownQuotes.get());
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
      if (backup!.quotes !== undefined) ownQuotes.set(backup!.quotes);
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
        <label>
          Chimes and reminder sounds
          <input
            type="checkbox"
            checked={chimes}
            onChange={(e) => updateSettings({ chimes: e.target.checked })}
          />
        </label>
      </div>
      <h3>Quotes</h3>
      <p>One for each focus, from our collection and your own list.</p>
      <div className="actions">
        <button onClick={onQuotes}>Edit quotes</button>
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
      <p className="version">
        PomoCraft {__APP_VERSION__} ·{' '}
        <a href="/about" target="_blank">
          About
        </a>
      </p>
    </Dialog>
  );
}
