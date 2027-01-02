import { describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { circleHitsPolygon, pointInPolygon, rectPolygon } from '../core/geom';
import { LOCKUPS } from '../estate/catalog';
import { Materials } from '../render/materials';
import { hallPolygon, inHall, toHall } from './halls';
import { aisleOf, BAY, baysOf, cabinetAt, lockupBlockers, slotsOf, vadoOf } from './lockups';
import { Terrain } from './terrain';
import { World } from './world';
import { isRoad } from './zone';
import { CACERES } from './zones/caceres';
import { ESTATE, HOUSES } from './zones/caceres-propiedades';

const halls = CACERES.halls!.filter((h) => h.lockup);

describe('garajes en venta', () => {
  it('hay uno por sitio del catálogo, de las tres clases, y nadie repite número', () => {
    expect(halls.map((h) => h.lockup!.id)).toEqual(ESTATE.filter((s) => s.class === 'lockup').map((s) => s.id));
    expect(new Set(halls.map((h) => h.lockup!.kind)).size).toBe(3);
    expect(new Set(CACERES.halls!.map((h) => h.id)).size).toBe(CACERES.halls!.length);
  });

  it.each(halls.map((h) => [h.name, h] as const))('%s: su hueco está libre y al vado se llega', (_, hall) => {
    const ring = hallPolygon(hall);
    const middle = { x: ring.reduce((s, p) => s + p.x, 0) / 4, z: ring.reduce((s, p) => s + p.z, 0) / 4 };
    const at = (u: number, v: number): { x: number; z: number } => ({ x: hall.x + Math.cos(hall.angle) * u + Math.sin(hall.angle) * v, z: hall.z - Math.sin(hall.angle) * u + Math.cos(hall.angle) * v });
    for (const b of CACERES.blocks.filter((o) => Math.hypot(o.poly[0]!.x - hall.x, o.poly[0]!.z - hall.z) < 250)) {
      expect(pointInPolygon(middle.x, middle.z, b.poly)).toBe(false);
      for (const u of [-0.45, 0, 0.45]) for (const v of [0.05, 0.5, 0.95]) expect(pointInPolygon(at(u * hall.w, -v * hall.d).x, at(u * hall.w, -v * hall.d).z, b.poly), `bloque ${b.id}`).toBe(false);
      for (const u of [-2, 0, 2]) for (let v = 0.6; v < 4.5; v += 0.8) expect(pointInPolygon(at(u, v).x, at(u, v).z, b.poly), `bloque ${b.id}`).toBe(false);
    }
    const terrain = new Terrain(CACERES.terrain, CACERES.steps);
    for (const u of [-2, 0, 2]) expect(Math.abs(terrain.heightAt(at(u, 1).x, at(u, 1).z) - hall.y)).toBeLessThan(0.35);
    // Nada plantado, puesto ni aparcado donde espera el coche que se saca.
    const vado = vadoOf(hall);
    const clear = (what: string, list: readonly { x: number; z: number }[], room: number): void => list.forEach((o) => expect(inHall(hall, o.x, o.z) || Math.hypot(o.x - vado.x, o.z - vado.z) < room, `${what} en ${o.x}, ${o.z}`).toBe(false));
    clear('árbol', CACERES.trees, 2.6);
    clear('aparcamiento', CACERES.parking, 4.6);
    clear('farola', CACERES.lamps ?? [], 2.2);
    clear('banco', CACERES.benches ?? [], 2.6);
  });

  it('del portón a la calzada se sale en línea recta, sin árboles, vallas, farolas ni cubos, y el terreno no asoma por el suelo', () => {
    const world = new World(new Materials(), CACERES);
    for (const hall of halls) {
      world.updateChunks(hall.x, hall.z);
      const at = (u: number, v: number): { x: number; z: number } => ({ x: hall.x + Math.cos(hall.angle) * u + Math.sin(hall.angle) * v, z: hall.z - Math.sin(hall.angle) * u + Math.cos(hall.angle) * v });
      const way = (u: number): boolean => {
        for (let v = 1.5; v < 14; v += 0.3) {
          const p = at(u, v);
          if (world.touches(p.x, p.z, 1.25, 0)) return false;
          if (isRoad(world.surfaceAt(p.x, p.z))) return true;
        }
        return false;
      };
      const room = hall.gate! / 2 - 1.2;
      expect([-1, -0.5, 0, 0.5, 1].some((k) => way(k * room)), hall.name).toBe(true);
      for (const u of [-0.5, -0.25, 0, 0.25, 0.5]) for (const v of [0, 0.25, 0.5, 0.75, 1]) {
        const p = at(u * hall.w, -v * hall.d);
        expect(world.terrain.gridHeightAt(p.x, p.z) - hall.y, hall.name).toBeLessThan(0.45);
      }
    }
  }, 20000);

  it.each(halls.map((h) => [h.name, h] as const))('%s: sus plazas caben, no se pisan y se llega andando a todo', (_, hall) => {
    const { kind } = hall.lockup!;
    const slots = slotsOf(kind, hall);
    expect(slots).toHaveLength(LOCKUPS[kind].bays);
    const rects = slots.map((s) => rectPolygon(s.x, s.z, 2, 5, s.turn));
    for (const poly of rects) for (const p of poly) expect(Math.abs(p.x) < hall.w / 2 - 0.3 && p.z < -0.8 && p.z > -hall.d + 0.3).toBe(true);
    slots.forEach((s, i) => slots.slice(i + 1).forEach((o) => expect(Math.hypot(s.x - o.x, s.z - o.z)).toBeGreaterThanOrEqual(BAY.w - 0.01)));
    // Con todas las plazas ocupadas, de la puerta al cajetín, al pasillo y a un lado de cada coche.
    const solid = [...rects, ...lockupBlockers(kind, hall).map(([x, z, w, d]) => rectPolygon(x, z, w, d))];
    const free = (x: number, z: number): boolean => Math.abs(x) < hall.w / 2 - 0.55 && z < -0.55 && z > -hall.d + 0.55 && !solid.some((poly) => circleHitsPolygon(x, z, 0.28, poly));
    const STEP = 0.1;
    const seen = new Set<string>();
    const queue: [number, number][] = [[0, -8]];
    while (queue.length > 0) {
      const [i, j] = queue.pop()!;
      const key = `${i},${j}`;
      if (seen.has(key) || !free(i * STEP, j * STEP)) continue;
      seen.add(key);
      queue.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
    }
    const reach = (x: number, z: number, room: number): boolean => [...seen].some((k) => { const [i, j] = k.split(',').map(Number) as [number, number]; return Math.hypot(i * STEP - x, j * STEP - z) < room; });
    const box = cabinetAt(hall);
    expect(reach(box.x, box.z, 0.9)).toBe(true);
    const aisle = toHall(hall, aisleOf(hall).x, aisleOf(hall).z);
    expect(reach(aisle.x, aisle.z, 0.2)).toBe(true);
    for (const s of slots) expect([-1, 1].some((k) => reach(s.x + k * Math.cos(s.turn) * 1.6, s.z - k * Math.sin(s.turn) * 1.6, 0.35)), `${s.x}, ${s.z}`).toBe(true);
  });

  it('las plazas del mapa caen dentro de su garaje', () => {
    for (const hall of halls) for (const bay of baysOf(hall)) expect(inHall(hall, bay.x, bay.z)).toBe(true);
  });
});

describe('casas en venta', () => {
  const house = (id: string) => CACERES.buildings.find((b) => b.id === HOUSES.get(id));
  it('todas están en el mapa, sin repetir, y son de lo que dicen', () => {
    const homes = ESTATE.filter((s) => s.class === 'home');
    expect(homes.length).toBe(HOUSES.size);
    expect(new Set(HOUSES.values()).size).toBe(HOUSES.size);
    for (const site of homes) {
      const def = house(site.id)!;
      expect(def.kind).toBe('house');
      expect([def.portal ?? false, def.floors], site.id).toEqual(site.kind === 'estudio' ? [true, 2] : [false, site.kind === 'casa' ? 2 : 1]);
    }
    expect(new Set(homes.map((s) => s.kind)).size).toBe(3);
  });
});
