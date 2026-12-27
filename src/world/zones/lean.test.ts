import { expect, it } from 'vitest';
import source from './caceres.json';
import { CHUNK_M } from '../chunkSize';
import { inReach, SIGHT_M, type Rect } from '../reach';
import { readRelief } from '../relief';
import { lean } from './lean';

type City = Parameters<typeof lean>[0] & { bounds: Rect };
const city = source as unknown as City;
const light = lean(city);

it('la ciudad que se publica es la misma en todo lo que se alcanza a ver', () => {
  const { x0, z0, cell, nx, nz } = city.terrain;
  const [was, is] = [readRelief(city.terrain.relief, nx, nz), readRelief(light.terrain.relief, nx, nz)];
  const wide = { ...city, reach: city.reach.map((r) => ({ x0: r.x0 - SIGHT_M, z0: r.z0 - SIGHT_M, x1: r.x1 + SIGHT_M, z1: r.z1 + SIGHT_M })) };
  let wrong = 0;
  for (let k = 0; k < was.length; k += 1) if (was[k] !== is[k] && inReach(wide, x0 + (k % nx) * cell, z0 + Math.floor(k / nx) * cell)) wrong += 1;
  expect(wrong).toBe(0);
  expect(light.terrain.relief.length).toBeLessThan(city.terrain.relief.length * 1.01);
});

it('las matas son las mismas y en el mismo orden dentro de cada cuadro', () => {
  const byCell = (list: City['shrubs']): Map<string, unknown[]> => {
    const cells = new Map<string, unknown[]>();
    for (const s of list) {
      const key = `${Math.floor(s[1] / CHUNK_M)},${Math.floor(s[2] / CHUNK_M)}`;
      const cell = cells.get(key);
      if (cell) cell.push(s);
      else cells.set(key, [s]);
    }
    return cells;
  };
  const [was, is] = [byCell(city.shrubs), byCell(light.shrubs)];
  expect(is.size).toBe(was.size);
  for (const [key, list] of was) if (JSON.stringify(list) !== JSON.stringify(is.get(key))) throw new Error(`El cuadro ${key} ha cambiado.`);
});
