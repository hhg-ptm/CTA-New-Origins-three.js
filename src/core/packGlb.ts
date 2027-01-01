/**
 * Aligera un `.glb` antes de publicarlo: guarda las medidas en enteros (dos décimas de milímetro, un
 * noveno de grado) y los vértices en el orden en que se usan, por columnas. `unpackGlb` rehace un
 * `.glb` normal, con sus números de siempre, para que el resto del juego no note nada.
 */
import { pack, unpack } from './pack';

interface Accessor { bufferView: number; byteOffset?: number; componentType: number; count: number; type: string }
interface Gltf {
  accessors: Accessor[];
  bufferViews: { byteOffset?: number; byteLength: number }[];
  meshes: { primitives: { indices?: number; attributes: Record<string, number> }[] }[];
}
interface Packed {
  gltf: string;
  length: number;
  /** Datos de vértices: qué accesor y sus componentes, ya en enteros. */
  vertices: { of: number; as: string; parts: number[][] }[];
  /** Triángulos: cuánto falta desde el vértice más alto visto hasta entonces. */
  triangles: { of: number; back: number[] }[];
  /** Lo demás, tal cual: desde qué byte y qué bytes. */
  raw: [from: number, bytes: number[]][];
}

const WIDTH: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
/** Pasos por unidad de cada dato. */
const STEPS: Record<string, number> = { POSITION: 5000, NORMAL: 511, TEXCOORD_0: 16384, WEIGHTS_0: 1023 };

type Numbers = Float32Array | Uint32Array | Uint16Array | Uint8Array;
function viewOf(gltf: Gltf, bin: Uint8Array, of: number): Numbers {
  const { bufferView, byteOffset = 0, componentType, count, type } = gltf.accessors[of]!;
  const from = bin.byteOffset + (gltf.bufferViews[bufferView]!.byteOffset ?? 0) + byteOffset;
  const n = count * WIDTH[type]!;
  if (componentType === 5126) return new Float32Array(bin.buffer, from, n);
  if (componentType === 5125) return new Uint32Array(bin.buffer, from, n);
  if (componentType === 5123) return new Uint16Array(bin.buffer, from, n);
  return new Uint8Array(bin.buffer, from, n);
}

/** El color pierde menos en lo oscuro si se guarda su raíz. */
const toInt = (as: string, v: number): number => (as === 'COLOR_0' ? Math.round(Math.sqrt(v / 65535) * 255) : Math.round(v * (STEPS[as] ?? 1)));
const fromInt = (as: string, q: number): number => (as === 'COLOR_0' ? Math.round((q / 255) ** 2 * 65535) : q / (STEPS[as] ?? 1));

export function packGlb(glb: Uint8Array, size: (bytes: Uint8Array) => number): Uint8Array {
  // En memoria propia: los datos quedan alineados.
  const file = glb.slice();
  const head = new DataView(file.buffer);
  const text = head.getUint32(12, true);
  const gltf = JSON.parse(new TextDecoder().decode(file.subarray(20, 20 + text))) as Gltf;
  const bin = file.slice(28 + text, 28 + text + head.getUint32(20 + text, true));
  const packed: Packed = { gltf: JSON.stringify(gltf), length: bin.length, vertices: [], triangles: [], raw: [] };
  const left = new Set(gltf.bufferViews.keys());

  const prims = gltf.meshes.flatMap((m) => m.primitives);
  /** Con qué triángulos se usa cada dato: si es con más de unos, sus vértices no se pueden cambiar de orden. */
  const users = new Map<number, Set<string>>();
  for (const p of prims) for (const a of Object.values(p.attributes)) users.set(a, (users.get(a) ?? new Set()).add(`${p.indices}/${p.attributes.POSITION}`));
  const done = new Set<number>();
  for (const p of prims) {
    const index = p.indices === undefined ? null : viewOf(gltf, bin, p.indices);
    const attributes = Object.entries(p.attributes);
    const count = gltf.accessors[p.attributes.POSITION!]!.count;
    let order = Array.from({ length: count }, (_, i) => i);
    if (index && !done.has(p.indices!) && attributes.every(([, a]) => users.get(a)!.size === 1 && !done.has(a)) && prims.every((o) => o.indices !== p.indices || o.attributes.POSITION === p.attributes.POSITION)) {
      const place = new Map<number, number>();
      for (const i of index) if (!place.has(i)) place.set(i, place.size);
      for (const i of order) if (!place.has(i)) place.set(i, place.size);
      order = [...place.keys()];
      index.set(Array.from(index, (i) => place.get(i)!));
    }
    for (const [as, a] of attributes) {
      if (done.has(a)) continue;
      done.add(a);
      const { type, componentType, bufferView } = gltf.accessors[a]!;
      if (as === 'COLOR_0' && componentType !== 5123) throw new Error('El color del modelo no viene en 16 bits.');
      const [view, wide] = [viewOf(gltf, bin, a), WIDTH[type]!];
      packed.vertices.push({ of: a, as, parts: Array.from({ length: wide }, (_, k) => order.map((i) => toInt(as, view[i * wide + k]!))) });
      left.delete(bufferView);
    }
    if (index && !done.has(p.indices!)) {
      done.add(p.indices!);
      let top = 0;
      packed.triangles.push({ of: p.indices!, back: Array.from(index, (i) => { const back = top - i; top = Math.max(top, i + 1); return back; }) });
      left.delete(gltf.accessors[p.indices!]!.bufferView);
    }
  }
  for (const v of left) {
    const { byteOffset = 0, byteLength } = gltf.bufferViews[v]!;
    packed.raw.push([byteOffset, [...bin.subarray(byteOffset, byteOffset + byteLength)]]);
  }
  return pack(packed, size);
}

export function unpackGlb(bytes: Uint8Array): ArrayBuffer {
  const { gltf: text, length, vertices, triangles, raw } = unpack(bytes) as Packed;
  const gltf = JSON.parse(text) as Gltf;
  const json = new TextEncoder().encode(text.padEnd(text.length + 3));
  const room = json.length & ~3;
  const out = new Uint8Array(28 + room + length);
  const head = new DataView(out.buffer);
  [0x46546c67, 2, out.length, room, 0x4e4f534a].forEach((v, i) => head.setUint32(i * 4, v, true));
  out.set(json.subarray(0, room), 20);
  head.setUint32(20 + room, length, true);
  head.setUint32(24 + room, 0x004e4942, true);
  const bin = out.subarray(28 + room);
  for (const { of, as, parts } of vertices) {
    const view = viewOf(gltf, bin, of);
    parts.forEach((part, k) => { for (let i = 0; i < part.length; i += 1) view[i * parts.length + k] = fromInt(as, part[i]!); });
  }
  for (const { of, back } of triangles) {
    const view = viewOf(gltf, bin, of);
    let top = 0;
    for (let i = 0; i < back.length; i += 1) { const v = top - back[i]!; view[i] = v; top = Math.max(top, v + 1); }
  }
  for (const [from, part] of raw) bin.set(part, from);
  return out.buffer;
}
