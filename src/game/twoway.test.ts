import { describe, expect, it } from 'vitest';
import { laneEnds, narrow, reverseOf, Route } from '../core/roads';
import { CACERES } from '../world/zones/caceres';
import type { CollisionWorld } from '../player/player';
import { Traffic } from './traffic';
import { Vehicle } from './vehicle';

const net = CACERES.roads!;
const flat: CollisionWorld = { collide: () => false, groundAt: () => 0, contains: () => false, stairHeightAt: () => null, maxFloorAt: () => 0 };

describe('calles de doble sentido', () => {
  it('cada sentido va por su derecha', () => {
    let both = 0;
    net.links.forEach((_, i) => {
      const back = reverseOf(net, i);
      if (back < 0 || narrow(net, i)) return;
      both += 1;
      const [a, b] = laneEnds(net, i);
      const [c] = laneEnds(net, back);
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      // El que viene de frente queda a la izquierda.
      expect(((c.x - a.x) * (b.z - a.z) - (c.z - a.z) * (b.x - a.x)) / length).toBeGreaterThan(1.9);
    });
    expect(both).toBeGreaterThan(200);
  });

  it('la curva de un carril a otro no da saltos', () => {
    const jumps: string[] = [];
    net.links.forEach((_, i) => {
      const route = new Route(net, i, () => 0.3);
      let last = route.at(0);
      for (let s = 0.25; s < 20; s += 0.25) {
        const p = route.at(s);
        if (Math.hypot(p.x - last.x, p.z - last.z) >= 1.6) jumps.push(`tramo ${i} a ${s} m`);
        last = p;
      }
    });
    expect(jumps).toEqual([]);
  }, 20000);

  it('no se quedan de frente', () => {
    const fleet: Vehicle[] = [];
    const near = { x: 640, z: 60 };
    const traffic = new Traffic(26, net, flat, () => fleet, {
      honk: () => {}, bail: () => {}, struck: () => {}, crashed: () => {}, hidden: () => true,
      inRange: (x, z, slack) => Math.hypot(x - near.x, z - near.z) < (slack ? 420 : 380),
      renew: (car, at) => { Object.assign(car, { ...at, speed: 0 }); },
    }, 5);
    fleet.push(...traffic.cars.map((t) => t.car));
    const player = { x: 9999, z: 9999, onFoot: false, aiming: false, dirX: 0, dirZ: 1 };
    const stuck = new Map<string, number>();
    let moving = 0;
    let seen = 0;
    for (let i = 0; i < 20 * 150; i += 1) {
      traffic.update(0.05, 12, [], player);
      if (i % 20) continue;
      const out = traffic.cars.filter((t) => t.out && t.driver);
      seen += out.length;
      moving += out.filter((t) => t.car.speed > 0.5).length;
      for (const [k, t] of out.entries()) for (const o of out.slice(k + 1)) {
        const [dx, dz] = [o.car.x - t.car.x, o.car.z - t.car.z];
        const [sin, cos] = [Math.sin(t.car.heading), Math.cos(t.car.heading)];
        if (sin * Math.sin(o.car.heading) + cos * Math.cos(o.car.heading) > -0.9 || Math.abs(dx * sin + dz * cos) > 9 || Math.abs(dx * cos - dz * sin) > 1.5) continue;
        if (Math.abs(t.car.speed) > 0.3 || Math.abs(o.car.speed) > 0.3) continue;
        const key = `${t.route.link}/${o.route.link}`;
        stuck.set(key, (stuck.get(key) ?? 0) + 1);
      }
    }
    expect([...stuck.values()].filter((n) => n > 12)).toEqual([]);
    expect(moving / seen).toBeGreaterThan(0.6);
  }, 60000);
});
