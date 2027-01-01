import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { shadowDoubles } from './rehearsal';

const box = new THREE.BoxGeometry();
const casting = <T extends THREE.Mesh>(mesh: T): T => Object.assign(mesh, { castShadow: true });

describe('dobles de sombra', () => {
  it('hace uno por clase, no uno por malla', () => {
    const root = new THREE.Group();
    const plain = new THREE.MeshStandardMaterial();
    root.add(casting(new THREE.Mesh(box, plain)), casting(new THREE.Mesh(box, new THREE.MeshStandardMaterial())), new THREE.Mesh(box, plain));
    expect(shadowDoubles(root)).toHaveLength(1);
    root.add(casting(new THREE.InstancedMesh(box, plain, 2)), casting(new THREE.Mesh(box, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }))));
    expect(shadowDoubles(root)).toHaveLength(3);
  });

  it('copia el recorte y la cara que dibuja Three', () => {
    const map = new THREE.Texture();
    const [leaf] = shadowDoubles(casting(new THREE.Mesh(box, new THREE.MeshStandardMaterial({ map, alphaTest: 0.4 }))));
    expect(leaf!.material).toMatchObject({ map, alphaTest: 0.4, side: THREE.BackSide });
  });
});
