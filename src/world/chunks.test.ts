import { describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { Materials } from '../render/materials';
import { CHUNK_M, chunkCoordsAt } from './chunks';
import { Terrain } from './terrain';
import { World } from './world';
import { PROTOTIPO } from './zones/prototipo';
import { DOOR_WIDTH, doorOf, SHOP_PLAN } from './shops';

const world = new World(new Materials(), PROTOTIPO);

describe('Zona y chunks', () => {
  it('reparte cada objeto de la zona en un solo chunk', () => {
    expect(chunkCoordsAt(-0.1, CHUNK_M)).toEqual({ cx: -1, cz: 1 });
    expect(world.buildings.map((b) => b.def.id).sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    // La campa del concesionario queda fuera de los chunks activos.
    expect(world.npcSpawns).toHaveLength(PROTOTIPO.npcs.filter((n) => n.waypoints[0]!.z < CHUNK_M * 2).length);
    expect(world.weaponPickups).toHaveLength(PROTOTIPO.pickups.length);
    // Cruzar de chunk no reconstruye ni duplica nada.
    const before = world.buildings[0];
    expect(world.updateChunks(-10, -10)).toBe(true);
    expect(world.buildings).toHaveLength(9);
    expect(world.buildings).toContain(before);
    expect(world.updateChunks(-11, -11)).toBe(false);
  });

  it('el terreno, la escalinata y las solerías dan la cota esperada', () => {
    expect(world.groundAt(5, -2)).toBeCloseTo(3, 3);
    expect(world.groundAt(0, 15)).toBeCloseTo(0, 3);
    expect(world.groundAt(0, 6)).toBeCloseTo(1.5, 3);
    expect(world.groundAt(19.6, 2.5)).toBeCloseTo(1.5, 1);
    expect(world.gunShop!.baseY).toBeCloseTo(3.06, 3);
  });

  it('la pintura de la calle no queda bajo el asfalto en una cuesta torcida', () => {
    // Media celda sube y media no: la altura suavizada va por debajo de los triángulos que se dibujan.
    const twisted = new Terrain({ x0: 0, z0: 0, cell: 4, nx: 2, nz: 2, heights: new Float32Array([0, 1, 1, 0]) });
    expect(twisted.baseHeightAt(2, 2)).toBeCloseTo(0.5);
    expect(twisted.drawnHeightAt(2, 2)).toBeCloseTo(1);
    expect(twisted.drawnHeightAt(1, 1)).toBeCloseTo(0.5);
    expect(twisted.drawnHeightAt(3, 3)).toBeCloseTo(0.5);
  });

  it('las puertas quedan a ras de la calle', () => {
    for (const b of world.buildings) {
      const out = b.root.localToWorld(b.root.position.clone().set(b.def.x0 + doorOf(b.def) + DOOR_WIDTH / 2, 0, b.def.z0 + b.def.d + 0.4));
      expect(Math.abs(world.terrain.heightAt(out.x, out.z) - b.baseY)).toBeLessThan(0.15);
      expect(world.collide(out.x, out.z, 0.24, 0)).toBe(false);
    }
  });

  it('coloca armero, mostrador y alijo en huecos libres', () => {
    const shop = world.gunShop!;
    const { client, counter } = SHOP_PLAN.gunshop;
    const front = { x: shop.def.x0 + client.x, z: shop.def.z0 + client.z };
    expect(world.shopAt(front.x, front.z, 0)).toBe(shop);
    expect(world.shopAt(front.x, front.z, 1)).toBeNull();
    expect(world.shopAt(0, -2, 0)).toBeNull();
    expect(world.collide(shop.def.x0 + counter.x, shop.def.z0 + counter.z, 0.24, 0)).toBe(true);
    const clerk = world.npcSpawns.find((s) => s.role === 'clerk')!.waypoints[0]!;
    expect(world.buildingAt(clerk.x, clerk.z)).toBe(shop);
    expect(world.collide(clerk.x, clerk.z, 0.24, 0)).toBe(false);
    const pickup = world.weaponPickups[0]!;
    expect(world.buildingAt(pickup.x, pickup.z)?.def.id).toBe(3);
    expect(world.collide(pickup.x, pickup.z, 0.24, 0)).toBe(false);
  });

  it('los recorridos de los peatones no chocan con nada', () => {
    for (const npc of world.npcSpawns) {
      npc.waypoints.forEach((a, i) => {
        const b = npc.waypoints[(i + 1) % npc.waypoints.length]!;
        const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.2) || 1;
        for (let s = 0; s <= n; s += 1) {
          const x = a.x + ((b.x - a.x) * s) / n;
          const z = a.z + ((b.z - a.z) * s) / n;
          expect(world.collide(x, z, 0.22, 0), `NPC ${npc.id} en ${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(false);
        }
      });
    }
  });
});
