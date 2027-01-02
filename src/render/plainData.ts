import * as THREE from 'three';

/** Entre cuánto se divide cada entero comprimido para volver a su valor, como hace Three.js. */
function fullScale(array: ArrayLike<number>): number {
  if (array instanceof Uint8Array || array instanceof Uint8ClampedArray) return 255;
  if (array instanceof Uint16Array) return 65535;
  if (array instanceof Uint32Array) return 4294967295;
  if (array instanceof Int8Array) return 127;
  if (array instanceof Int16Array) return 32767;
  if (array instanceof Int32Array) return 2147483647;
  return 1;
}

/**
 * Los datos de cada vértice seguidos y en decimales, con `size` números por vértice. Da lo mismo que `getComponent` uno a
 * uno, que en una persona entera eran cientos de miles de llamadas y un tirón cada vez que llegaba un agente.
 */
export function floatsOf(from: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined, size: number, count: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(count * size);
  if (!from) return out;
  const plain = from instanceof THREE.BufferAttribute;
  const data = (plain ? from.array : from.data.array) as ArrayLike<number>;
  const stride = plain ? from.itemSize : from.data.stride;
  const offset = plain ? 0 : from.offset;
  const whole = from.normalized ? fullScale(data) : 1;
  const wide = Math.min(size, from.itemSize);
  for (let i = 0; i < count; i += 1) {
    const at = i * stride + offset;
    for (let k = 0; k < wide; k += 1) out[i * size + k] = whole === 1 ? data[at + k]! : Math.max(data[at + k]! / whole, -1);
  }
  return out;
}
