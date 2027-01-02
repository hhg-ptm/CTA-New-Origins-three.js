import { describe, expect, it } from 'vitest';
import { CACERES } from '../zones/caceres';
import { blockersOf, dutiesOf } from './layout';
import { bossAt, driverAt, pathInside, visitorAt, workersAt } from './stands';

const LOCALS = (CACERES.halls ?? []).filter((h) => h.site);

describe('gente dentro de los locales', () => {
  it('cada puesto está despejado, no tapa lo que usa el jugador y se llega a él desde la puerta', () => {
    expect(LOCALS).toHaveLength(10);
    for (const hall of LOCALS) {
      const { kind } = hall.site!;
      const u = hall.door ?? 0;
      const workers = workersAt(kind, hall);
      const all = [bossAt(hall), ...workers, driverAt(u, hall.gate!), visitorAt(u, hall.gate!)];
      for (const s of all) {
        const name = `${hall.name} ${s.x.toFixed(1)},${s.z.toFixed(1)}`;
        expect(Math.abs(s.x), name).toBeLessThan(hall.w / 2 - 0.5);
        expect(s.z, name).toBeGreaterThan(-hall.d + 0.5);
        for (const [x, z, w, d] of blockersOf(kind, hall)) expect(Math.abs(s.x - x) > w / 2 + 0.22 || Math.abs(s.z - z) > d / 2 + 0.22, name).toBe(true);
        for (const o of dutiesOf(kind, hall)) expect(Math.hypot(s.x - o.x, s.z - o.z), `${name} ${o.duty}`).toBeGreaterThan(0.6);
        for (const o of all) if (o !== s) expect(Math.hypot(s.x - o.x, s.z - o.z), name).toBeGreaterThan(0.8);
        const way = pathInside(kind, hall, { x: u, z: -0.8 }, s);
        expect(way.length, name).toBeGreaterThan(0);
        expect(way.at(-1), name).toEqual(s);
      }
    }
  });
});
