import { describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { PathGrid } from '../core/path';
import { Materials } from '../render/materials';
import { citizenLook } from '../render/citizens';
import { World } from '../world/world';
import { CACERES } from '../world/zones/caceres';
import { Crowd, type Presence } from './mind';
import { NpcManager } from './npc';
import { onShift, SERVICES, serviceOf, workerId, type Service } from './persona';
import { findPlaces } from './places';

const NAMES = Object.keys(SERVICES) as Service[];

describe('De servicio y de calle', () => {
  it('nadie lleva uniforme en su tiempo libre, y quien trabaja siempre', () => {
    for (let who = 0; who < 3000; who += 1) {
      const look = citizenLook(who);
      expect(serviceOf(who)).toBeNull();
      // La bandolera marrón es de estudiante; la amarilla, del cartero.
      expect([look.reflective, look.apron, look.satchel === 0xc79a2e].some(Boolean), `vecino ${who}`).toBe(false);
    }
    for (const s of ['barrendero', 'obrero', 'cartero', 'camarero'] as const) {
      const look = citizenLook(workerId(s, 7));
      expect(serviceOf(workerId(s, 7))).toBe(s);
      expect([look.reflective, look.satchel, look.apron].some(Boolean), s).toBe(true);
    }
  });

  it('cada uno trabaja en su horario y no se sienta ni charla de uniforme', () => {
    expect(onShift('cartero', 10)).toBe(true);
    expect(onShift('cartero', 20)).toBe(false);
    const world = new World(new Materials(), CACERES);
    const at = { x: -10, z: -10 };
    world.updateChunks(at.x, at.z);
    const grid = new PathGrid(world, CACERES.bounds);
    const npcs = new NpcManager();
    const crowd = new Crowd(npcs, grid, { sees: () => true, punch: () => {}, calling: () => {}, reported: () => {} }, 3);
    const p: Presence = { x: 150, z: 200, floor: 0, speed: 0, weapon: 'none', aiming: false, dirX: 0, dirZ: 1, inCar: false, alive: true, hour: 11 };
    crowd.setPlaces(findPlaces(CACERES, world, grid, at));
    crowd.populate(CACERES.population, { ...p, ...at });
    const seen = new Set<Service>();
    for (let i = 0; i < 1800; i += 1) {
      npcs.syncPopulation(world.npcSpawns);
      crowd.update(1 / 30, { ...p, ...at, x: at.x + 6 });
      npcs.update(1 / 30, world, at.x, at.z);
      if (i % 15) continue;
      for (const a of npcs.agents) {
        const service = serviceOf(a.who ?? 0);
        if (!service || !a.active) continue;
        seen.add(service);
        const m = crowd.mind(a);
        expect(['bench', 'lean', 'view', 'stop'], service).not.toContain(m.spot?.kind);
        expect(['chat', 'gather', 'follow'], service).not.toContain(m.act);
      }
    }
    expect(seen.size).toBeGreaterThan(0);
    for (const s of seen) expect(NAMES).toContain(s);
  }, 30_000);
});
