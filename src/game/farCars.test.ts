import { describe, expect, it } from 'vitest';
import type { InstancedMesh } from 'three';
import { FarTraffic } from './farCars';
import type { RoadNet } from '../core/roads';

/** Cuadrícula de calles de doble sentido, de 100 m de lado. */
const grid = (n: number): RoadNet => {
  const nodes = Array.from({ length: n * n }, (_, i) => ({ x: (i % n) * 100 - n * 50, z: Math.floor(i / n) * 100 - n * 50 }));
  const links = nodes.flatMap((_, i) => [...(i % n < n - 1 ? [i + 1] : []), ...(i + n < n * n ? [i + n] : [])].flatMap((j) => [{ from: i, to: j }, { from: j, to: i }]));
  return { nodes, links } as unknown as RoadNet;
};

describe('tráfico del fondo', () => {
  it('circula lejos, y al acercarse deja su sitio a un coche de verdad', () => {
    const far = new FarTraffic(grid(14), () => 0);
    let adopted = 0;
    const mesh = far.root.children[0] as InstancedMesh;
    for (let i = 0; i < 1200; i += 1) far.update(0.1, 0, 0, 1, 0, () => { adopted += 1; return true; });
    expect(mesh.count).toBeGreaterThan(50);
    expect(adopted).toBeGreaterThan(0);
    for (let i = 0; i < mesh.count; i += 1) expect(Math.hypot(mesh.instanceMatrix.array[i * 16 + 12]!, mesh.instanceMatrix.array[i * 16 + 14]!)).toBeGreaterThan(140);
    for (let i = 0; i < 5; i += 1) far.update(0.1, 0, 0, 0.1, 1, () => false);
    expect(mesh.count).toBeLessThanOrEqual(7);
  });
});
