import { describe, expect, it } from 'vitest';
import { circleHitsPolygon } from '../core/geom';
import { inMap } from '../core/repose';
import { Flats, shellOf } from './flats';
import { LISTINGS } from './listings';
import { threshold } from './plan';
import { restsOf } from './rests';
import { routeIn } from './route';

const flats = new Flats();

describe('Caminos por dentro de un piso', () => {
  it.each(LISTINGS.map((l) => [l.id, l] as const))('%s: una visita llega de la puerta a algún asiento sin atravesar nada', (_, l) => {
    const shell = shellOf(l);
    const { items } = flats.decorOf(l);
    const door = threshold(l.plan, 0.5);
    const seats = restsOf(shell, items).filter((r) => r.use === 'sofa' || r.use === 'seat');
    const ways = seats.map((r) => routeIn(shell, items, door, inMap(r.at, r.face, 0.54, 0))).filter((w) => w !== null);
    expect(ways.length).toBeGreaterThan(0);
    const walls = [...shell.stops, ...shell.solids(items).map((s) => s.poly)];
    for (const way of ways) for (let i = 1; i < way.length; i += 1) for (let k = 0; k <= 10; k += 1) {
      const [a, b] = [way[i - 1]!, way[i]!];
      const p = { x: a.x + ((b.x - a.x) * k) / 10, z: a.z + ((b.z - a.z) * k) / 10 };
      expect(walls.some((w) => circleHitsPolygon(p.x, p.z, 0.16, w))).toBe(false);
    }
  });

  it('a donde no se llega, no hay camino', () => {
    const l = LISTINGS[0]!;
    expect(routeIn(shellOf(l), flats.decorOf(l).items, threshold(l.plan, 0.5), { x: -6, z: -6 })).toBeNull();
  });
});
