import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { Player, type CollisionWorld } from '../player/player';
import { Bike } from './bike';
import { footCollisionWorld } from './vehicle';

const open: CollisionWorld = { collide: () => false, stairHeightAt: () => null, contains: () => false, maxFloorAt: () => 0, groundAt: () => 0 };
const BASIS = { forward: new THREE.Vector3(1, 0, 0), right: new THREE.Vector3(0, 0, 1) };

/** Moto en el origen con el morro a +Z; su izquierda es +X. */
const bike = (): Bike => new Bike({ x: 0, z: 0, heading: 0 }, 'naked');
const settle = (b: Bike): void => {
  for (let i = 0; i < 120; i += 1) b.rest(1 / 60);
};

describe('Motos', () => {
  it('de pie estorba lo que abulta: se pasa pegado a ella', () => {
    const b = bike();
    expect(b.collides(0, 0, 0.24)).toBe(true);
    expect(b.collides(0.52, 0, 0.24)).toBe(false);
    expect(b.collides(0, 1.3, 0.24)).toBe(false);
  });

  it('tirada ocupa el lado al que ha caído y nada más', () => {
    const b = bike();
    b.topple(1);
    settle(b);
    expect(b.collides(0.7, 0, 0.24)).toBe(true);
    expect(b.collides(-0.4, 0, 0.24)).toBe(false);
    expect(b.collides(0.7, 0, 0.24, 0.6)).toBe(false);
  });

  it('se pasa andando por encima de una moto tirada', () => {
    for (const run of [false, true]) {
      const b = bike();
      b.topple(1);
      settle(b);
      const world = footCollisionWorld(open, b);
      const player = new Player();
      player.reset(-2, 0, 0);
      let high = 0;
      for (let i = 0; i < 150; i += 1) {
        player.update(1 / 60, { x: 0, z: 1, run }, BASIS, world);
        high = Math.max(high, player.position.y + player.jumpHeightNow);
      }
      expect(player.position.x).toBeGreaterThan(1.4);
      if (!run) expect(high).toBeLessThan(0.2);
    }
  });

  it('al caer resbala y se para, sin atravesar una pared', () => {
    const b = bike();
    b.topple(1, 5, 0);
    for (let i = 0; i < 180; i += 1) b.skid(1 / 60, open);
    expect(b.x).toBeGreaterThan(1.5);
    const rest = b.x;
    b.skid(1 / 60, open);
    expect(b.x).toBe(rest);
    const walled = bike();
    walled.topple(1, 5, 0);
    for (let i = 0; i < 180; i += 1) walled.skid(1 / 60, { ...open, collide: (x, _z, r) => x + r > 1.5 });
    expect(walled.x).toBeLessThan(1);
  });

  it('se levanta del suelo poco a poco', () => {
    const b = bike();
    b.topple(-1);
    settle(b);
    const down = b.lean;
    b.heave(0.5);
    b.rest(1 / 60);
    expect(Math.abs(b.lean)).toBeLessThan(Math.abs(down));
    b.heave(1);
    b.raise();
    expect(b.lying).toBe(false);
    expect(b.lean).toBeCloseTo(0.17, 2);
  });
});
