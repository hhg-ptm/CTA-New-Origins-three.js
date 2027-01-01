import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Canopy, type Crowned } from './canopy';

const leaves = new THREE.PlaneGeometry(1, 1).toNonIndexed();
const many = ((): THREE.BufferGeometry => {
  const at = leaves.getAttribute('position').array;
  const position = new Float32Array(at.length * 9);
  for (let i = 0; i < 9; i += 1) position.set(at, i * at.length);
  return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(position, 3));
})();
const material = new THREE.MeshStandardMaterial({ alphaTest: 0.4 });

function tree(x: number): { crown: THREE.Mesh; faint: boolean } {
  const crown = new THREE.Mesh(many, material);
  crown.position.x = x;
  crown.updateMatrixWorld();
  return { crown, faint: false };
}
const shown = (canopy: Canopy): THREE.InstancedMesh[] => (canopy.root.children as THREE.InstancedMesh[]).filter((m) => m.visible);

describe('copas de los árboles', () => {
  it('dibuja las de una especie en una llamada, con su pasada de profundidad por delante', () => {
    const canopy = new Canopy();
    canopy.plant([tree(0), tree(5), tree(10)], []);
    canopy.update();
    const [drawn, mask] = shown(canopy).sort((a, b) => b.renderOrder - a.renderOrder);
    expect(shown(canopy)).toHaveLength(2);
    expect([drawn!.count, mask!.count]).toEqual([3, 3]);
    expect((mask!.material as THREE.Material).colorWrite).toBe(false);
  });

  it('saca del lote la que se aclara para dejar ver al jugador, y la devuelve', () => {
    const canopy = new Canopy();
    const trees = [tree(0), tree(5)];
    canopy.plant(trees, []);
    canopy.update();
    trees[0]!.faint = true;
    canopy.update();
    expect(shown(canopy).every((m) => m.count === 1)).toBe(true);
    trees[0]!.faint = false;
    canopy.update();
    expect(shown(canopy).every((m) => m.count === 2)).toBe(true);
  });

  it('a media distancia lleva un tercio de las hojas, más grandes y sin sombra', () => {
    const canopy = new Canopy();
    const far: Crowned[] = [tree(0)];
    canopy.plant([], far);
    canopy.update();
    const [mesh] = shown(canopy);
    expect(shown(canopy)).toHaveLength(1);
    expect(mesh!.castShadow).toBe(false);
    expect(mesh!.geometry.getAttribute('position').count).toBe(many.getAttribute('position').count / 3);
    mesh!.geometry.computeBoundingBox();
    expect(mesh!.geometry.boundingBox!.max.x).toBeGreaterThan(0.5);
  });

  it('esconde la especie que ya no está cerca', () => {
    const canopy = new Canopy();
    canopy.plant([tree(0)], []);
    canopy.update();
    canopy.plant([], []);
    canopy.update();
    expect(shown(canopy)).toHaveLength(0);
  });
});
