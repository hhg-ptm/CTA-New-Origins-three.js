import { describe, expect, it, vi } from 'vitest';

vi.mock('../../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { PLAYER } from '../../config';
import { STASH_REACH } from '../../game/loot';
import { Materials } from '../../render/materials';
import { Building, localToWorld } from '../building';
import { DOOR_WIDTH, doorOf, isShop } from '../shops';
import { World } from '../world';
import { CACERES } from './caceres';

const homes = CACERES.buildings.filter((b) => !isShop(b.kind));

describe('viviendas de Cáceres', () => {
  it('hay por toda la ciudad y ninguna pegada a otra', () => {
    expect(homes.length).toBeGreaterThan(40);
    for (const [i, a] of homes.entries()) for (const b of homes.slice(i + 1)) expect(Math.hypot(a.x0 - b.x0, a.z0 - b.z0)).toBeGreaterThan(150);
    // El número es suyo: los dependientes se buscan por el del local.
    expect(new Set(CACERES.buildings.map((b) => b.id)).size).toBe(CACERES.buildings.length);
  });

  it('se sale a pie llano y sin tropezar de cada una', () => {
    const world = new World(new Materials(), CACERES);
    for (const def of homes) {
      const door = (out: number): { x: number; z: number } => localToWorld(def, def.x0 + doorOf(def) + DOOR_WIDTH / 2, def.z0 + def.d + out);
      const step = door(0.6);
      world.updateChunks(step.x, step.z);
      const home = world.buildings.find((b) => b.def.id === def.id)!;
      expect(Math.abs(world.terrain.heightAt(step.x, step.z) - home.baseY), `escalón de ${def.id}`).toBeLessThan(0.25);
      for (const out of [0.6, 1.2]) expect(world.collide(door(out).x, door(out).z, 0.24, 0), `${def.id} a ${out} m`).toBe(false);
    }
  }, 60000);

  const sizes = [...new Map(homes.map((b) => [`${b.w} × ${b.d}`, b])).entries()];
  it.each(sizes)('en la de %s m cabe todo y se llega a las cuatro habitaciones', (_, real) => {
    const def = { ...real, x0: 0, z0: 0, angle: 0, y: 0 };
    const home = new Building(new Materials(), def);
    home.load();
    expect(home.locked).toBe(true);
    expect(home.missed.flat()).toEqual([]);
    expect(home.stashes.map((s) => s.kind).sort()).toEqual(['desk', 'kitchen', 'nightstand', 'wardrobe']);
    const step = 0.1;
    const seen = new Set<string>();
    const queue: [number, number][] = [[Math.round((doorOf(def) + DOOR_WIDTH / 2) / step), Math.round((def.d - 0.6) / step)]];
    while (queue.length > 0) {
      const [i, j] = queue.pop()!;
      if (seen.has(`${i},${j}`) || i < 0 || j < 0 || i * step > def.w || j * step > def.d || home.collide(i * step, j * step, PLAYER.radius, 0)) continue;
      seen.add(`${i},${j}`);
      queue.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
    }
    // A cada mueble se llega de pie desde su propia habitación.
    const spots = [...seen].map((key) => key.split(',').map((v) => Number(v) * step) as [number, number]).map(([x, z]) => ({ x, z }));
    for (const s of home.stashes) expect(spots.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < STASH_REACH - 0.1 && home.sameRoom(p, s)), s.kind).toBe(true);
    const cross = def.d * 0.48;
    const walked = { salón: 0, cocina: 0, baño: 0, dormitorio: 0 };
    for (const key of seen) {
      const [x, z] = key.split(',').map((v) => Number(v) * step) as [number, number];
      walked[z > cross ? (x < def.w * 0.61 ? 'salón' : 'cocina') : x < def.w * 0.36 ? 'baño' : 'dormitorio'] += step * step;
    }
    for (const [room, area] of Object.entries(walked)) expect(area, room).toBeGreaterThan(0.7);
  });
});
