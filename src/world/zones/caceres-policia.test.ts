import { describe, expect, it } from 'vitest';
import { corners } from '../../game/landing';
import { nearestStation, STATIONS } from './caceres-policia';

describe('comisarías', () => {
  it('te llevan a la que toca según el barrio', () => {
    // Plaza Mayor, Nuevo Cáceres y el campus.
    const at = (x: number, z: number): string => nearestStation({ x, z }).name;
    expect(new Set(STATIONS.map((s) => s.name)).size).toBe(3);
    for (const s of STATIONS) expect(at(s.x, s.z)).toBe(s.name);
    expect(at(526, -526)).toMatch(/Local/);
    expect(at(60, 1300)).not.toMatch(/Local/);
  });
});

describe('por dónde llegan los agentes a pie', () => {
  const goal = { x: 100, z: 50 };
  it('con un rumbo, solo por ese lado', () => {
    for (let k = 0; k < 8; k += 1) {
      const bearing = k * 0.785;
      const spots = corners(() => true, () => bearing)(goal);
      expect(spots.length).toBeGreaterThan(20);
      for (const p of spots) expect(Math.cos(Math.atan2(p.x - goal.x, p.z - goal.z) - bearing)).toBeGreaterThan(0.59);
    }
  });

  it('nunca donde se les ve aparecer', () => {
    expect(corners((x) => x > goal.x)(goal).every((p) => p.x > goal.x)).toBe(true);
  });
});
