import * as THREE from 'three';
import type { Materials } from '../render/materials';
import type { AbRect } from './building';
import { box, cushion, lathe } from './kit';

/** Piezas propias de una vivienda. Todas dan la espalda a −X, como el resto del mobiliario. */

/** Frentes de cocina: tablero, cuarterón y azulejo. */
export const KITCHENS = [
  { front: 0x8fa08a, panel: 0x7d8f79, tile: 0x7fa3a8 },
  { front: 0xe6e1d3, panel: 0xd6cfbd, tile: 0xb5654a },
  { front: 0x9a6a3f, panel: 0x85582f, tile: 0xc9a85a },
  { front: 0x55708a, panel: 0x486179, tile: 0xd8d2c0 },
  { front: 0x8c3f3a, panel: 0x7a342f, tile: 0x9aa39c },
] as const;

/** Solado de baldosa del baño, en damero. */
export function bathFloor(parent: THREE.Object3D, mats: Materials, room: AbRect, y: number, tone: number): void {
  const [across, along] = [Math.round((room.x1 - room.x0) / 0.44), Math.round((room.z1 - room.z0) / 0.44)];
  const [w, d] = [(room.x1 - room.x0) / across, (room.z1 - room.z0) / along];
  const tile = new THREE.PlaneGeometry(w - 0.008, d - 0.008).rotateX(-Math.PI / 2);
  for (let i = 0; i < across; i += 1) for (let j = 0; j < along; j += 1) {
    const mesh = new THREE.Mesh(tile, mats.solid((i + j) % 2 ? 0xe9e6dc : tone, 0.3));
    mesh.position.set(room.x0 + (i + 0.5) * w, y + 0.006, room.z0 + (j + 0.5) * d);
    mesh.receiveShadow = true;
    parent.add(mesh);
  }
}

/** Televisor sobre su mueble bajo. */
export function buildTelevision(g: THREE.Group, mats: Materials, woodColor: number): void {
  const wood = mats.timber(woodColor);
  const dark = mats.solid(0x141619, 0.3, 0.1);
  box(g, 0.38, 0.4, 1.2, 0, 0.27, 0, wood);
  for (const z of [-0.5, 0.5]) box(g, 0.3, 0.08, 0.05, 0, 0.04, z, wood);
  for (const z of [-0.3, 0.3]) box(g, 0.02, 0.3, 0.54, 0.195, 0.27, z, mats.timber(0x8d6540));
  box(g, 0.16, 0.02, 0.36, 0, 0.48, 0, dark);
  box(g, 0.03, 0.1, 0.06, -0.02, 0.53, 0, dark);
  box(g, 0.045, 0.58, 0.98, 0, 0.86, 0, dark);
  box(g, 0.006, 0.53, 0.93, 0.025, 0.865, 0, mats.solid(0x2a3742, 0.1, 0.2));
  // Figurita y decodificador.
  box(g, 0.14, 0.035, 0.2, 0.06, 0.49, 0.42, dark);
  lathe(g, mats.solid(0xc9a24c, 0.4, 0.3), [[0, 0], [0.035, 0], [0.02, 0.06], [0.034, 0.12], [0, 0.17]], 0.06, 0.47, -0.46);
}

export function buildBathtub(g: THREE.Group, mats: Materials, accent: number): void {
  const enamel = mats.solid(0xf3f1ea, 0.18);
  const metal = mats.solid(0xb9bdbf, 0.22, 0.85);
  // Vaso hueco: cuatro cantos y el fondo.
  box(g, 0.7, 0.12, 1.6, 0, 0.1, 0, enamel);
  for (const x of [-0.31, 0.31]) box(g, 0.08, 0.5, 1.6, x, 0.31, 0, enamel);
  for (const z of [-0.75, 0.75]) box(g, 0.7, 0.5, 0.1, 0, 0.31, z, enamel);
  // Grifo, barra de la ducha y cortina recogida.
  box(g, 0.05, 0.05, 0.12, 0, 0.66, -0.7, metal);
  box(g, 0.02, 1.3, 0.02, 0, 1.3, -0.78, metal);
  box(g, 0.14, 0.025, 0.16, 0, 1.94, -0.68, metal);
  box(g, 0.018, 0.018, 1.6, 0.33, 1.98, 0, metal);
  for (let i = 0; i < 5; i += 1) box(g, 0.03 + (i % 2) * 0.03, 1.52, 0.07, 0.33, 1.21, 0.76 - i * 0.075, mats.cloth(i % 2 ? 0xe8e4d8 : accent));
  // Alfombrilla.
  box(g, 0.02, 0.24, 0.42, 0.36, 0.45, -0.28, mats.cloth(accent));
}

export function buildToilet(g: THREE.Group, mats: Materials): void {
  const china = mats.solid(0xf5f3ec, 0.16);
  box(g, 0.18, 0.36, 0.38, -0.24, 0.6, 0, china);
  box(g, 0.2, 0.03, 0.4, -0.24, 0.795, 0, china);
  box(g, 0.05, 0.015, 0.05, -0.24, 0.815, 0, mats.solid(0xb9bdbf, 0.22, 0.85));
  lathe(g, china, [[0, 0], [0.13, 0], [0.11, 0.14], [0.2, 0.38], [0.2, 0.41], [0, 0.41]], 0.02, 0, 0);
  lathe(g, mats.solid(0xe4dfd2, 0.35), [[0, 0.41], [0.205, 0.41], [0.205, 0.44], [0, 0.445]], 0.02, 0, 0);
  lathe(g, mats.solid(0xffffff, 0.9), [[0, 0], [0.055, 0], [0.055, 0.1], [0, 0.1]], -0.24, 0.81, 0.12);
}

/** Espejo y repisa del lavabo: cuelgan del tabique y se quitan con él. */
export function buildMirror(g: THREE.Group, mats: Materials): void {
  box(g, 0.02, 0.76, 0.56, 0, 1.5, 0, mats.solid(0xa9c0c6, 0.06, 0.55));
  box(g, 0.1, 0.02, 0.5, 0.04, 1.08, 0, mats.solid(0xdfe6e6, 0.15));
  for (const [z, color] of [[-0.16, 0xd86f5a], [0.04, 0x6fa7b5], [0.17, 0xe5d9a4]] as const) box(g, 0.05, 0.12, 0.05, 0.04, 1.15, z, mats.solid(color, 0.4));
}

/** Lavabo con pie y toalla. */
export function buildWashbasin(g: THREE.Group, mats: Materials, accent: number): void {
  const china = mats.solid(0xf5f3ec, 0.16);
  const metal = mats.solid(0xb9bdbf, 0.22, 0.85);
  lathe(g, china, [[0, 0], [0.11, 0], [0.07, 0.35], [0.1, 0.72], [0, 0.72]], -0.04, 0, 0);
  box(g, 0.44, 0.13, 0.58, 0, 0.78, 0, china);
  box(g, 0.28, 0.01, 0.4, 0.03, 0.848, 0, mats.solid(0xcfd3d0, 0.2));
  box(g, 0.1, 0.03, 0.03, -0.12, 0.95, 0, metal);
  box(g, 0.03, 0.11, 0.03, -0.17, 0.9, 0, metal);
  box(g, 0.03, 0.42, 0.24, 0.2, 0.62, 0.0, mats.cloth(accent));
}

export function buildWasher(g: THREE.Group, mats: Materials, accent: number): void {
  box(g, 0.54, 0.84, 0.58, 0, 0.42, 0, mats.solid(0xeceae4, 0.3));
  box(g, 0.012, 0.12, 0.54, 0.272, 0.76, 0, mats.solid(0xcfd0cc, 0.35));
  const door = lathe(g, mats.solid(0xa7abad, 0.25, 0.7), [[0, 0], [0.2, 0], [0.2, 0.03], [0, 0.03]], 0.27, 0.4, 0);
  door.rotation.z = -Math.PI / 2;
  const glass = lathe(g, mats.solid(0x23303a, 0.1), [[0, 0], [0.145, 0], [0.12, 0.03], [0, 0.04]], 0.3, 0.4, 0);
  glass.rotation.z = -Math.PI / 2;
  // Cesto de la ropa encima.
  box(g, 0.34, 0.18, 0.44, 0, 0.94, 0, mats.solid(0xb48a55, 0.9));
  cushion(g, mats.cloth(accent), 0.3, 0.12, 0.4, 0, 1.03, 0);
}

/** Cuarto infantil: cama baja, con el dibujo de la colcha. */
export function buildChildBed(g: THREE.Group, mats: Materials, woodColor: number, blanket: number): void {
  const wood = mats.timber(woodColor);
  box(g, 0.88, 0.26, 1.74, 0, 0.2, 0, wood);
  box(g, 0.92, 0.5, 0.06, 0, 0.42, -0.88, wood);
  cushion(g, mats.cloth(0xf0eadc), 0.82, 0.18, 1.66, 0, 0.4, 0);
  cushion(g, mats.cloth(blanket), 0.88, 0.14, 1.14, 0, 0.45, 0.26);
  for (const [i, z] of [-0.1, 0.24, 0.58].entries()) box(g, 0.2, 0.012, 0.2, i % 2 ? -0.18 : 0.18, 0.525, z, mats.cloth(0xf1d27a)).rotation.y = Math.PI / 4;
  cushion(g, mats.cloth(0xffffff), 0.5, 0.14, 0.3, 0, 0.54, -0.62);
}

/** Estantería baja con juguetes. */
export function buildToys(g: THREE.Group, mats: Materials): void {
  const wood = mats.timber(0xb98d5a);
  box(g, 0.02, 0.76, 1, -0.15, 0.38, 0, wood);
  for (const y of [0.02, 0.38, 0.74]) box(g, 0.32, 0.025, 1, 0, y, 0, wood);
  for (const z of [-0.5, 0, 0.5]) box(g, 0.32, 0.76, 0.025, 0, 0.38, z, wood);
  const tones = [0xd25b4a, 0x4a86b8, 0xe0b23f, 0x5e9b5a, 0x9a6bb0];
  for (let i = 0; i < 8; i += 1) {
    const s = 0.1 + ((i * 7) % 4) * 0.03;
    box(g, s, s, s, 0.02, (i < 4 ? 0.035 : 0.395) + s / 2, -0.4 + (i % 4) * 0.25, mats.solid(tones[i % 5]!, 0.5)).rotation.y = i;
  }
  // Peluche y pelota arriba.
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 9), mats.solid(0xd25b4a, 0.45));
  ball.position.set(0, 0.865, 0.3);
  const plush = mats.cloth(0xa9784a);
  const [body, head] = [new THREE.Mesh(new THREE.SphereGeometry(0.1, 9, 7), plush), new THREE.Mesh(new THREE.SphereGeometry(0.075, 9, 7), plush)];
  body.position.set(0, 0.85, -0.22);
  head.position.set(0.01, 1, -0.22);
  g.add(ball, body, head);
}
