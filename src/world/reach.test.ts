import { describe, expect, it } from 'vitest';
import { inReach } from './reach';
import { CACERES } from './zones/caceres';

describe('alcance de la zona', () => {
  const zone = { bounds: { x0: 0, z0: 0, x1: 100, z1: 100 }, reach: [{ x0: 0, z0: 0, x1: 60, z1: 60 }, { x0: 40, z0: 40, x1: 100, z1: 100 }] };

  it('es la unión de los rectángulos, no su recuadro', () => {
    expect(inReach(zone, 10, 10)).toBe(true);
    expect(inReach(zone, 90, 90)).toBe(true);
    expect(inReach(zone, 90, 10)).toBe(false);
    expect(inReach(zone, 2, 30, 3)).toBe(false);
    expect(inReach({ bounds: zone.bounds }, 90, 10)).toBe(true);
  });

  it('no deja costura entre los brazos y la ciudad', () => {
    // Por donde se pasa de un rectángulo a otro, con el margen más ancho que se pide.
    for (const [x, zs] of [[-2616, [-2200, -1500, -900]], [1228, [-2200, -1800, -1300, -900, -300]], [1060, [-3700, -3400]], [1300, [-3700, -3400]]] as const) for (const z of zs) for (let d = -30; d <= 30; d += 1) expect(inReach(CACERES, x + d, z, 6), `${x + d}, ${z}`).toBe(true);
    for (const [z, xs] of [[-2296, [400, 1000]], [1716, [-1400, 0, 1200]], [-3224, [1300, 2000]], [-2300, [1400, 2300]], [-1060, [-2900, -2700]], [-3202, [600, 1000, 1200]], [-570, [1300, 2400]], [-1400, [1300, 2300]]] as const) for (const x of xs) for (let d = -30; d <= 30; d += 1) expect(inReach(CACERES, x, z + d, 6), `${x}, ${z + d}`).toBe(true);
  });
});
