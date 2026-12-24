import { expect, test } from 'vitest';
import { createSway, PICTURE } from '../src/pond/plants';

const FRAME = 1 / 16;

test('the plants sway a little, and never so far that the picture folds over itself', () => {
  const { points, offsets, triangles, update } = createSway();
  const x = (p: number) => points[p].x + (offsets[p * 2] ?? 0);
  const y = (p: number) => points[p].y + (offsets[p * 2 + 1] ?? 0);
  let farthest = 0,
    smallest = Infinity;
  for (let i = 0; i < 16 * 60; i++) {
    update(FRAME);
    for (const offset of offsets) farthest = Math.max(farthest, Math.abs(offset));
    if (i % 8) continue;
    for (let t = 0; t < triangles.length; t += 3) {
      const [a, b, c] = [triangles[t], triangles[t + 1], triangles[t + 2]];
      const area = (x(b) - x(a)) * (y(c) - y(a)) - (y(b) - y(a)) * (x(c) - x(a));
      smallest = Math.min(smallest, area);
    }
  }
  expect(farthest).toBeGreaterThan(4);
  expect(farthest).toBeLessThan(10);
  expect(smallest).toBeGreaterThan(0);
});

test('without wind nothing moves', () => {
  const { offsets, update } = createSway(true);
  update(FRAME);
  expect(offsets.every((offset) => offset === 0)).toBe(true);
});

test('tells a plant from a lily pad and from the open water', () => {
  const { plantAt } = createSway();
  expect(plantAt(PICTURE.width / 2, PICTURE.height / 2)).toBeUndefined();
  expect(plantAt(102, 700)).toBe('pad');
  expect(plantAt(345, 72)).toBe('plant');
});
