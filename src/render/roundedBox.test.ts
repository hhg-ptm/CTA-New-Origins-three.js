import { expect, it } from 'vitest';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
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
