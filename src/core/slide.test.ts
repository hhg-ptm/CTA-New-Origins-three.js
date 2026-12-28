import { describe, expect, it } from 'vitest';
import { slide } from './slide';

/** Pared infinita cuya normal apunta a `angle`: no se puede avanzar contra ella. */
const wall = (angle: number) => (dx: number, dz: number): boolean => dx * Math.sin(angle) + dz * Math.cos(angle) < 1e-3;

describe('Resbalar por una pared', () => {
  it('avanza lo mismo esté la pared orientada como esté', () => {
    for (let k = 0; k < 24; k += 1) {
      const normal = (k * Math.PI) / 12;
      for (const push of [0.5, 0.8, 1.2]) for (const side of [1, -1]) {
        const way = normal + side * push;
        const go = slide(wall(normal), Math.sin(way) * 0.1, Math.cos(way) * 0.1)!;
        expect(Math.hypot(go.dx, go.dz)).toBeCloseTo(0.1 * Math.sin(push), 2);
        expect(wall(normal)(go.dx, go.dz)).toBe(true);
      }
    }
  });

  it('empujando de frente, o en un rincón, no se mueve', () => {
    expect(slide((dx, dz) => wall(0)(dx, dz) && dz < 0, 0, 0.1)).toBeNull();
    expect(slide((dx, dz) => wall(0.8)(dx, dz) && wall(-0.8)(dx, dz), 0, 0.1)).toBeNull();
  });
});
