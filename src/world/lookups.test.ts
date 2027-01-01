import { describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { pointInPolygon, type Vec2 } from '../core/geom';
import { from } from '../core/level';
import { along, chunkKey, crossed, KINDS, lotsIn, lotsOf, sorted, surfaceAt, surfacesNear } from './chunks';
import { CHUNK_M } from './chunkSize';
import { buried, deckAt, slabY } from './decks';
import { CACERES } from './zones/caceres';
import { CRAGS, ESPLANADE, onSummit, PATH_LINE, RAMP_POLY, WALK } from './zones/caceres-cumbre';
import { inStation, STATION_BLOCKS } from './zones/caceres-policia';

/** Puntos repetibles alrededor de otro. */
function* round(x: number, z: number, span: number, n: number): Generator<{ x: number; z: number }> {
  for (let i = 0; i < n; i += 1) yield { x: x + (((i * 0.754877) % 1) - 0.5) * span, z: z + (((i * 0.56984) % 1) - 0.5) * span };
}

describe('atajos para buscar en el mapa: responden lo mismo que mirarlo entero', () => {
  const decks = CACERES.decks ?? [];

  it('puentes: la cota y si el tablero toca el suelo', () => {
    const slabs = decks.flatMap((d) => d.slabs.map((s) => ({ s, kind: d.kind })));
    let on = 0;
    for (const { s } of slabs) for (const p of round((s.a.x + s.b.x) / 2, (s.a.z + s.b.z) / 2, 60, 12)) {
      const inside = slabs.filter((o) => pointInPolygon(p.x, p.z, o.s.poly));
      const heights = inside.map((o) => slabY(o.s, p.x, p.z));
      if (inside.length) on += 1;
      expect(from(500, () => deckAt(decks, p.x, p.z))).toBe(heights.length ? Math.max(...heights) : null);
      expect(from(-500, () => deckAt(decks, p.x, p.z))).toBeNull();
      const ground = (x: number, z: number): number => 380 + Math.sin(x) + Math.cos(z);
      expect(buried(decks, ground, p.x, p.z)).toBe(inside.some((o, i) => Math.abs(p.x - o.s.a.x) < 90 && Math.abs(p.z - o.s.a.z) < 90 && ground(p.x, p.z) > heights[i]! - 1.4));
    }
    expect(on).toBeGreaterThan(50);
  });

  it('pavimentos: cortar por filas da lo mismo que preguntar punto a punto', () => {
    const seen = new Set<number>();
    for (const [x, z] of [[566, -529], [20, 20], [45, -155], [900, -800], [-286, 1298]] as const) {
      const [ox, oz] = [Math.floor(x / CHUNK_M) * CHUNK_M, Math.floor(z / CHUNK_M) * CHUNK_M];
      const near = surfacesNear(CACERES, ox + 1, oz + 1);
      for (let j = 0; j < 40; j += 1) {
        // Filas al azar y otras justo por el vértice de un pavimento, que es donde se falla.
        const corner = near[j % near.length]?.poly[0]?.z ?? oz;
        const pz = j % 4 === 0 && corner > oz && corner < oz + CHUNK_M ? corner : oz + ((j * 0.754877) % 1) * CHUNK_M;
        const row = crossed(near, pz);
        for (let i = 0; i < 60; i += 1) {
          const px = ox + ((i + 0.5) / 60) * CHUNK_M;
          const kind = along(row, px);
          seen.add(kind);
          expect(kind).toBe(KINDS.indexOf(surfaceAt(CACERES, px, pz)));
        }
      }
    }
    expect(seen.size).toBeGreaterThan(3);
  });

  it('edificios y mobiliario: cada trozo tiene los suyos, en su orden', () => {
    for (const [cx, cz] of [[17, -17], [0, 0], [28, -25], [-9, 40]] as const) {
      const key = chunkKey(cx, cz);
      expect(lotsIn(CACERES, key)).toEqual(lotsOf(CACERES).filter((l) => l.key === key));
      const mine = (x: number, z: number): boolean => Math.floor(x / CHUNK_M) === cx && Math.floor(z / CHUNK_M) === cz;
      expect(sorted(CACERES.walls, (w) => w.a.x, (w) => w.a.z, key)).toEqual(CACERES.walls.filter((w) => mine(w.a.x, w.a.z)));
      expect(sorted(CACERES.benches, (b) => b.x, (b) => b.z, key)).toEqual(CACERES.benches.filter((b) => mine(b.x, b.z)));
    }
  });

  it('el recuadro de la comisaría y el de la cumbre no recortan nada por fuera de sus lados', () => {
    /** A esa distancia de cada lado, por los dos costados. */
    const beside = (line: readonly Vec2[], closed: boolean, gap: number): Vec2[] => line.slice(closed ? 0 : 1).flatMap((b, i) => {
      const a = closed ? line[(i + line.length - 1) % line.length]! : line[i]!;
      const d = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const [nx, nz] = [(-(b.z - a.z) / d) * gap, ((b.x - a.x) / d) * gap];
      return [0.02, 0.5, 0.98].flatMap((t) => [1, -1].map((side) => ({ x: a.x + (b.x - a.x) * t + nx * side, z: a.z + (b.z - a.z) * t + nz * side })));
    });
    for (const { poly } of STATION_BLOCKS) for (const p of beside(poly, true, 0.88)) expect(inStation(p)).toBe(true);
    for (const p of beside(PATH_LINE, false, 2.55)) expect(onSummit(p)).toBe(true);
    for (const poly of [ESPLANADE, RAMP_POLY, WALK, ...CRAGS.map((c) => c.poly)]) for (const p of beside(poly, true, 0.75)) expect(onSummit(p)).toBe(true);
    expect([inStation({ x: 0, z: 0 }), onSummit({ x: 0, z: 0 })]).toEqual([false, false]);
  });
});
