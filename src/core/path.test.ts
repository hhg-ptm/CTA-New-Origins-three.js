import { describe, expect, it } from 'vitest';
import { PathGrid, Walker } from './path';

/** Patio de 40 m con un muro que solo deja pasar por un extremo. */
const world = {
  collide: (x: number, z: number): boolean => x < 0.3 || z < 0.3 || x > 39.7 || z > 39.7 || (Math.abs(z - 20) < 0.6 && x < 34),
  groundAt: (): number => 0,
};
const bounds = { x0: 0, z0: 0, x1: 40, z1: 40 };
const from = { x: 5, z: 10 };
const to = { x: 5, z: 30 };

describe('Caminos repartidos entre fotogramas', () => {
  it('dan el mismo camino que buscándolo de una vez', () => {
    const grid = new PathGrid(world, bounds);
    const job = grid.ask(from, to);
    let turns = 0;
    for (; !job.done && turns < 5000; turns += 1) grid.work(0);
    expect(turns).toBeGreaterThan(5);
    expect(job.path).toEqual(new PathGrid(world, bounds).find(from, to));
  });

  it('una búsqueda urgente no estropea la que está a medias', () => {
    const grid = new PathGrid(world, bounds);
    const job = grid.ask(from, to);
    for (let i = 0; !job.done; i += 1) {
      grid.work(0);
      if (i % 3 === 0) expect(grid.find({ x: 30, z: 5 }, { x: 30, z: 35 })).not.toBeNull();
    }
    expect(job.path).toEqual(new PathGrid(world, bounds).find(from, to));
  });

  it('quien anda llega a su destino aunque el camino tarde en estar', () => {
    const grid = new PathGrid(world, bounds);
    grid.lazy = true;
    const walker = new Walker();
    const p = { ...from };
    for (let t = 0; t < 80 && Math.hypot(p.x - to.x, p.z - to.z) > 0.4; t += 0.05) {
      grid.work(0);
      const next = walker.next(grid, p, to, 0.05);
      if (!next) continue;
      const d = Math.hypot(next.x - p.x, next.z - p.z) || 1;
      const step = Math.min(d, 1.4 * 0.05);
      p.x += ((next.x - p.x) / d) * step;
      p.z += ((next.z - p.z) / d) * step;
    }
    expect(walker.lost).toBe(false);
    expect(Math.hypot(p.x - to.x, p.z - to.z)).toBeLessThan(0.5);
  });
});
