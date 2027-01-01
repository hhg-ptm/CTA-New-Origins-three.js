import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { Materials } from '../render/materials';
import { addMarkings, inZebra } from './marking';

const zebra = { x: 0, z: 0, angle: 0, left: 4, right: 4 };

/** Centros de las piezas pintadas. */
function painted(zebras: readonly (typeof zebra)[], onRoad: (x: number, z: number) => boolean, hatches: { x: number; z: number }[][] = [], stripes: [number, number, number, number][] = []): { x: number; z: number }[] {
  const parent = new THREE.Group();
  addMarkings(parent, new Materials(), zebras, [], () => 0, [], [], onRoad, hatches, stripes);
  const out: { x: number; z: number }[] = [];
  parent.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const { position } = node.geometry.attributes;
    for (let i = 0; i < position.count; i += 4) out.push({ x: [0, 1, 2, 3].reduce((n, k) => n + position.getX(i + k) / 4, 0), z: [0, 1, 2, 3].reduce((n, k) => n + position.getZ(i + k) / 4, 0) });
  });
  return out;
}

describe('pintura de la calle', () => {
  it('ni el cebreado ni las líneas pisan un paso', () => {
    const hatch = [{ x: -3, z: -12 }, { x: 3, z: -12 }, { x: 3, z: 12 }, { x: -3, z: 12 }];
    const extra = painted([zebra], (x) => Math.abs(x) < 4.3, [hatch], [[0, -10, 0, 10]]).length - painted([zebra], (x) => Math.abs(x) < 4.3).length;
    expect(extra).toBeGreaterThan(20);
    const alone = painted([], () => true, [hatch], [[0, -10, 0, 10]]);
    expect(alone.filter((p) => !inZebra(zebra, p.x, p.z, 0.3)).length).toBe(extra);
  });

  it('con el bordillo recto no hay bandas de más, y ninguna se sube a la acera', () => {
    const straight = painted([zebra], (x) => Math.abs(x) < 4.3);
    expect(straight).toHaveLength(8 * 8);
    const askew = (x: number, z: number): boolean => x > -4.3 && x < 5.1 + z * 0.4;
    for (const p of painted([zebra], askew)) expect(askew(p.x, p.z)).toBe(true);
  });
});
