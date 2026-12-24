import { expect, test } from 'vitest';
import { LAYERS, lotus, lotusColors } from '../src/lotus';

const turns = Array.from({ length: 200 }, (_, turn) => turn);

test('a lotus is the same after a reload, and never the same twice in a row', () => {
  for (const turn of turns) {
    expect(lotus(turn)).toEqual(lotus(turn));
    expect(lotus(turn + 1)).not.toEqual(lotus(turn));
    expect(lotusColors(turn + 1)).not.toEqual(lotusColors(turn));
    expect(lotusColors(turn)).toHaveLength(LAYERS);
  }
});

test('every lotus is full, and all its petals have let go in time', () => {
  for (const { petals } of turns.map(lotus)) {
    for (let layer = 0; layer < LAYERS; layer++)
      expect(petals.filter((p) => p.layer === layer).length).toBeGreaterThanOrEqual(6);
    for (const p of petals) {
      expect(p.leavesAt).toBeGreaterThanOrEqual(2.5);
      expect(p.leavesAt).toBeLessThan(3.7);
    }
  }
});
