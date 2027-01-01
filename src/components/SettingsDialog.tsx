import { useState } from 'react';
import { notificationPermission, notify, primeNotifications } from '../alerts';
import { createBackup, parseBackup, restoreBackup, type Backup } from '../backup';
import { download } from '../download';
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

const PERMISSION_TEXT = {
  granted: 'On. One stays on the screen when a focus or break ends.',
  default: 'Off. Turn them on to see when a focus or break ends, whatever window you are in.',
  denied:
    'Blocked by the browser. Allow them for this site with the icon beside its address, then open these settings again.',
  unsupported: 'This browser has none. The sounds and the tab title still tell you.',
};

function Notifications() {
  const [permission, setPermission] = useState(notificationPermission);
  const turnOn = async () => {
    await primeNotifications();
    setPermission(notificationPermission());
  };
  return (
    <>
      <h3>Notifications</h3>
      <p role="status">{PERMISSION_TEXT[permission]}</p>
      {permission === 'granted' && (
        <>
          <p>If a test does not appear, look at “Do not disturb” on your computer.</p>
          <div className="actions">
            <button onClick={() => notify('This is a test', 'It stays until you close it.')}>
              Show a test
            </button>
          </div>
        </>
      )}
      {permission === 'default' && (
        <div className="actions">
          <button onClick={turnOn}>Turn on</button>
        </div>
      )}
    </>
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

  const downloadBackup = async () => {
    const data = await createBackup(ownQuotes.get());
    const name = `pomocraft-${data.exportedAt.slice(0, 10)}.json`;
    download(name, 'application/json', JSON.stringify(data));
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
      <Notifications />
      <h3>Quotes</h3>
      <p>One for each focus. Write your own, or change the ones that are there.</p>
      <div className="actions">
        <button onClick={onQuotes}>Edit quotes</button>
      </div>
      <h3>Your data</h3>
      <p>Everything is stored in this browser only. Download a backup now and then.</p>
      <div className="actions">
        <button onClick={downloadBackup}>Download backup</button>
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
