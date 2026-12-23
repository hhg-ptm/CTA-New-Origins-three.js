import * as THREE from 'three';
import { rectPolygon, rotate } from '../core/geom';
import type { Materials } from '../render/materials';
import type { Solid } from './structures';
import type { WorksDef } from './zone';

/** Media anchura y medio fondo del vallado. */
const HALF = { w: 1.75, d: 1.45 } as const;

const part = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
};

/** Obra en la acera: zanja con las losas levantadas, montón de arena, vallas y conos. */
export function addWorks(parent: THREE.Object3D, mats: Materials, at: WorksDef, y: number): void {
  const group = new THREE.Group();
  group.position.set(at.x, y, at.z);
  group.rotation.y = at.angle;
  parent.add(group);
  const yellow = mats.solid(0xe2b526, 0.55);
  const red = mats.solid(0xc23b2a, 0.6);
  const white = mats.solid(0xe9e6dc, 0.6);
  const slab = mats.surface('granite');
  part(group, new THREE.BoxGeometry(1.3, 0.02, 0.9), mats.solid(0x2c231b, 1), 0, 0.012, 0);
  part(group, new THREE.BoxGeometry(1.44, 0.05, 0.08), mats.solid(0x6b5641, 1), 0, 0.02, 0.48);
  part(group, new THREE.BoxGeometry(1.44, 0.05, 0.08), mats.solid(0x6b5641, 1), 0, 0.02, -0.48);
  // Losas apiladas y arena.
  for (let i = 0; i < 4; i += 1) part(group, new THREE.BoxGeometry(0.42, 0.06, 0.42), slab, -1.3, 0.04 + i * 0.065, -1).rotation.y = i * 0.12;
  const sand = part(group, new THREE.ConeGeometry(0.42, 0.34, 14), mats.solid(0xc2a26c, 1), 1.2, 0.16, -0.95);
  sand.scale.z = 0.8;
  const spade = part(group, new THREE.CylinderGeometry(0.014, 0.014, 1, 6), mats.solid(0x9a7443, 0.8), 1.25, 0.72, -0.92);
  spade.rotation.z = 0.22;
  const fence = (x: number, z: number, length: number, turn: number): void => {
    const f = new THREE.Group();
    f.position.set(x, 0, z);
    f.rotation.y = turn;
    group.add(f);
    for (const h of [0.98, 0.2]) part(f, new THREE.BoxGeometry(length, 0.035, 0.035), yellow, 0, h, 0);
    const bars = Math.round(length / 0.16);
    for (let i = 0; i <= bars; i += 1) part(f, new THREE.BoxGeometry(i % bars ? 0.014 : 0.035, 0.8, 0.014), yellow, -length / 2 + (i * length) / bars, 0.59, 0);
    for (const s of [-1, 1]) part(f, new THREE.BoxGeometry(0.04, 0.03, 0.42), yellow, s * (length / 2 - 0.15), 0.015, 0);
    part(f, new THREE.BoxGeometry(length * 0.5, 0.14, 0.02), red, 0, 0.86, 0.02);
    part(f, new THREE.BoxGeometry(length * 0.16, 0.142, 0.022), white, 0, 0.86, 0.02);
  };
  fence(0, -HALF.d, HALF.w * 2, 0);
  fence(-HALF.w, 0, HALF.d * 2, Math.PI / 2);
  fence(HALF.w, 0, HALF.d * 2, Math.PI / 2);
  for (const x of [-1.55, -0.95]) {
    part(group, new THREE.BoxGeometry(0.34, 0.03, 0.34), red, x, 0.015, HALF.d);
    part(group, new THREE.CylinderGeometry(0.025, 0.13, 0.62, 12), red, x, 0.33, HALF.d);
    part(group, new THREE.CylinderGeometry(0.062, 0.092, 0.17, 12), white, x, 0.36, HALF.d);
  }
}

/** Las vallas y los montones; por delante queda un paso para entrar. */
export function worksSolids(at: WorksDef, y: number): Solid[] {
  const place = (x: number, z: number, w: number, d: number, top: number): Solid => {
    const p = rotate(x, z, at.angle);
    return { poly: rectPolygon(at.x + p.x, at.z + p.z, w, d, at.angle), top: y + top };
  };
  return [
    place(0, -HALF.d, HALF.w * 2, 0.1, 1), place(-HALF.w, 0, 0.1, HALF.d * 2, 1), place(HALF.w, 0, 0.1, HALF.d * 2, 1),
    place(1.25, -0.95, 0.75, 0.7, 0.35), place(-1.3, -1, 0.45, 0.45, 0.3),
  ];
}
