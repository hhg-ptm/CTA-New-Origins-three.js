import type { Vec2 } from '../core/geom';
import { CELL_M, type Placed, type Shell } from './decor';

/** Lo que hay que apartarse de otra persona. */
const BODY_M = 0.62;

/** Camino por dentro de una casa, rodeando muros y muebles, o nada si no se llega. Acaba lo más cerca que se pueda de `to`, a menos de `near`, y sin rozar a quien esté en `avoid`. */
export function routeIn(shell: Shell, items: readonly Placed[], from: Vec2, to: Vec2, near = 0.8, avoid: Vec2 | null = null): Vec2[] | null {
  const { taken, nx, nz } = shell.grid(items);
  const middle = (c: number): Vec2 => ({ x: ((c % nx) + 0.5) * CELL_M, z: (Math.floor(c / nx) + 0.5) * CELL_M });
  if (avoid) for (let c = 0; c < taken.length; c += 1) {
    const m = middle(c);
    if (Math.hypot(m.x - avoid.x, m.z - avoid.z) < BODY_M) taken[c] = 1;
  }
  const open = (x: number, z: number): boolean => {
    const [i, j] = [Math.floor(x / CELL_M), Math.floor(z / CELL_M)];
    return i >= 0 && j >= 0 && i < nx && j < nz && taken[j * nx + i] === 0;
  };
  const closest = (p: Vec2, within: number, ok: (c: number) => boolean): number => {
    let [best, least] = [-1, within];
    for (let c = 0; c < taken.length; c += 1) {
      if (!ok(c)) continue;
      const m = middle(c);
      const far = Math.hypot(m.x - p.x, m.z - p.z);
      if (far < least) [best, least] = [c, far];
    }
    return best;
  };
  const start = closest(from, 0.6, (c) => taken[c] === 0);
  if (start < 0) return null;
  const back = new Int32Array(taken.length).fill(-1);
  back[start] = start;
  const queue = [start];
  for (let k = 0; k < queue.length; k += 1) {
    const c = queue[k]!;
    const i = c % nx;
    for (const n of [i > 0 ? c - 1 : -1, i < nx - 1 ? c + 1 : -1, c - nx, c + nx]) if (n >= 0 && n < taken.length && taken[n] === 0 && back[n]! < 0) {
      back[n] = c;
      queue.push(n);
    }
  }
  const end = closest(to, near, (c) => back[c]! >= 0);
  if (end < 0) return null;
  const cells = [end];
  while (cells[0] !== start) cells.unshift(back[cells[0]!]!);
  // Del zigzag de la rejilla quedan solo las esquinas.
  const points = cells.map(middle);
  const clear = (a: Vec2, b: Vec2): boolean => {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (CELL_M / 3));
    for (let s = 0; s <= steps; s += 1) if (!open(a.x + ((b.x - a.x) * s) / Math.max(1, steps), a.z + ((b.z - a.z) * s) / Math.max(1, steps))) return false;
    return true;
  };
  const out = [points[0]!];
  for (let i = 0; i < points.length - 1;) {
    let j = points.length - 1;
    while (j > i + 1 && !clear(points[i]!, points[j]!)) j -= 1;
    out.push(points[j]!);
    i = j;
  }
  return out;
}
