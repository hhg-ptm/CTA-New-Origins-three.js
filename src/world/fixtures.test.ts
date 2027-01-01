import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Materials } from '../render/materials';
import { sells } from './flats';
import { addFixtures, FIXTURES } from './fixtures';
import type { Solid } from './structures';
import { boxesOf } from './world';

const code = (kind: (typeof FIXTURES)[number]): number => FIXTURES.indexOf(kind);

describe('mobiliario de acera', () => {
  it('se choca con los contenedores y se pasa por encima del badén', () => {
    const mats = new Materials();
    const put = (kind: (typeof FIXTURES)[number]) => addFixtures(new THREE.Group(), mats, new THREE.Group(), [[code(kind), 10, 20, 0, 700]], () => 3);
    const [bins] = put('containers');
    expect(bins!.top).toBeCloseTo(4.35, 5);
    const zs = bins!.poly.map((p) => p.z);
    expect(Math.max(...zs) - Math.min(...zs)).toBeCloseTo(4.4, 5);
    expect(put('bump')).toHaveLength(0);
    expect(put('chevron')).toHaveLength(0);
    expect(put('rubber')).toHaveLength(0);
    // Los columpios se cruzan por el medio; al tobogán no se sube andando.
    expect(put('swings')).toHaveLength(2);
    expect(put('playset')).toHaveLength(2);
    expect(put('bollard')[0]!.top).toBeCloseTo(3.92, 5);
  });
});

describe('choque con edificios que se levantan al acercarse', () => {
  it('la caja del trozo crece cuando llega un edificio grande', () => {
    const block = (x: number): Solid => ({ poly: [{ x, z: 0 }, { x: x + 10, z: 0 }, { x: x + 10, z: 10 }, { x, z: 10 }], top: 9 });
    const solids = [block(0)];
    expect([...boxesOf(solids).slice(-4)]).toEqual([0, 10, 0, 10]);
    solids.push(block(100));
    expect([...boxesOf(solids).slice(-4)]).toEqual([0, 110, 0, 10]);
  });
});

describe('bajos comerciales', () => {
  it('solo hay tienda en el tramo de fachada que la tiene de verdad', () => {
    const fronts = [2, 1, 6];
    expect(sells({ fronts }, 2, 3)).toBe(true);
    expect(sells({ fronts }, 2, 8)).toBe(false);
    expect(sells({ fronts }, 1, 3)).toBe(false);
    expect(sells({ fronts: [] }, 0, 0)).toBe(false);
    expect(sells({}, 0, 0)).toBe(true);
  });
});
