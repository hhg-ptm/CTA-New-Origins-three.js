import { describe, expect, it, vi } from 'vitest';

vi.mock('../../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { PLAYER } from '../../config';
import { PathGrid } from '../../core/path';
import { kerbs, Landing } from '../../game/landing';
import { STASH_REACH } from '../../game/loot';
import { Materials } from '../../render/materials';
import { Building, localToWorld } from '../building';
import { DOOR_WIDTH, doorOf } from '../shops';
import { World } from '../world';
import { CACERES } from './caceres';

const portals = CACERES.buildings.filter((b) => b.portal);

describe('portales de Cáceres', () => {
  it('hay por toda la ciudad, cada uno en un bloque de cuatro plantas o más', () => {
    expect(portals.length).toBeGreaterThan(60);
    for (const [i, a] of portals.entries()) for (const b of portals.slice(i + 1)) expect(Math.hypot(a.x0 - b.x0, a.z0 - b.z0)).toBeGreaterThan(120);
    expect(CACERES.blocks.filter((b) => b.flats?.notch?.portal && b.flats.floors >= 4)).toHaveLength(portals.length);
  });

  it('en todos caben los buzones y el ascensor', () => {
    const mats = new Materials();
    expect(portals.flatMap((def) => {
      const house = new Building(mats, def);
      house.load();
      return house.missed.flat().map((piece) => `${def.id}: ${piece}`);
    })).toEqual([]);
  });

  // En dos mitades: así cada una acaba antes.
  it.each([0, 1])('se sale a pie llano y se llega andando desde alguna calzada (%i)', (half) => {
    const world = new World(new Materials(), CACERES);
    const cut: string[] = [];
    for (const [n, def] of portals.entries()) {
      if (n % 2 !== half) continue;
      const door = (out: number): { x: number; z: number } => localToWorld(def, def.x0 + doorOf(def) + DOOR_WIDTH / 2, def.z0 + def.d + out);
      const step = door(0.6);
      world.updateChunks(step.x, step.z);
      const house = world.buildings.find((b) => b.def.id === def.id)!;
      const goal = door(1.2);
      const name = `${def.id} (${goal.x.toFixed(0)}, ${goal.z.toFixed(0)})`;
      if (Math.abs(world.terrain.heightAt(step.x, step.z) - house.baseY) > 0.25) cut.push(`${name} con escalón`);
      if ([0.6, 1.2].some((out) => world.collide(door(out).x, door(out).z, 0.24, 0))) cut.push(`${name} tapado`);
      const grid = new PathGrid(world, CACERES.bounds);
      const landing = new Landing(grid, kerbs(CACERES.roads));
      let stop = landing.to(goal);
      for (let frame = 0; frame < 170 && !stop; frame += 1) stop = landing.to(goal);
      if (!stop || !grid.find(stop, goal, false, true)) cut.push(`${name} sin camino`);
    }
    // Una puerta a un patio cerrado no sirve: se añade a `SHUT` en el generador.
    expect(cut).toEqual([]);
  }, 90000);

  it('en el vestíbulo cabe todo, se llega a la escalera y arriba se alcanza cada mueble', () => {
    const def = { ...portals[0]!, x0: 0, z0: 0, angle: 0, y: 0 };
    const house = new Building(new Materials(), def);
    house.load();
    expect(house.locked).toBe(true);
    expect(house.missed.flat()).toEqual([]);
    const walk = (floor: number, x: number, z: number): { x: number; z: number }[] => {
      const seen = new Set<string>();
      const queue: [number, number][] = [[Math.round(x * 10), Math.round(z * 10)]];
      while (queue.length > 0) {
        const [i, j] = queue.pop()!;
        if (seen.has(`${i},${j}`) || i < 0 || j < 0 || i / 10 > def.w || j / 10 > def.d || house.collide(i / 10, j / 10, PLAYER.radius, floor)) continue;
        seen.add(`${i},${j}`);
        queue.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
      }
      return [...seen].map((key) => { const [a, b] = key.split(',').map(Number); return { x: a! / 10, z: b! / 10 }; });
    };
    const [flight] = house.flights();
    expect(house.flights()).toHaveLength(1);
    expect(walk(0, doorOf(def) + DOOR_WIDTH / 2, def.d - 0.6).some((p) => Math.hypot(p.x - flight!.foot.x, p.z - flight!.foot.z) < 0.15)).toBe(true);
    const upper = walk(1, flight!.head.x, flight!.head.z);
    expect(house.stashes.length).toBeGreaterThan(0);
    for (const s of house.stashes) expect(s.floor === 1 && upper.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < STASH_REACH - 0.1), s.kind).toBe(true);
    expect(upper.some((p) => Math.hypot(p.x - house.bed.front.x, p.z - house.bed.front.z) < 0.15), 'cama').toBe(true);
  });
});
