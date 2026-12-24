import * as THREE from 'three';
import { rectPolygon, rotate } from '../core/geom';
import type { Materials } from '../render/materials';
import type { Solid } from './structures';
import { localBoard } from '../render/localSigns';
import { hipRoof } from './roof';
import type { Bay, DealerDef, GarageDef, HutDef } from './zone';

type Ground = (x: number, z: number) => number;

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

const UP = new THREE.Vector3(0, 1, 0);

/** Pone un grupo en su sitio, inclinado como el suelo que pisa. */
function lay(group: THREE.Group, { x, z, heading }: Bay, ground: Ground): void {
  const slope = new THREE.Vector3(ground(x - 1.5, z) - ground(x + 1.5, z), 3, ground(x, z - 1.5) - ground(x, z + 1.5)).normalize();
  group.position.set(x, ground(x, z), z);
  group.quaternion.setFromUnitVectors(UP, slope).multiply(new THREE.Quaternion().setFromAxisAngle(UP, heading));
}

/** Caseta con puerta, ventana y rótulo. */
function addHut(parent: THREE.Object3D, mats: Materials, name: string, def: HutDef, ground: Ground): void {
  const { x, z, heading, w, d, h } = def;
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => {
    const p = rotate((i! * w) / 2, (j! * d) / 2, heading);
    return ground(x + p.x, z + p.z);
  });
  const g = new THREE.Group();
  g.position.set(x, Math.max(...corners), z);
  g.rotation.y = heading;
  parent.add(g);
  const deep = Math.max(...corners) - Math.min(...corners) + 0.1;
  box(g, mats.surface('concrete'), w + 0.3, deep + 0.06, d + 0.3, 0, 0.03 - deep / 2, 0);
  const frame = mats.solid(def.walls === 'glass' ? 0x23272b : 0xe4e2da, 0.5, 0.2);
  const front = d / 2;
  if (def.walls === 'glass') {
    box(g, mats.surface('concrete'), w, 0.05, d, 0, 0.08, 0);
    for (const s of [-1, 1]) for (const k of [-1, 1]) box(g, frame, 0.1, h, 0.1, s * (w / 2 - 0.05), h / 2, k * (front - 0.05));
    box(g, mats.solid(0xe9e4d8, 0.9), w - 0.1, h, 0.08, 0, h / 2, -front + 0.05);
    for (let i = 1; i < 4; i += 1) box(g, frame, 0.05, h, 0.07, -w / 2 + (i * w) / 4, h / 2, front - 0.05);
    box(g, mats.pane, w - 0.1, h - 0.1, 0.02, 0, h / 2, front - 0.05).castShadow = false;
    for (const s of [-1, 1]) box(g, mats.pane, 0.02, h - 0.1, d - 0.1, s * (w / 2 - 0.05), h / 2, 0).castShadow = false;
    // Despacho a la vista: mesa, silla y un cuadro con un deportivo.
    box(g, mats.timber(0x4a3020), 1.5, 0.05, 0.7, 0.9, 0.78, -0.4);
    for (const s of [-1, 1]) box(g, frame, 0.05, 0.7, 0.6, 0.9 + s * 0.68, 0.43, -0.4);
    box(g, mats.solid(0x1c1e21, 0.6), 0.5, 0.08, 0.5, 0.9, 0.5, -1);
    box(g, mats.solid(0x1c1e21, 0.6), 0.5, 0.6, 0.08, 0.9, 0.84, -1.22);
    box(g, mats.solid(0xb98f3f, 0.4), 1.5, 0.8, 0.03, -1.2, 1.6, -front + 0.11);
    box(g, mats.solid(0x23303f, 0.6), 1.36, 0.66, 0.02, -1.2, 1.6, -front + 0.13);
    box(g, mats.solid(0xb0342a, 0.3), 0.8, 0.14, 0.02, -1.2, 1.5, -front + 0.145);
    box(g, mats.solid(0xb0342a, 0.3), 0.42, 0.12, 0.02, -1.25, 1.62, -front + 0.145);
  } else {
    box(g, def.walls === 'brick' ? mats.plasterTinted(0xa87560) : mats.solid(def.tint ?? 0x8d9296, 0.55, 0.2), w, h, d, 0, h / 2, 0);
    if (def.walls === 'metal') {
      // Chapa ondulada.
      const rib = mats.solid(new THREE.Color(def.tint ?? 0x8d9296).multiplyScalar(0.86).getHex(), 0.55, 0.2);
      for (let u = -w / 2 + 0.15; u < w / 2; u += 0.3) for (const k of [-1, 1]) box(g, rib, 0.12, h - 0.1, 0.03, u, h / 2, k * front);
      for (let v = -d / 2 + 0.15; v < d / 2; v += 0.3) for (const s of [-1, 1]) box(g, rib, 0.03, h - 0.1, 0.12, s * (w / 2), h / 2, v);
    }
    const door = -w / 2 + 0.75;
    box(g, frame, 1, 2.05, 0.08, door, 1.02, front + 0.01);
    box(g, mats.timber(0x5a3720), 0.86, 1.95, 0.06, door, 0.98, front + 0.03);
    const wide = w - 2.1;
    box(g, frame, wide, 0.95, 0.08, w / 2 - 0.4 - wide / 2, 1.4, front + 0.01);
    box(g, mats.solid(0x39505c, 0.12, 0.3), wide - 0.14, 0.81, 0.06, w / 2 - 0.4 - wide / 2, 1.4, front + 0.03);
  }
  if (def.roof === 'tiles') {
    const [a, b] = [w / 2 + 0.3, d / 2 + 0.3];
    hipRoof(g, mats, [{ x: -a, z: -b }, { x: a, z: -b }, { x: a, z: b }, { x: -a, z: b }], h, 7);
  } else box(g, mats.solid(def.roof, 0.6), w + 0.3, 0.16, d + 0.3, 0, h + 0.08, 0);
  const long = Math.min(4, w - 0.2);
  // Sobre el alero, para que se lea desde la calle.
  const y = h + 0.16 + long / 16;
  const board = mats.solid(def.board, 0.6);
  box(g, board, long + 0.16, long / 8 + 0.14, 0.1, 0, y, front + 0.16);
  for (const s of [-1, 1]) box(g, frame, 0.06, 0.4, 0.06, s * (long / 2 - 0.3), h + 0.1, front + 0.1);
  const face = localBoard(name, { board: def.board, ink: def.ink, font: def.font }, long, long / 8);
  if (face) {
    face.position.set(0, y, front + 0.215);
    g.add(face);
  }
}

const hutSolid = ({ x, z, heading, w, d, h }: HutDef, ground: Ground): Solid => ({ poly: rectPolygon(x, z, w, d, heading), top: ground(x, z) + h });

/** Medio ancho entre las columnas del elevador. */
const POST_X = 1.75;

/** Plaza de trabajo del taller: marcas en el suelo, elevador, neumáticos y herramienta. En el eje Z local va el coche. */
export function addGarage(parent: THREE.Object3D, mats: Materials, { bay, style }: GarageDef, ground: Ground): void {
  const group = new THREE.Group();
  lay(group, bay, ground);
  const m = style?.mirror ? -1 : 1;
  if (style) addHut(parent, mats, style.name, style.hut, ground);
  parent.add(group);
  const yellow = mats.solid(0xe0ae24, 0.8);
  const orange = mats.solid(style?.frame ?? 0xc4521f, 0.5, 0.3);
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
  for (const [x, z, n] of [[-3.1, 1.9, 4], [-3.75, 1.7, 3]] as const) for (let i = 0; i < n; i += 1) round(group, tyre, rubber, m * x + (i % 2) * 0.03, 0.1 + i * 0.2, z);
  const drum = mats.solid(style?.drum ?? 0x2f5f7a, 0.5, 0.4);
  round(group, new THREE.CylinderGeometry(0.29, 0.29, 0.86, 20), drum, m * -3.2, 0.43, 1.1);
  for (const h of [0.28, 0.58]) round(group, new THREE.TorusGeometry(0.29, 0.015, 6, 20).rotateX(Math.PI / 2), drum, m * -3.2, h, 1.1);
  // Carro de herramientas.
  const red = mats.solid(style?.cart ?? 0xa3261f, 0.35, 0.3);
  box(group, red, 0.5, 0.78, 0.75, m * -2.65, 0.52, 0.1);
  for (let i = 0; i < 5; i += 1) box(group, steel, 0.02, 0.02, 0.6, m * -2.39, 0.24 + i * 0.14, 0.1);
  box(group, rubber, 0.52, 0.03, 0.78, m * -2.65, 0.93, 0.1);
  for (const [x, z] of [[-2.7, 0.3], [-2.55, 0.05], [-2.75, -0.15]] as const) box(group, steel, 0.24, 0.025, 0.035, m * x, 0.96, z).rotation.y = x * 3;
}

export function garageSolids({ bay, style }: GarageDef, ground: Ground): Solid[] {
  const y = ground(bay.x, bay.z);
  const m = style?.mirror ? -1 : 1;
  const at = (x: number, z: number, w: number, d: number, h: number): Solid => {
    const p = rotate(x, z, bay.heading);
    return { poly: rectPolygon(bay.x + p.x, bay.z + p.z, w, d, bay.heading), top: y + h };
  };
  return [at(-POST_X, 0.9, 0.26, 0.32, 2.5), at(POST_X, 0.9, 0.26, 0.32, 2.5), at(m * -3.4, 1.65, 1.3, 1.3, 0.8), at(m * -2.65, 0.1, 0.5, 0.75, 0.95), ...(style ? [hutSolid(style.hut, ground)] : [])];
}

const FLAGS = [0xb5402f, 0xe9e0cb, 0xd8a53a, 0x3f6b4e, 0x2f5a7a] as const;

/** Campa de venta: banderines, tarimas de los coches y la mesa del vendedor. */
export function addDealer(parent: THREE.Object3D, mats: Materials, def: DealerDef, ground: Ground): void {
  const { style } = def;
  if (style) addHut(parent, mats, style.name, style.hut, ground);
  const pale = mats.solid(style?.pale ?? 0xd9d4c6, 0.7);
  const trim = mats.solid(style?.trim ?? 0x9b3f2c, 0.6);
  for (const spot of def.spots) {
    const stand = new THREE.Group();
    lay(stand, spot, ground);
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
  const y = ground(def.desk.x, def.desk.z);
  for (const line of def.flags) {
    for (const end of [line.a, line.b]) round(parent, new THREE.CylinderGeometry(0.045, 0.06, 4.2, 10), pole, end.x, ground(end.x, end.z) + 2.1, end.z);
    const dx = line.b.x - line.a.x;
    const dz = line.b.z - line.a.z;
    const length = Math.hypot(dx, dz);
    const count = Math.floor(length / 0.55);
    const [ya, yb] = [ground(line.a.x, line.a.z), ground(line.b.x, line.b.z)];
    for (let i = 0; i < count; i += 1) {
      const t = (i + 0.5) / count;
      const sag = Math.sin(t * Math.PI) * 0.55 + y - ya - (yb - ya) * t;
      const flag = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0, 0.36, 3, 1), mats.cloth(FLAGS[i % FLAGS.length]!));
      flag.scale.z = 0.12;
      flag.rotation.y = Math.atan2(-dz, dx);
      flag.position.set(line.a.x + dx * t, y + 3.92 - sag, line.a.z + dz * t);
      flag.castShadow = true;
      parent.add(flag);
      box(parent, pole, length / count + 0.02, 0.012, 0.012, line.a.x + dx * t, y + 4.1 - sag, line.a.z + dz * t).rotation.y = Math.atan2(-dz, dx);
    }
  }
  // Mesa y sombrilla; con oficina de cristal no hace falta.
  const desk = new THREE.Group();
  desk.position.set(def.desk.x, y, def.desk.z);
  // Quien vende está detrás de la mesa, del lado de su oficina.
  desk.rotation.y = def.desk.angle ?? 0;
  parent.add(desk);
  const wood = mats.timber(style?.hut.walls === 'glass' ? 0x3a2618 : 0x7d5a38);
  const back = def.desk.angle === undefined ? 1 : -1;
  box(desk, wood, 1.3, 0.05, 0.6, 0, 0.76, 0);
  box(desk, mats.solid(style?.trim ?? 0x33383c, 0.6), 1.2, 0.6, 0.04, 0, 0.45, back * 0.2);
  for (const s of [-0.58, 0.58]) box(desk, wood, 0.06, 0.74, 0.5, s, 0.37, 0);
  box(desk, mats.solid(0x25282b, 0.4), 0.34, 0.22, 0.02, -0.3, 0.9, back * -0.05).rotation.x = back * 0.2;
  box(desk, mats.solid(0xefe8d6, 0.8), 0.22, 0.015, 0.3, 0.25, 0.795, 0);
  if (style?.hut.walls === 'glass') return;
  round(desk, new THREE.CylinderGeometry(0.025, 0.025, 2.4, 8), pole, 0.85, 1.2, -0.4);
  round(desk, new THREE.ConeGeometry(1.35, 0.42, 8), mats.cloth(style?.cloth ?? 0x9b3f2c), 0.85, 2.45, -0.4);
}

export function dealerSolids(def: DealerDef, ground: Ground): Solid[] {
  const y = ground(def.desk.x, def.desk.z);
  return [
    ...def.spots.map((s) => ({ poly: rectPolygon(s.x, s.z, 1.85, 4.1, s.heading), top: ground(s.x, s.z) + 1.4 })),
    { poly: rectPolygon(def.desk.x, def.desk.z, 1.3, 0.6, def.desk.angle), top: y + 0.8 },
    ...(def.style ? [hutSolid(def.style.hut, ground)] : []),
    ...def.flags.flatMap(({ a, b }) => [a, b]).map((p) => ({ poly: rectPolygon(p.x, p.z, 0.16, 0.16), top: y + 4.2 })),
  ];
}
