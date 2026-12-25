import { expect, test, vi } from 'vitest';
import { createFrogs, type Pad } from '../src/pond/frogs';

const pad = (x: number, y: number, radius = 30): Pad => ({
  x,
  y,
  radius,
  drift: 0,
  flower: false,
  flowerX: 0,
  flowerY: 0,
});
const water = () => ({ distance: 100 });

function pond(pads: Pad[], clearance: (x: number, y: number) => { distance: number } = water) {
  const splash = vi.fn(),
    land = vi.fn();
  const greet = vi.fn();
  const pondFrogs = createFrogs({
    pads,
    clearance,
    ripple: () => {},
    splash,
    land,
    greet,
    calm: false,
  });
  pondFrogs.show(true);
  return { ...pondFrogs, passing: () => pondFrogs.passing, splash, land, greet };
}

test('frogs hop and swim for an hour without ever sharing a pad', () => {
  const pads = [
    pad(100, 100),
    pad(170, 120),
    pad(240, 90),
    pad(800, 500),
    pad(870, 520),
    pad(500, 300),
  ];
  const { frogs, update } = pond(pads);
  expect(frogs).toHaveLength(3);
  const states = new Set<string>();
  for (let i = 0; i < 3600 * 16; i++) {
    update(1 / 16);
    expect(new Set(frogs.map((f) => f.pad)).size).toBe(3);
    for (const f of frogs) {
      states.add(f.state);
      if (f.state === 'sit') expect(Math.hypot(f.x - f.pad.x, f.y - f.pad.y)).toBeLessThan(15);
    }
  }
  expect([...states].sort()).toEqual(['leap', 'sit', 'swim']);
});

test('a frog leaves when the water beside it is touched, but never crosses land', () => {
  const pads = [pad(100, 100), pad(250, 100)];
  const reachable = pond(pads);
  const [frog] = reachable.frogs;
  const start = frog.pad;
  reachable.disturb(frog.x + 20, frog.y, false);
  for (let i = 0; i < 32; i++) reachable.update(1 / 16);
  expect(frog.pad).not.toBe(start);

  const split = pond(pads, (x) => ({ distance: Math.abs(x - 175) - 20 }));
  const stays = split.frogs[0].pad;
  split.disturb(split.frogs[0].x + 50, split.frogs[0].y, false);
  expect(split.frogs[0].state).toBe('sit');
  expect(split.frogs[0].pad).toBe(stays);
});

test('a click on a frog always makes it jump, also while feeding or with nowhere to go', () => {
  const { frogs, disturb, update } = pond([pad(100, 100)]);
  const [frog] = frogs;
  expect(disturb(frog.x + 50, frog.y, true)).toBeUndefined();
  expect(frog.state).toBe('sit');
  expect(disturb(frog.x + 10, frog.y, true)).toBe(frog);
  expect(frog.state).toBe('leap');
  for (let i = 0; i < 32; i++) update(1 / 16);
  expect(frog.state).toBe('sit');
});

test('only a jump into the water splashes, once', () => {
  const near = pond([pad(100, 100), pad(250, 100)]);
  near.disturb(near.frogs[0].x, near.frogs[0].y, false);
  for (let i = 0; i < 32; i++) near.update(1 / 16);
  expect(near.frogs[0].state).toBe('sit');
  expect(near.splash).not.toHaveBeenCalled();
  // It knows that a click caused this, because that is heard also without the ambience.
  expect(near.land).toHaveBeenCalledExactlyOnceWith(true);

  const far = pond([pad(100, 100), pad(700, 100)]);
  far.disturb(far.frogs[0].x, far.frogs[0].y, false);
  for (let i = 0; i < 32; i++) far.update(1 / 16);
  expect(far.frogs[0].state).toBe('swim');
  expect(far.splash).toHaveBeenCalledExactlyOnceWith(true);
});

test('a pond without pads has no frogs, and hidden frogs are gone', () => {
  expect(pond([]).frogs).toHaveLength(0);
  const { frogs, show } = pond([pad(100, 100)]);
  expect(frogs).toHaveLength(1);
  show(false);
  expect(frogs).toHaveLength(0);
});

test('switched off, the frogs dive away one by one, and climb out again when switched on', () => {
  const pads = [
    pad(100, 100),
    pad(300, 100),
    pad(500, 100),
    pad(100, 300),
    pad(300, 300),
    pad(500, 300),
  ];
  const { frogs, show, update, passing, splash, greet } = pond(pads);
  const run = (seconds: number) => {
    for (let i = 0; i < seconds * 16; i++) update(1 / 16);
  };
  expect(greet).not.toHaveBeenCalled();
  show(false, true);
  expect(frogs).toHaveLength(3);
  run(4);
  expect(frogs).toHaveLength(0);
  expect(splash).toHaveBeenCalledTimes(3);

  show(true, true);
  expect(frogs.every((f) => f.state === 'swim' && !f.shown)).toBe(true);
  run(5);
  expect(passing()).toBe(false);
  expect(greet).toHaveBeenCalledTimes(3);
  expect(frogs).toHaveLength(3);

  // A change of mind while they leave: all three are there in the end.
  show(false, true);
  run(1.2);
  show(true, true);
  run(8);
  expect(passing()).toBe(false);
  expect(frogs).toHaveLength(3);
  expect(new Set(frogs.map((f) => f.pad)).size).toBe(3);
});
