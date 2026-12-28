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

/**
 * Lo que se ve de `root`, fundido y en metros del mundo, con todo lo pintado en el material común aunque sea una
 * sola pieza y los datos siempre igual de anchos: así cabe en un lote.
 */
export function paintedPieces(root: THREE.Object3D, paintwork: Paintwork): THREE.Mesh[] {
  return merge(root, paintwork, new Set(), true).map(({ mesh }) => {
    const { color } = mesh.geometry.attributes;
    if (color?.array instanceof Float32Array) mesh.geometry.setAttribute('color', new THREE.BufferAttribute(Uint16Array.from(color.array, (v) => Math.round(Math.min(1, Math.max(0, v)) * 65535)), 3, true));
    return mesh;
  });
}

/** Trozo del índice de una malla fundida que es de una misma pieza. */
export interface PartRun {
  part: number;
  start: number;
  count: number;
}

function merge(root: THREE.Object3D, paintwork: Paintwork, keep: ReadonlySet<THREE.Object3D>, solo = false): { mesh: THREE.Mesh; from: THREE.Mesh[] }[] {
  root.updateMatrixWorld(true);
  const toRoot = new THREE.Matrix4();
  if (!solo) toRoot.copy(root.matrixWorld).invert();
  const batches = new Map<string, THREE.Mesh[]>();
  const visit = (node: THREE.Object3D): void => {
    if (keep.has(node) || (solo && !node.visible)) return;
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
    const painted = key.startsWith('paint:') && (solo || meshes.length > 1);
    const parts = meshes.map((mesh) => {
      const plain = indexed(mesh.geometry);
      if (painted) paintwork.apply(plain, mesh.material as THREE.MeshStandardMaterial);
      return plain.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toRoot, mesh.matrixWorld));
    });
    const merged = mergeGeometries(parts);
    if (!merged) continue;
    const first = meshes[0]!;
    slim(merged);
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

/** Guarda normales y colores en enteros: ocupan la mitad y no se nota. */
function slim(geometry: THREE.BufferGeometry): void {
  const { normal, color } = geometry.attributes;
  if (normal) {
    const from = normal.array;
    const to = new Int8Array(normal.count * 4);
    for (let i = 0; i < normal.count; i += 1) for (let k = 0; k < 3; k += 1) to[i * 4 + k] = Math.round(from[i * 3 + k]! * 127);
    geometry.setAttribute('normal', new THREE.BufferAttribute(to, 4, true));
  }
  if (color && color.itemSize === 3 && color.array.every((v) => v >= 0 && v <= 1)) {
    geometry.setAttribute('color', new THREE.BufferAttribute(Uint16Array.from(color.array, (v) => Math.round(v * 65535)), 3, true));
  }
}

/** Un dato en enteros, otra vez con decimales y de tres en tres, para poder fundirlo con los demás. */
function widened(from: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): THREE.BufferAttribute {
  const to = new Float32Array(from.count * 3);
  for (let i = 0; i < from.count; i += 1) to.set([from.getX(i), from.getY(i), from.getZ(i)], i * 3);
  return new THREE.BufferAttribute(to, 3);
}

/** Copia con índice y solo con lo que usa el sombreado. */
function indexed(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const copy = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv', 'color', 'room']) {
    const attribute = source.getAttribute(name);
    if (attribute) copy.setAttribute(name, attribute.array instanceof Float32Array ? attribute.clone() : widened(attribute));
  }
  copy.setIndex(source.index ? source.index.clone() : Array.from({ length: source.getAttribute('position').count }, (_, i) => i));
  return copy;
}

/** Libera la geometría de lo que se quita del mundo. */
export function release(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh || o instanceof THREE.LineSegments)) return;
    // Las copas las comparten todos los árboles de la misma especie.
    if (!o.geometry.userData.shared) (o.geometry as THREE.BufferGeometry).dispose();
    if (o instanceof THREE.InstancedMesh) o.dispose();
  });
}
