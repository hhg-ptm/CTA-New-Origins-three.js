import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { pack, unpack } from './pack';
import { packGlb, unpackGlb } from './packGlb';

const size = (bytes: Uint8Array): number => bytes.length;
const again = (value: unknown): unknown => unpack(pack(value, size));

describe('datos por columnas', () => {
  it('devuelve lo mismo que recibió', () => {
    const value = {
      name: 'Cáceres', nothing: null, yes: true, empty: [], hollow: {},
      list: [{ x: 1.25, z: -30.5, kind: 'a' }, { x: 1.5, z: -29, kind: 'b', extra: [1, 2, 3] }, { z: 0, x: -4120.07, kind: 'a', extra: [] }],
      tuples: [[1, 2.05], [3, -4.1]], mixed: [1, 'dos', null, [3]], long: Array.from({ length: 400 }, (_, i) => i * i - 5000), odd: [1 / 3, Math.PI],
      nested: [[[1, 2], [3, 4, 5]], [], [[6]]],
    };
    expect(again(value)).toEqual(value);
  });

  it('conserva el orden de las claves', () => {
    expect(Object.keys(again({ b: 1, a: 2, c: 3 }) as object)).toEqual(['b', 'a', 'c']);
  });
});

/** Un `.glb` con una esfera, escrito a mano. */
function sphereGlb(): { glb: Uint8Array; geometry: THREE.BufferGeometry } {
  const geometry = new THREE.SphereGeometry(0.8, 9, 7);
  const count = geometry.attributes.position!.count;
  const color = Uint16Array.from({ length: count * 4 }, (_, i) => (i * 977) % 65536);
  const parts = [geometry.attributes.position!.array, geometry.attributes.normal!.array, color, Uint16Array.from(geometry.index!.array)] as (Float32Array | Uint16Array)[];
  let at = 0;
  const views = parts.map((p) => { const view = { buffer: 0, byteOffset: at, byteLength: p.byteLength }; at += (p.byteLength + 3) & ~3; return view; });
  const json = JSON.stringify({
    asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: 'Bola' }], buffers: [{ byteLength: at }], bufferViews: views,
    accessors: [[5126, count, 'VEC3'], [5126, count, 'VEC3'], [5123, count, 'VEC4'], [5123, parts[3]!.length, 'SCALAR']].map(([componentType, n, type], i) => ({ bufferView: i, componentType, count: n, type, ...(i === 2 ? { normalized: true } : {}), ...(i === 0 ? { min: [-0.8, -0.8, -0.8], max: [0.8, 0.8, 0.8] } : {}) })),
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 }, indices: 3 }] }],
  });
  const text = new TextEncoder().encode(json.padEnd((json.length + 3) & ~3));
  const glb = new Uint8Array(28 + text.length + at);
  const head = new DataView(glb.buffer);
  [0x46546c67, 2, glb.length, text.length, 0x4e4f534a].forEach((v, i) => head.setUint32(i * 4, v, true));
  glb.set(text, 20);
  head.setUint32(20 + text.length, at, true);
  head.setUint32(24 + text.length, 0x004e4942, true);
  parts.forEach((p, i) => glb.set(new Uint8Array(p.buffer, p.byteOffset, p.byteLength), 28 + text.length + views[i]!.byteOffset));
  return { glb, geometry };
}

describe('modelos aligerados', () => {
  it('rehace los mismos triángulos, con menos de una décima de milímetro de error', async () => {
    const { glb, geometry } = sphereGlb();
    const { scene } = await new GLTFLoader().parseAsync(unpackGlb(packGlb(glb, size)), '');
    const mesh = scene.getObjectByName('Bola') as THREE.Mesh;
    const [was, is] = [geometry, mesh.geometry];
    expect(is.index!.count).toBe(was.index!.count);
    const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];
    for (let i = 0; i < is.index!.count; i += 1) {
      for (const [name, most] of [['position', 0.0002], ['normal', 0.003]] as const) {
        a.fromBufferAttribute(was.attributes[name]!, was.index!.getX(i));
        b.fromBufferAttribute(is.attributes[name]!, is.index!.getX(i));
        expect(a.distanceTo(b)).toBeLessThan(most);
      }
    }
  });
});
