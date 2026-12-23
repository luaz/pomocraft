import { expect, test } from 'vitest';
import { averageDay, dailyTotals, formatDuration, formatHours, projectTotals } from '../src/stats';

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h);
const pomo = (date: Date) => ({
  timestamp: date.toISOString(),
  taskId: 1,
  projectId: 0,
  pomoCount: 1,
  secondCount: 1500,
});

test('groups sessions by local day', () => {
  const pomos = [at(2026, 3, 1, 23), at(2026, 3, 2, 0), at(2026, 3, 2, 9), at(2026, 2, 1)].map(
    pomo,
  );
  const days = dailyTotals(pomos, at(2026, 3, 2), 7);
  expect(days.map((d) => d.count)).toEqual([0, 0, 0, 0, 0, 1, 2]);
  expect(days.map((d) => d.seconds)).toEqual([0, 0, 0, 0, 0, 1500, 3000]);
});

test('the average starts at the first day of use', () => {
  const days = dailyTotals(
    [at(2026, 3, 1), at(2026, 3, 2), at(2026, 3, 2)].map(pomo),
    at(2026, 3, 2),
    30,
  );
  expect(averageDay(days, at(2026, 3, 1))).toEqual({ days: 2, count: 1.5 });
  expect(averageDay(days, at(2025, 1, 1)).count).toBeCloseTo(0.1);
});

test('formats durations', () => {
  expect([0, 1500, 3600, 6000].map(formatDuration)).toEqual(['0m', '25m', '1h', '1h 40m']);
  expect([0, 1500, 3600, 6000].map(formatHours)).toEqual(['0m', '25m', '1h', '2h']);
});

test('adds up the time for each project, most first', () => {
  const projects = [
    { id: 1, name: 'A', active: 1 },
    { id: 2, name: 'B', active: 0 },
  ];
  const on = (projectId: number) => ({ ...pomo(at(2026, 3, 1)), projectId });
  // Project 9 no longer exists. Those sessions count as having none.
  expect(projectTotals([on(1), on(2), on(2), on(2), on(0), on(9)], projects)).toEqual([
    { projectId: 2, count: 3, seconds: 4500 },
    { projectId: 0, count: 2, seconds: 3000 },
    { projectId: 1, count: 1, seconds: 1500 },
  ]);
});
