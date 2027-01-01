import { describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { from } from '../core/level';
import { Materials } from '../render/materials';
import { buried, deckAt, deckSurface, slabY } from './decks';
import { onTracks } from './railway';
import { inReach } from './reach';
import { World } from './world';
import { CACERES } from './zones/caceres';

/** El centro comercial solo dice por dónde se pisa: lo suyo se comprueba en `mall.test.ts`. */
const decks = CACERES.decks!.filter((d) => !d.hollow);
const world = new World(new Materials(), CACERES);
/** Mitad del tramo que más alto va sobre la calle: los demás pueden ser rampa. */
const middle = (d: (typeof decks)[number]): { x: number; z: number; y: number } => d.slabs.map((s) => {
  const [x, z] = [(s.a.x + s.b.x) / 2, (s.a.z + s.b.z) / 2];
  return { x, z, y: slabY(s, x, z) };
}).reduce((a, b) => (b.y - world.terrain.baseHeightAt(b.x, b.z) > a.y - world.terrain.baseHeightAt(a.x, a.z) ? b : a));

describe('puentes', () => {
  // Con 0,45 m un coche choca; a la orilla del carril se admite algo menos.
  it('se entra y se sale rodando, sin escalón', () => {
    for (const d of decks.filter((o) => o.kind === 'road')) {
      for (const { a, b } of d.slabs) {
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const [ux, uz] = [(b.x - a.x) / len, (b.z - a.z) / len];
      for (const [t, w] of d.lanes!) for (const k of [-0.4, -0.2, 0, 0.2, 0.4]) {
        let before: number | null = null;
        for (let s = -14; s <= len + 14; s += 0.25) {
          const off = t + w * k;
          const [x, z] = [a.x + ux * s - uz * off, a.z + uz * s + ux * off];
          // La autovía sigue más allá de donde se puede llegar, y allí el terreno ya no se modela.
          if (!inReach(CACERES, x, z)) { before = null; continue; }
          const y: number = from(before ?? a.y, () => world.groundAt(x, z));
          if (before !== null) expect(Math.abs(y - before), `${d.name} en ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeLessThan(0.3);
          before = y;
          if (Math.abs(k) < 0.3) expect(from(y, () => world.touches(x, z, 0.9, 0)), `${d.name}: obstáculo en ${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(false);
        }
      }
      }
    }
  });

  it('se pasa por encima y por debajo, y a cada cual le toca su suelo', () => {
    // Las pasarelas del arroyo van a un palmo del agua: por debajo no pasa nadie.
    for (const d of decks.filter((o) => !o.name.startsWith('senda-'))) {
      const { x, z, y } = middle(d);
      const street = world.terrain.heightAt(x, z);
      expect(y - street, d.name).toBeGreaterThan(3.4);
      expect(from(y, () => world.groundAt(x, z)), d.name).toBeCloseTo(y, 1);
      expect(from(street, () => world.groundAt(x, z)), d.name).toBeCloseTo(street, 1);
    }
  });

  it('ninguna tapia ni mata de debajo asoma por la calzada', () => {
    const ground = (x: number, z: number): number => world.terrain.baseHeightAt(x, z);
    const hidden = (x: number, z: number): boolean => buried(decks, ground, x, z);
    expect(CACERES.walls.filter((w) => hidden(w.a.x, w.a.z) || hidden(w.b.x, w.b.z))).toEqual([]);
    expect((CACERES.shrubs ?? []).filter((s) => hidden(s.x, s.z))).toEqual([]);
  });

  it('las pasarelas del arroyo se cruzan sin escalón', () => {
    const low = decks.filter((o) => o.name.startsWith('senda-'));
    expect(low.length).toBeGreaterThan(3);
    for (const d of low) {
      const [a, b] = [d.slabs[0]!.a, d.slabs.at(-1)!.b];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      let before: number | null = null;
      for (let s = -4; s <= len + 4; s += 0.2) {
        const [x, z] = [a.x + ((b.x - a.x) * s) / len, a.z + ((b.z - a.z) * s) / len];
        world.updateChunks(x, z);
        const y: number = from(before ?? world.terrain.heightAt(x, z), () => world.groundAt(x, z));
        if (before !== null) expect(Math.abs(y - before), `${d.name} a ${s.toFixed(1)} m de ${len.toFixed(1)}`).toBeLessThan(0.36);
        before = y;
      }
    }
  }, 20000);

  it('se entra y se sale a ras: el tablero acaba donde empieza la calle', () => {
    for (const d of decks.filter((o) => o.kind === 'road')) for (const [end, other] of [[d.slabs[0]!.a, d.slabs.at(-1)!.b], [d.slabs.at(-1)!.b, d.slabs[0]!.a]] as const) {
      if (!inReach(CACERES, end.x, end.z)) continue;
      const long = Math.hypot(end.x - other.x, end.z - other.z);
      let out = { ...end };
      while (deckAt(decks, out.x, out.z) !== null) out = { ...end, x: out.x + (end.x - other.x) / long, z: out.z + (end.z - other.z) / long };
      expect(Math.abs(world.terrain.heightAt(out.x, out.z) - end.y), `${d.name} en ${out.x}, ${out.z}`).toBeLessThan(0.6);
    }
  });

  it('las barandillas van a los lados y no cortan el paso', () => {
    for (const d of decks.filter((o) => o.kind === 'road')) for (const [p, q] of d.rails) {
      const cos = Math.max(...d.slabs.map(({ a, b }) => Math.abs(((q.x - p.x) * (b.x - a.x) + (q.z - p.z) * (b.z - a.z)) / (Math.hypot(q.x - p.x, q.z - p.z) * Math.hypot(b.x - a.x, b.z - a.z)))));
      expect(cos, d.name).toBeGreaterThan(0.99);
    }
  });

  it('por el tablero van los coches; por la pasarela, solo la gente', () => {
    for (const d of decks) {
      const { x, z } = middle(d);
      expect(deckAt(decks, x, z) !== null, d.name).toBe(d.kind === 'road');
    }
    const road = decks.find((d) => d.name === 'brocense')!;
    const { x, z } = middle(road);
    expect(deckSurface(decks, x, z)).toBe('asphalt');
  });
});

describe('vías', () => {
  it('se reconoce lo que hay entre los raíles y no el andén', () => {
    const on = onTracks(CACERES.railway!);
    const [x, z] = CACERES.railway!.tracks[0]!.line as [number, number];
    expect(on(x, z)).toBe(true);
    expect(on(-634, 984)).toBe(false);
  });
});
