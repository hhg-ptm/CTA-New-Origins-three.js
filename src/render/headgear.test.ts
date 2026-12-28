import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DayNight } from './daynight';
import { coverHair, type Headgear } from './physique';

const mesh = (points: readonly number[][]): THREE.Mesh => new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3)));
const at = (m: THREE.Mesh, i: number): THREE.Vector3 => new THREE.Vector3().fromBufferAttribute(m.geometry.attributes.position as THREE.BufferAttribute, i);

describe('pelo bajo la gorra', () => {
  const gear: Headgear[] = ['hat', 'beanie', 'cap'];

  it('el que va pegado al cráneo no se hunde: ni calva ni borde dentado', () => {
    for (const g of gear) {
      const nape = [[0, 1.58, 0.108], [0, 1.64, 0.114], [0.099, 1.62, 0], [0.099, 1.67, 0]];
      const m = mesh(nape);
      coverHair(m, g);
      nape.forEach(([x, y, z], i) => expect(at(m, i).distanceTo(new THREE.Vector3(x, y, z))).toBeLessThan(0.003));
    }
  });

  it('el que abulta cabe dentro, y por debajo del borde no se toca', () => {
    for (const g of gear) {
      const m = mesh([[0.16, 1.7, 0], [0.16, 1.5, 0]]);
      coverHair(m, g);
      expect(at(m, 0).x).toBeLessThan(0.117);
      expect(at(m, 1).x).toBeCloseTo(0.16, 5);
    }
  });
});

describe('sol y luna', () => {
  it('salen y se ponen por el horizonte, sin saltos a la vista', () => {
    const cycle = new DayNight();
    const height = (hour: number): number => { cycle.hour = hour; cycle.update(0); return cycle.orb.y; };
    for (const hour of [6.01, 20.99, 21.01, 5.99]) expect(Math.abs(height(hour))).toBeLessThan(0.06);
    expect(height(13.5)).toBeGreaterThan(0.75);
    expect(cycle.moon).toBe(false);
    height(1);
    expect(cycle.moon).toBe(true);
    expect(cycle.orb.length()).toBeCloseTo(1, 5);
  });
});
