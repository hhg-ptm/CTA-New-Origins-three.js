import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { drawOrder, type Drawn } from './drawOrder';

const [wall, roof] = [new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial()];
const item = (id: number, material: THREE.Material, z: number, batch = false, renderOrder = 0): Drawn => ({
  id, material, z, renderOrder, groupOrder: 0, materialVariant: 0,
  object: batch ? new THREE.BatchedMesh(1, 3, 3, material) : new THREE.Mesh(undefined, material),
});
const order = (...items: Drawn[]): number[] => items.sort(drawOrder).map((i) => i.id);

describe('orden de dibujo', () => {
  it('no mezcla los lotes con las mallas sueltas de su material', () => {
    expect(order(item(1, wall, 1), item(2, wall, 2, true), item(3, wall, 3), item(4, wall, 4, true))).toEqual([1, 3, 2, 4]);
  });

  it('en lo demás ordena como Three', () => {
    expect(order(item(1, roof, 1), item(2, wall, 9), item(3, wall, 2, true))).toEqual([2, 3, 1]);
    expect(order(item(1, wall, 1, false, 1), item(2, roof, 9))).toEqual([2, 1]);
    expect(order(item(2, wall, 5), item(1, wall, 5))).toEqual([1, 2]);
  });
});
