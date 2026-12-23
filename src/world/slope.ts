import type { Vec2 } from '../core/geom';
import type * as THREE from 'three';
import type { Quads } from './quads';

/** Altura del suelo en un punto. */
export type Ground = (x: number, z: number) => number;
/** Suelo más bajo y más alto que pisa un tramo de fachada, en metros a lo largo del lado. */
export type Footing = (a: number, b: number) => { low: number; high: number };

/** Se mira la calle justo delante del muro. */
export function footing(ground: Ground, { origin, along, out }: { origin: Vec2; along: Vec2; out: Vec2 }): Footing {
  return (a, b) => {
    const n = Math.max(2, Math.ceil(b - a));
    let [low, high] = [Infinity, -Infinity];
    for (let i = 0; i <= n; i += 1) {
      const s = a + ((b - a) * i) / n;
      for (const d of [0.1, 0.45]) {
        const y = ground(origin.x + along.x * s + out.x * d, origin.z + along.z * s + out.z * d);
        low = Math.min(low, y);
        high = Math.max(high, y);
      }
    }
    return { low, high };
  };
}

/** Lo que queda de `a` a `b` al quitar unos huecos. */
export function between(a: number, b: number, gaps: readonly (readonly [number, number])[]): [number, number][] {
  const parts: [number, number][] = [];
  let from = a;
  for (const [x0, x1] of [...gaps].sort((p, q) => p[0] - q[0])) {
    if (x0 > from) parts.push([from, Math.min(b, x0)]);
    from = Math.max(from, x1);
  }
  if (from < b) parts.push([from, b]);
  return parts;
}

/** Zócalo de `up` metros que acompaña a la calle: en llano, una caja; en cuesta, inclinado. Se corta en las puertas. */
export function plinth(quads: Quads, material: THREE.Material, a: number, b: number, foot: Footing, up: number, depth: number, doors: readonly (readonly [number, number])[] = []): void {
  if (doors.length > 0) {
    for (const [x0, x1] of between(a, b, doors)) plinth(quads, material, x0, x1, foot, up, depth);
    return;
  }
  if (b - a < 0.05) return;
  const all = foot(a, b);
  if (all.high - all.low < 0.12) {
    quads.box(material, a, b, all.low - 0.5, all.high + up, depth);
    return;
  }
  const n = Math.max(1, Math.ceil((b - a) / 2));
  const at = (i: number): number => a + ((b - a) * i) / n;
  const y = (i: number): number => foot(at(i), at(i)).high;
  for (let i = 0; i < n; i += 1) quads.slope(material, at(i), at(i + 1), all.low - 0.5, y(i) + up, y(i + 1) + up, depth);
}

/** Tramos de un lado en los que algo a la cota `y` queda por encima de la calle, con `room` metros de holgura. */
export function above(len: number, foot: Footing, y: number, room: number): [number, number][] {
  const n = Math.max(1, Math.ceil(len));
  const parts: [number, number][] = [];
  for (let i = 0; i < n; i += 1) {
    const [a, b] = [(i * len) / n, ((i + 1) * len) / n];
    if (foot(a, b).high + room > y) continue;
    const last = parts[parts.length - 1];
    if (last && Math.abs(last[1] - a) < 1e-6) last[1] = b;
    else parts.push([a, b]);
  }
  return parts;
}

/** De los huecos posibles, el más cercano al preferido en el que cabe una puerta; si no cabe en ninguno, el de más altura. */
export function doorway(count: number, wanted: number, room: (k: number) => number, need: number): number {
  let best = -1;
  let score = -Infinity;
  for (let k = 0; k < count; k += 1) {
    const free = room(k);
    const s = free >= need ? 1000 - Math.abs(k - wanted) : free;
    if (s > score) [score, best] = [s, k];
  }
  return best;
}
