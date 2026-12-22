import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

vi.mock('../render/textures', () => {
  const tex = () => new THREE.Texture();
  return {
    ashlarTexture: tex,
    asphaltTexture: tex,
    ceilingTexture: tex,
    cobbleTexture: tex,
    concreteTexture: tex,
    grassTexture: tex,
    plasterTexture: tex,
    roofTileTexture: tex,
    woodFloorTexture: tex,
  };
});

import { Materials } from '../render/materials';
import { buildChunk, chunkCoordsAt, CHUNK_W } from './chunks';
import { SPAWN, World } from './world';

describe('Chunks', () => {
  it('mapea SPAWN al chunk (0, 0) y mantiene activo solo el chunk central al desplazarse', () => {
    expect(chunkCoordsAt(SPAWN.x, SPAWN.z)).toEqual({ cx: 0, cz: 0 });

    const mats = new Materials();
    const world = new World(mats);
    // El prototipo está acotado al chunk central (ACTIVE_RADIUS = 0).
    expect(world.activeChunkCount()).toBe(1);
    expect(world.updateChunks(SPAWN.x, SPAWN.z)).toBe(false);
    expect(world.buildings.some((b) => b.def.id === 1)).toBe(true);

    // Cruzar al chunk vecino (+1, 0) cambia el chunk activo y sus edificios.
    const changed = world.updateChunks(SPAWN.x + CHUNK_W, SPAWN.z);
    expect(changed).toBe(true);
    expect(world.activeChunkCount()).toBe(1);
    expect(world.buildings.length).toBeGreaterThan(0);
    expect(world.buildings.every((b) => b.def.id >= 1000)).toBe(true);
  });

  it('genera el mismo chunk de forma determinista para las mismas coordenadas', () => {
    const mats = new Materials();
    const a = buildChunk(2, -1, mats);
    const b = buildChunk(2, -1, mats);
    expect(a.buildings.map((x) => x.def)).toEqual(b.buildings.map((x) => x.def));
  });

  it('coloca la armería, su armero, el mostrador sólido y el alijo de la casa 3', () => {
    const mats = new Materials();
    const world = new World(mats);
    expect(world.gunShop?.def.id).toBe(4);
    expect(world.gunShop?.def.kind).toBe('gunshop');

    const clerk = world.npcSpawns.find((spawn) => spawn.role === 'clerk');
    expect(clerk?.id).toBe(4);
    expect(clerk?.floor).toBe(0);
    expect(clerk?.speed).toBe(0);

    // Frente al mostrador se abre la tienda; el mostrador bloquea el paso.
    expect(world.isAtGunShopCounter(5.05, -8.8, 0)).toBe(true);
    expect(world.isAtGunShopCounter(5.05, -8.8, 1)).toBe(false);
    expect(world.isAtGunShopCounter(0, -2, 0)).toBe(false);
    expect(world.collide(5.05, -9.45, 0.24, 0)).toBe(true);

    // El alijo está dentro de la casa 3 y sobre suelo libre (sin muebles).
    const pickup = world.weaponPickups.find((p) => p.id === 'house3-stash');
    expect(pickup?.weaponId).toBe('pistol_unregistered');
    expect(pickup?.floor).toBe(0);
    expect(world.buildingAt(pickup!.x, pickup!.z)?.def.id).toBe(3);
    expect(world.collide(pickup!.x, pickup!.z, 0.24, 0)).toBe(false);
    // El armero también tiene su hueco libre detrás del mostrador.
    expect(world.collide(clerk!.waypoints[0]!.x, clerk!.waypoints[0]!.z, 0.24, 0)).toBe(false);
  });
});
