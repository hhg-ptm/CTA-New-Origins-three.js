import { describe, expect, it } from 'vitest';
import { around, closeTo, nearby } from './around';

/** Siempre los mismos puntos, a los dos lados del cero y algunos justo en el borde de un cuadro. */
function scatter(n: number, seed: number): { x: number; z: number; r: number }[] {
  let a = seed;
  const next = (): number => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; };
  return Array.from({ length: n }, (_, i) => (i % 9 === 0
    ? { x: Math.floor(next() * 8 - 4) * 32, z: Math.floor(next() * 8 - 4) * 32, r: 4 }
    : { x: next() * 260 - 130, z: next() * 260 - 130, r: next() * 20 }));
}
const things = scatter(400, 7);
const asks = scatter(900, 99);
const gap = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);

describe('búsquedas por cuadros', () => {
  it('nearby no se deja nada que llegue al punto, y lo da en su orden', () => {
    const ask = nearby(things, (t) => t.r);
    for (const p of asks) {
      const found = ask(p.x, p.z);
      expect(things.filter((t) => gap(t, p) <= t.r).every((t) => found.includes(t))).toBe(true);
      expect(found.map((t) => things.indexOf(t))).toEqual(found.map((t) => things.indexOf(t)).sort((a, b) => a - b));
      expect(new Set(found).size).toBe(found.length);
    }
  });

  it('closeTo da los mismos que mirarlos todos, sin repetir y en su orden', () => {
    const ask = closeTo(things);
    for (const p of asks) for (const reach of [0, 6, 32, 75]) {
      const found = ask(p.x, p.z, reach);
      expect(found).toEqual([...new Set(found)].sort((a, b) => a - b));
      expect(found.filter((n) => gap(things[n]!, p) <= reach)).toEqual(things.flatMap((t, n) => (gap(t, p) <= reach ? [n] : [])));
    }
  });

  it('around responde lo mismo que mirar todos los círculos, hasta la holgura mayor', () => {
    const ask = around(things.slice(0, 60), 3);
    let hits = 0;
    for (const p of asks) for (const room of [-1, 0, 3]) {
      const truth = things.slice(0, 60).some((c) => gap(c, p) < c.r + room);
      if (truth) hits += 1;
      expect(ask(p, room)).toBe(truth);
    }
    expect(hits).toBeGreaterThan(100);
  });

  it('sin nada cerca, o con la lista vacía, no hay nada', () => {
    expect(nearby(things, (t) => t.r)(9000, -9000)).toEqual([]);
    expect(closeTo([])(0, 0, 100)).toEqual([]);
    expect(around([], 5)({ x: 0, z: 0 }, 5)).toBe(false);
  });
});
