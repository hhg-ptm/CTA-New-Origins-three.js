import type { Vec2 } from './geom';

const CELL = 32;
const keyOf = (i: number, j: number): number => i * 65536 + j;
const NOBODY: readonly never[] = [];

/** Prepara la pregunta «¿qué hay cerca de aquí?»: de una lista larga, lo que puede llegar a un punto según el alcance de cada cosa. */
export function nearby<T extends Vec2>(list: readonly T[], reach: (item: T) => number): (x: number, z: number) => readonly T[] {
  const cells = new Map<number, T[]>();
  for (const item of list) {
    const r = reach(item) + 0.01;
    for (let i = Math.floor((item.x - r) / CELL); i <= Math.floor((item.x + r) / CELL); i += 1) for (let j = Math.floor((item.z - r) / CELL); j <= Math.floor((item.z + r) / CELL); j += 1) {
      const cell = cells.get(keyOf(i, j));
      if (cell) cell.push(item);
      else cells.set(keyOf(i, j), [item]);
    }
  }
  return (x, z) => cells.get(keyOf(Math.floor(x / CELL), Math.floor(z / CELL))) ?? NOBODY;
}

/** Prepara la pregunta «¿cuáles quedan a menos de tantos metros?» sobre una lista larga y quieta. Salen en su orden, y puede colarse alguno de algo más lejos. */
export function closeTo<T extends Vec2>(list: readonly T[]): (x: number, z: number, reach: number) => number[] {
  const cells = new Map<number, number[]>();
  list.forEach((p, n) => {
    const key = keyOf(Math.floor(p.x / CELL), Math.floor(p.z / CELL));
    const cell = cells.get(key);
    if (cell) cell.push(n);
    else cells.set(key, [n]);
  });
  return (x, z, reach) => {
    const found: number[] = [];
    for (let i = Math.floor((x - reach) / CELL); i <= Math.floor((x + reach) / CELL); i += 1) for (let j = Math.floor((z - reach) / CELL); j <= Math.floor((z + reach) / CELL); j += 1) found.push(...cells.get(keyOf(i, j)) ?? NOBODY);
    return found.sort((a, b) => a - b);
  };
}

/**
 * Prepara la pregunta «¿cae este punto en alguno de estos círculos?» para hacerla cientos de miles de
 * veces: solo se miran los de su cuadro. `most` es la holgura mayor con la que se va a preguntar.
 */
export function around(circles: readonly (Vec2 & { readonly r: number })[], most: number): (p: Vec2, room: number) => boolean {
  const cells = new Map<number, (Vec2 & { readonly r: number })[]>();
  for (const c of circles) {
    const reach = c.r + most;
    for (let i = Math.floor((c.x - reach) / CELL); i <= Math.floor((c.x + reach) / CELL); i += 1) for (let j = Math.floor((c.z - reach) / CELL); j <= Math.floor((c.z + reach) / CELL); j += 1) {
      const list = cells.get(keyOf(i, j));
      if (list) list.push(c);
      else cells.set(keyOf(i, j), [c]);
    }
  }
  return (p, room) => {
    const list = cells.get(keyOf(Math.floor(p.x / CELL), Math.floor(p.z / CELL)));
    return list !== undefined && list.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < c.r + room);
  };
}
