import { describe, expect, it } from 'vitest';
import type { CollisionWorld } from '../player/player';
import { NpcManager } from './npc';
import { roundBody, StepOver, touches } from './fallen';

const lie = { x: 0, z: 0, dx: 1, dz: 0 };
const open = (): boolean => true;

describe('quien muere en una escalera', () => {
  it('se queda a la altura de su peldaño cuando ya nadie lo lleva', () => {
    const npcs = new NpcManager();
    const a = npcs.spawn(1, [{ x: 0, z: 0 }], 0);
    const world = {
      collide: () => false, contains: () => true, groundAt: () => 0, stairHeightAt: () => null, maxFloorAt: () => 1,
      restAt: (_x: number, _z: number, y: number) => (y > 0.7 ? 1.13 : 0),
    } as unknown as CollisionWorld;
    a.pin = { x: 0, z: 0, y: 1.2 };
    npcs.update(1 / 60, world);
    npcs.damageAgent(a, 200, 1, 0);
    a.pin = undefined;
    for (let i = 0; i < 60; i += 1) npcs.update(1 / 60, world);
    expect(a.y).toBeCloseTo(1.13);
  });
});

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

  /** Anda hacia +z contra un cuerpo atravesado en un paso de `half` metros a cada lado. */
  const walk = (half: number, seconds: number, pushing = true): number => {
    const p = { x: 0.1, z: -1.5 };
    const steps = new StepOver();
    const free = (x: number): boolean => Math.abs(x) < half;
    for (let t = 0; t < seconds; t += 1 / 60) {
      if (pushing || t < 1) p.z += 1.6 / 60;
      const touching = steps.over ? touches(p, lie) : roundBody(p, lie, 1 / 60, free);
      steps.update(p, 1 / 60, touching, pushing || t < 1);
    }
    return p.z;
  };

  it('si tapona una escalera, insistiendo se le pasa por encima', () => {
    expect(walk(0.3, 1.2)).toBeLessThan(-0.3);
    expect(walk(0.3, 4)).toBeGreaterThan(0.5);
  });

  it('pararse a su lado no lo atraviesa', () => {
    expect(walk(0.3, 6, false)).toBeLessThan(-0.3);
  });
});
