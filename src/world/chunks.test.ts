import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

vi.mock('../render/textures', () => {
  const tex = () => new THREE.Texture();
  return {
    asphaltTexture: tex,
    ceilingTexture: tex,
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
});
