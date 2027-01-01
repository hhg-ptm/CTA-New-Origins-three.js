import { describe, expect, it } from 'vitest';
import type { CollisionWorld } from '../player/player';
import { NpcManager, type NpcAgent, type Traffic } from './npc';

const DT = 1 / 60;
/** Calle llana con una pared desde `wall` hacia la derecha y, si se quiere, un coche parado. */
function street(wall = Infinity, car?: { x: number; z: number; half: number }): CollisionWorld {
  const walls = (x: number, _z: number, r: number): boolean => x + r > wall && x - r < wall + 0.2;
  return {
    walls,
    collide: (x, z, r) => walls(x, z, r) || (car !== undefined && Math.abs(x - car.x) < car.half + r && Math.abs(z - car.z) < 2 + r),
    stairHeightAt: () => null,
    contains: () => false,
    maxFloorAt: () => 0,
    groundAt: () => 0,
  } as CollisionWorld;
}

function person(x: number, id = 3): { npcs: NpcManager; a: NpcAgent } {
  const npcs = new NpcManager();
  const a = npcs.spawn(id, [{ x, z: 0 }]);
  a.led = true;
  return { npcs, a };
}

/** Un coche recto hacia el peatón. Devuelve la separación al cruzarse y el mayor salto entre fotogramas. */
function charge(a: NpcAgent, npcs: NpcManager, world: CollisionWorld, speed: number, occupied = true): { gap: number; jerk: number; top: number; hop: boolean } {
  const car: Traffic = { x: 0, z: -30, heading: 0, speed, occupied };
  let [gap, jerk, top, hop, last] = [Infinity, 0, 0, false, 0];
  for (let t = 0; t < 30 / speed + 2; t += DT) {
    car.z += speed * DT;
    const from = a.x;
    npcs.update(DT, world, 0, car.z, [car]);
    const v = Math.abs(a.x - from) / DT;
    jerk = Math.max(jerk, v - last);
    last = v;
    top = Math.max(top, v);
    hop ||= a.evade?.how === 'hop';
    if (Math.abs(car.z - a.z) < 2.2) gap = Math.min(gap, Math.abs(a.x - car.x));
  }
  return { gap, jerk, top, hop };
}

describe('esquivar un coche', () => {
  it('casi todos se libran, y nadie pasa de quieto a toda velocidad de un fotograma a otro', () => {
    let safe = 0;
    let hops = 0;
    for (let id = 0; id < 12; id += 1) for (const speed of [6, 10, 14]) {
      const { npcs, a } = person(0.3, id);
      const { gap, jerk, top, hop } = charge(a, npcs, street(), speed);
      if (gap > 1.15) safe += 1;
      if (hop) hops += 1;
      expect(top).toBeLessThan(5);
      expect(jerk).toBeLessThan(3.6);
    }
    expect(safe).toBeGreaterThan(20);
    expect(hops).toBeGreaterThan(4);
  });

  it('con una pared al lado se va hacia el otro', () => {
    const { npcs, a } = person(0.3);
    charge(a, npcs, street(0.9), 8);
    expect(a.x).toBeLessThan(-0.9);
  });

  it('de un coche que aún puede frenar no se asusta', () => {
    const { npcs, a } = person(0.3);
    const car: Traffic = { x: 0, z: -8, heading: 0, speed: 5, occupied: false };
    npcs.update(DT, street(), 0, 0, [car]);
    expect(a.evade).toBeUndefined();
  });

  it('un coche a paso de persona le hace dar unos pasos, no resbalar', () => {
    const { npcs, a } = person(0);
    let last = 0;
    for (let i = 0; i < 40; i += 1) {
      if (i < 5) npcs.jostle(a, 1, 0, 1);
      const from = a.x;
      npcs.update(DT, street());
      expect(Math.abs((a.x - from) / DT - last)).toBeLessThan(0.75);
      last = (a.x - from) / DT;
    }
    expect(a.x).toBeGreaterThan(0.3);
    expect(a.evade).toBeUndefined();
  });
});

describe('atropellado contra una pared', () => {
  it('no la atraviesa ni rápido ni pegado al coche', () => {
    for (const speed of [4, 9, 16, 28]) for (const dt of [DT, 0.05]) for (const beside of [false, true]) {
      const { npcs, a } = person(0);
      const world = street(0.6, beside ? { x: -0.9, z: 0, half: 0.8 } : undefined);
      npcs.runOver(a, 20, speed, speed * 0.2);
      for (let t = 0; t < 3; t += dt) npcs.update(dt, world);
      expect(a.x, `${speed} ${dt} ${beside}`).toBeLessThan(0.75);
      expect(a.fling).toBeUndefined();
    }
  });
});
