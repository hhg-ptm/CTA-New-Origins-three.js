import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Quads } from './quads';

/** Hacia dónde miran las caras, según el orden de sus vértices, y lo que ocupa la pieza a lo hondo. */
function look(depth: number, back?: number): { faces: string[]; from: number; to: number } {
  const group = new THREE.Group();
  const quads = new Quads();
  quads.box(new THREE.MeshBasicMaterial(), 0, 2, 0, 1, depth, back);
  quads.build(group);
  const { geometry } = group.children[0] as THREE.Mesh;
  const [at, index] = [geometry.getAttribute('position'), geometry.getIndex()!];
  const faces = new Set<string>();
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < index.count; i += 3) {
    [a, b, c].forEach((v, k) => v.fromBufferAttribute(at, index.getX(i + k)));
    const n = b.sub(a).cross(c.sub(a)).normalize();
    faces.add([n.x, n.y, n.z].map((v) => Math.round(v) + 0).join());
  }
  geometry.computeBoundingBox();
  return { faces: [...faces].sort(), from: geometry.boundingBox!.min.z, to: geometry.boundingBox!.max.z };
}

describe('Cajas de fachada', () => {
  const all = ['-1,0,0', '0,-1,0', '0,0,-1', '0,0,1', '0,1,0', '1,0,0'];

  it('una almena se ve por los seis lados y tiene el grosor pedido', () => {
    const { faces, from, to } = look(0.02, -0.5);
    expect(faces).toEqual(all);
    expect(to - from).toBeCloseTo(0.52);
  });

  it('el peto de un balcón también tiene cara interior', () => {
    expect(look(0.08, 1).faces).toEqual(all);
  });

  it('lo pegado al muro ahorra la cara que no se ve', () => {
    expect(look(0.1).faces).not.toContain('0,0,-1');
  });
});
