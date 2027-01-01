import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { playLotus, syncBackgroundSound } from './alerts';
import { CELEBRATION_MS, PetalColors, PetalsInWind } from './components/Celebration';
import { Clock } from './components/Clock';
import { PlanControl, SceneControls } from './components/Controls';
import { Fairies } from './components/Fairies';
import { NotesDialog } from './components/NotesDialog';
import { PictureScene } from './components/PictureScene';
import { Plan } from './components/Plan';
import { PondScene } from './components/PondScene';
import { ProjectsDialog } from './components/ProjectsDialog';
import { QuotesDialog } from './components/QuotesDialog';
import { SceneSettingsDialog } from './components/SceneSettingsDialog';
import { SettingsDialog } from './components/SettingsDialog';
import { SwitchTaskDialog } from './components/SwitchTaskDialog';
import { useIdle, useProjects, useRecentPomos, useTasks, useToday, useVisible } from './hooks';
import { backToPlan, isMine, session, startBreak, startFocus, tick, togglePause } from './session';
import { celebrated, currentTask, focusTurn, settings, updateSettings } from './settings';
import { AVERAGE_DAYS, averageDay, dailyTotals } from './stats';
import { useStored } from './stored';
import { sectionOf } from './tasks';
import { formatClock, isPaused, isRunning, progress, remainingMs, STALE_MS } from './timer';

/** The pond opens each day with this many koi; every finished session adds one. */
const FIRST_KOI = 2;
const MAX_KOI = 30;
/** While no timer runs. Search engines show it too, so it comes from index.html. */
const PAGE_TITLE = document.title;

/** How long a sound chosen in the settings is heard, if it is not its turn. */
const TRY_MS = 12_000;

export type DialogName = 'settings' | 'scene' | 'projects' | 'switch' | 'quotes';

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
  /** The task whose notes and todos are open over the clock. */
  const [notesId, setNotesId] = useState<number>();
  const [feeding, setFeeding] = useState(false);
  /** Looking at the plan while a session goes on. */
  const [planOpen, setPlanOpen] = useState(false);

  /** Where a quote surfaces, or a lotus opens. */
  const [drop, setDrop] = useState<{ x: number; y: number }>();
  const dropAt = useCallback((x: number, y: number) => setDrop({ x, y }), []);

  /** A fairy has kicked the clock, and its digits are not straight again yet. */
  const [kicked, setKicked] = useState(false);
  const kick = useCallback(() => setKicked(true), []);
  if (kicked && state.phase !== 'idle') setKicked(false);

  const turn = useStored(focusTurn);

  const running = isRunning(state);
  const moving = running && !isPaused(state);
  const active = state.phase !== 'idle';
  // A finished focus is celebrated once, as soon as someone can see it. Then the plan shows by
  // itself, to see the progress and choose what is next.
  const done = state.phase === 'done';
  const lastCelebrated = useStored(celebrated);
  const uncelebrated = done && lastCelebrated !== state.at;
  const celebrating = useVisible() && uncelebrated;
  const focusView = active && !planOpen && (!done || uncelebrated);
  // From the end of a focus to the start of the next, but not on another day.
  const petals = done || (state.phase !== 'focus' && lastCelebrated >= today.getTime());
  const task = tasks?.find((t) => t.id === taskId);
  const notesTask = tasks?.find((t) => t.id === notesId);
  const days = useMemo(
    () => dailyTotals(recent?.pomos ?? [], today, AVERAGE_DAYS),
    [recent, today],
  );
  const todayCount = days[days.length - 1].count;
  const idle = useIdle(focusView && moving && state.phase === 'focus' && !dialog && !notesTask);

  useEffect(() => {
    const step = () => {
      setNow(Date.now());
      tick().catch((error) => console.error('Could not finish the session', error));
    };
    step();
    if (!active) return;
    const worker = new Worker(new URL('./ticker.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = step;
    document.addEventListener('visibilitychange', step);
    return () => {
      worker.terminate();
      document.removeEventListener('visibilitychange', step);
    };
  }, [active]);

  const endCelebration = () => state.phase === 'done' && celebrated.set(state.at);
  const doneAt = celebrating ? state.at : undefined;
  const lotusSounds = celebrating && isMine(state);
  useEffect(() => {
    if (doneAt === undefined) return;
    const timer = setTimeout(() => celebrated.set(doneAt), CELEBRATION_MS);
    return () => clearTimeout(timer);
  }, [doneAt]);
  useEffect(() => {
    if (lotusSounds) return playLotus(focusTurn.get());
  }, [lotusSounds]);

  // The plan that a finished focus shows stays open through the break, also when the break cuts the
  // celebration short.
  const wasUncelebrated = useRef(false);
  useLayoutEffect(() => {
    // Unless the break is skipped: the next focus has the whole window.
    const skipped = state.phase === 'focus';
    if (!uncelebrated && !skipped && (done || wasUncelebrated.current)) setPlanOpen(true);
    wasUncelebrated.current = uncelebrated;
  }, [done, uncelebrated, state.phase]);

  // Without this, the first quote would start to surface in another font.
  useEffect(() => {
    void document.fonts.load('italic 500 30px "Cormorant Garamond"');
    void document.fonts.load('italic 500 30px "Quote Chinese"', '心');
  }, []);

  // Breaks are for feeding the fish.
  useEffect(() => setFeeding(state.phase === 'break'), [state.phase]);

  const live = moving && isMine(state);
  /** A focus or break sound just chosen in the settings, to be heard for a while. */
  const [trying, setTrying] = useState<{ place: 'focus' | 'break' }>();
  useEffect(() => {
    if (!trying) return;
    const timer = setTimeout(() => setTrying(undefined), TRY_MS);
    return () => clearTimeout(timer);
  }, [trying]);
  const place =
    dialog === 'scene' && trying
      ? trying.place
      : live && (state.phase === 'focus' || state.phase === 'break')
        ? state.phase
        : undefined;
  const ended = state.phase === 'done' || state.phase === 'ready';
  useEffect(() => {
    syncBackgroundSound(place, ended);
    if (!place) return;
    const retry = () => syncBackgroundSound(place);
    window.addEventListener('pointerdown', retry);
    window.addEventListener('keydown', retry);
    return () => {
      window.removeEventListener('pointerdown', retry);
      window.removeEventListener('keydown', retry);
    };
  }, [place, ended, prefs]);

  // A task that was completed or deleted, here or in another tab, is no longer the one to work on.
  const available = task && ['active', 'keep'].includes(sectionOf(task));
  useEffect(() => {
    if (task && !available && !active) currentTask.set(null);
  }, [task, available, active]);

  const start = () => {
    if (available) {
      startFocus();
      setPlanOpen(false);
    } else if (tasks?.some((t) => ['active', 'keep'].includes(sectionOf(t)))) setDialog('switch');
    else document.getElementById('new-task')?.focus();
  };
  const primary = running ? () => setPlanOpen(false) : done ? startBreak : start;
  const showPlan = () => {
    if (running) setPlanOpen(true);
    else if (uncelebrated) endCelebration();
    else backToPlan();
  };

  // The listener stays attached and calls the newest version of this. Attaching a new one on each
  // render loses key presses: waking the hidden controls renders in the middle of the same event.
  const keys = useRef({ space: () => {}, escape: () => {} });
  useLayoutEffect(() => {
    keys.current = {
      space: () => (isRunning(session.get()) ? togglePause() : primary()),
      escape: () => focusView && showPlan(),
    };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || document.querySelector('dialog[open]')) return;
      if ((e.target as Element).closest('input, textarea, [role=menu]')) return;
      if (e.key === 'Escape') keys.current.escape();
      if (e.key !== ' ' || (e.target as Element).closest('button')) return;
      e.preventDefault();
      keys.current.space();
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

  // The tab title counts down, then blinks for as long as a finished session or break waits.
  const over = state.phase === 'done' || state.phase === 'ready' ? state : undefined;
  const blink = over && now - over.at < STALE_MS && Math.floor(now / 600) % 2 === 0;
  let title = PAGE_TITLE;
  if (running)
    title = `${state.phase === 'break' ? 'Break ' : ''}${clock}${task ? ` · ${task.name}` : ''}`;
  else if (over) title = blink ? '●' : over.phase === 'done' ? 'Break time' : 'Ready';
  useEffect(() => {
    document.title = title;
  }, [title]);

  // So does its icon: a cup of tea from the end of a focus to the end of the break.
  const breakTime = done || state.phase === 'break';
  useEffect(() => {
    if (!breakTime) return;
    const icon = document.querySelector<HTMLLinkElement>('link[rel=icon][type="image/svg+xml"]')!;
    const logo = icon.href;
    icon.href = `${import.meta.env.BASE_URL}break.svg`;
    return () => void (icon.href = logo);
  }, [breakTime]);

  const pictures = prefs.scene === 'pictures';
  const showPicture = pictures && active && (focusView || state.phase !== 'focus');
  const className = [
    'app',
    focusView && 'focus',
    over && !uncelebrated && 'waiting',
    celebrating && 'celebrating',
    breakTime && 'break-time',
    state.phase === 'break' && 'on-break',
    idle && 'idle',
    pictures && 'pictures',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={className}>
      <PondScene
        moving={!pictures && (!prefs.syncPond || (active && !isPaused(state)))}
        hidden={showPicture}
        koi={Math.min(MAX_KOI, FIRST_KOI + todayCount)}
        ready={recent !== undefined}
        bloom={state.phase === 'focus' ? progress(state, now) : 1}
        feeding={feeding}
        touchVolume={prefs.touchVolume}
        splashVolume={live ? prefs.ambienceVolume : 0}
        smooth={prefs.smoothPond}
        frogs={prefs.frogs}
        drop={drop}
      />
      {/* The last petals of a lotus keep its colours as the next focus blows them away. */}
      <PetalColors turn={state.phase === 'focus' ? Math.max(0, turn - 1) : turn} />
      <PetalsInWind blowing={petals && !pictures} fresh={uncelebrated} />
      {showPicture && <PictureScene state={state} progress={progress(state, now)} />}
      <div className="shade" />

      <Plan
        hidden={focusView}
        tasks={tasks}
        projects={projects ?? []}
        days={days}
        average={averageDay(days, recent?.firstUse)}
        currentId={taskId}
        scene={prefs.scene}
        onScene={() => updateSettings({ scene: pictures ? 'pond' : 'pictures' })}
        onDialog={setDialog}
      />
      {focusView && <PlanControl onPlan={showPlan} />}
      <Clock
        state={state}
        clock={clock}
        koi={pictures ? undefined : Math.min(MAX_KOI, FIRST_KOI + todayCount)}
        task={task}
        settings={prefs}
        onPrimary={primary}
        onSkipBreak={start}
        planOpen={active && !focusView}
        celebrating={celebrating}
        kicked={kicked}
        onKickOver={() => setKicked(false)}
        todayCount={todayCount}
        onSwitch={() => setDialog('switch')}
        onNotes={setNotesId}
        onRipple={dropAt}
      />
      {!pictures && (
        <Fairies
          on={prefs.fairies}
          state={state}
          celebrating={celebrating}
          playing={!prefs.syncPond || moving}
          smooth={prefs.smoothPond}
          onKick={kick}
        />
      )}
      {focusView && !done && (
        <SceneControls
          settings={prefs}
          feeding={feeding}
          onFeeding={() => setFeeding(!feeding)}
          onSettings={() => setDialog('scene')}
        />
      )}

      {notesTask && <NotesDialog task={notesTask} onClose={() => setNotesId(undefined)} />}
      {dialog === 'settings' && (
        <SettingsDialog onClose={() => setDialog(undefined)} onQuotes={() => setDialog('quotes')} />
      )}
      {dialog === 'scene' && (
        <SceneSettingsDialog
          onClose={() => setDialog(undefined)}
          onQuotes={() => setDialog('quotes')}
          onTry={(place) => setTrying({ place })}
        />
      )}
      {dialog === 'quotes' && <QuotesDialog onClose={() => setDialog(undefined)} />}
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
