import type { Vec2 } from './geom';

const CELL = 32;
const keyOf = (i: number, j: number): number => i * 65536 + j;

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
