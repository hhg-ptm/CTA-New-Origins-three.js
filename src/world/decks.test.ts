import { describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { from } from '../core/level';
import { Materials } from '../render/materials';
import { deckAt, deckSurface, slabY } from './decks';
import { onTracks } from './railway';
import { World } from './world';
import { CACERES } from './zones/caceres';

const decks = CACERES.decks!;
const world = new World(new Materials(), CACERES);
const middle = (d: (typeof decks)[number]): { x: number; z: number; y: number } => {
  const s = d.slabs[Math.floor(d.slabs.length / 2)]!;
  const [x, z] = [(s.a.x + s.b.x) / 2, (s.a.z + s.b.z) / 2];
  return { x, z, y: slabY(s, x, z) };
};

describe('puentes', () => {
  it('se pasa por encima y por debajo, y a cada cual le toca su suelo', () => {
    for (const d of decks) {
      const { x, z, y } = middle(d);
      const street = world.terrain.heightAt(x, z);
      expect(y - street, d.name).toBeGreaterThan(3.4);
      expect(from(y, () => world.groundAt(x, z)), d.name).toBeCloseTo(y, 1);
      expect(from(street, () => world.groundAt(x, z)), d.name).toBeCloseTo(street, 1);
    }
  });

  it('se entra y se sale a ras: el tablero acaba donde empieza la calle', () => {
    for (const d of decks.filter((o) => o.kind === 'road')) for (const [end, other] of [[d.slabs[0]!.a, d.slabs.at(-1)!.b], [d.slabs.at(-1)!.b, d.slabs[0]!.a]] as const) {
      const long = Math.hypot(end.x - other.x, end.z - other.z);
      let out = { ...end };
      while (deckAt(decks, out.x, out.z) !== null) out = { ...end, x: out.x + (end.x - other.x) / long, z: out.z + (end.z - other.z) / long };
      expect(Math.abs(world.terrain.heightAt(out.x, out.z) - end.y), `${d.name} en ${out.x}, ${out.z}`).toBeLessThan(0.6);
    }
  });

  it('las barandillas van a los lados y no cortan el paso', () => {
    for (const d of decks.filter((o) => o.kind === 'road')) for (const [p, q] of d.rails) {
      const [a, b] = [d.slabs[0]!.a, d.slabs[0]!.b];
      const cos = ((q.x - p.x) * (b.x - a.x) + (q.z - p.z) * (b.z - a.z)) / (Math.hypot(q.x - p.x, q.z - p.z) * Math.hypot(b.x - a.x, b.z - a.z));
      expect(Math.abs(cos), d.name).toBeGreaterThan(0.99);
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
