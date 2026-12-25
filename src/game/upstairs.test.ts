import { describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { PathGrid } from '../core/path';
import { Materials } from '../render/materials';
import { localToWorld } from '../world/building';
import { World } from '../world/world';
import { PROTOTIPO } from '../world/zones/prototipo';
import { NpcManager } from './npc';
import { PoliceForce, type Suspect } from './police';
import { Upstairs, type Storeys } from './upstairs';

const world = new World(new Materials(), PROTOTIPO);
const grid = new PathGrid(world, PROTOTIPO.bounds);
const known = new Map<number, Storeys>();
const at = ({ x, z }: { x: number; z: number }): Storeys | null => {
  const b = world.buildingAt(x, z);
  if (!b || b.def.floors < 2) return null;
  if (!known.has(b.def.id)) {
    known.set(b.def.id, {
      id: b.def.id, flights: b.flights(), bounds: { x0: b.door.x - 12, x1: b.door.x + 12, z0: b.door.z - 12, z1: b.door.z + 12 },
      collide: (px, pz, r, floor) => !b.contains(px, pz) || b.collide(px, pz, r, floor),
    });
  }
  return known.get(b.def.id)!;
};

describe('policía en las plantas altas', () => {
  it.each([[2, 1], [2, 2], [3, 1]])('sube a la casa %i, planta %i, detiene y luego baja', (id, floor) => {
    const def = PROTOTIPO.buildings.find((b) => b.id === id)!;
    const house = world.buildings.find((b) => b.def.id === id)!;
    const npcs = new NpcManager();
    const start = house.doorstep(2);
    const cop = npcs.spawn(1, [start], 0, 1.8, 'police');
    const upstairs = new Upstairs(grid, at);
    const force = new PoliceForce(npcs, grid, PROTOTIPO.policeEntries, {
      sees: (a) => a.floor === floor && Math.hypot(a.x - target.x, a.z - target.z) < 4, shoot: () => {}, warn: () => {}, upstairs, motorised: () => true,
    });
    const free = (): { x: number; z: number } => {
      for (let u = def.x0 + def.w - 0.8; u > def.x0; u -= 0.3) for (let v = def.z0 + def.d - 0.8; v > def.z0; v -= 0.3) {
        const p = localToWorld(def, u, v);
        if (!house.collide(p.x, p.z, 0.3, floor)) return p;
      }
      throw new Error('sin sitio');
    };
    const target: Suspect = { ...free(), floor, speed: 0, armed: false, inCar: false, alive: true };
    force.tip(house.door.x, house.door.z);
    let arrest = false;
    let jump = 0;
    let last = { x: cop.x, y: Number.NaN, z: cop.z };
    const step = (wanted: number): void => {
      // El juego repasa la población en cada fotograma: no debe devolverlo a la calle.
      npcs.syncPopulation([{ id: 1, role: 'police', speed: 1.8, waypoints: [start] }]);
      arrest = force.update(1 / 60, wanted, target).arrest || arrest;
      npcs.update(1 / 60, world, target.x, target.z);
      if (!Number.isNaN(last.y) && world.contains(last.x, last.z)) jump = Math.max(jump, Math.abs(cop.y - last.y));
      last = { x: cop.x, y: cop.y, z: cop.z };
    };
    for (let i = 0; i < 40 * 60 && !arrest; i += 1) step(2);
    expect(arrest).toBe(true);
    expect(cop.floor).toBe(floor);
    // Sube peldaño a peldaño, sin saltos.
    expect(jump).toBeLessThan(0.12);
    force.standDown();
    for (let i = 0; i < 40 * 60 && (cop.floor > 0 || upstairs.climbing(cop)); i += 1) step(0);
    expect(cop.floor).toBe(0);
    expect(cop.pin).toBeUndefined();
  });
});
