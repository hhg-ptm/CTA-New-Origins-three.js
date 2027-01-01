import { describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { PathGrid } from '../core/path';
import { Materials } from '../render/materials';
import { localToWorld } from '../world/building';
import { isShop } from '../world/shops';
import { World } from '../world/world';
import { CACERES } from '../world/zones/caceres';
import { NpcManager } from './npc';
import { Upstairs, type Storeys } from './upstairs';

const homes = CACERES.buildings.filter((b) => !isShop(b.kind));
// Unas cuantas de cada tipo, con los muros girados de todas las maneras.
const some = [2, 1].flatMap((floors) => homes.filter((b) => b.floors === floors).filter((_, i) => i % 4 === 0)).map((b) => [b.id, b.floors, b] as const);

describe('puertas de las casas de Cáceres', () => {
  const world = new World(new Materials(), CACERES);

  it.each(some)('un agente entra en la %i, de %i plantas, llega hasta el fondo y vuelve a la calle', (id, _, def) => {
    const middle = localToWorld(def, def.x0 + def.w / 2, def.z0 + def.d + 1);
    world.updateChunks(middle.x, middle.z);
    const house = world.buildings.find((b) => b.def.id === id)!;
    const start = house.doorstep(1.6);
    house.load();
    house.locked = false;
    while (!house.ajar) house.swingDoor(true, 0.2);
    const corners = [[0, 0], [def.w, 0], [0, def.d], [def.w, def.d]].map(([u, v]) => localToWorld(def, def.x0 + u!, def.z0 + v!));
    const storeys: Storeys = {
      id, flights: house.flights(), door: { out: house.doorstep(1.2), in: house.doorstep(-0.8) },
      bounds: { x0: Math.min(...corners.map((p) => p.x)), x1: Math.max(...corners.map((p) => p.x)), z0: Math.min(...corners.map((p) => p.z)), z1: Math.max(...corners.map((p) => p.z)) },
      collide: (x, z, r, floor) => !house.contains(x, z) || house.collide(x, z, r, floor),
    };
    const upstairs = new Upstairs(new PathGrid(world, CACERES.bounds), (p) => (house.contains(p.x, p.z) ? storeys : null));
    const npcs = new NpcManager();
    const cop = npcs.spawn(1, [start], 0, 1.8, 'police');
    const { front, floor } = house.bed;
    const go = (to: { x: number; z: number }, level: number): number => {
      for (let i = 0; i < 40 * 60; i += 1) {
        if (cop.floor === level && !upstairs.climbing(cop) && Math.hypot(cop.x - to.x, cop.z - to.z) < 0.6) return i / 60;
        if (upstairs.climbing(cop) || (cop.floor !== level && house.contains(cop.x, cop.z))) upstairs.toFloor(cop, level, 3, 1 / 60);
        else upstairs.walk(cop, to, 3, 1 / 60);
        npcs.update(1 / 60, world, to.x, to.z);
      }
      return Infinity;
    };
    expect(go(front, floor), 'entrar').toBeLessThan(25);
    expect(go(start, 0), 'salir').toBeLessThan(25);
  }, 30000);
});
