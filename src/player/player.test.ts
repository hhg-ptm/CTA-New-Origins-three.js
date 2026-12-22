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
import { localToWorld } from '../world/building';
import { World } from '../world/world';
import { PROTOTIPO } from '../world/zones/prototipo';
import { Player } from './player';

const mats = new Materials();
const world = new World(mats, PROTOTIPO);
const BASIS = { forward: new THREE.Vector3(0, 0, -1), right: new THREE.Vector3(1, 0, 0) };

function at(x: number, z: number): Player {
  const player = new Player(mats);
  player.reset(x, z, world.groundAt(x, z));
  return player;
}
function walk(player: Player, x: number, z: number, frames: number, run = false): number {
  let maxStep = 0;
  for (let i = 0; i < frames; i += 1) {
    const y = player.position.y;
    player.update(1 / 60, { x, z, run }, BASIS, world);
    maxStep = Math.max(maxStep, Math.abs(player.position.y - y));
  }
  return maxStep;
}

describe('Movimiento del jugador', () => {
  it('avanza a velocidad de paseo y se detiene contra una fachada', () => {
    const player = at(6, 0);
    walk(player, 0, 1, 30);
    expect(0 - player.position.z).toBeGreaterThan(1);
    expect(0 - player.position.z).toBeLessThanOrEqual(PLAYER.walk * 0.55);
    // Fachada de la armería (z = −14,5), fuera de la puerta.
    const wall = at(-1, -13.5);
    walk(wall, 0, 1, 60, true);
    expect(wall.position.z).toBeGreaterThan(-14.5);
  });

  it('sube y baja la escalinata sin saltos', () => {
    const player = at(0.5, 11);
    expect(walk(player, 0, 1, 240)).toBeLessThan(0.15);
    expect(player.position.z).toBeLessThan(2);
    expect(player.position.y).toBeCloseTo(3, 1);
    expect(player.floor).toBe(0);
    expect(walk(player, 0, -1, 240, true)).toBeLessThan(0.15);
    expect(player.position.y).toBeCloseTo(0, 1);
  });

  it('sigue la pendiente de la calle', () => {
    const player = at(19.6, 12);
    walk(player, 0, 1, 200);
    expect(player.position.y).toBeCloseTo(world.groundAt(19.6, player.position.z), 1);
    expect(player.position.y).toBeGreaterThan(1);
  });

  it('no atraviesa los muros de contención ni por arriba ni por abajo', () => {
    const above = at(10, 1);
    walk(above, 0, -1, 120, true);
    expect(above.position.z).toBeLessThan(3);
    expect(above.position.y).toBeCloseTo(3, 2);
    const below = at(5, 4.6);
    walk(below, 0, 1, 120, true);
    expect(below.position.z).toBeGreaterThan(3.5);
    expect(below.position.y).toBeCloseTo(0, 1);
  });

  it('sube la escalera de una casa girada y elevada hasta la primera planta', () => {
    const def = PROTOTIPO.buildings[0]!;
    const foot = localToWorld(def, def.x0 + 0.35, def.z0 + 0.725);
    const next = localToWorld(def, def.x0 + 1.35, def.z0 + 0.725);
    const player = at(foot.x, foot.z);
    expect(walk(player, next.x - foot.x, -(next.z - foot.z), 110)).toBeLessThan(0.15);
    expect(player.floor).toBe(1);
    expect(player.position.y).toBeGreaterThanOrEqual(3 + FLOOR_M - 0.05);
  });
});
