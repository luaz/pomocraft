import { expect, test } from 'vitest';
import * as timer from '../src/timer';

const MIN = 60_000;

test('counts down from the end time, whatever happened in between', () => {
  const s = timer.begin('focus', 25, 1000);
  expect(timer.formatClock(timer.remainingMs(s, 1000))).toBe('25:00');
  expect(timer.formatClock(timer.remainingMs(s, 1000 + 10 * MIN + 500))).toBe('15:00');
  expect(timer.remainingMs(s, 1000 + 99 * MIN)).toBe(0);
  expect(timer.progress(s, 1000 + 5 * MIN)).toBeCloseTo(0.2);
});

test('a pause keeps the time left and never ends the session', () => {
  const s = timer.pause(timer.begin('focus', 25, 0), 10 * MIN);
  expect(timer.isOver(s, 100 * MIN)).toBe(false);
  const again = timer.resume(s, 60 * MIN);
  expect(timer.isPaused(again)).toBe(false);
  expect(timer.isOver(again, 74 * MIN)).toBe(false);
  expect(timer.isOver(again, 75 * MIN)).toBe(true);
});

test('focus leads to done, a break to ready, and a long absence back to the plan', () => {
  const focus = timer.begin('focus', 25, 0);
  expect(timer.finish(focus, 25 * MIN)).toEqual({ phase: 'done', at: 25 * MIN, startedAt: 0 });
  expect(timer.finish(timer.begin('break', 5, 0), 6 * MIN).phase).toBe('ready');
  expect(timer.finish(focus, 8 * 60 * MIN)).toEqual({ phase: 'idle' });
});

test('sessions over an hour show minutes past 60', () => {
  expect(timer.formatClock(90 * MIN)).toBe('90:00');
});
