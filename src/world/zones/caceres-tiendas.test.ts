import { describe, expect, it, vi } from 'vitest';

vi.mock('../../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { PLAYER } from '../../config';
import { Materials } from '../../render/materials';
import { Building } from '../building';
import { spotsOf } from '../shopPlan';
import { DOOR_WIDTH, doorOf, planOf } from '../shops';
import { World } from '../world';
import { isRoad } from '../zone';
import { surfaceAt } from '../chunks';
import { CACERES } from './caceres';
import { TIENDAS } from './caceres-tiendas';

const mats = new Materials();

describe('comercios de Cáceres', () => {
  it('todos los del catálogo están en el mapa, con los metros que dice', () => {
    expect(CACERES.buildings.map((b) => b.name).sort()).toEqual(TIENDAS.map((t) => t.name).sort());
    for (const b of CACERES.buildings) expect([b.w, b.d], b.name).toEqual([b.fit && TIENDAS.find((t) => t.name === b.name)!.w, TIENDAS.find((t) => t.name === b.name)!.d]);
  });

  it.each(CACERES.buildings.map((b) => [b.name!, b] as const))('en %s cabe todo y se llega al mostrador', (_, real) => {
    const def = { ...real, x0: 0, z0: 0, angle: 0, y: 0 };
    const shop = new Building(mats, def);
    expect(shop.missed.flat()).toEqual([]);
    const plan = planOf(def);
    const free = (x: number, z: number, r: number = PLAYER.radius): boolean => !shop.collide(x, z, r, 0);
    const step = 0.1;
    const seen = new Set<string>();
    const queue: [number, number][] = [[Math.round((doorOf(def) + DOOR_WIDTH / 2) / step), Math.round((def.d - 0.5) / step)]];
    while (queue.length > 0) {
      const [i, j] = queue.pop()!;
      const key = `${i},${j}`;
      if (seen.has(key) || i < 0 || j < 0 || i * step > def.w || j * step > def.d || !free(i * step, j * step)) continue;
      seen.add(key);
      queue.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
    }
    expect(seen.has(`${Math.round(plan.client.x / step)},${Math.round(plan.client.z / step)}`), 'mostrador').toBe(true);
    expect(free(plan.clerk.x, plan.clerk.z, 0.2), 'sitio de quien atiende').toBe(true);
    // Se puede andar por la tienda, no solo ir de la puerta a la caja.
    expect(seen.size * step * step / (def.w * def.d), 'suelo que se pisa').toBeGreaterThan(0.12);
  });

  it('no hay dos iguales de un mismo ramo: ni metros, ni planta, ni colores, ni fachada', () => {
    const kinds = new Set(TIENDAS.map((t) => t.kind));
    for (const kind of kinds) {
      const own = TIENDAS.filter((t) => t.kind === kind);
      const differ = (what: string, of: (t: (typeof own)[number]) => unknown): void =>
        expect(new Set(own.map((t) => JSON.stringify(of(t)))).size, `${kind}: ${what}`).toBe(own.length);
      differ('metros', (t) => Math.round(t.w * t.d));
      differ('muebles', (t) => spotsOf(t, t.w, t.d).map((s) => s.piece).sort());
      differ('mostrador', (t) => [t.counter.wall, t.counter.at, t.door]);
      differ('acabados', (t) => t.look);
      differ('fachada', (t) => t.front);
      // Al menos uno pequeño y otro que casi lo dobla.
      const areas = own.map((t) => t.w * t.d);
      expect(Math.max(...areas) / Math.min(...areas)).toBeGreaterThan(1.4);
    }
  });

  it('cada una recibe con una frase suya', () => {
    const greets = [...TIENDAS.map((t) => t.greet), ...[...CACERES.dealers, ...CACERES.garages].map((d) => d.style!.greet)];
    expect(greets.filter((g) => g.length < 8)).toEqual([]);
    expect(new Set(greets).size).toBe(greets.length);
  });

  it('de concesionarios y talleres se entra y se sale con el coche, y se llega a quien atiende', () => {
    const world = new World(mats, CACERES);
    const wrong: string[] = [];
    const clear = (what: string, x: number, z: number, r: number): void => { if (world.collide(x, z, r, 0)) wrong.push(`${what} en ${x.toFixed(1)}, ${z.toFixed(1)}`); };
    /** De un punto a la calzada en línea recta, sin rozar nada. */
    const toRoad = (what: string, x: number, z: number, heading: number): void => {
      for (let s = 0; s < 22; s += 0.5) {
        const [px, pz] = [x + Math.sin(heading) * s, z + Math.cos(heading) * s];
        if (isRoad(surfaceAt(CACERES, px, pz))) return;
        clear(what, px, pz, 0.95);
      }
      wrong.push(`${what} no da a la calle`);
    };
    for (const { bay, clerk, style } of CACERES.garages) {
      world.updateChunks(bay.x, bay.z);
      toRoad(style!.name, bay.x, bay.z, bay.heading);
      const { x, z } = CACERES.npcs.find((n) => n.id === clerk)!.waypoints[0]!;
      clear(`mecánico de ${style!.name}`, x, z, 0.24);
    }
    for (const { desk, deliveries, clerk, spots, stock, style } of CACERES.dealers) {
      world.updateChunks(desk.x, desk.z);
      expect(stock).toHaveLength(spots.length);
      for (const d of deliveries) {
        for (const s of [-1.6, 0, 1.6]) clear(`entrega de ${style!.name}`, d.x + Math.sin(d.heading) * s, d.z + Math.cos(d.heading) * s, 0.95);
        toRoad(style!.name, d.x, d.z, desk.angle!);
      }
      const { x, z } = CACERES.npcs.find((n) => n.id === clerk)!.waypoints[0]!;
      clear(`vendedor de ${style!.name}`, x, z, 0.24);
      clear(`cliente de ${style!.name}`, desk.x + Math.sin(desk.angle!) * 0.9, desk.z + Math.cos(desk.angle!) * 0.9, 0.27);
    }
    expect(wrong).toEqual([]);
    expect(CACERES.dealers[0]!.stock).not.toEqual(CACERES.dealers[1]!.stock);
  }, 30_000);
});
