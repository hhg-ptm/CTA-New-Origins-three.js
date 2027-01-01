import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { FLOOR_M, PLAYER } from '../config';
import { Materials } from '../render/materials';
import { localToWorld } from '../world/building';
import { World } from '../world/world';
import { PROTOTIPO } from '../world/zones/prototipo';
import { Player, type CollisionWorld } from './player';

const mats = new Materials();
const world = new World(mats, PROTOTIPO);
const BASIS = { forward: new THREE.Vector3(0, 0, -1), right: new THREE.Vector3(1, 0, 0) };

function at(x: number, z: number): Player {
  const player = new Player();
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
    expect(0 - player.position.z).toBeGreaterThan(PLAYER.walk * 0.4);
    expect(0 - player.position.z).toBeLessThanOrEqual(PLAYER.walk * 0.55);
    // Fachada de la armería (z = −14,5), fuera de la puerta.
    const wall = at(-1, -13.5);
    walk(wall, 0, 1, 60, true);
    expect(wall.position.z).toBeGreaterThan(-14.5);
  });

  it('sube y baja la escalinata sin saltos', () => {
    const player = at(0.5, 11);
    expect(walk(player, 0, 1, 360)).toBeLessThan(0.15);
    expect(player.position.z).toBeLessThan(2);
    expect(player.position.y).toBeCloseTo(3, 1);
    expect(player.floor).toBe(0);
    expect(walk(player, 0, -1, 240, true)).toBeLessThan(0.15);
    expect(player.position.y).toBeCloseTo(0, 1);
  });

  it('sigue la pendiente de la calle', () => {
    const player = at(19.6, 12);
    walk(player, 0, 1, 300);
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
    expect(walk(player, next.x - foot.x, -(next.z - foot.z), 235)).toBeLessThan(0.15);
    expect(player.floor).toBe(1);
    expect(player.position.y).toBeGreaterThanOrEqual(3 + FLOOR_M - 0.05);
  });
});

/** Calle llana con una caja de 4 m de largo en z = −1. */
const crate = (top: number, thick: number): CollisionWorld => ({
  collide: (x, z, r, _floor, y) => Math.abs(x) < 2 + r && z - r < -1 && z + r > -1 - thick && (y === undefined || y < top),
  stairHeightAt: () => null, contains: () => false, maxFloorAt: () => 0, groundAt: () => 0,
});
const step = (player: Player, on: CollisionWorld, z: number, frames: number, run = false): void => {
  for (let i = 0; i < frames; i += 1) player.update(1 / 60, { x: 0, z, run }, BASIS, on);
};

describe('Subirse a las cosas', () => {
  it('salta encima, anda por arriba y se baja por el borde', () => {
    for (const top of [0.5, 1, 1.45, 2.1]) {
      const on = crate(top, 1.8);
      const player = new Player();
      player.reset(0, -0.4, 0);
      step(player, on, 1, 4);
      // Parado delante se sube; empujando, si puede, pasa al otro lado.
      step(player, on, 0, 12);
      expect(player.jump(on)).toBe(true);
      step(player, on, 0, 120);
      expect(player.position.y).toBeCloseTo(top, 1);
      expect(player.position.z).toBeLessThan(-1);
      step(player, on, 1, 20);
      expect(player.position.y).toBeCloseTo(top, 1);
      step(player, on, 1, 120);
      expect(player.position.z).toBeLessThan(-3);
      expect(player.position.y + player.jumpHeightNow).toBeCloseTo(0, 2);
    }
  });

  it('arriba se puede volver a saltar y cae en el mismo sitio', () => {
    const on = crate(1, 1.8);
    const player = new Player();
    player.reset(0, -0.4, 0);
    step(player, on, 1, 2);
    step(player, on, 0, 12);
    player.jump(on);
    step(player, on, 0, 120);
    expect(player.jump(on)).toBe(true);
    step(player, on, 0, 15);
    expect(player.position.y + player.jumpHeightNow).toBeGreaterThan(1.5);
    step(player, on, 0, 60);
    expect(player.position.y).toBeCloseTo(1, 1);
    expect(player.jumpHeightNow).toBe(0);
  });

  it('andando hacia un banco o un capó, pasa al otro lado', () => {
    for (const [top, thick] of [[0.5, 0.5], [0.95, 0.6], [0.9, 1.9]] as const) {
      const on = crate(top, thick);
      const player = new Player();
      player.reset(0, -0.4, 0);
      step(player, on, 1, 6);
      expect(player.jump(on)).toBe(true);
      step(player, on, 1, 80);
      expect(player.position.y).toBeCloseTo(0, 2);
      expect(player.position.z).toBeLessThan(-1 - thick);
    }
  });

  it('cae de alto corriendo y sale rodando', () => {
    const on = crate(2.1, 3);
    const player = new Player();
    player.reset(0, -0.4, 0);
    step(player, on, 1, 4);
    step(player, on, 0, 12);
    player.jump(on);
    step(player, on, 0, 120);
    let rolled = false;
    for (let i = 0; i < 200; i += 1) {
      step(player, on, 1, 1, true);
      rolled ||= player.tied && player.position.y < 0.1;
    }
    expect(rolled).toBe(true);
    expect(player.tied).toBe(false);
    expect(player.position.z).toBeLessThan(-5);
  });

  it('corriendo salta un banco sin quedarse en él', () => {
    const on = crate(0.5, 0.5);
    const player = new Player();
    player.reset(0, 1.5, 0);
    step(player, on, 1, 28, true);
    player.jump(on);
    step(player, on, 1, 60, true);
    expect(player.position.z).toBeLessThan(-1.7);
    expect(player.position.y).toBeCloseTo(0, 2);
  });
});

describe('Agacharse', () => {
  const settle = (player: Player, x = 0, z = 0, run = false): void => { walk(player, x, z, 40, run); };

  it('baja el pecho, va más despacio y hace menos ruido', () => {
    const player = at(6, 0);
    const steps: number[] = [];
    player.onStep = (loud) => steps.push(loud);
    walk(player, 0, 1, 60);
    const upright = { pace: player.pace, step: Math.max(...steps) };
    steps.length = 0;
    player.reset(6, 0, world.groundAt(6, 0));
    player.crouching = true;
    settle(player);
    expect(player.low).toBeGreaterThan(0.35);
    walk(player, 0, 1, 90);
    expect(player.pace).toBeLessThan(upright.pace * 0.7);
    expect(Math.max(...steps)).toBeLessThan(upright.step * 0.6);
  });

  it('a la carrera también se agacha, y sigue agachado hasta soltar la tecla de correr', () => {
    const player = at(6, 0);
    walk(player, 0, 1, 20, true);
    player.crouching = true;
    walk(player, 0, 1, 40, true);
    expect(player.crouching).toBe(true);
    expect(player.pace).toBeLessThan(PLAYER.walk);
    walk(player, 0, -1, 5);
    walk(player, 0, -1, 20, true);
    expect(player.crouching).toBe(false);
  });

  it('correr o saltar lo pone de pie, y agachado no despega', () => {
    const player = at(6, 0);
    player.crouching = true;
    settle(player);
    expect(player.jump(world)).toBe(false);
    settle(player);
    expect([player.crouching, player.low, player.jumpHeightNow]).toEqual([false, 0, 0]);
    player.crouching = true;
    settle(player);
    settle(player, 0, 1, true);
    expect(player.crouching).toBe(false);
  });
});

describe('Moverse por la calle', () => {
  const flat: CollisionWorld = { collide: () => false, groundAt: () => 0, contains: () => false, stairHeightAt: () => null, maxFloorAt: () => 0 };
  const go = (where: CollisionWorld, x: number, z: number, frames: number, run = true): Player => {
    const player = new Player();
    player.reset(0, 0, where.groundAt(0, 0));
    for (let i = 0; i < frames; i += 1) player.update(1 / 60, { x, z, run }, { forward: new THREE.Vector3(0, 0, 1), right: new THREE.Vector3(1, 0, 0) }, where);
    return player;
  };

  it('resbala por una pared esté orientada como esté', () => {
    for (const tilt of [0, 0.3, 0.79, 1.3, 2.4]) {
      const [nx, nz] = [Math.sin(tilt), Math.cos(tilt)];
      const wall: CollisionWorld = { ...flat, collide: (x, z, r) => x * nx + z * nz > 0.6 - r };
      // A 30 grados de ir de frente contra ella.
      const player = go(wall, nx * 0.87 + nz * 0.5, nz * 0.87 - nx * 0.5, 60);
      const along = player.position.x * nz - player.position.z * nx;
      expect(along).toBeGreaterThan(PLAYER.run * 0.5 * 0.75);
      // Y de frente no se escurre.
      const still = go(wall, nx, nz, 60);
      expect(Math.abs(still.position.x * nz - still.position.z * nx)).toBeLessThan(0.05);
    }
  });

  it('si se queda metido entre dos cosas, sale por donde haya hueco', () => {
    // Un bloque de metro y medio, con él en el centro.
    const block: CollisionWorld = { ...flat, collide: (x, z, r) => Math.abs(x) < 0.5 + r && Math.abs(z) < 2 };
    const player = go(block, 0, 1, 5);
    expect(block.collide(player.position.x, player.position.z, PLAYER.radius, 0)).toBe(false);
  });

  it('corriendo por una cuesta no se hunde ni flota', () => {
    for (const way of [0.6, -0.6]) {
      const player = go({ ...flat, groundAt: (_x, z) => z * way }, 0, 1, 60);
      expect(player.position.z).toBeGreaterThan(3);
      expect(Math.abs(player.position.y - player.position.z * way)).toBeLessThan(0.02);
    }
  });

  it('se deja caer por un escalón de medio metro largo, pero no por un muro', () => {
    const ledge = (deep: number): CollisionWorld => ({ ...flat, groundAt: (_x, z) => (z > 1 ? -deep : 0) });
    const down = go(ledge(0.8), 0, 1, 90);
    expect([down.position.y, down.jumpHeightNow]).toEqual([-0.8, 0]);
    expect(go(ledge(2), 0, 1, 90).position.z).toBeLessThanOrEqual(1);
  });
});
