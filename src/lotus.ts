// What the lotus at the end of a focus looks like. Each focus has a slightly different one, which
// follows from the number of the focus, so that it is the same after a reload.

/** The lotus from outside to inside. Each layer: the colour at the foot of its petals, and at the tip. */
const PALETTES = {
  pink: ['#e58fae #ffd9e4', '#eea6bf #ffe6ec', '#f6cf9a #fff3e2'],
  peach: ['#e8957d #ffdfcf', '#f0ad8f #ffebdc', '#f4cd8e #fff5df'],
  white: ['#e6b9c9 #fff8f4', '#f1d9d3 #fffdf6', '#f3cf8c #fff6dd'],
  lilac: ['#a58bcf #e8dcfa', '#c2a6dc #f3e8fc', '#f3c9a6 #fff1e2'],
};
const COLORS = Object.values(PALETTES);
export const LAYERS = 3;

/** Which petals let go first. */
const ORDERS = ['scattered', 'around', 'from the outside'] as const;

export interface Petal {
  layer: number;
  /** Where it points, in degrees. */
  angle: number;
  /** Its length, in parts of the longest. */
  size: number;
  opensAt: number;
  leavesAt: number;
  /** How far it drifts, in parts of the longer side of the window. */
  far: number;
  /** How much it turns itself, and how much its way bends, in degrees. */
  spin: number;
  bend: number;
}

/** Numbers from 0 to 1 that look random, but are the same for the same seed. */
function randomFrom(seed: number) {
  let a = Math.imul(seed + 1, 0x9e3779b1);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** Never the same twice in a row. */
export const lotusColors = (turn: number) =>
  COLORS[turn % COLORS.length].map((pair) => pair.split(' ') as [string, string]);

export function lotus(turn: number) {
  const random = randomFrom(turn);
  const between = (low: number, high: number) => low + random() * (high - low);
  const order = ORDERS[turn % ORDERS.length];
  const way = random() < 0.5 ? -1 : 1;
  const twist = way * between(9, 22);
  const bend = way * between(8, 42);
  const counts = [between(11, 16), between(8, 12), between(6, 9)].map(Math.floor);
  const sizes = [1, between(0.7, 0.8), between(0.44, 0.54)];

  const petals = counts.flatMap((count, layer) =>
    Array.from({ length: count }, (_, i): Petal => {
      const wait = {
        scattered: random(),
        around: i / count,
        'from the outside': (layer + random()) / LAYERS,
      }[order];
      return {
        layer,
        angle: way * (i / count) * 360 + layer * twist + between(-3, 3),
        size: sizes[layer] * between(0.95, 1),
        opensAt: layer * 0.22 + random() * 0.12,
        leavesAt: 2.5 + wait * 1.15,
        far: between(0.24, 0.5),
        spin: (random() < 0.5 ? -1 : 1) * between(70, 200),
        bend,
      };
    }),
  );
  /** Half of the width of a petal whose length is 100. */
  const width = between(20, 28);
  const lights = Array.from({ length: 26 }, () => ({
    angle: random() * 360,
    far: between(0.08, 0.42),
    size: between(4, 10),
    leavesAt: between(1.6, 3.4),
  }));
  return { petals, width, lights };
}
