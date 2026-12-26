import { describe, expect, it } from 'vitest';
import { riseAhead } from './headlights';

const car = { x: 0, z: 0, y: 0, heading: 0, bulk: { nose: 2 } };

describe('faros en cuesta', () => {
  it('la mancha de luz sigue la calzada', () => {
    const rise = riseAhead(car, (_x, z) => z * 0.2);
    expect(rise[0]).toBeCloseTo(0.95, 5);
    expect(rise[3]).toBeCloseTo(2.6, 5);
  });

  it('no trepa por un muro ni cae por el borde de un puente', () => {
    expect(riseAhead(car, (_x, z) => (z > 6 ? 3 : 0))).toEqual([0, 0, 0, 0]);
    expect(riseAhead(car, (_x, z) => (z > 6 ? -5 : 0))).toEqual([0, 0, 0, 0]);
  });
});
