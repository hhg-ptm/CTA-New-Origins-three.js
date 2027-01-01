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

describe('Cruzar por el paso', () => {
  const open = { collide: () => false, groundAt: () => 0 };
  /** Calzada de z 18 a 24, con paso en x 30 a 34 si lo hay. */
  const street = (zebra: boolean): PathGrid => {
    const grid = new PathGrid(open, bounds);
    grid.toll = (x, z) => z > 18 && z < 24 && !(zebra && x > 30 && x < 34);
    return grid;
  };

  it('quien ya pisa la calzada sale de ella en vez de seguir por en medio', () => {
    const grid = street(true);
    expect(grid.proper({ x: 5, z: 21 }, { x: 25, z: 21 })).toBe(false);
    expect(grid.proper({ x: 5, z: 18.6 }, { x: 5, z: 15 })).toBe(true);
    expect(grid.proper({ x: 5, z: 10 }, { x: 5, z: 21 })).toBe(false);
  });

  it('paseando renuncia a cruzar por mitad de la calle, y con prisa no', () => {
    const go = (zebra: boolean, wary: boolean): Walker => {
      const walker = Object.assign(new Walker(), { civic: true, wary });
      walker.next(street(zebra), { x: 25, z: 10 }, { x: 25, z: 30 }, 0.1);
      return walker;
    };
    expect(go(false, true).barred).toBe(true);
    expect(go(false, true).lost).toBe(true);
    expect(go(false, false).lost).toBe(false);
    expect(go(true, true).lost).toBe(false);
  });
});
