import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../core/rng';
import type { CollisionWorld } from '../player/player';
import { footCollisionWorld, Vehicle } from './vehicle';
import { firstWallDistance } from './weapons';

const open: CollisionWorld = {
  collide: (x, z, r) => Math.abs(x - 14) < 0.3 + r && Math.abs(z) < 4 + r, stairHeightAt: () => null, contains: () => false, maxFloorAt: () => 1, groundAt: () => 0,
};

describe('líneas de tiro entre coches', () => {
  const rnd = mulberry32(77);
  const cars = Array.from({ length: 40 }, () => new Vehicle({ x: rnd() * 40 - 20, z: rnd() * 40 - 20, heading: rnd() * 6 }, 'sedan'));
  const world = footCollisionWorld(open, () => cars);
  const { along: _, ...whole } = world;
  const lines = Array.from({ length: 300 }, () => {
    const a = rnd() * Math.PI * 2;
    return [rnd() * 40 - 20, rnd() * 40 - 20, Math.sin(a), Math.cos(a), 4 + rnd() * 20, 0.5 + rnd() * 1.4] as const;
  });

  it('acaba en el mismo sitio mirando solo los coches de al lado', () => {
    let stopped = 0;
    for (const [x, z, dx, dz, range, y] of lines) {
      const real = firstWallDistance(whole, x, z, dx, dz, range, 0, () => y, true);
      expect(firstWallDistance(world, x, z, dx, dz, range, 0, () => y, true)).toBe(real);
      if (real < range) stopped += 1;
    }
    expect(stopped).toBeGreaterThan(50);
    expect(stopped).toBeLessThan(290);
  });

  it('sin afinar, la respuesta a si hay tiro no cambia', () => {
    for (const [x, z, dx, dz, range] of lines) {
      const enough = range - 0.35;
      expect(firstWallDistance(world, x, z, dx, dz, range, 0, () => 1, true, enough) >= enough).toBe(firstWallDistance(whole, x, z, dx, dz, range, 0, () => 1, true) >= enough);
    }
  });
});
