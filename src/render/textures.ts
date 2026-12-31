import * as THREE from 'three';
import { LEAF_PX, paintLeaf, paintSurfaces, type LeafKind, type PaintedKind, type Pixels } from './paint';

export type { LeafKind, PaintedKind } from './paint';

export interface PaintedSurface {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  tile: number;
}

/** Los píxeles de todas las texturas, tal como los manda `paintWorker.ts`. */
export interface Painted {
  surfaces: Record<PaintedKind, Pixels>;
  leaves: Record<LeafKind, Uint8Array<ArrayBuffer>>;
  /** El ruido de las nubes. */
  puffs: Uint8Array<ArrayBuffer>;
}

export function dataTexture(data: Uint8Array, size: number, srgb: boolean, repeat = true): THREE.DataTexture {
  const texture = new THREE.DataTexture(data as Uint8Array<ArrayBuffer>, size, size);
  texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.wrapS = texture.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

/** Las texturas de los materiales; las pinta aquí mismo si no vienen hechas. */
export function createSurfaces(painted?: Painted): Record<PaintedKind, PaintedSurface> {
  return Object.fromEntries(Object.entries(painted?.surfaces ?? paintSurfaces()).map(([kind, { color, normal, size, tile }]) =>
    [kind, { map: dataTexture(color, size, true), normalMap: dataTexture(normal, size, false), tile }])) as unknown as Record<PaintedKind, PaintedSurface>;
}

/** Ramillete de hojas con transparencia para copas, matas y macetas. */
export function leafTexture(kind: LeafKind, painted?: Painted): THREE.Texture {
  const texture = dataTexture(painted?.leaves[kind] ?? paintLeaf(kind), LEAF_PX, true, false);
  texture.anisotropy = 4;
  return texture;
}
