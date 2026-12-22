import * as THREE from 'three';
import { rectPolygon, rotate } from '../core/geom';
import type { Materials } from '../render/materials';
import type { Solid } from './structures';
import type { DealerDef, GarageDef } from './zone';

/** Radio alrededor de la plaza del taller en el que atienden al coche. */
export const BAY_REACH = 2.6;

function box(parent: THREE.Object3D, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = h > 0.02;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function round(parent: THREE.Object3D, geometry: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Medio ancho entre las columnas del elevador. */
const POST_X = 1.75;

/** Plaza de trabajo del taller: marcas en el suelo, elevador, neumáticos y herramienta. En el eje Z local va el coche. */
export function addGarage(parent: THREE.Object3D, mats: Materials, { bay }: GarageDef, y: number): void {
  const group = new THREE.Group();
  group.position.set(bay.x, y, bay.z);
  group.rotation.y = bay.heading;
  parent.add(group);
  const yellow = mats.solid(0xe0ae24, 0.8);
  const orange = mats.solid(0xc4521f, 0.5, 0.3);
  const steel = mats.solid(0x8d9296, 0.4, 0.7);
  const rubber = mats.solid(0x1b1c1e, 0.9);
  for (const s of [-1, 1]) {
    box(group, yellow, 0.1, 0.012, 4.7, s * 1.25, 0.008, 0);
    box(group, orange, 0.24, 2.5, 0.3, s * POST_X, 1.25, 0.9);
    box(group, steel, 0.5, 0.04, 0.6, s * POST_X, 0.02, 0.9);
    // Brazos recogidos junto a la columna.
    box(group, steel, 0.08, 0.07, 0.95, s * (POST_X - 0.18), 0.16, 0.5);
  }
  for (const z of [-2.35, 2.35]) box(group, yellow, 2.6, 0.012, 0.1, 0, 0.008, z);
  box(group, orange, POST_X * 2 + 0.24, 0.12, 0.2, 0, 2.52, 0.9);
  // Pilas de neumáticos y bidón, a un lado.
  const tyre = new THREE.TorusGeometry(0.24, 0.1, 10, 22).rotateX(Math.PI / 2);
  for (const [x, z, n] of [[-3.1, 1.9, 4], [-3.75, 1.7, 3]] as const) for (let i = 0; i < n; i += 1) round(group, tyre, rubber, x + (i % 2) * 0.03, 0.1 + i * 0.2, z);
  const drum = mats.solid(0x2f5f7a, 0.5, 0.4);
  round(group, new THREE.CylinderGeometry(0.29, 0.29, 0.86, 20), drum, -3.2, 0.43, 1.1);
  for (const h of [0.28, 0.58]) round(group, new THREE.TorusGeometry(0.29, 0.015, 6, 20).rotateX(Math.PI / 2), drum, -3.2, h, 1.1);
  // Carro de herramientas.
  const red = mats.solid(0xa3261f, 0.35, 0.3);
  box(group, red, 0.5, 0.78, 0.75, -2.65, 0.52, 0.1);
  for (let i = 0; i < 5; i += 1) box(group, steel, 0.02, 0.02, 0.6, -2.39, 0.24 + i * 0.14, 0.1);
  box(group, rubber, 0.52, 0.03, 0.78, -2.65, 0.93, 0.1);
  for (const [x, z] of [[-2.7, 0.3], [-2.55, 0.05], [-2.75, -0.15]] as const) box(group, steel, 0.24, 0.025, 0.035, x, 0.96, z).rotation.y = x * 3;
}

export function garageSolids({ bay }: GarageDef, y: number): Solid[] {
  const at = (x: number, z: number, w: number, d: number, h: number): Solid => {
    const p = rotate(x, z, bay.heading);
    return { poly: rectPolygon(bay.x + p.x, bay.z + p.z, w, d, bay.heading), top: y + h };
  };
  return [at(-POST_X, 0.9, 0.26, 0.32, 2.5), at(POST_X, 0.9, 0.26, 0.32, 2.5), at(-3.4, 1.65, 1.3, 1.3, 0.8), at(-2.65, 0.1, 0.5, 0.75, 0.95)];
}

const FLAGS = [0xb5402f, 0xe9e0cb, 0xd8a53a, 0x3f6b4e, 0x2f5a7a] as const;

/** Campa de venta: banderines, tarimas de los coches y la mesa del vendedor. */
export function addDealer(parent: THREE.Object3D, mats: Materials, def: DealerDef, y: number): void {
  const pale = mats.solid(0xd9d4c6, 0.7);
  const trim = mats.solid(0x9b3f2c, 0.6);
  for (const spot of def.spots) {
    const stand = new THREE.Group();
    stand.position.set(spot.x, y, spot.z);
    stand.rotation.y = spot.heading;
    parent.add(stand);
    box(stand, pale, 2.3, 0.012, 4.7, 0, 0.007, 0);
    for (const s of [-1, 1]) {
      box(stand, trim, 0.07, 0.016, 4.7, s * 1.12, 0.009, 0);
      box(stand, trim, 2.3, 0.016, 0.07, 0, 0.009, s * 2.32);
    }
    // Atril con el precio.
    const iron = mats.solid(0x2a2d2c, 0.5, 0.55);
    box(stand, iron, 0.04, 0.9, 0.04, 1.45, 0.45, 1.9);
    box(stand, pale, 0.34, 0.24, 0.03, 1.45, 0.98, 1.92).rotation.x = -0.5;
  }
  const pole = mats.solid(0xcfd2d2, 0.35, 0.7);
  for (const line of def.flags) {
    for (const end of [line.a, line.b]) round(parent, new THREE.CylinderGeometry(0.045, 0.06, 4.2, 10), pole, end.x, y + 2.1, end.z);
    const dx = line.b.x - line.a.x;
    const dz = line.b.z - line.a.z;
    const length = Math.hypot(dx, dz);
    const count = Math.floor(length / 0.55);
    for (let i = 0; i < count; i += 1) {
      const t = (i + 0.5) / count;
      const sag = Math.sin(t * Math.PI) * 0.55;
      const flag = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0, 0.36, 3, 1), mats.cloth(FLAGS[i % FLAGS.length]!));
      flag.scale.z = 0.12;
      flag.rotation.y = Math.atan2(-dz, dx);
      flag.position.set(line.a.x + dx * t, y + 3.92 - sag, line.a.z + dz * t);
      flag.castShadow = true;
      parent.add(flag);
      box(parent, pole, length / count + 0.02, 0.012, 0.012, line.a.x + dx * t, y + 4.1 - sag, line.a.z + dz * t).rotation.y = Math.atan2(-dz, dx);
    }
  }
  // Mesa y sombrilla.
  const { x, z } = def.desk;
  const wood = mats.timber(0x7d5a38);
  box(parent, wood, 1.3, 0.05, 0.6, x, y + 0.76, z);
  box(parent, mats.solid(0x33383c, 0.6), 1.2, 0.6, 0.04, x, y + 0.45, z + 0.2);
  for (const s of [-0.58, 0.58]) box(parent, wood, 0.06, 0.74, 0.5, x + s, y + 0.37, z);
  box(parent, mats.solid(0x25282b, 0.4), 0.34, 0.22, 0.02, x - 0.3, y + 0.9, z - 0.05).rotation.x = 0.2;
  box(parent, mats.solid(0xefe8d6, 0.8), 0.22, 0.015, 0.3, x + 0.25, y + 0.795, z);
  round(parent, new THREE.CylinderGeometry(0.025, 0.025, 2.4, 8), pole, x + 0.85, y + 1.2, z - 0.4);
  round(parent, new THREE.ConeGeometry(1.35, 0.42, 8), mats.cloth(0x9b3f2c), x + 0.85, y + 2.45, z - 0.4);
}

export function dealerSolids(def: DealerDef, y: number): Solid[] {
  return [
    ...def.spots.map((s) => ({ poly: rectPolygon(s.x, s.z, 1.85, 4.1, s.heading), top: y + 1.4 })),
    { poly: rectPolygon(def.desk.x, def.desk.z, 1.3, 0.6), top: y + 0.8 },
    ...def.flags.flatMap(({ a, b }) => [a, b]).map((p) => ({ poly: rectPolygon(p.x, p.z, 0.16, 0.16), top: y + 4.2 })),
  ];
}
