import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Funde las mallas estáticas de `root` que comparten material y sombras, para
 * gastar una llamada de dibujo por material en vez de una por pieza.
 * `keep` son los subárboles que deben seguir sueltos (paños que se ocultan).
 */
export function mergeStatic(root: THREE.Object3D, keep: ReadonlySet<THREE.Object3D> = new Set()): void {
  for (const { mesh, from } of merge(root, keep)) {
    if (from.length < 2) continue;
    for (const old of from) old.removeFromParent();
    root.add(mesh);
  }
}

/** Copia fundida de los hijos de `root`, sin tocar los originales. */
export function mergedCopy(root: THREE.Object3D, skip: ReadonlySet<THREE.Object3D> = new Set()): THREE.Group {
  const group = new THREE.Group();
  for (const { mesh } of merge(root, skip)) group.add(mesh);
  return group;
}

function merge(root: THREE.Object3D, keep: ReadonlySet<THREE.Object3D>): { mesh: THREE.Mesh; from: THREE.Mesh[] }[] {
  root.updateMatrixWorld(true);
  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const batches = new Map<string, THREE.Mesh[]>();
  const visit = (node: THREE.Object3D): void => {
    if (keep.has(node)) return;
    if (node instanceof THREE.Mesh && !(node instanceof THREE.InstancedMesh) && !Array.isArray(node.material)) {
      const key = `${(node.material as THREE.Material).uuid}:${node.castShadow}:${node.receiveShadow}`;
      const list = batches.get(key);
      if (list) list.push(node);
      else batches.set(key, [node]);
    }
    for (const child of node.children) visit(child);
  };
  for (const child of root.children) visit(child);

  const result: { mesh: THREE.Mesh; from: THREE.Mesh[] }[] = [];
  for (const meshes of batches.values()) {
    const parts = meshes.map((mesh) => {
      const plain = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      return plain.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toRoot, mesh.matrixWorld));
    });
    const merged = mergeGeometries(parts);
    if (!merged) continue;
    const first = meshes[0]!;
    const mesh = new THREE.Mesh(merged, first.material);
    mesh.castShadow = first.castShadow;
    mesh.receiveShadow = first.receiveShadow;
    result.push({ mesh, from: meshes });
  }
  return result;
}
