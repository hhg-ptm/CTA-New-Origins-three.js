import { describe, expect, it } from 'vitest';
import { circleHitsPolygon, pointInPolygon, rectPolygon } from '../../core/geom';
import { PREMISES } from '../../empire/catalog';
import { hallPolygon, inHall } from '../halls';
import { Terrain } from '../terrain';
import { CACERES } from '../zones/caceres';
import { SITES } from '../zones/caceres-locales';
import { blockersOf, dutiesOf } from './layout';

const halls = CACERES.halls!.filter((h) => h.site);

describe('locales en venta', () => {
  it('hay uno por sitio del catálogo, de las cinco clases, y nadie repite número', () => {
    expect(halls.map((h) => h.site!.id)).toEqual(SITES.map((s) => s.id));
    expect(new Set(SITES.map((s) => s.kind)).size).toBe(Object.keys(PREMISES).length);
    expect(new Set(CACERES.halls!.map((h) => h.id)).size).toBe(CACERES.halls!.length);
  });

  it.each(halls.map((h) => [h.name, h] as const))('%s: su hueco está libre y a la puerta se llega', (_, hall) => {
    const ring = hallPolygon(hall);
    const middle = { x: ring.reduce((s, p) => s + p.x, 0) / 4, z: ring.reduce((s, p) => s + p.z, 0) / 4 };
    const near = CACERES.blocks.filter((b) => Math.hypot(b.poly[0]!.x - hall.x, b.poly[0]!.z - hall.z) < 250);
    const at = (u: number, v: number): { x: number; z: number } => ({ x: hall.x + Math.cos(hall.angle) * u + Math.sin(hall.angle) * v, z: hall.z - Math.sin(hall.angle) * u + Math.cos(hall.angle) * v });
    for (const b of near) {
      expect(pointInPolygon(middle.x, middle.z, b.poly)).toBe(false);
      for (const u of [-0.45, 0, 0.45]) for (const v of [0.05, 0.5, 0.95]) {
        const p = at(u * hall.w, -v * hall.d);
        expect(pointInPolygon(p.x, p.z, b.poly), `bloque ${b.id}`).toBe(false);
      }
      // Cuatro metros de acera libres delante del portón.
      for (let v = 0.6; v < 4; v += 0.8) expect(pointInPolygon(at(hall.door ?? 0, v).x, at(hall.door ?? 0, v).z, b.poly), `bloque ${b.id}`).toBe(false);
    }
    const terrain = new Terrain(CACERES.terrain, CACERES.steps);
    for (const u of [-1.5, 0, 1.5]) expect(Math.abs(terrain.heightAt(at((hall.door ?? 0) + u, 1).x, at((hall.door ?? 0) + u, 1).z) - hall.y)).toBeLessThan(0.35);
  });

  it.each(halls.map((h) => [h.site!.kind, h] as const))('en un %s se llega andando de la puerta a todo', (kind, hall) => {
    const solid = blockersOf(kind, hall).map(([x, z, w, d]) => rectPolygon(x, z, w, d));
    const free = (x: number, z: number): boolean => Math.abs(x) < hall.w / 2 - 0.55 && z < -0.55 && z > -hall.d + 0.55 && !solid.some((poly) => circleHitsPolygon(x, z, 0.3, poly));
    const STEP = 0.2;
    const key = (i: number, j: number): string => `${i},${j}`;
    const from: [number, number] = [Math.round((hall.door ?? 0) / STEP), Math.round(-0.8 / STEP)];
    expect(free(from[0] * STEP, from[1] * STEP)).toBe(true);
    const seen = new Set([key(...from)]);
    const queue = [from];
    for (let at = queue.pop(); at; at = queue.pop()) for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const [i, j] = [at[0] + di, at[1] + dj];
      if (seen.has(key(i, j)) || !free(i * STEP, j * STEP)) continue;
      seen.add(key(i, j));
      queue.push([i, j]);
    }
    for (const { duty, x, z } of dutiesOf(kind, hall)) expect([...seen].some((k) => { const [i, j] = k.split(',').map(Number) as [number, number]; return Math.hypot(i * STEP - x, j * STEP - z) < 0.4; }), duty).toBe(true);
  });

  it('todo lo de dentro cabe dentro, y los muebles no se pisan', () => {
    for (const hall of halls) {
      const all = blockersOf(hall.site!.kind, hall);
      for (const [x, z, w, d] of all) expect(Math.abs(x) + w / 2 < hall.w / 2 - 0.2 && z + d / 2 < -0.3 && z - d / 2 > -hall.d + 0.2, `${hall.name} ${x} ${z}`).toBe(true);
      all.forEach(([x, z, w, d], i) => all.slice(i + 1).forEach(([x2, z2, w2, d2]) => expect(Math.abs(x - x2) < (w + w2) / 2 && Math.abs(z - z2) < (d + d2) / 2, `${hall.name}: ${x},${z} con ${x2},${z2}`).toBe(false)));
    }
  });

  it('ninguna calle ni árbol queda dentro', () => {
    for (const hall of halls) expect(CACERES.trees.some((t) => inHall(hall, t.x, t.z)) || CACERES.parking.some((p) => inHall(hall, p.x, p.z))).toBe(false);
  });
});
