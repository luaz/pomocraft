import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { syncBackgroundSound } from './alerts';
import { Clock } from './components/Clock';
import { ControlBar } from './components/ControlBar';
import { PictureScene } from './components/PictureScene';
import { Plan } from './components/Plan';
import { PondScene } from './components/PondScene';
import { ProjectsDialog } from './components/ProjectsDialog';
import { SettingsDialog } from './components/SettingsDialog';
import { SwitchTaskDialog } from './components/SwitchTaskDialog';
import { useIdle, useProjects, useRecentPomos, useTasks, useToday } from './hooks';
import { isMine, session, startBreak, startFocus, tick, togglePause } from './session';
import { currentTask, settings, updateSettings } from './settings';
import { averagePerDay, dailyTotals } from './stats';
import { useStored } from './stored';
import { sectionOf } from './tasks';
import { formatClock, isPaused, isRunning, progress, remainingMs } from './timer';

/** The pond opens each day with this many koi; every finished session adds one. */
const FIRST_KOI = 2;
const MAX_KOI = 30;

export type DialogName = 'settings' | 'projects' | 'switch';

export function App() {
  const state = useStored(session);
  const prefs = useStored(settings);
  const taskId = useStored(currentTask);
  const tasks = useTasks();
  const projects = useProjects();
  const today = useToday();
  const recent = useRecentPomos(today);
  const [now, setNow] = useState(Date.now);
  const [dialog, setDialog] = useState<DialogName>();
  const [feeding, setFeeding] = useState(false);

  const running = isRunning(state);
  const moving = running && !isPaused(state);
  const focusView = state.phase !== 'idle';
  const task = tasks?.find((t) => t.id === taskId);
  const days = useMemo(() => dailyTotals(recent?.pomos ?? [], today, 30), [recent, today]);
  const todayCount = days[days.length - 1].count;
  const idle = useIdle(moving && state.phase === 'focus' && !dialog);

  useEffect(() => {
    const step = () => {
      setNow(Date.now());
      tick().catch((error) => console.error('Could not finish the session', error));
    };
    step();
    if (!focusView) return;
    const worker = new Worker(new URL('./ticker.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = step;
    document.addEventListener('visibilitychange', step);
    return () => {
      worker.terminate();
      document.removeEventListener('visibilitychange', step);
    };
  }, [focusView]);

  // Breaks are for feeding the fish.
  useEffect(() => setFeeding(state.phase === 'break'), [state.phase]);

  const live = moving && isMine(state);
  useEffect(() => {
    syncBackgroundSound(live);
    if (!live) return;
    const retry = () => syncBackgroundSound(true);
    window.addEventListener('pointerdown', retry);
    window.addEventListener('keydown', retry);
    return () => {
      window.removeEventListener('pointerdown', retry);
      window.removeEventListener('keydown', retry);
    };
  }, [live, prefs]);

  // A task that was completed or deleted, here or in another tab, is no longer the one to work on.
  const available = task && ['active', 'keep'].includes(sectionOf(task));
  useEffect(() => {
    if (task && !available && !focusView) currentTask.set(null);
  }, [task, available, focusView]);

  const start = () => {
    if (available) startFocus();
    else if (tasks?.some((t) => ['active', 'keep'].includes(sectionOf(t)))) setDialog('switch');
    else document.getElementById('new-task')?.focus();
  };
  const primary = state.phase === 'done' ? startBreak : start;

  // The listener stays attached and calls the newest version of this. Attaching a new one on each
  // render loses key presses: waking the hidden controls renders in the middle of the same event.
  const onSpace = useRef(() => {});
  useLayoutEffect(() => {
    onSpace.current = () => {
      if (dialog) return;
      if (isRunning(session.get())) togglePause();
      else primary();
    };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== ' ' || e.repeat) return;
      if ((e.target as Element).closest('button, input, dialog, [role=menu]')) return;
      e.preventDefault();
      onSpace.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const left = running
    ? remainingMs(state, now)
    : state.phase === 'idle'
      ? prefs.focusMinutes * 60_000
      : 0;
  const clock = formatClock(left);

  // The tab title counts down, then blinks for a while when a session or break ends.
  const over = state.phase === 'done' || state.phase === 'ready' ? state : undefined;
  const blink = over && now - over.at < 30_000 && Math.floor(now / 600) % 2 === 0;
  let title = 'PomoCraft';
  if (running)
    title = `${state.phase === 'break' ? 'Break ' : ''}${clock}${task ? ` · ${task.name}` : ''}`;
  else if (over) title = blink ? '●' : over.phase === 'done' ? 'Break time' : 'Ready';
  useEffect(() => {
    document.title = title;
  }, [title]);

  const pictures = prefs.scene === 'pictures';
  const className = ['app', focusView && 'focus', idle && 'idle', pictures && 'pictures']
    .filter(Boolean)
    .join(' ');

  return (
    <div className={className}>
      <PondScene
        moving={!pictures && focusView && !isPaused(state)}
        hidden={pictures && focusView}
        koi={Math.min(MAX_KOI, FIRST_KOI + todayCount)}
        ready={recent !== undefined}
        bloom={state.phase === 'focus' ? progress(state, now) : 1}
        feeding={feeding}
        effects={prefs.ambience}
        smooth={prefs.smoothPond}
      />
      {pictures && focusView && <PictureScene state={state} progress={progress(state, now)} />}
      <div className="shade" />

      <Plan
        hidden={focusView}
        tasks={tasks}
        projects={projects ?? []}
        days={days}
        average={averagePerDay(days, recent?.firstUse)}
        currentId={taskId}
        scene={prefs.scene}
        onScene={() => updateSettings({ scene: pictures ? 'pond' : 'pictures' })}
        onDialog={setDialog}
      />
      <Clock
        state={state}
        clock={clock}
        koi={pictures ? undefined : Math.min(MAX_KOI, FIRST_KOI + todayCount)}
        taskName={task?.name}
        settings={prefs}
        onPrimary={primary}
        onSwitch={() => setDialog('switch')}
      />
      {focusView && (
        <ControlBar
          state={state}
          settings={prefs}
          feeding={feeding}
          onFeeding={() => setFeeding(!feeding)}
        />
      )}

      {dialog === 'settings' && <SettingsDialog onClose={() => setDialog(undefined)} />}
      {dialog === 'projects' && (
        <ProjectsDialog projects={projects ?? []} onClose={() => setDialog(undefined)} />
      )}
      {dialog === 'switch' && (
        <SwitchTaskDialog
          tasks={tasks ?? []}
          projects={projects ?? []}
          onClose={() => setDialog(undefined)}
        />
      )}
    </div>
  );
}
