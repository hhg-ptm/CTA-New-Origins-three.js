import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { floatsOf } from './plainData';

const slow = (from: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): Float32Array =>
  Float32Array.from({ length: from.count * from.itemSize }, (_, i) => from.getComponent(Math.floor(i / from.itemSize), i % from.itemSize));

describe('datos de vértice seguidos', () => {
  it('lee lo mismo que Three.js, comprimido o no', () => {
    const kinds = [new Float32Array([1.5, -2, 0.25, 9, 8, 7]), new Int8Array([127, -128, 5, -5, 0, 64]), new Uint8Array([0, 255, 128, 3, 2, 1]), new Int16Array([32767, -32768, 5, 9, -77, 1]), new Uint16Array([65535, 0, 400, 1, 2, 3])];
    for (const array of kinds) for (const normalized of [false, true]) {
      const from = new THREE.BufferAttribute(array, 3, normalized);
      expect(floatsOf(from, 3, 2)).toEqual(slow(from));
    }
  });

  it('también de datos entrelazados, y a cero lo que falta', () => {
    const data = new THREE.InterleavedBuffer(new Int16Array([1, 2, 3, 0, 9, 9, 4, 5, 6, 0, 9, 9]), 6);
    const from = new THREE.InterleavedBufferAttribute(data, 3, 0, true);
    expect(floatsOf(from, 3, 2)).toEqual(slow(from));
    expect(floatsOf(undefined, 2, 3)).toEqual(new Float32Array(6));
  });
});
