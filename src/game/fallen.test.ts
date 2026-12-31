import { describe, expect, it } from 'vitest';
import { roundBody } from './fallen';

const lie = { x: 0, z: 0, dx: 1, dz: 0 };
const open = (): boolean => true;

describe('cuerpos en el suelo', () => {
  it('corriendo de frente contra él no se atraviesa', () => {
    for (const speed of [1.6, 5.5]) for (const fps of [30, 60, 144]) {
      const p = { x: 0.1, z: -1.5 };
      for (let t = 0; t < 2; t += 1 / fps) {
        p.z += speed / fps;
        roundBody(p, lie, 1 / fps, open);
      }
      expect(p.z).toBeLessThan(0);
    }
  });

  it('de refilón se rodea por la cabeza', () => {
    const p = { x: 0.62, z: -1.5 };
    for (let t = 0; t < 2; t += 1 / 60) {
      p.z += 2 / 60;
      roundBody(p, lie, 1 / 60, open);
    }
    expect(p.z).toBeGreaterThan(0.6);
  });

  it('si le cae encima lo saca por un lado, y nunca lo mete en un muro', () => {
    const p = { x: 0, z: 0 };
    for (let i = 0; i < 30; i += 1) roundBody(p, lie, 1 / 60, open);
    expect(Math.hypot(p.x, p.z)).toBeGreaterThan(0.33);
    const q = { x: 0, z: 0.1 };
    for (let i = 0; i < 30; i += 1) roundBody(q, lie, 1 / 60, (_x, z) => z < 0.15);
    expect(q.z).toBeLessThan(0.15);
  });
});
