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
import { DOOR_WIDTH, doorOf, isShop } from '../shops';
import { World } from '../world';
import { CACERES } from './caceres';

const homes = CACERES.buildings.filter((b) => !isShop(b.kind) && !b.portal);

describe('viviendas de Cáceres', () => {
  it('hay por toda la ciudad y ninguna pegada a otra', () => {
    expect(homes.length).toBeGreaterThan(40);
    for (const [i, a] of homes.entries()) for (const b of homes.slice(i + 1)) expect(Math.hypot(a.x0 - b.x0, a.z0 - b.z0)).toBeGreaterThan(150);
    // El número es suyo: los dependientes se buscan por el del local.
    expect(new Set(CACERES.buildings.map((b) => b.id)).size).toBe(CACERES.buildings.length);
  });

  it('se sale a pie llano de cada una, sin tropezar, y se llega andando desde alguna calzada', () => {
    const world = new World(new Materials(), CACERES);
    const cut: string[] = [];
    for (const def of homes) {
      const door = (out: number): { x: number; z: number } => localToWorld(def, def.x0 + doorOf(def) + DOOR_WIDTH / 2, def.z0 + def.d + out);
      const step = door(0.6);
      world.updateChunks(step.x, step.z);
      const home = world.buildings.find((b) => b.def.id === def.id)!;
      expect(Math.abs(world.terrain.heightAt(step.x, step.z) - home.baseY), `escalón de ${def.id}`).toBeLessThan(0.25);
      for (const out of [0.6, 1.2]) expect(world.collide(door(out).x, door(out).z, 0.24, 0), `${def.id} a ${out} m`).toBe(false);
      const grid = new PathGrid(world, CACERES.bounds);
      const landing = new Landing(grid, kerbs(CACERES.roads));
      const goal = door(1.2);
      let stop = landing.to(goal);
      for (let frame = 0; frame < 170 && !stop; frame += 1) stop = landing.to(goal);
      if (!stop || !grid.find(stop, goal, false, true)) cut.push(`${def.id} (${goal.x.toFixed(0)}, ${goal.z.toFixed(0)})${stop ? ' sin camino' : ''}`);
    }
    // Una puerta a un patio de manzana cerrado no sirve: se añade a `SHUT` en el generador.
    expect(cut).toEqual([]);
  }, 120000);

  const sizes = [...new Map(homes.map((b) => [`${b.w} × ${b.d}, ${b.floors} plantas`, b])).entries()];
  it.each(sizes)('en la de %s m cabe todo y se llega a las cuatro habitaciones', (_, real) => {
    const def = { ...real, x0: 0, z0: 0, angle: 0, y: 0 };
    const home = new Building(new Materials(), def);
    home.load();
    expect(home.locked).toBe(true);
    expect(home.missed.flat()).toEqual([]);
    expect(home.stashes.map((s) => s.kind).sort()).toEqual(['desk', 'kitchen', 'nightstand', 'wardrobe']);
    const step = 0.1;
    // Por dónde se puede andar en cada planta: abajo se entra por la puerta; arriba, por la escalera.
    const walk = (floor: number, x: number, z: number): Set<string> => {
      const seen = new Set<string>();
      const queue: [number, number][] = [[Math.round(x / step), Math.round(z / step)]];
      while (queue.length > 0) {
        const [i, j] = queue.pop()!;
        if (seen.has(`${i},${j}`) || i < 0 || j < 0 || i * step > def.w || j * step > def.d || home.collide(i * step, j * step, PLAYER.radius, floor)) continue;
        seen.add(`${i},${j}`);
        queue.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
      }
      return seen;
    };
    const seen = walk(0, doorOf(def) + DOOR_WIDTH / 2, def.d - 0.6);
    const flight = home.flights()[0];
    expect(home.flights().length).toBe(def.floors - 1);
    const levels = [seen, ...(flight ? [walk(1, flight.head.x, flight.head.z)] : [])];
    const reach = levels.map((level) => [...level].map((key) => key.split(',').map((v) => Number(v) * step) as [number, number]).map(([x, z]) => ({ x, z })));
    if (flight) expect(reach[0]!.some((p) => Math.hypot(p.x - flight.foot.x, p.z - flight.foot.z) < 0.15), 'pie de la escalera').toBe(true);
    // A cada mueble se llega de pie desde su propia habitación.
    for (const s of home.stashes) expect(reach[s.floor]!.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < STASH_REACH - 0.1 && home.sameRoom(p, s, s.floor)), s.kind).toBe(true);
    // Junto a la cama cabe quien se levanta.
    const { bed } = home;
    expect(bed.floor).toBe(def.floors - 1);
    expect(reach[bed.floor]!.some((p) => Math.hypot(p.x - bed.front.x, p.z - bed.front.z) < 0.1), 'cama').toBe(true);
    expect(home.collide(bed.at.x, bed.at.z, 0.1, bed.floor), 'cama puesta').toBe(true);
    const cross = def.d * 0.48;
    const walked = { salón: 0, cocina: 0, baño: 0, dormitorio: 0 };
    for (const key of seen) {
      const [x, z] = key.split(',').map((v) => Number(v) * step) as [number, number];
      walked[z > cross ? (x < def.w * 0.61 ? 'salón' : 'cocina') : def.floors > 1 ? (x < def.w * 0.6 ? 'dormitorio' : 'baño') : x < def.w * 0.36 ? 'baño' : 'dormitorio'] += step * step;
    }
    for (const [room, area] of Object.entries(walked)) expect(area, room).toBeGreaterThan(0.7);
  });
});
