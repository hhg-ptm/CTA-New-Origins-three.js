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

import { FLOOR_M, PLAYER } from '../config';
import { Materials } from '../render/materials';
import { Building, type BuildingDef } from './building';
import { World } from './world';

const HOUSE_2: BuildingDef = {
  id: 2,
  x0: -9.5,
  z0: -11.5,
  w: 6,
  d: 6.5,
  floors: 3,
  doorSide: 'zmax',
  tint: 0xd9d3c6,
};

describe('Building & Furniture', () => {
  it('permite cruzar la puerta exterior y la puerta interior sin bloqueo de muebles', () => {
    const mats = new Materials();
    const b = new Building(mats, HOUSE_2);

    // Puerta de calle en planta 0: x0 + 1.0..2.2 => centro en x = -7.9, z = -5.0
    expect(b.collide(-7.9, -5.0, PLAYER.radius, 0)).toBe(false);
    // Justo dentro del umbral
    expect(b.collide(-7.9, -5.6, PLAYER.radius, 0)).toBe(false);

    // Puerta interior planta 0: splitX = -9.5 + 6 * 0.62 = -5.78, z = -11.5 + 3.25 + 0.55 = -7.7
    expect(b.collide(-5.78, -7.7, PLAYER.radius, 0)).toBe(false);
    // Puerta interior planta 1 (alineada con el desembarco de la escalera)
    expect(b.collide(-5.78, -10.75, PLAYER.radius, 1)).toBe(false);
  });

  it('mantiene despejado el arranque y desembarco de cada escalera', () => {
    const mats = new Materials();
    const b = new Building(mats, HOUSE_2);

    // Arranque de la escalera 0->1: xa = -9.35, zc = -10.775 (separado del muro oeste en -9.5)
    expect(b.collide(-9.15, -10.775, PLAYER.radius, 0)).toBe(false);
    const h0 = b.stairHeightAt(-9.35, -10.775, 0);
    expect(h0).not.toBeNull();
    expect(h0!).toBeCloseTo(0, 2);

    // Desembarco de la escalera 0->1 en planta 1: xb = -9.5 + 6 * 0.52 = -6.38
    expect(b.collide(-6.1, -10.775, PLAYER.radius, 1)).toBe(false);
    const h1 = b.stairHeightAt(-6.38, -10.775, FLOOR_M);
    expect(h1).not.toBeNull();
    expect(h1!).toBeCloseTo(FLOOR_M, 2);
  });

  it('aplica cutaway por planta y activa casas fantasma al estar en la hilera trasera', () => {
    const mats = new Materials();
    const world = new World(mats);
    const dir = new THREE.Vector3(1, 0.577, 1).normalize();

    // Fuera en la calle despejada: todas las casas cerradas, sin fantasmas.
    const cutsOutside = world.updateCutaway(0.4, -2.6, 0, new THREE.Vector3(0.4, 1.15, -2.6), dir);
    expect(cutsOutside).toBe(0);
    expect(world.ghostIds).toEqual([]);
    for (const b of world.buildings) {
      expect(b.roof.visible).toBe(true);
      expect(b.ghostOutline.visible).toBe(false);
    }

    // En el callejón por detrás de la hilera delantera (estilo Project Zomboid):
    // la casa que tapa al jugador se vuelve translúcida sin enseñar su interior.
    const alleyEye = new THREE.Vector3(-1.5, 1.15, -13.5);
    const cutsAlley = world.updateCutaway(-1.5, -13.5, 0, alleyEye, dir);
    expect(cutsAlley).toBe(0);
    expect(world.ghostIds.length).toBeGreaterThan(0);
    const occludedHouse = world.buildings.find((b) => world.ghostIds.includes(b.def.id))!;
    expect(occludedHouse.roof.visible).toBe(false);
    expect(occludedHouse.ghostOutline.visible).toBe(true);
    for (const entry of occludedHouse.floors) {
      expect(entry.group.visible).toBe(false);
    }

    // Dentro de la casa 12 (hilera trasera): se abre la 12 y las de delante pasan a fantasma.
    const eyeBack = new THREE.Vector3(-1.5, 1.15, -18.5);
    const cutsBack = world.updateCutaway(-1.5, -18.5, 0, eyeBack, dir);
    expect(cutsBack).toBeGreaterThan(0);
    expect(world.ghostIds.length).toBeGreaterThan(0);
  });
});
