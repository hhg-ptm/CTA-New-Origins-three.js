import { CHUNK_M } from '../chunkSize';
import { SIGHT_M, type Rect } from '../reach';
import { readRelief, writeRelief } from '../relief';

interface City {
  reach: readonly Rect[];
  terrain: { x0: number; z0: number; cell: number; nx: number; nz: number; relief: string };
  shrubs: readonly (readonly [kind: number, x: number, z: number, size: number])[];
}

/**
 * Deja la ciudad lista para publicarla sin que se note: allana el terreno al que no llega la vista
 * y pone las matas por cuadros, en el mismo orden dentro de cada uno, para que compriman mejor.
 */
export function lean<T extends City>(city: T): T {
  const { x0, z0, cell, nx, nz, relief } = city.terrain;
  const cm = readRelief(relief, nx, nz);
  const seen = new Uint8Array(nx * nz);
  for (const r of city.reach) {
    const span = (from: number, to: number, start: number, most: number): [number, number] => [Math.max(0, Math.floor((from - SIGHT_M - start) / cell)), Math.min(most - 1, Math.ceil((to + SIGHT_M - start) / cell))];
    const [i0, i1] = span(r.x0, r.x1, x0, nx);
    const [j0, j1] = span(r.z0, r.z1, z0, nz);
    for (let j = j0; j <= j1; j += 1) seen.fill(1, j * nx + i0, j * nx + i1 + 1);
  }
  for (let k = 1; k < cm.length; k += 1) if (!seen[k]) cm[k] = k % nx ? cm[k - 1]! : cm[k - nx]!;
  const cell32 = ([, x, z]: City['shrubs'][number]): number => Math.floor(z / CHUNK_M) * 4096 + Math.floor(x / CHUNK_M);
  return { ...city, terrain: { ...city.terrain, relief: writeRelief(cm, nx, true) }, shrubs: [...city.shrubs].sort((a, b) => cell32(a) - cell32(b)) };
}
