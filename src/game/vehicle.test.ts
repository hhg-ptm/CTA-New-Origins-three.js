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

import { PLAYER } from '../config';
import type { CollisionWorld } from '../player/player';
import { Materials } from '../render/materials';
import { World } from '../world/world';
import { PROTOTIPO } from '../world/zones/prototipo';
import { footCollisionWorld, Vehicle } from './vehicle';

/** Mundo mínimo con un muro infinito en z = wallZ (ocupa z < wallZ). */
function wallAt(wallZ: number): CollisionWorld {
  return {
    collide: (_x, z, radius) => z - radius < wallZ,
    stairHeightAt: () => null,
    contains: () => false,
    maxFloorAt: () => 1,
      groundAt: () => 0,
  };
}

const DRIVE = { boost: false, brake: false };

describe('Vehicle', () => {
  it('bloquea al jugador a pie contra la carrocería esté donde esté aparcado', () => {
    const mats = new Materials();
    const vehicle = new Vehicle(mats);
    const free: CollisionWorld = { ...wallAt(-100), collide: () => false };
    const foot = footCollisionWorld(free, vehicle);

    // Entrar exige estar a 4,2 m o menos del centro del coche.
    const far = new Vehicle(mats);
    expect(far.enter(far.x + 4.21, far.z)).toBe(false);
    expect(far.enter(far.x + 4.19, far.z)).toBe(true);

    // Aparcado en (12.425, -0.5) mirando a +Z: lateral, morro y centro chocan.
    expect(vehicle.collides(12.425, -0.5, PLAYER.radius)).toBe(true);
    expect(vehicle.collides(13.5, -0.5, PLAYER.radius)).toBe(true);
    expect(vehicle.collides(12.425, -2.2, PLAYER.radius)).toBe(true);
    expect(vehicle.collides(12.425, 2.0, PLAYER.radius)).toBe(false);
    expect(vehicle.collides(14.0, -0.5, PLAYER.radius)).toBe(false);
    expect(foot.collide(13.5, -0.5, PLAYER.radius, 0)).toBe(true);
    expect(foot.collide(13.5, -0.5, PLAYER.radius, 1)).toBe(false);
    expect(foot.collide(14.0, -0.5, PLAYER.radius, 0)).toBe(false);
    expect(free.collide(13.5, -0.5, PLAYER.radius, 0)).toBe(false);

    // Girado 90°: el morro apunta a +X y el lateral queda libre.
    vehicle.heading = Math.PI / 2;
    expect(vehicle.collides(14.6, -0.5, PLAYER.radius)).toBe(true);
    expect(vehicle.collides(12.425, 1.4, PLAYER.radius)).toBe(false);

    // Al conducir, el coche no se estorba a sí mismo; al bajarse vuelve a bloquear
    // y sigue al coche allí donde se haya aparcado.
    vehicle.heading = 0;
    expect(vehicle.enter(14.0, -0.5)).toBe(true);
    expect(foot.collide(13.5, -0.5, PLAYER.radius, 0)).toBe(false);
    vehicle.speed = 2;
    expect(vehicle.exit(free)).toBeNull();
    vehicle.speed = 0;
    const exit = vehicle.exit(free);
    expect(exit).not.toBeNull();
    expect(vehicle.occupied).toBe(false);
    expect(Math.hypot(exit!.x - 12.425, exit!.z + 0.5)).toBeGreaterThan(1.2);
    expect(foot.collide(exit!.x, exit!.z, PLAYER.radius, 0)).toBe(false);
    vehicle.x = 5;
    vehicle.z = 2;
    expect(foot.collide(5, 2, PLAYER.radius, 0)).toBe(true);
    expect(foot.collide(12.425, -0.5, PLAYER.radius, 0)).toBe(false);
  });

  it('frena contra el muro con el parachoques, sin hundir morro ni trasera', () => {
    const mats = new Materials();
    const world = wallAt(-4.91);

    const reversing = new Vehicle(mats);
    for (let i = 0; i < 240; i += 1) reversing.update(1 / 60, { ...DRIVE, throttle: -1, steer: 0 }, world);
    expect(reversing.z).toBeGreaterThan(-2.87);
    expect(reversing.z - 2.05).toBeGreaterThanOrEqual(-4.91 - 1e-6);
    expect(reversing.speed).toBe(0);

    const forward = new Vehicle(mats);
    forward.z = 0;
    for (let i = 0; i < 240; i += 1) forward.update(1 / 60, { ...DRIVE, throttle: 1, steer: 0 }, world);
    // Con heading 0 avanza hacia +Z; el muro está en -4.91, así que acelera sin topar.
    expect(forward.speed).toBeGreaterThan(0);

    const frontWall: CollisionWorld = {
      collide: (_x, z, radius) => z + radius > 3.0,
      stairHeightAt: () => null,
      contains: () => false,
      maxFloorAt: () => 1,
      groundAt: () => 0,
    };
    const front = new Vehicle(mats);
    front.z = 0;
    for (let i = 0; i < 240; i += 1) front.update(1 / 60, { ...DRIVE, throttle: 1, steer: 0 }, frontWall);
    expect(front.z).toBeLessThan(0.96);
    expect(front.z + 2.05).toBeLessThanOrEqual(3.0 + 1e-6);
    expect(front.speed).toBe(0);
  });

  it('sube la calle en cuesta apoyado en el terreno y más despacio que en llano', () => {
    const mats = new Materials();
    const world = new World(mats, PROTOTIPO);
    // Calle este: sube de z = 13 (0 m) a z = -8 (3 m). Rumbo π = hacia −Z.
    const car = new Vehicle(mats, { x: 19.6, z: 11, heading: Math.PI });
    car.settle(world);
    let top = 0;
    for (let i = 0; i < 160; i += 1) {
      car.update(1 / 60, { ...DRIVE, throttle: 1, steer: 0 }, world);
      top = Math.max(top, car.speed);
      expect(Math.abs(car.y - world.groundAt(car.x, car.z))).toBeLessThan(0.25);
    }
    expect(car.y).toBeGreaterThan(1.2);
    expect(car.pitch).toBeGreaterThan(0.1);
    expect(top).toBeLessThan(6.5);
  });

  it('no sube la escalinata ni salta los muros de contención', () => {
    const mats = new Materials();
    const world = new World(mats, PROTOTIPO);
    const car = new Vehicle(mats, { x: 0, z: 12, heading: Math.PI });
    for (let i = 0; i < 200; i += 1) car.update(1 / 60, { ...DRIVE, throttle: 1, steer: 0 }, world);
    expect(car.z).toBeGreaterThan(9);
    expect(car.y).toBeLessThan(0.1);
  });

  it('retiene el coche parado en cuesta', () => {
    const mats = new Materials();
    const world = new World(mats, PROTOTIPO);
    const car = new Vehicle(mats, { x: 19.6, z: 3, heading: Math.PI });
    car.settle(world);
    for (let i = 0; i < 120; i += 1) car.update(1 / 60, { ...DRIVE, throttle: 0, steer: 0 }, world);
    expect(car.z).toBeCloseTo(3, 3);
  });
});
