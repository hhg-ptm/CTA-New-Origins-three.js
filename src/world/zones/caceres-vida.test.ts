import { describe, expect, it, vi } from 'vitest';

vi.mock('../../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { Site, type Talk, type Task } from '../../game/corners';
import { pointInPolygon } from '../../core/geom';
import { Materials } from '../../render/materials';
import { surfaceAt } from '../chunks';
import { COURT } from '../structures';
import { World } from '../world';
import { isRoad } from '../zone';
import { CACERES } from './caceres';

const world = new World(new Materials(), CACERES);
const goTo = (x: number, z: number): void => void world.updateChunks(x, z);
/** Edificios por cuadros de 32 m: son miles y se consulta por cada árbol. */
const blocksBy = new Map<string, (typeof CACERES.blocks)[number][]>();
for (const b of CACERES.blocks) {
  const poly = [...b.poly, ...(b.flats?.notch?.poly ?? [])];
  const [xs, zs] = [poly.map((p) => Math.floor(p.x / 32)), poly.map((p) => Math.floor(p.z / 32))];
  for (let i = Math.min(...xs); i <= Math.max(...xs); i += 1) for (let j = Math.min(...zs); j <= Math.max(...zs); j += 1) blocksBy.set(`${i},${j}`, [...(blocksBy.get(`${i},${j}`) ?? []), b]);
}
const inBlock = (x: number, z: number): boolean => (blocksBy.get(`${Math.floor(x / 32)},${Math.floor(z / 32)}`) ?? []).some((b) => pointInPolygon(x, z, b.flats?.notch?.poly ?? b.poly));

/** Una explanada de aparcar es asfalto, pero no calzada: por ahí no pasa ningún carril. */
const { nodes, links } = CACERES.roads!;
const onLane = (x: number, z: number): boolean => links.some(({ from, to }) => {
  const [a, b] = [nodes[from]!, nodes[to]!];
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(a.x + dx * t - x, a.z + dz * t - z) < 4.5;
});

describe('la vida de Cáceres', () => {
  it('la gente de cada rincón cabe en su sitio, fuera de la calzada y sin pisar a otros', () => {
    const wrong: string[] = [];
    const check = (what: string, x: number, z: number, radius = 0.22): void => {
      if (inBlock(x, z)) wrong.push(`${what} dentro de un edificio`);
      else if (world.collide(x, z, radius, 0)) wrong.push(`${what} tropieza en ${x.toFixed(1)}, ${z.toFixed(1)}`);
      if (isRoad(surfaceAt(CACERES, x, z)) && onLane(x, z)) wrong.push(`${what} en la calzada`);
    };
    for (const def of CACERES.corners!) {
      goTo(def.x, def.z);
      if (def.path) {
        def.path.forEach((from, i) => {
          const to = def.path![(i + 1) % def.path!.length]!;
          const len = Math.hypot(to.x - from.x, to.z - from.z);
          for (let s = 0; s < len; s += 0.5) {
            const [x, z] = [from.x + ((to.x - from.x) * s) / len, from.z + ((to.z - from.z) * s) / len];
            if (Math.floor(s) % 20 === 0) goTo(x, z);
            check(`${def.id} tramo ${i} a ${s} m`, x, z, 0.3);
          }
        });
        continue;
      }
      const site = new Site(def, 0, () => 0.5);
      def.cast.forEach((c, i) => { const s = site.slot(i); const at = s.front ?? s; check(`${def.id}: ${c.name}`, at.x, at.z); });
      const heights = def.cast.map((_, i) => { const s = site.slot(i); return world.terrain.heightAt(s.x, s.z); });
      if (Math.max(...heights) - Math.min(...heights) > 1) wrong.push(`${def.id}: demasiada cuesta`);
      for (const g of CACERES.gatherings) if (Math.hypot(g.x - def.x, g.z - def.z) < 4) wrong.push(`${def.id} encima de ${g.kind}`);
      // Los encargos llevan a sitios a los que se llega.
      const stage = { def, hour: 12, memory: {}, bag: new Set<string>(), money: 99, me: def, rnd: () => 0.5, earn() {}, say() {}, act() {}, move() {}, note() {}, hearsay() {}, cheer() {}, flash() {}, world: (at: readonly [number, number]) => site.place(at), task(t: Task) { for (const s of t.steps) check(`${def.id}: «${s.label}»`, s.x, s.z); } };
      const walk = (talk: Talk): void => { for (const r of talk.replies) { const next = r.then(stage); if (next && typeof next === 'object') walk(next); } };
      def.cast.forEach((_, i) => walk(def.talk(stage, i)));
      for (const k of def.incidents) walk(k.offer(stage));
    }
    expect([...new Set(wrong)]).toEqual([]);
  }, 60000);

  it('los campos de petanca no invaden la calzada ni una casa', () => {
    const wrong = CACERES.gatherings.filter((g) => g.kind === 'petanca').flatMap((g) => [-1, 0, 1].flatMap((i) => [-1, -0.5, 0, 0.5, 1].map((k) => {
      const [u, v] = [i * (COURT.w + 0.2), k * (COURT.l + 0.2)];
      return { x: g.x + Math.cos(g.angle) * u + Math.sin(g.angle) * v, z: g.z - Math.sin(g.angle) * u + Math.cos(g.angle) * v };
    }))).filter((p) => isRoad(surfaceAt(CACERES, p.x, p.z)) || inBlock(p.x, p.z));
    expect(wrong).toEqual([]);
  });

  it('un puesto recogido ni se ve ni estorba', () => {
    const own = new World(new Materials(), CACERES);
    const at = CACERES.corners!.find((c) => c.id === 'mercadillo')!;
    own.dress(at.id, false);
    own.updateChunks(at.x, at.z);
    for (let i = 0; i < 60; i += 1) own.prefetch(at.x, at.z, 1, 1);
    const set = [...own['chunks'].values()].map((c) => c?.sets.get(at.id)).find(Boolean)!;
    expect(set.root.visible).toBe(false);
    expect(own.collide(at.x, at.z, 0.2, 0)).toBe(false);
    own.dress(at.id, true);
    expect(set.root.visible).toBe(true);
    expect(own.collide(at.x, at.z, 0.2, 0)).toBe(true);
    // También pieza a pieza: el puesto del centro se quita y se vuelve a poner.
    const middle = set.parts.findIndex((p) => Math.hypot(p.x - at.x, p.z - at.z) < 0.6);
    expect(set.parts.length).toBeGreaterThanOrEqual(3);
    own.dressPart(at.id, middle, false);
    expect(own.collide(at.x, at.z, 0.2, 0)).toBe(false);
    own.dressPart(at.id, middle, true);
    expect(own.collide(at.x, at.z, 0.2, 0)).toBe(true);
  }, 30000);
});
