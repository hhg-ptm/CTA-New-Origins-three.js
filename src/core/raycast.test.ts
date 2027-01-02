import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Batch } from '../render/batch';
import { mulberry32 } from './rng';
import { strike } from './raycast';

const rnd = mulberry32(41);
const spread = (size: number): number => (rnd() - 0.5) * size;

function town(): THREE.Mesh[] {
  const shapes = [new THREE.BoxGeometry(2, 3, 1), new THREE.SphereGeometry(1.2, 12, 9), new THREE.BoxGeometry(1, 1, 4).toNonIndexed(), new THREE.PlaneGeometry(5, 5, 4, 4)];
  const sides = [THREE.FrontSide, THREE.DoubleSide, THREE.BackSide];
  return Array.from({ length: 60 }, (_, i) => {
    const mesh = new THREE.Mesh(shapes[i % shapes.length]!, new THREE.MeshBasicMaterial({ side: sides[i % 3]! }));
    mesh.position.set(spread(30), spread(8), spread(30));
    mesh.rotation.set(spread(6), spread(6), spread(6));
    mesh.scale.set(0.5 + rnd(), 0.5 + rnd(), 0.5 + rnd());
    mesh.updateMatrixWorld();
    return mesh;
  });
}

const brief = (hits: readonly THREE.Intersection[]): unknown[] => hits.map(({ object, distance, point, face }) => [object.uuid, distance.toFixed(5), point.toArray().map((v) => v.toFixed(4)), face!.a, face!.normal.toArray().map((v) => v.toFixed(4))]);

describe('rayos contra mallas grandes', () => {
  it('encuentra lo mismo que el de Three.js, con cualquier tramo', () => {
    const meshes = town();
    const ray = new THREE.Raycaster();
    let found = 0;
    for (let i = 0; i < 400; i += 1) {
      ray.set(new THREE.Vector3(spread(40), spread(6), spread(40)), new THREE.Vector3(spread(2), spread(0.3), spread(2)).normalize());
      ray.near = i % 3 ? rnd() * 12 : 0;
      ray.far = ray.near + (i % 2 ? 2 : 60);
      const real = ray.intersectObjects(meshes, false);
      found += real.length;
      expect(brief(strike(ray, meshes))).toEqual(brief(real));
    }
    expect(found).toBeGreaterThan(50);
  });

  it('en los lotes solo cuentan las piezas a la vista', () => {
    const root = new THREE.Group();
    const batch = new Batch(root, new THREE.MeshBasicMaterial(), { vertices: 4000, index: 8000, items: 32 });
    const pieces = [3, 6, 9].map((z) => batch.add(new THREE.BoxGeometry(2, 2, 1).translate(0, 0, z)));
    const page = pieces[0]!.page;
    const ray = new THREE.Raycaster(new THREE.Vector3(0.3, 0.1, 0), new THREE.Vector3(0, 0, 1), 0, 20);
    const depths = (): number[] => strike(ray, [page]).map((h) => Math.round(h.distance * 1e6) / 1e6);
    expect(depths()).toEqual([2.5, 5.5, 8.5]);
    page.setVisibleAt(pieces[1]!.id, false);
    expect(depths()).toEqual([2.5, 8.5]);
    ray.near = 8;
    expect(depths()).toEqual([8.5]);
  });

  it('lo apagado para los rayos sigue apagado', () => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2));
    mesh.raycast = () => {};
    expect(strike(new THREE.Raycaster(new THREE.Vector3(0, 0, -5), new THREE.Vector3(0, 0, 1)), [mesh])).toEqual([]);
  });
});
