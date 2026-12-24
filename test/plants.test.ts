import { expect, test } from 'vitest';
import { createSway, PICTURE } from '../src/pond/plants';

test('the plants sway a little, at different times, and never far', () => {
  const { points, offsets, update } = createSway();
  const most = new Float32Array(offsets.length / 2);
  const first = offsets.slice();
  for (let i = 0; i < 16 * 120; i++) {
    update(1 / 16);
    for (let p = 0; p < most.length; p++)
      most[p] = Math.max(most[p], Math.hypot(offsets[p * 2], offsets[p * 2 + 1]));
  }
  expect(Math.max(...most)).toBeGreaterThan(5);
  expect(Math.max(...most)).toBeLessThan(10);
  expect(offsets).not.toEqual(first);
  // Where the plants blend into the background, nothing moves: that would show double.
  for (let p = 0; p < most.length; p++) if (points[p * 3 + 2] === 0) expect(most[p]).toBe(0);
});

test('the picture never folds over itself, also when touched', () => {
  const { points, offsets, triangles, update, touch } = createSway();
  const x = (p: number) => points[p * 3] + offsets[p * 2];
  const y = (p: number) => points[p * 3 + 1] + offsets[p * 2 + 1];
  const smallest = () => {
    let least = Infinity;
    for (let t = 0; t < triangles.length; t += 3) {
      const [a, b, c] = [triangles[t], triangles[t + 1], triangles[t + 2]];
      const area = (x(b) - x(a)) * (y(c) - y(a)) - (y(b) - y(a)) * (x(c) - x(a));
      least = Math.min(least, area);
    }
    return least;
  };
  for (let i = 0; i < 16 * 20; i++) {
    if (i % 40 === 0)
      for (let px = 0; px < PICTURE.width; px += 25)
        for (let py = 0; py < PICTURE.height; py += 25) touch(px, py);
    update(1 / 16);
    expect(smallest()).toBeGreaterThan(0);
  }
});

test('a touch tells a plant from a lily pad and from the open water, and swings it', () => {
  // Without wind only the touch moves anything.
  const { offsets, update, touch } = createSway(true);
  const reach = () => Math.max(...offsets.map(Math.abs));
  update(1 / 16);
  expect(reach()).toBe(0);
  expect(touch(PICTURE.width / 2, PICTURE.height / 2)).toBeUndefined();
  expect(touch(102, 700)).toBe('pad');
  expect(touch(345, 72)).toBe('plant');
  update(1 / 16);
  update(1 / 16);
  expect(reach()).toBeGreaterThan(2);
  for (let i = 0; i < 16 * 8; i++) update(1 / 16);
  expect(reach()).toBeLessThan(0.1);
});
