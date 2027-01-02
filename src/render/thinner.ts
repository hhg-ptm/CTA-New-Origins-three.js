import * as THREE from 'three';
import type { Paintwork } from './paintwork';

interface Heap {
  material: THREE.Material;
  position: number[];
  normal: number[];
  uv: number[];
  /** De cada vértice, según el material: color, capa de pintura o habitación de la ventana. */
  color: number[] | null;
  coat: number[] | null;
  room: number[] | null;
  index: number[];
}

/** `from` en enteros; con `whole`, de 0 a 1 pasa a ocupar toda la escala. A mano: `from` con una función tardaba cinco veces más. */
function rounded<T extends Uint8Array<ArrayBuffer> | Uint16Array<ArrayBuffer>>(into: T, from: readonly number[], whole: number): T {
  for (let i = 0; i < from.length; i += 1) into[i] = Math.round(whole ? Math.min(1, Math.max(0, from[i]!)) * whole : from[i]!);
  return into;
}

/**
 * Junta mallas en una por material, en metros del mundo y sin los triángulos que de lejos no llenan un píxel: los
 * más cortos que `least` metros y los más finos que `thin`. De una pasada y sin copias, que un trozo de ciudad
 * son decenas de miles de vértices.
 */
export class Thinner {
  private readonly heaps = new Map<string, Heap>();
  private moved = new Int32Array(0);

  constructor(private readonly paintwork: Paintwork, private readonly least: number, private readonly thin: number) {}

  /** Añade todo lo que se ve de `root`. */
  add(root: THREE.Object3D): void {
    if (!root.visible) return;
    if (root instanceof THREE.Mesh && !(root instanceof THREE.InstancedMesh) && !Array.isArray(root.material)) this.take(root);
    for (const child of root.children) this.add(child);
  }

  private take(mesh: THREE.Mesh): void {
    const source = mesh.geometry;
    const from = mesh.material as THREE.MeshStandardMaterial;
    const { position, normal, uv, color, coat, room } = source.attributes;
    if (!position || !normal || !uv) return;
    // Lo que aún va con su propio material pintado pasa al común.
    const paint = this.paintwork.covers(from) ? this.paintwork.coatOf(from) : null;
    const material = paint ? this.paintwork.material : from;
    const key = `${material.uuid}:${!!(paint ?? color)}:${!!(paint ?? coat)}:${!!room}`;
    let heap = this.heaps.get(key);
    if (!heap) this.heaps.set(key, heap = { material, position: [], normal: [], uv: [], color: paint || color ? [] : null, coat: paint || coat ? [] : null, room: room ? [] : null, index: [] });
    const { least, thin } = this;
    const m = mesh.matrixWorld.elements;
    const at = position.array;
    const corners = source.index?.array;
    const count = corners?.length ?? position.count;
    if (this.moved.length < position.count) this.moved = new Int32Array(position.count);
    const { moved } = this;
    moved.fill(-1, 0, position.count);
    for (let i = 0; i < count; i += 3) {
      const [a, b, c] = corners ? [corners[i]! * 3, corners[i + 1]! * 3, corners[i + 2]! * 3] : [i * 3, i * 3 + 3, i * 3 + 6];
      const ux = at[b]! - at[a]!;
      const uy = at[b + 1]! - at[a + 1]!;
      const uz = at[b + 2]! - at[a + 2]!;
      const vx = at[c]! - at[a]!;
      const vy = at[c + 1]! - at[a + 1]!;
      const vz = at[c + 2]! - at[a + 2]!;
      const long = Math.sqrt(Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz, (vx - ux) ** 2 + (vy - uy) ** 2 + (vz - uz) ** 2));
      if (long < least) continue;
      const [sx, sy, sz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      if (sx * sx + sy * sy + sz * sz < (thin * long) ** 2) continue;
      for (const p of [a, b, c]) {
        const v = p / 3;
        if (moved[v]! < 0) {
          moved[v] = heap.position.length / 3;
          const [x, y, z] = [at[p]!, at[p + 1]!, at[p + 2]!];
          heap.position.push(m[0]! * x + m[4]! * y + m[8]! * z + m[12]!, m[1]! * x + m[5]! * y + m[9]! * z + m[13]!, m[2]! * x + m[6]! * y + m[10]! * z + m[14]!);
          const [nx, ny, nz] = [normal.getX(v), normal.getY(v), normal.getZ(v)];
          heap.normal.push((m[0]! * nx + m[4]! * ny + m[8]! * nz) * 127, (m[1]! * nx + m[5]! * ny + m[9]! * nz) * 127, (m[2]! * nx + m[6]! * ny + m[10]! * nz) * 127, 0);
          heap.uv.push(uv.getX(v), uv.getY(v));
          if (paint) {
            heap.color!.push(from.color.r, from.color.g, from.color.b);
            heap.coat!.push(paint[0], paint[1], paint[2], paint[3]);
          } else {
            if (color) heap.color!.push(color.getX(v), color.getY(v), color.getZ(v));
            if (coat) for (let k = 0; k < 4; k += 1) heap.coat!.push(coat.getComponent(v, k) * 255);
          }
          if (room) for (let k = 0; k < 4; k += 1) heap.room!.push(room.getComponent(v, k));
        }
        heap.index.push(moved[v]!);
      }
    }
  }

  /** Las mallas juntas, siempre con los datos igual de anchos: caben en un lote. */
  *pieces(): Generator<{ geometry: THREE.BufferGeometry; material: THREE.Material }, void, void> {
    for (const { material, position, normal, uv, color, coat, room, index } of this.heaps.values()) {
      if (index.length === 0) continue;
      const geometry = new THREE.BufferGeometry().setIndex(new THREE.BufferAttribute(new Uint32Array(index), 1));
      geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(position), 3));
      geometry.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(normal), 4, true));
      geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
      if (color) geometry.setAttribute('color', new THREE.BufferAttribute(rounded(new Uint16Array(color.length), color, 65535), 3, true));
      if (coat) geometry.setAttribute('coat', new THREE.BufferAttribute(rounded(new Uint8Array(coat.length), coat, 0), 4, true));
      if (room) geometry.setAttribute('room', new THREE.BufferAttribute(new Float32Array(room), 4));
      yield { geometry, material };
    }
  }
}
