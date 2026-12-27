import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { bulkOf } from './carModels';
import { learnShape, shapeTop } from './carShape';
import { footCollisionWorld, Vehicle } from './vehicle';

const open = { collide: () => false, stairHeightAt: () => null, contains: () => false, maxFloorAt: () => 0, groundAt: () => 0 };
const { nose, half } = bulkOf('sedan');
const car = new THREE.Group();
const slab = (w: number, h: number, d: number, y: number, z: number, name = 'Paint'): void => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ name }));
  mesh.position.set(0, y, z);
  car.add(mesh);
};
slab(half * 2, 0.6, nose * 2, 0.6, 0);
slab(half * 1.7, 0.6, nose, 1.15, -0.3);
// Una antena y un volante no hacen escalón.
slab(0.02, 0.5, 0.02, 1.7, -0.3);
slab(0.4, 2, 0.4, 1.5, nose - 0.6, 'Interior');
learnShape('sedan', car);

describe('altura de la carrocería', () => {
  it('el capó queda bajo y el techo alto, sin contar antenas ni lo de dentro', () => {
    expect(shapeTop('sedan', 0, nose - 0.5)).toBeCloseTo(0.9, 1);
    expect(shapeTop('sedan', 0, -0.3)).toBeCloseTo(1.45, 1);
    expect(shapeTop('sedan', 0, -nose + 0.4)).toBeCloseTo(0.9, 1);
  });

  it('una bala a la altura del pecho pasa sobre el capó y da en el techo', () => {
    const world = footCollisionWorld(open, new Vehicle({ x: 0, z: 0, heading: 0 }, 'sedan'));
    expect(world.collide(0, nose - 0.5, 0.03, 0, 1.3)).toBe(false);
    expect(world.collide(0, nose - 0.5, 0.03, 0, 0.6)).toBe(true);
    expect(world.collide(0, -0.3, 0.03, 0, 1.3)).toBe(true);
    // Sin altura, estorba entero: a pie no se cruza andando.
    expect(world.collide(0, nose - 0.5, 0.24, 0)).toBe(true);
  });
});
