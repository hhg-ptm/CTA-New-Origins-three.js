import { describe, expect, it } from 'vitest';
import { bikeHarm, carHarm, closing } from './impact';
import { Vehicle } from './vehicle';
import type { CollisionWorld } from '../player/player';

const ms = (kmh: number): number => kmh / 3.6;

describe('daño por accidente', () => {
  it('en coche crece con la velocidad y a 170 km/h mata', () => {
    expect(carHarm(ms(30))).toBe(0);
    expect(carHarm(ms(50))).toBeGreaterThan(5);
    expect(carHarm(ms(50))).toBeLessThan(20);
    expect(carHarm(ms(80))).toBeGreaterThan(35);
    expect(carHarm(ms(80))).toBeLessThan(70);
    expect(carHarm(ms(120))).toBeGreaterThan(100);
    expect(carHarm(ms(170))).toBeGreaterThan(200);
  });

  it('en moto duele antes, y el casco ayuda', () => {
    expect(bikeHarm(ms(30))).toBeLessThan(35);
    expect(bikeHarm(ms(50))).toBeGreaterThan(40);
    expect(bikeHarm(ms(50))).toBeLessThan(70);
    expect(bikeHarm(ms(80))).toBeGreaterThan(100);
    expect(bikeHarm(ms(80), true)).toBeLessThan(100);
    expect(bikeHarm(ms(170), true)).toBeGreaterThan(100);
  });

  it('entre coches cuenta la velocidad a la que se juntan', () => {
    const car = { heading: 0, speed: 0 };
    expect(closing(30, 1, car, { heading: 0, speed: 25 })).toBeCloseTo(5);
    expect(closing(30, 1, car, { heading: Math.PI, speed: 25 })).toBeCloseTo(55);
    expect(closing(30, 1, car, { heading: Math.PI / 2, speed: 25 })).toBeCloseTo(30);
  });

  it('a 170 km/h, topar de lado con una farola también es un golpe tremendo', () => {
    // Una farola delante, cada vez más hacia la aleta.
    for (const side of [0, 0.2, 0.4, 0.6]) {
      const world: CollisionWorld = {
        collide: (x: number, z: number, r: number) => Math.hypot(x - side, z - 20) < r + 0.15,
        contains: () => false, groundAt: () => 0, stairHeightAt: () => null, maxFloorAt: () => 1,
      } as unknown as CollisionWorld;
      const car = new Vehicle({ x: 0, z: 0, heading: 0 }, 'hypercar');
      car.occupied = true;
      car.speed = ms(170);
      let worst = 0;
      for (let i = 0; i < 60; i += 1) {
        car.update(1 / 60, { throttle: 1, steer: 0, brake: false }, world);
        worst = Math.max(worst, carHarm(car.jolt));
      }
      expect(worst, `farola a ${side} m`).toBeGreaterThan(60);
    }
  });
});
