import { expect, test, vi } from 'vitest';
import { createFairies, GAMES, PRANKS, type Places } from '../src/pond/fairies';

const wide: Places = {
  stage: { left: 0, top: 0, right: 1280, bottom: 800 },
  clock: { left: 420, top: 300, right: 860, bottom: 430 },
};
const phone: Places = {
  stage: { left: 0, top: 0, right: 390, bottom: 844 },
  clock: { left: 60, top: 370, right: 330, bottom: 475 },
};

function pond(places = wide, calm = false) {
  const kick = vi.fn();
  const troupe = createFairies({ places: () => places, kick, calm });
  const run = (seconds: number, each = () => {}) => {
    for (let i = 0; i < seconds * 30; i++) {
      troupe.update(1 / 30);
      each();
    }
  };
  return { ...troupe, busy: () => troupe.busy, kick, run };
}

test.each(GAMES)('the game "%s" never covers the clock, and ends by itself', (game) => {
  for (const places of [wide, phone]) {
    const { fairies, perform, run, busy } = pond(places);
    const { clock } = places;
    perform(game);
    run(40, () => {
      for (const f of fairies)
        expect(f.x > clock.left && f.x < clock.right && f.y > clock.top && f.y < clock.bottom).toBe(
          false,
        );
    });
    expect(busy()).toBe(false);
  }
});

test('one fairy waits beside the clock during a pause, inside the window', () => {
  for (const { stage, clock } of [wide, phone]) {
    const { fairies, perform, run } = pond({ stage, clock });
    // Two were playing. One of them comes, the other goes home.
    perform('chase');
    run(5);
    perform('ask');
    run(8);
    expect(fairies).toHaveLength(1);
    const [f] = fairies;
    expect(f.mood).toBe('ask');
    expect(f.x + f.size * 0.4).toBeLessThan(stage.right);
    expect(f.x > clock.right || f.y < clock.top).toBe(true);
  }
});

test('only one prank kicks the clock, and it does so once', () => {
  for (const prank of PRANKS) {
    const { perform, run, kick, busy } = pond();
    perform(prank);
    run(25);
    expect(kick).toHaveBeenCalledTimes(prank === 'kick' ? 1 : 0);
    expect(busy()).toBe(false);
  }
});

test('three celebrate, until they are sent home', () => {
  const { fairies, perform, dismiss, run, busy } = pond();
  perform('cheer');
  run(6);
  expect(fairies.map((f) => f.mood)).toEqual(['joy', 'joy', 'joy']);
  expect(new Set(fairies.map((f) => f.kind)).size).toBe(3);
  dismiss('joy');
  run(10);
  expect(busy()).toBe(false);
});

test('a click on a fairy makes her twirl, one beside her does nothing', () => {
  const { fairies, perform, poke, run } = pond();
  perform('ask');
  run(4);
  const [f] = fairies;
  expect(poke(f.x + f.size, f.y)).toBe(false);
  expect(poke(f.x, f.y)).toBe(true);
  run(0.2);
  expect(f.mood).toBe('joy');
  run(2);
  expect(f.mood).toBe('ask');
});

test('with less motion she appears in place and stays there', () => {
  const { fairies, perform, run, dismiss, busy } = pond(wide, true);
  perform('ask');
  const { x, y } = fairies[0];
  run(5);
  expect(fairies[0]).toMatchObject({ x, y, alpha: 1 });
  dismiss('joy');
  run(2);
  expect(busy()).toBe(false);
});

test('switched on, one says hello and flies off; switched off, one says goodbye', () => {
  const button = { left: 700, top: 730, right: 790, bottom: 770 };
  for (const act of ['hello', 'bye'] as const) {
    const { fairies, perform, run, busy } = pond({ ...wide, button });
    perform(act);
    expect(fairies).toHaveLength(1);
    // From behind the button to above it.
    expect(fairies[0].y).toBeGreaterThan(button.top);
    run(1.5);
    expect(Math.abs(fairies[0].x - 745)).toBeLessThan(10);
    expect(fairies[0].y).toBeLessThan(button.top);
    run(12);
    expect(busy()).toBe(false);
  }
});

test('whoever is there when they are switched off leaves', () => {
  const { fairies, perform, run, busy } = pond();
  perform('chase');
  run(3);
  perform('bye');
  expect(fairies.map((f) => f.act)).toEqual(['bye', 'bye']);
  run(12);
  expect(busy()).toBe(false);
});
