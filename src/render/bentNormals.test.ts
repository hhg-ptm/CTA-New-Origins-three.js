import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { bendNormals } from './bentNormals';

describe('normales de lo abollado', () => {
  it('son las mismas que recalculando la malla entera, y las de fábrica donde no se ha movido', () => {
    const geometry = new THREE.SphereGeometry(1, 24, 16);
    const { position, normal } = geometry.attributes as Record<string, THREE.BufferAttribute>;
    const rest = Float32Array.from(position!.array);
    const factory = Float32Array.from(normal!.array);
    const index = geometry.index!.array;
    for (let i = 0; i < position!.count; i += 1) if (position!.getX(i) > 0.5) position!.setZ(i, position!.getZ(i) * 0.8 + 0.01 * (i % 5));
    const mine = Float32Array.from(factory);
    bendNormals(position!.array, rest, factory, index, mine);
    geometry.computeVertexNormals();
    let moved = 0;
    for (let i = 0; i < position!.count; i += 1) {
      const same = [0, 1, 2].every((k) => position!.array[i * 3 + k] === rest[i * 3 + k]);
      if (!same) moved += 1;
      for (let k = 0; k < 3; k += 1) expect(mine[i * 3 + k]).toBe(same ? factory[i * 3 + k] : normal!.array[i * 3 + k]);
    }
    expect(moved).toBeGreaterThan(20);
  });
});
