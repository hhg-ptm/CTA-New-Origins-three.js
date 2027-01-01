import { describe, expect, it } from 'vitest';
import { Accidents, bikeHarm, carHarm, closing, headlong, RECEIVED } from './impact';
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

  /** Lo que se sufre al dar contra un muro con ese ángulo y esa velocidad: lo menos y lo más, según dónde caiga el fotograma. */
  const wall = (degrees: number, kmh: number): [least: number, most: number] => {
    const harms = Array.from({ length: 12 }, (_, i) => {
      const world = { collide: (x: number, _z: number, r: number) => x + r > 4 + i * 0.13, contains: () => false, groundAt: () => 0, stairHeightAt: () => null, maxFloorAt: () => 1 } as unknown as CollisionWorld;
      const car = new Vehicle({ x: 0, z: 0, heading: (degrees * Math.PI) / 180 }, 'vendaval');
      car.occupied = true;
      car.speed = ms(kmh);
      const accidents = new Accidents<Vehicle>();
      let harm = 0;
      for (let k = 0; k < 90; k += 1) {
        accidents.tick(1 / 60);
        car.update(1 / 60, { throttle: 0.6, steer: 0, brake: false }, world);
        if (car.crash <= 1.5) continue;
        const { was, now } = accidents.add(car, car.jolt, 0);
        harm += carHarm(now) - carHarm(was);
      }
      return harm;
    });
    return [Math.min(...harms), Math.max(...harms)];
  };

  it('contra un muro crece con la velocidad y con lo de frente que se vaya, caiga donde caiga el fotograma', () => {
    for (const degrees of [90, 70, 50]) {
      const [slow, fast, faster, fastest] = [50, 100, 130, 170].map((kmh) => wall(degrees, kmh));
      expect(slow![1], `${degrees}° a 50`).toBeLessThan(35);
      expect(fast![0], `${degrees}° a 100`).toBeGreaterThan(60);
      expect(faster![0], `${degrees}° a 130`).toBeGreaterThan(100);
      expect(fastest![0], `${degrees}° a 170`).toBeGreaterThan(200);
    }
    // Rozarlo casi en paralelo no hace daño ni a 170.
    for (const kmh of [50, 100, 130, 170]) expect(wall(5, kmh)[1]).toBe(0);
    expect(wall(20, 170)[1]).toBeLessThan(wall(70, 170)[0]);
  });

  it('un choque entre dos hace el mismo daño a los dos, avise antes quien avise', () => {
    const facing = { heading: Math.PI, speed: 0 };
    const suffered = (kmh: number, mineFirst: boolean): number => {
      const v = ms(kmh);
      const [me, accidents] = [{}, new Accidents<object>()];
      // El primero que se entera lo ve venir; el segundo ya lo encuentra parado.
      const mine = (other: number): void => {
        const blow = closing(v, 1, { heading: 0, speed: 0 }, { ...facing, speed: other });
        accidents.add(me, Math.min(v, blow), blow * RECEIVED);
      };
      const his = (other: number): void => void accidents.add(me, 0, closing(v, 1, facing, { heading: 0, speed: other }) * RECEIVED);
      if (mineFirst) {
        mine(v);
        his(0);
      } else {
        his(v);
        mine(0);
      }
      return carHarm(accidents.add(me, 0, 0).now);
    };
    for (const kmh of [50, 100, 130, 170]) expect(suffered(kmh, true)).toBeCloseTo(suffered(kmh, false), 6);
    expect(suffered(50, true)).toBeLessThan(40);
    expect(suffered(100, true)).toBeGreaterThan(100);
  });

  it('dos accidentes seguidos cuentan por separado', () => {
    const [me, accidents] = [{}, new Accidents<object>()];
    expect(accidents.add(me, 10, 0)).toEqual({ was: 0, now: 10 });
    accidents.tick(0.1);
    expect(accidents.add(me, 5, 0)).toEqual({ was: 10, now: 15 });
    accidents.tick(1);
    expect(accidents.add(me, 5, 0)).toEqual({ was: 0, now: 5 });
  });

  it('solo se sale por el parabrisas hacia delante', () => {
    expect(headlong(0, 0, 1)).toBe(true);
    expect(headlong(0, 0, -1)).toBe(false);
    expect(headlong(0, 1, 0)).toBe(false);
    expect(headlong(Math.PI / 2, 1, 0)).toBe(true);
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
