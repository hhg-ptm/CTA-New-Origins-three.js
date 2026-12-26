import { describe, expect, it } from 'vitest';
import { Materials } from '../../render/materials';
import { World } from '../world';
import { CACERES } from './caceres';
import { CHURCH, spot } from './caceres-compania';

describe('San Francisco Javier', () => {
  const world = new World(new Materials(), CACERES);
  world.updateChunks(spot(0, 10).x, spot(0, 10).z);

  it.each([-1, 1])('se sube de la plaza a la puerta por el tramo %i', (s) => {
    const route = [[0, 18], [0, 13.4], [2.2 * s, 13.3], [7.6 * s, 13.2], [7.6 * s, 10.8], [1 * s, 10.8], [0, 9], [0, 2]] as const;
    let y = world.terrain.heightAt(spot(0, 18).x, spot(0, 18).z);
    const start = y;
    for (let i = 1; i < route.length; i += 1) for (let t = 0; t <= 1; t += 0.05) {
      const [a, b] = [route[i - 1]!, route[i]!];
      const p = spot(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
      const next = world.terrain.heightAt(p.x, p.z);
      expect(Math.abs(next - y), `escalón en ${i}, ${t.toFixed(2)}`).toBeLessThan(0.35);
      expect(world.collide(p.x, p.z, 0.27, 0), `tropieza en ${i}, ${t.toFixed(2)}`).toBeFalsy();
      y = next;
    }
    expect(y - start).toBeGreaterThan(3);
  });

  it('la fachada es recta y la nave no asoma por encima del frontón', () => {
    const nave = CACERES.blocks.find((b) => b.id === CHURCH)!;
    expect(nave.flats?.crown).toBe('jesuit');
    expect(nave.flats?.seen).toHaveLength(nave.poly.length);
  });

  it('las casas viejas saben qué tejados tienen debajo', () => {
    expect(CACERES.blocks.find((b) => b.id === 4653)?.flats?.beside?.length).toBeGreaterThan(0);
  });
});
