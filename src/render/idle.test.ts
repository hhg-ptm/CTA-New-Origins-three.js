import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { restful, settled } from './idle';

const pair = (): { root: THREE.Group; child: THREE.Object3D; scene: THREE.Scene } => {
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  const child = new THREE.Object3D();
  child.position.x = 1;
  root.add(child);
  scene.add(root);
  return { root, child, scene };
};

describe('matrices que no hace falta rehacer', () => {
  it('lo fijo queda colocado y solo cambia cuando se le pide', () => {
    const { root, child, scene } = pair();
    root.position.x = 5;
    settled(root);
    child.position.x = 2;
    scene.updateMatrixWorld();
    expect(child.matrixWorld.elements[12]).toBe(6);
    child.updateMatrixWorld(true);
    expect(child.matrixWorld.elements[12]).toBe(7);
  });

  it('lo oculto espera y al verse sale en su sitio', () => {
    const { root, child, scene } = pair();
    restful(root).visible = false;
    root.position.x = 5;
    scene.updateMatrixWorld();
    expect(child.matrixWorld.elements[12]).toBe(0);
    root.visible = true;
    scene.updateMatrixWorld();
    expect(child.matrixWorld.elements[12]).toBe(6);
  });
});
