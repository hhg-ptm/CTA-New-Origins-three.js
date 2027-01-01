import * as THREE from 'three';
import type { Paintwork } from './paintwork';

/**
 * Funde las mallas estáticas de `root` que comparten material y sombras, para
 * gastar una llamada de dibujo por material en vez de una por pieza. Lo pintado
 * va todo junto en el material común de `paintwork`.
 * `keep` son los subárboles que deben seguir sueltos (paños que se ocultan).
 */
export function mergeStatic(root: THREE.Object3D, paintwork: Paintwork, keep: ReadonlySet<THREE.Object3D> = new Set()): void {
  for (const _ of mergeStaticSteps(root, paintwork, keep));
}

/** Lo mismo cediendo el paso, para lo que se monta con el juego en marcha. */
export function* mergeStaticSteps(root: THREE.Object3D, paintwork: Paintwork, keep: ReadonlySet<THREE.Object3D> = new Set()): Generator<void, void, void> {
  for (const { mesh, from } of yield* mergeSteps(root, paintwork, keep, false)) {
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

/** Vértices que se funden sin ceder el paso: menos de un milisegundo. */
const BREATH = 6000;

/** De golpe. */
function merge(root: THREE.Object3D, paintwork: Paintwork, keep: ReadonlySet<THREE.Object3D>, solo = false): Fused[] {
  const work = mergeSteps(root, paintwork, keep, solo);
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
  }
}

interface Fused { mesh: THREE.Mesh; from: THREE.Mesh[] }

function* mergeSteps(root: THREE.Object3D, paintwork: Paintwork, keep: ReadonlySet<THREE.Object3D>, solo: boolean): Generator<void, Fused[], void> {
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

  const result: Fused[] = [];
  for (const [key, meshes] of batches) {
    const painted = key.startsWith('paint:') && (solo || meshes.length > 1);
    const merged = yield* fuse(meshes, toRoot, painted ? paintwork : null);
    if (!merged) continue;
    const first = meshes[0]!;
    const mesh = new THREE.Mesh(merged, painted ? paintwork.material : first.material);
    // Dónde ha quedado cada pieza, para poder quitarla después.
    if (first.userData.part !== undefined) {
      let start = 0;
      mesh.userData.runs = meshes.map((piece): PartRun => {
        const count = piece.geometry.index?.count ?? piece.geometry.getAttribute('position').count;
        start += count;
        return { part: piece.userData.part as number, start: start - count, count };
      });
    }
    mesh.castShadow = first.castShadow;
    mesh.receiveShadow = first.receiveShadow;
    result.push({ mesh, from: meshes });
  }
  return result;
}

/** Lo que usa el sombreado, tal como se copia de una pieza a otra. */
const COPIED = ['uv', 'color', 'room'] as const;
type Source = THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
/** Lo que venga en enteros se guarda de tres en tres. */
const widthOf = (from: Source): number => (from.array instanceof Float32Array ? from.itemSize : 3);

/**
 * Funde unas mallas en una, con normales y colores en enteros: ocupan la mitad y no se nota. Escribe cada dato
 * directamente en su sitio, sin copias de cada pieza. Null si no llevan todas los mismos datos.
 */
function* fuse(meshes: readonly THREE.Mesh[], toRoot: THREE.Matrix4, paintwork: Paintwork | null): Generator<void, THREE.BufferGeometry | null, void> {
  const lead = meshes[0]!.geometry;
  const extra = COPIED.filter((name) => lead.hasAttribute(name) && !(paintwork && name === 'color'));
  const widths = extra.map((name) => widthOf(lead.getAttribute(name)));
  let [vertices, corners] = [0, 0];
  for (const { geometry } of meshes) {
    if (geometry.hasAttribute('normal') !== lead.hasAttribute('normal')) return null;
    for (const name of COPIED) if (!(paintwork && name === 'color') && geometry.hasAttribute(name) !== extra.includes(name)) return null;
    if (extra.some((name, k) => widthOf(geometry.getAttribute(name)) !== widths[k])) return null;
    vertices += geometry.getAttribute('position').count;
    corners += geometry.index?.count ?? geometry.getAttribute('position').count;
  }
  const position = new Float32Array(vertices * 3);
  const normal = lead.hasAttribute('normal') ? new Int8Array(vertices * 4) : null;
  const copies = extra.map((_, k) => new Float32Array(vertices * widths[k]!));
  const tints = paintwork ? new Float32Array(vertices * 3) : null;
  const coats = paintwork ? new Uint8Array(vertices * 4) : null;
  const index = vertices > 65535 ? new Uint32Array(corners) : new Uint16Array(corners);
  const [matrix, turn, tint] = [new THREE.Matrix4(), new THREE.Matrix3(), [0, 0, 0]];
  let [at, corner, top, fresh] = [0, 0, 0, 0];
  for (const { geometry, matrixWorld, material } of meshes) {
    const from = geometry.getAttribute('position');
    const { count } = from;
    const m = matrix.multiplyMatrices(toRoot, matrixWorld).elements;
    const plain = from.array instanceof Float32Array && !('data' in from) ? from.array : null;
    for (let i = 0; i < count; i += 1) {
      const x = plain ? plain[i * 3]! : Math.fround(from.getX(i));
      const y = plain ? plain[i * 3 + 1]! : Math.fround(from.getY(i));
      const z = plain ? plain[i * 3 + 2]! : Math.fround(from.getZ(i));
      const w = 1 / (m[3]! * x + m[7]! * y + m[11]! * z + m[15]!);
      const o = (at + i) * 3;
      position[o] = (m[0]! * x + m[4]! * y + m[8]! * z + m[12]!) * w;
      position[o + 1] = (m[1]! * x + m[5]! * y + m[9]! * z + m[13]!) * w;
      position[o + 2] = (m[2]! * x + m[6]! * y + m[10]! * z + m[14]!) * w;
    }
    if (normal) {
      const facing = geometry.getAttribute('normal');
      const e = turn.getNormalMatrix(matrix).elements;
      const raw = facing.array instanceof Float32Array && !('data' in facing) ? facing.array : null;
      for (let i = 0; i < count; i += 1) {
        const x = raw ? raw[i * 3]! : Math.fround(facing.getX(i));
        const y = raw ? raw[i * 3 + 1]! : Math.fround(facing.getY(i));
        const z = raw ? raw[i * 3 + 2]! : Math.fround(facing.getZ(i));
        const nx = e[0]! * x + e[3]! * y + e[6]! * z;
        const ny = e[1]! * x + e[4]! * y + e[7]! * z;
        const nz = e[2]! * x + e[5]! * y + e[8]! * z;
        const scale = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
        const o = (at + i) * 4;
        normal[o] = Math.round(Math.fround(nx * scale) * 127);
        normal[o + 1] = Math.round(Math.fround(ny * scale) * 127);
        normal[o + 2] = Math.round(Math.fround(nz * scale) * 127);
      }
    }
    extra.forEach((name, k) => {
      const source = geometry.getAttribute(name);
      const wide = widths[k]!;
      if (source.array instanceof Float32Array && !('data' in source)) copies[k]!.set(source.array, at * wide);
      else for (let i = 0; i < count; i += 1) for (let c = 0; c < wide; c += 1) copies[k]![(at + i) * wide + c] = source.getComponent(i, c);
    });
    if (paintwork) {
      const row = paintwork.coatOf(material as THREE.MeshStandardMaterial);
      (material as THREE.MeshStandardMaterial).color.toArray(tint);
      for (let i = at; i < at + count; i += 1) {
        for (let c = 0; c < 3; c += 1) tints![i * 3 + c] = tint[c]!;
        for (let c = 0; c < 4; c += 1) coats![i * 4 + c] = row[c]!;
      }
    }
    const list = geometry.index?.array;
    const long = list?.length ?? count;
    for (let i = 0; i < long; i += 1) {
      const to = (list ? list[i]! : i) + at;
      index[corner + i] = to;
      if (to > top) top = to;
    }
    at += count;
    corner += long;
    fresh += count;
    if (fresh > BREATH) {
      fresh = 0;
      yield;
    }
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(position, 3));
  if (normal) merged.setAttribute('normal', new THREE.BufferAttribute(normal, 4, true));
  extra.forEach((name, k) => merged.setAttribute(name, name === 'color' ? tinted(copies[k]!, widths[k]!) : new THREE.BufferAttribute(copies[k]!, widths[k]!)));
  if (paintwork) {
    merged.setAttribute('color', tinted(tints!, 3));
    merged.setAttribute('coat', new THREE.BufferAttribute(coats!, 4, true));
  }
  merged.setIndex(new THREE.BufferAttribute(index instanceof Uint32Array && top < 65535 ? Uint16Array.from(index) : index, 1));
  return merged;
}

/** Colores en enteros, si caben. */
function tinted(from: Float32Array, wide: number): THREE.BufferAttribute {
  if (wide !== 3) return new THREE.BufferAttribute(from, wide);
  const to = new Uint16Array(from.length);
  for (let i = 0; i < from.length; i += 1) {
    const v = from[i]!;
    if (!(v >= 0 && v <= 1)) return new THREE.BufferAttribute(from, 3);
    to[i] = Math.round(v * 65535);
  }
  return new THREE.BufferAttribute(to, 3, true);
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
