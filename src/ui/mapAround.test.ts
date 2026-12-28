import { describe, expect, it } from 'vitest';
import comarca from '../world/zones/caceres-comarca.json';
import { INK } from './mapColours';

const TERRAIN = { x0: -4192, z0: -5984, x1: 3744, z1: 4128 };

describe('Alrededores del plano', () => {
  it('ningún suelo ni edificio se pinta tan oscuro que parezca un hueco', () => {
    for (const ink of ['outside', 'ground', 'walk', 'cobble', 'sand', 'park', 'water', 'block', 'old', 'road'] as const) {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(INK[ink].slice(i, i + 2), 16)) as [number, number, number];
      expect(r * 0.3 + g * 0.59 + b * 0.11, ink).toBeGreaterThan(75);
    }
  });

  it('rodean la zona por los cuatro costados y no se meten en ella', () => {
    const { bounds } = comarca;
    expect(Math.min(TERRAIN.x0 - bounds.x0, TERRAIN.z0 - bounds.z0, bounds.x1 - TERRAIN.x1, bounds.z1 - TERRAIN.z1)).toBeGreaterThan(5000);
    let inner = 0;
    for (const kind of ['main', 'lane', 'trail', 'rail', 'river'] as const) for (const line of comarca[kind]) for (let i = 0; i < line.length; i += 2) {
      const [x, z] = [line[i]!, line[i + 1]!];
      if (x > TERRAIN.x0 + 1 && x < TERRAIN.x1 - 1 && z > TERRAIN.z0 + 1 && z < TERRAIN.z1 - 1) inner += 1;
    }
    expect(inner).toBe(0);
    expect(comarca.main.length).toBeGreaterThan(100);
  });
});
