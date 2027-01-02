import type { PremisesKind } from '../../empire/catalog';
import { benchesOf, blockersOf, deskAt, tablesOf, traysOf, type Spot } from './layout';

/** Dónde se pone la gente dentro de un local y cómo llega. En los ejes de la nave, como `layout.ts`. */
interface Size {
  w: number;
  d: number;
}
export interface Stand extends Spot {
  /** Hacia dónde mira: 0, hacia la calle. */
  turn: number;
}

/** Lo que ocupa una persona al andar entre los muebles. */
const BODY = 0.3;
const WALL = 0.25;
const CELL = 0.25;

/** Junto al ordenador, sin tapárselo al jugador. */
export const bossAt = (size: Size): Stand => {
  const desk = deskAt(size);
  return { x: desk.x + 1.5, z: desk.z + 0.1, turn: 0 };
};

/** Puestos de trabajo; los hay donde se fabrica. */
export function workersAt(kind: PremisesKind, size: Size): Stand[] {
  const right = (list: readonly Spot[], off: number): Stand[] => list.map(({ x, z }) => ({ x: x + off, z, turn: -Math.PI / 2 }));
  if (kind === 'cultivo') return right(traysOf(size).slice(0, 3), 1.45);
  if (kind === 'procesado') {
    const [near, far] = tablesOf(size);
    return [...right([{ x: near!.x, z: near!.z + 1.2 }], 0.95), ...right([{ x: far!.x, z: far!.z + 1.2 }, { x: far!.x, z: far!.z - 1.2 }], 0.95)];
  }
  if (kind === 'laboratorio') {
    const [near, far] = benchesOf(size);
    return right([near!, far!, { x: near!.x, z: near!.z - 1.3 }], 0.95);
  }
  return [];
}

/** El conductor y quien viene a recoger, a un lado del portón: un coche tiene que poder entrar. */
export const driverAt = (door: number, gate: number): Stand => ({ x: door - gate / 2 - 0.35, z: -1.1, turn: Math.PI / 2 });
export const visitorAt = (door: number, gate: number): Stand => ({ x: door - gate / 2 - 0.35, z: -2.2, turn: Math.PI / 2 });

/** Camino entre dos puntos de dentro, esquivando los muebles; vacío si no lo hay. */
export function pathInside(kind: PremisesKind, size: Size, from: Spot, to: Spot): Spot[] {
  const blocks = blockersOf(kind, size);
  const cols = Math.ceil(size.w / CELL);
  const rows = Math.ceil(size.d / CELL);
  const at = (i: number): Spot => ({ x: -size.w / 2 + ((i % cols) + 0.5) * CELL, z: -(Math.floor(i / cols) + 0.5) * CELL });
  const free = ({ x, z }: Spot): boolean => Math.abs(x) < size.w / 2 - WALL - BODY && z > -size.d + WALL + BODY
    && blocks.every(([bx, bz, w, d]) => Math.abs(x - bx) > w / 2 + BODY || Math.abs(z - bz) > d / 2 + BODY);
  const cell = (p: Spot): number => Math.min(rows - 1, Math.max(0, Math.floor(-p.z / CELL))) * cols + Math.min(cols - 1, Math.max(0, Math.floor((p.x + size.w / 2) / CELL)));
  const [start, goal] = [cell(from), cell(to)];
  const back = new Int32Array(cols * rows).fill(-1);
  back[start] = start;
  const queue = [start];
  for (let n = 0; n < queue.length && back[goal] === -1; n += 1) {
    const i = queue[n]!;
    for (const next of [i - cols, i + cols, i % cols > 0 ? i - 1 : -1, i % cols < cols - 1 ? i + 1 : -1]) {
      if (next < 0 || next >= back.length || back[next] !== -1 || (next !== goal && !free(at(next)))) continue;
      back[next] = i;
      queue.push(next);
    }
  }
  if (back[goal] === -1) return [];
  const path = [to];
  for (let i = back[goal]!; i !== start; i = back[i]!) path.unshift(at(i));
  // Solo las esquinas: de una a otra se va recto.
  const clear = (a: Spot, b: Spot): boolean => {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.1);
    for (let i = 1; i < steps; i += 1) if (!free({ x: a.x + ((b.x - a.x) * i) / steps, z: a.z + ((b.z - a.z) * i) / steps })) return false;
    return true;
  };
  const kept: Spot[] = [];
  let here = from;
  for (let i = 0; i < path.length; ) {
    let far = i;
    for (let j = i; j < path.length; j += 1) if (clear(here, path[j]!)) far = j;
    here = path[far]!;
    kept.push(here);
    i = far + 1;
  }
  return kept;
}
