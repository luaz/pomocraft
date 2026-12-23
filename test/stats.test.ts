import { expect, test } from 'vitest';
import { averageDay, dailyTotals, formatDuration } from '../src/stats';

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
  expect(days[6].seconds).toBe(3000);
});

test('the average starts at the first day of use', () => {
  const days = dailyTotals(
    [at(2026, 3, 1), at(2026, 3, 2), at(2026, 3, 2)].map(pomo),
    at(2026, 3, 2),
    30,
  );
  expect(averageDay(days, at(2026, 3, 1))).toEqual({ days: 2, count: 1.5, seconds: 2250 });
  expect(averageDay(days, at(2025, 1, 1)).count).toBeCloseTo(0.1);
});

test('formats durations', () => {
  expect([0, 1500, 3600, 6000].map(formatDuration)).toEqual(['0m', '25m', '1h', '1h 40m']);
});
