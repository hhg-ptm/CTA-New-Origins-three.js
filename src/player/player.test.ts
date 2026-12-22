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
import { World } from '../world/world';
import { Player } from './player';

const BASIS = {
  forward: new THREE.Vector3(0, 0, -1),
  right: new THREE.Vector3(1, 0, 0),
};

describe('Player movement & stairs', () => {
  it('avanza al caminar/correr y se detiene contra muros', () => {
    const mats = new Materials();
    const world = new World(mats);
    const player = new Player(mats);
    player.reset(0.4, -2.6);

    const startZ = player.position.z;
    for (let i = 0; i < 30; i += 1) {
      player.update(1 / 60, { x: 0, z: 1, run: false }, BASIS, world);
    }
    const walked = startZ - player.position.z;
    expect(walked).toBeGreaterThan(1.0);
    expect(walked).toBeLessThanOrEqual(PLAYER.walk * 0.55);

    // Empujar contra el muro frontal de la casa 3 (z = -5.0, fuera de la puerta)
    player.reset(0.4, -4.6);
    for (let i = 0; i < 60; i += 1) {
      player.update(1 / 60, { x: 0, z: 1, run: true }, BASIS, world);
    }
    expect(player.position.z).toBeGreaterThan(-5.0);
  });

  it('sube la escalera de la casa 2 de planta 0 a planta 1 sin teletransporte', () => {
    const mats = new Materials();
    const world = new World(mats);
    const player = new Player(mats);
    // Pie de la escalera de la casa 2: xa = -9.35, zc = -10.775
    player.reset(-9.15, -10.775);

    let prevY = player.position.y;
    let maxStep = 0;
    for (let i = 0; i < 90; i += 1) {
      player.update(1 / 60, { x: 1, z: 0, run: false }, BASIS, world);
      maxStep = Math.max(maxStep, Math.abs(player.position.y - prevY));
      prevY = player.position.y;
    }

    expect(player.floor).toBe(1);
    expect(player.position.y).toBeGreaterThanOrEqual(FLOOR_M - 0.05);
    expect(maxStep).toBeLessThan(0.15);
  });
});
