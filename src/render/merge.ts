import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Paintwork } from './paintwork';

/**
 * Funde las mallas estáticas de `root` que comparten material y sombras, para
 * gastar una llamada de dibujo por material en vez de una por pieza. Lo pintado
 * va todo junto en el material común de `paintwork`.
 * `keep` son los subárboles que deben seguir sueltos (paños que se ocultan).
 */
export function mergeStatic(root: THREE.Object3D, paintwork: Paintwork, keep: ReadonlySet<THREE.Object3D> = new Set()): void {
  for (const { mesh, from } of merge(root, paintwork, keep)) {
    if (from.length < 2) continue;
    for (const old of from) old.removeFromParent();
    root.add(mesh);
  }
}

/** Copia fundida de los hijos de `root`, sin tocar los originales. */
export function mergedCopy(root: THREE.Object3D, paintwork: Paintwork, skip: ReadonlySet<THREE.Object3D> = new Set()): THREE.Group {
  const group = new THREE.Group();
  for (const { mesh } of merge(root, paintwork, skip)) group.add(mesh);
  return group;
}

/** Trozo del índice de una malla fundida que es de una misma pieza. */
export interface PartRun {
  part: number;
  start: number;
  count: number;
}

function merge(root: THREE.Object3D, paintwork: Paintwork, keep: ReadonlySet<THREE.Object3D>): { mesh: THREE.Mesh; from: THREE.Mesh[] }[] {
  root.updateMatrixWorld(true);
  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const batches = new Map<string, THREE.Mesh[]>();
  const visit = (node: THREE.Object3D): void => {
    if (keep.has(node)) return;
    if (node instanceof THREE.Mesh && !(node instanceof THREE.InstancedMesh) && !Array.isArray(node.material)) {
      const group = paintwork.covers(node.material) ? 'paint' : (node.material as THREE.Material).uuid;
      const key = `${group}:${node.castShadow}:${node.receiveShadow}`;
      const list = batches.get(key);
      if (list) list.push(node);
      else batches.set(key, [node]);
    }
    for (const child of node.children) visit(child);
  };
  for (const child of root.children) visit(child);

  const result: { mesh: THREE.Mesh; from: THREE.Mesh[] }[] = [];
  for (const [key, meshes] of batches) {
    const painted = key.startsWith('paint:') && meshes.length > 1;
    const parts = meshes.map((mesh) => {
      const plain = indexed(mesh.geometry);
      if (painted) paintwork.apply(plain, mesh.material as THREE.MeshStandardMaterial);
      return plain.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toRoot, mesh.matrixWorld));
    });
    const merged = mergeGeometries(parts);
    if (!merged) continue;
    const first = meshes[0]!;
    const mesh = new THREE.Mesh(merged, painted ? paintwork.material : first.material);
    // Dónde ha quedado cada pieza, para poder quitarla después.
    if (first.userData.part !== undefined) {
      let start = 0;
      mesh.userData.runs = parts.map((part, i): PartRun => {
        const count = part.index!.count;
        start += count;
        return { part: meshes[i]!.userData.part as number, start: start - count, count };
      });
    }
    mesh.castShadow = first.castShadow;
    mesh.receiveShadow = first.receiveShadow;
    result.push({ mesh, from: meshes });
  }
  return result;
}

/** Copia con índice y solo con lo que usa el sombreado. */
function indexed(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const copy = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv', 'color', 'room']) {
    const attribute = source.getAttribute(name);
    if (attribute) copy.setAttribute(name, attribute.clone());
  }
  copy.setIndex(source.index ? source.index.clone() : Array.from({ length: source.getAttribute('position').count }, (_, i) => i));
  return copy;
}
