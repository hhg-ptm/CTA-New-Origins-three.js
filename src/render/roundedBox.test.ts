import { expect, it } from 'vitest';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as THREE from 'three';
import { bakeMetricUv } from './materials';
import { roundedBox } from './roundedBox';

it('la caja estirada coincide con la generada', () => {
  for (const [w, h, d, seg, r] of [[1.2, 0.4, 3, 1, 0.02], [0.3, 0.3, 0.05, 2, 0.4], [2, 1, 0.6, 3, 0.1]] as const) {
    const a = new RoundedBoxGeometry(w, h, d, seg, r).attributes;
    const b = roundedBox(w, h, d, seg, r).attributes;
    for (const name of ['position', 'normal'] as const) {
      const [p, q] = [a[name]!.array, b[name]!.array];
      expect(q.length).toBe(p.length);
      expect(Math.max(...Array.from(p, (v, i) => Math.abs(v - q[i]!)))).toBeLessThan(1e-5);
    }
  }
});

it('medir una caja no deja sin medir a las demás', () => {
  const material = new THREE.MeshStandardMaterial();
  material.userData.metric = true;
  const width = (w: number): number => {
    const mesh = new THREE.Mesh(roundedBox(w, 1, 1, 2, 0.02), material);
    bakeMetricUv(mesh);
    const uv = mesh.geometry.getAttribute('uv');
    const u = Array.from({ length: uv.count }, (_, i) => uv.getX(i));
    return Math.max(...u) - Math.min(...u);
  };
  expect(width(3)).toBeCloseTo(3, 1);
  expect(width(5)).toBeCloseTo(5, 1);
});
