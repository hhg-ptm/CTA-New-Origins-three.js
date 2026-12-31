import { expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { PathGrid } from '../core/path';
import { Materials } from '../render/materials';
import { World } from '../world/world';
import { CACERES } from '../world/zones/caceres';
import { WARDS } from '../world/zones/caceres-hospitales';
import { Medics } from './medics';
import { NpcManager } from './npc';
import { Traffic } from './traffic';
import type { Vehicle } from './vehicle';

/** La ambulancia va a buen paso: si no frena antes de llegar, se pasa y da la vuelta a la manzana una y otra vez. */
it('con un herido dentro, para a la puerta del hospital a la primera', () => {
  for (const ward of WARDS.slice(1, 3)) {
    const world = new World(new Materials(), CACERES);
    world.updateChunks(ward.x, ward.z);
    const grid = new PathGrid(world, { x0: ward.x - 30, x1: ward.x + 30, z0: ward.z - 30, z1: ward.z + 30 });
    for (let seed = 9; seed < 12; seed += 1) {
      let fleet: Vehicle[] = [];
      let arrived = false;
      const npcs = new NpcManager();
      const traffic: Traffic = new Traffic(0, CACERES.roads, world, () => fleet, {
        honk: () => {}, bail: () => {}, struck: () => {}, crashed: () => {}, hidden: () => true,
        renew: (car, to) => { car.renew(to); car.settle(world); },
      }, seed, undefined, 0, 0, true);
      const medics = new Medics(traffic, CACERES.roads, grid, npcs, { sees: () => true, hidden: () => false, landed: () => { arrived = true; }, gone: () => {} }, WARDS);
      const unit = medics.unit!;
      expect(traffic.launch(unit, true, { ...ward.stop, r: 170 })).toBe(true);
      const patient = npcs.spawn(77, [{ x: 0, z: 0 }], 0, 1);
      npcs.remove(patient);
      Object.assign(medics, { load: patient, ward });
      for (let t = 0; t < 45 && !arrived; t += 1 / 30) {
        fleet = [unit.car];
        world.updateChunks(unit.car.x, unit.car.z);
        medics.update(1 / 30);
        traffic.update(1 / 30, 12, [], { x: 0, z: 0, onFoot: false, aiming: false, dirX: 0, dirZ: 1 });
      }
      expect(arrived, `${ward.name}, salida ${seed}`).toBe(true);
      expect(Math.hypot(unit.car.x - ward.stop.x, unit.car.z - ward.stop.z)).toBeLessThan(5);
    }
  }
}, 60_000);
