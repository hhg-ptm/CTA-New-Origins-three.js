import { describe, expect, it } from 'vitest';
import { beamStop } from './headlights';

const car = { x: 10, z: 5, y: 0, heading: Math.PI / 2, bulk: { nose: 2 } };

describe('hasta dónde llegan los faros', () => {
  it('sin nada delante, no se cortan', () => {
    expect(beamStop(car, () => null).at).toBeGreaterThan(17);
  });

  it('se cortan en el coche de delante, con su ancho', () => {
    const { at, half } = beamStop(car, (x, z) => (x > 17 && x < 21 && Math.abs(z - 5) < 0.9 ? 'car' : null));
    expect(at).toBeCloseTo(5.5, 0);
    expect(half).toBeLessThan(1.2);
  });

  it('una pared los corta de lado a lado y un poste no', () => {
    expect(beamStop(car, (x) => (x > 15 ? 'wall' : null)).half).toBeGreaterThan(3);
    expect(beamStop(car, (x, z) => (Math.abs(x - 15) < 0.3 && Math.abs(z - 5) < 0.1 ? 'wall' : null)).at).toBeGreaterThan(17);
  });
});
