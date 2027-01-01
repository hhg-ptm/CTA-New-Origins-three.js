import * as THREE from 'three';
import { rectPolygon, rotate } from '../core/geom';
import type { CornerDef } from '../game/corners';
import { boardTexture } from '../render/board';
import type { Materials } from '../render/materials';
import type { Vec2 } from '../core/geom';
import type { PartRun } from '../render/merge';
import type { Solid } from './structures';

/**
 * Decorado de los rincones: sillas, puestos, obra, rodaje… Cada pieza se apoya en
 * su trozo de suelo, que en la parte antigua casi nunca está a nivel.
 */
class Kit {
  readonly solids: Solid[] = [];

  constructor(
    private readonly parent: THREE.Object3D,
    readonly mats: Materials,
    private readonly at: CornerDef,
    private readonly ground: (x: number, z: number) => number,
  ) {}

  /** Grupo apoyado en el suelo en un punto del rincón. */
  spot(x: number, z: number, turn = 0): THREE.Group {
    const p = rotate(x, z, this.at.angle);
    const g = new THREE.Group();
    g.position.set(this.at.x + p.x, this.ground(this.at.x + p.x, this.at.z + p.z), this.at.z + p.z);
    g.rotation.y = this.at.angle + turn;
    this.parent.add(g);
    return g;
  }

  add(g: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  }

  box(g: THREE.Object3D, material: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh {
    return this.add(g, new THREE.BoxGeometry(w, h, d), material, x, y, z);
  }

  rod(g: THREE.Object3D, material: THREE.Material, r: number, h: number, x: number, y: number, z: number, top = r): THREE.Mesh {
    return this.add(g, new THREE.CylinderGeometry(top, r, h, 12), material, x, y, z);
  }

  /** Estorbo al paso, con su altura. */
  solid(x: number, z: number, w: number, d: number, top: number, turn = 0): void {
    const p = rotate(x, z, this.at.angle);
    const [wx, wz] = [this.at.x + p.x, this.at.z + p.z];
    this.solids.push({ poly: rectPolygon(wx, wz, w, d, this.at.angle + turn), top: this.ground(wx, wz) + top });
  }

  /** Cartel pintado, con texto por delante. */
  board(g: THREE.Object3D, text: string, w: number, h: number, x: number, y: number, z: number, back = '#f3efe2', ink = '#26221f'): THREE.Mesh {
    const face = new THREE.MeshStandardMaterial({ map: boardTexture(text, { ratio: w / h, back, ink }), roughness: 0.9 });
    return this.add(g, new THREE.PlaneGeometry(w, h), face, x, y, z);
  }

  chair(x: number, z: number, turn: number, tone: number): void {
    const g = this.spot(x, z, turn);
    const wood = this.mats.timber(tone, 0.7);
    this.box(g, this.mats.cloth(0xc2a46a), 0.42, 0.035, 0.4, 0, 0.45, 0);
    for (const y of [0.64, 0.8]) this.box(g, wood, 0.4, 0.07, 0.022, 0, y, -0.2);
    for (const s of [-0.19, 0.19]) {
      this.box(g, wood, 0.03, 0.45, 0.03, s, 0.225, 0.18);
      this.box(g, wood, 0.03, 0.9, 0.03, s, 0.45, -0.2);
    }
    this.solid(x, z, 0.36, 0.36, 0.8, turn);
  }

  sacks(g: THREE.Object3D, tone: number, count: number): void {
    const cloth = this.mats.cloth(tone);
    for (let i = 0; i < count; i += 1) {
      const sack = this.add(g, new THREE.CapsuleGeometry(0.15, 0.4, 4, 10).rotateZ(Math.PI / 2).scale(1, 0.6, 1.1), cloth, (i % 2 ? 0.38 : -0.38), 0.22 + Math.floor(i / 4) * 0.17, (Math.floor(i / 2) % 2 ? 0.2 : -0.2));
      sack.rotation.y = ((i * 7) % 5) * 0.05 - 0.1;
    }
  }

  pallet(x: number, z: number, turn = 0): THREE.Group {
    const g = this.spot(x, z, turn);
    const wood = this.mats.timber(0xb08d5b, 0.85);
    for (let i = 0; i < 6; i += 1) this.box(g, wood, 0.16, 0.025, 1, -0.5 + i * 0.2, 0.115, 0);
    for (const s of [-0.42, 0, 0.42]) this.box(g, wood, 1.2, 0.09, 0.09, 0, 0.055, s);
    this.solid(x, z, 1.2, 1, 0.6, turn);
    return g;
  }
}

/** Puesto de mercado: mostrador, faldón y toldo a rayas. Se atiende por detrás. */
function stall(k: Kit, x: number, tones: readonly [number, number], goods: 'ropa' | 'queso' | 'cuero'): void {
  const g = k.spot(x, 0);
  const { mats } = k;
  const pole = mats.solid(0xb9bcbd, 0.4, 0.6);
  for (const px of [-1.35, 1.35]) for (const pz of [-1.55, 0.5]) k.rod(g, pole, 0.022, pz > 0 ? 2.15 : 2.5, px, (pz > 0 ? 2.15 : 2.5) / 2, pz);
  k.box(g, mats.timber(0x9a7443, 0.8), 2.7, 0.05, 0.85, 0, 0.84, 0);
  k.box(g, mats.cloth(tones[0]), 2.72, 0.78, 0.02, 0, 0.45, 0.43);
  const bands = 9;
  for (let i = 0; i < bands; i += 1) {
    const w = 3 / bands;
    const at = -1.5 + w * (i + 0.5);
    const cloth = mats.cloth(tones[i % 2]!);
    const roof = k.box(g, cloth, w, 0.02, 2.4, at, 2.36, -0.5);
    roof.rotation.x = 0.17;
    k.box(g, cloth, w, 0.24, 0.015, at, 2.05, 0.69);
  }
  const at = (i: number, row: number): [number, number] => [-1.15 + i * 0.33, row * 0.3 - 0.16];
  if (goods === 'ropa') {
    const shades = [0x8c3f45, 0x34495c, 0xc9a13f, 0x5b7a4e, 0xe2ddd0, 0xb5607a, 0x6f8a8c, 0x7a4632];
    for (let i = 0; i < 16; i += 1) { const [px, pz] = at(i % 8, Math.floor(i / 8)); k.box(g, mats.cloth(shades[(i * 3) % 8]!), 0.28, 0.07 + (i % 3) * 0.05, 0.25, px, 0.9 + (i % 3) * 0.025, pz); }
    for (let i = 0; i < 6; i += 1) k.box(g, mats.cloth(shades[i]!), 0.36, 0.72, 0.03, -1.05 + i * 0.42, 1.72, -1.5);
  } else if (goods === 'queso') {
    for (let i = 0; i < 7; i += 1) { const [px, pz] = at(i, 0); for (let j = 0; j <= i % 3; j += 1) k.add(g, new THREE.CylinderGeometry(0.12, 0.12, 0.07, 18), mats.solid(i % 2 ? 0xe5c878 : 0xc98f3f, 0.7), px, 0.9 + j * 0.075, pz); }
    for (let i = 0; i < 8; i += 1) { const [px, pz] = at(i, 1); k.rod(g, mats.solid(0xd08a1e, 0.2), 0.045, 0.13, px, 0.93, pz); k.rod(g, mats.solid(0xf0e8d6, 0.6), 0.048, 0.025, px, 1.005, pz); }
  } else {
    for (let i = 0; i < 5; i += 1) { const [px] = at(i * 1.6, 0); const basket = k.add(g, new THREE.CylinderGeometry(0.19, 0.13, 0.24, 14), mats.cloth(i % 2 ? 0xd8b673 : 0xa8743c), px, 0.99, 0); basket.rotation.y = i; }
    for (let i = 0; i < 10; i += 1) k.box(g, mats.solid([0x5a2f22, 0x2a2628, 0x8a5a34][i % 3]!, 0.5), 0.035, 0.85, 0.012, -1.1 + i * 0.24, 1.66, -1.5);
  }
  k.solid(x, 0, 2.7, 0.85, 0.9);
  for (const px of [-1.35, 1.35]) k.solid(x + px, -1.55, 0.1, 0.1, 2.4);
}

function obra(k: Kit): void {
  const { mats } = k;
  const yellow = mats.solid(0xe2b526, 0.5);
  const steel = mats.solid(0x8a8f94, 0.45, 0.6);
  const soil = mats.solid(0x5a4632, 1);
  // Zanja con la tubería al aire y la tierra a un lado.
  const trench = k.spot(0, -1.7);
  k.box(trench, mats.solid(0x2c231b, 1), 5.4, 0.02, 0.8, 0, 0.015, 0);
  k.add(trench, new THREE.CylinderGeometry(0.13, 0.13, 5.2, 14).rotateZ(Math.PI / 2), mats.solid(0xc46a35, 0.6), 0, 0.05, 0);
  for (let i = 0; i < 7; i += 1) k.add(trench, new THREE.ConeGeometry(0.45 + (i % 3) * 0.12, 0.4 + (i % 2) * 0.14, 10), soil, -2.4 + i * 0.8, 0.2, -0.85);
  k.solid(0, -2.5, 5.6, 0.9, 0.5);
  // Hormigonera.
  const mixer = k.spot(-3.9, 0, 0.5);
  const drum = new THREE.Group();
  drum.position.set(0, 0.95, 0);
  drum.rotation.z = 0.7;
  mixer.add(drum);
  k.add(drum, new THREE.CylinderGeometry(0.24, 0.42, 0.42, 20, 1, true), yellow, 0, 0.32, 0);
  k.add(drum, new THREE.CylinderGeometry(0.42, 0.3, 0.42, 20), yellow, 0, -0.1, 0);
  k.add(drum, new THREE.CylinderGeometry(0.21, 0.21, 0.02, 20), mats.solid(0x55504a, 1), 0, 0.46, 0);
  for (const s of [-0.38, 0.38]) k.rod(mixer, steel, 0.03, 0.95, 0, 0.47, s);
  k.box(mixer, mats.solid(0xc8402f, 0.5), 0.4, 0.42, 0.34, 0.42, 0.55, 0);
  k.add(mixer, new THREE.CylinderGeometry(0.2, 0.2, 0.08, 16).rotateX(Math.PI / 2), mats.solid(0x202226, 0.9), -0.1, 0.2, 0.5);
  k.solid(-3.9, 0, 1, 1, 1.3);
  // Palé de sacos y otro de ladrillos.
  k.sacks(k.pallet(4.4, 1.5, 0.1), 0xb9a98a, 8);
  const bricks = k.pallet(4.6, -0.6, -0.08);
  for (let i = 0; i < 4; i += 1) for (let j = 0; j < 4; j += 1) k.box(bricks, mats.solid(i % 2 ? 0xb0563a : 0xa24c33, 0.95), 0.27, 0.13, 0.84, -0.42 + j * 0.28, 0.2 + i * 0.135, 0);
  // Caseta y vallas; delante, los inspectores.
  const fence = (x: number, z: number, length: number, turn: number): void => {
    const f = k.spot(x, z, turn);
    for (const h of [1.02, 0.2]) k.box(f, yellow, length, 0.035, 0.035, 0, h, 0);
    const bars = Math.round(length / 0.17);
    for (let i = 0; i <= bars; i += 1) k.box(f, yellow, i % bars ? 0.014 : 0.035, 0.84, 0.014, -length / 2 + (i * length) / bars, 0.61, 0);
    k.solid(x, z, length, 0.1, 1.05, turn);
  };
  for (const x of [-2.6, -0.4]) fence(x, 3.75, 2.1, 0);
  const sign = k.spot(-4.3, 3.6, 0.2);
  k.rod(sign, steel, 0.025, 1.5, 0, 0.75, -0.02);
  k.board(sign, 'PERDONEN LAS MOLESTIAS', 1, 0.62, 0, 1.25, 0.02, '#e2b526');
  k.solid(-4.3, 3.6, 0.5, 0.2, 1.4);
  for (const [x, z] of [[1.1, 3.7], [3.6, 3.9], [5.7, 0.5]] as const) {
    const c = k.spot(x, z);
    k.box(c, mats.solid(0xc8502f, 0.7), 0.34, 0.03, 0.34, 0, 0.015, 0);
    k.rod(c, mats.solid(0xc8502f, 0.7), 0.13, 0.62, 0, 0.33, 0, 0.025);
    k.rod(c, mats.solid(0xe9e6dc, 0.6), 0.092, 0.17, 0, 0.36, 0, 0.062);
  }
}

function rodaje(k: Kit): void {
  const { mats } = k;
  const dark = mats.solid(0x22242a, 0.5, 0.3);
  const lit = new THREE.MeshStandardMaterial({ color: 0xfff2d2, emissive: 0xffe2a8, emissiveIntensity: 1.6 });
  // Dos focos con visera.
  for (const [x, z, turn] of [[-2.7, 2.7, 2.45], [2.9, 2.9, -2.5]] as const) {
    const g = k.spot(x, z, turn);
    k.rod(g, dark, 0.025, 2.1, 0, 1.05, 0);
    for (const a of [0, 2.09, 4.19]) k.box(g, dark, 0.03, 0.03, 0.6, Math.sin(a) * 0.28, 0.1, Math.cos(a) * 0.28).rotation.y = a;
    const head = new THREE.Group();
    head.position.y = 2.2;
    head.rotation.x = 0.28;
    g.add(head);
    k.box(head, dark, 0.5, 0.4, 0.26, 0, 0, -0.02);
    k.box(head, lit, 0.44, 0.34, 0.02, 0, 0, 0.12);
    for (const s of [-1, 1]) k.box(head, dark, 0.02, 0.42, 0.24, s * 0.31, 0, 0.2).rotation.y = s * 0.5;
    k.solid(x, z, 0.4, 0.4, 2.4);
  }
  // Silla de tijera de la directora.
  const seat = k.spot(2.4, 1.9, Math.PI - 0.6);
  const canvas = mats.cloth(0x2f2b30);
  k.box(seat, canvas, 0.5, 0.03, 0.42, 0, 0.52, 0);
  k.box(seat, canvas, 0.52, 0.2, 0.02, 0, 0.9, -0.22);
  for (const s of [-0.25, 0.25]) {
    k.box(seat, mats.timber(0xa07c4a), 0.03, 0.72, 0.03, s, 0.62, -0.21);
    for (const lean of [-0.75, 0.75]) k.box(seat, mats.timber(0xa07c4a), 0.03, 0.62, 0.03, s, 0.27, 0).rotation.x = lean;
  }
  k.solid(2.4, 1.9, 0.5, 0.45, 0.9, -0.6);
  // Cajas de material y monitor.
  const crates = k.spot(3.5, 0.2, 0.3);
  k.box(crates, dark, 0.7, 0.36, 0.45, 0, 0.18, 0);
  k.box(crates, dark, 0.55, 0.3, 0.4, 0.05, 0.51, 0);
  k.box(crates, mats.solid(0x9a9ea2, 0.4, 0.6), 0.72, 0.03, 0.47, 0, 0.3, 0);
  k.box(crates, mats.solid(0x15171b, 0.3), 0.42, 0.28, 0.04, 0.05, 0.82, 0);
  k.solid(3.5, 0.2, 0.75, 0.5, 0.95, 0.3);
  // Marcas de los actores y cables por el suelo.
  const tape = mats.solid(0xc8402f, 0.8);
  for (const [x, z] of [[-0.7, -0.9], [0.7, -0.9], [-2.6, -1.4]] as const) {
    const m = k.spot(x, z);
    k.box(m, tape, 0.36, 0.006, 0.05, 0, 0.012, 0).rotation.y = 0.785;
    k.box(m, tape, 0.36, 0.006, 0.05, 0, 0.014, 0).rotation.y = -0.785;
  }
}

function mercado(k: Kit): void {
  stall(k, -3.3, [0x8c3f45, 0xf0e8d6], 'ropa');
  stall(k, 0, [0x3b6b57, 0xf0e8d6], 'queso');
  stall(k, 3.3, [0xc9922e, 0xf0e8d6], 'cuero');
}

function fiesta(k: Kit): void {
  const { mats } = k;
  const g = k.spot(0.2, 0.35);
  const dark = mats.solid(0x1a1b20, 0.6);
  for (const s of [-0.75, 0.75]) {
    k.box(g, dark, 0.42, 0.95, 0.4, s, 0.48, 0);
    for (const [y, r] of [[0.32, 0.15], [0.68, 0.1]] as const) k.add(g, new THREE.CylinderGeometry(r, r * 0.8, 0.03, 20).rotateX(Math.PI / 2), mats.solid(0x55595f, 0.4, 0.4), s, y, 0.205);
  }
  k.box(g, mats.timber(0x8a6a44), 1.02, 0.04, 0.42, 0, 0.82, 0);
  k.box(g, mats.solid(0x2f343c, 0.4), 0.62, 0.05, 0.28, 0, 0.865, 0);
  for (const s of [-0.17, 0.17]) k.rod(g, new THREE.MeshStandardMaterial({ color: 0x9fd8ff, emissive: 0x4fb4ff, emissiveIntensity: 1.2 }), 0.1, 0.012, s, 0.897, 0);
  k.solid(0.2, 0.35, 1.95, 0.42, 1);
  // Nevera y vasos.
  const box = k.spot(3.3, 1.7, 0.5);
  k.box(box, mats.solid(0x2f7fae, 0.5), 0.62, 0.34, 0.38, 0, 0.17, 0);
  k.box(box, mats.solid(0xf0f0ea, 0.5), 0.64, 0.06, 0.4, 0, 0.37, 0);
  k.solid(3.3, 1.7, 0.62, 0.38, 0.42, 0.5);
  for (let i = 0; i < 7; i += 1) k.rod(k.spot(2.7 + ((i * 37) % 11) * 0.12, 2.2 + ((i * 17) % 7) * 0.1), mats.solid([0xc8402f, 0xf0f0ea, 0xe7aa45][i % 3]!, 0.5), 0.03, 0.1, 0, 0.05, 0, 0.038);
}

/** El sofá que no cabe por la puerta y las cajas que ya han bajado del camión. */
function mudanza(k: Kit): void {
  const { mats } = k;
  const g = k.spot(0, 0.5);
  const cloth = mats.solid(0x5f7f86, 0.95);
  k.box(g, cloth, 2, 0.26, 0.82, 0, 0.25, 0);
  k.box(g, cloth, 2, 0.5, 0.2, 0, 0.6, 0.31);
  for (const x of [-0.92, 0.92]) k.box(g, cloth, 0.18, 0.34, 0.82, x, 0.5, 0);
  for (const x of [-0.42, 0.42]) k.box(g, mats.solid(0x7c9aa0, 0.95), 0.78, 0.14, 0.56, x, 0.44, -0.08);
  k.solid(0, 0.5, 2.02, 0.84, 0.85);
  const card = mats.solid(0xb58a57, 0.95);
  for (const [x, z, n] of [[2.7, -0.9, 3], [-2.7, -1, 2], [3.3, 0.6, 1]] as const) {
    const pile = k.spot(x, z, x);
    for (let i = 0; i < n; i += 1) k.box(pile, card, 0.52, 0.36, 0.42, (i % 2) * 0.05, 0.18 + i * 0.36, 0);
    k.solid(x, z, 0.6, 0.5, 0.36 * n, x);
  }
}

const reparto = (k: Kit): void => table(k, 'COMIDA PARA TODOS', '#2f8a6a');

/** Mesa de la asociación de salud sexual: el mismo tablero, sin sacos de pan. */
const salud = (k: Kit): void => table(k, 'AMOR CON CABEZA', '#c2476f', false);

function table(k: Kit, text: string, back: string, food = true): void {
  const { mats } = k;
  const g = k.spot(0, 0);
  k.box(g, mats.solid(0xe9e6dc, 0.6), 2.6, 0.05, 0.8, 0, 0.76, 0);
  for (const x of [-1.15, 1.15]) for (const z of [-0.3, 0.3]) k.rod(g, mats.solid(0x8a8f94, 0.4, 0.6), 0.02, 0.76, x, 0.38, z);
  k.board(g, text, 2.6, 0.6, 0, 0.45, 0.41, back, '#ffffff');
  if (!food) for (let i = 0; i < 24; i += 1) k.box(g, mats.solid([0xd9486e, 0x3f8fc4, 0xf0c33c, 0x57a86a][(i * 7) % 4]!, 0.35), 0.07, 0.008, 0.07, -1.15 + (i % 12) * 0.12, 0.79, Math.floor(i / 12) * 0.13 + ((i * 5) % 3) * 0.02).rotation.y = i * 0.9;
  if (!food) for (let i = 0; i < 3; i += 1) k.box(g, mats.solid([0xf3efe2, 0xe7a5ba, 0xa9d3d8][i]!, 0.8), 0.15, 0.04 + i * 0.015, 0.21, 0.55 + i * 0.24, 0.81, 0.05);
  for (let i = 0; food && i < 8; i += 1) k.box(g, mats.solid([0xc8402f, 0xe7c25a, 0x5b7a4e, 0xe9e2d2][i % 4]!, 0.6), 0.12, 0.16 + (i % 3) * 0.05, 0.09, -1.1 + i * 0.3, 0.87 + (i % 3) * 0.025, (i % 2) * 0.24 - 0.1);
  k.solid(0, 0, 2.6, 0.8, 0.8);
  const card = mats.solid(0xb58a57, 0.95);
  for (const [x, z, n] of [[2.3, -0.9, 3], [3.6, 0.7, 5], [3, -0.8, 2]] as const) {
    const pile = k.spot(x, z, x);
    for (let i = 0; i < n; i += 1) k.box(pile, card, 0.5, 0.34, 0.4, (i % 2) * 0.05, 0.17 + i * 0.35 * (n > 3 ? 0.6 : 1), 0);
    k.solid(x, z, 0.6, 0.5, 1, x);
  }
  if (food) k.sacks(k.pallet(-3.2, 1.3, 0.1), 0xc9b48c, 6);
}

/** Valla de obra con el mural a medio pintar: la torre, la cigüeña y el sol de la tarde. */
function mural(k: Kit): void {
  const { mats } = k;
  const g = k.spot(0, -2.5);
  k.box(g, mats.timber(0x9b8a6c, 0.9), 5.6, 2.3, 0.06, 0, 1.25, 0);
  for (const x of [-2.5, 0, 2.5]) {
    k.box(g, mats.timber(0x7a6547, 0.9), 0.09, 2.3, 0.09, x, 1.15, -0.08);
    k.box(g, mats.solid(0x9a9a94, 0.95), 0.5, 0.18, 0.5, x, 0.09, -0.1);
  }
  k.solid(0, -2.55, 5.6, 0.3, 2.4);
  const map = muralTexture();
  if (map) k.add(g, new THREE.PlaneGeometry(5.4, 2.1), new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.12, roughness: 0.8 }), 0, 1.27, 0.035);
  // Botes por el suelo.
  const tones = [0xc8402f, 0x2f6fae, 0xf0b13c, 0x3f8a5a, 0xe9e6dc, 0x7a3f8c];
  for (let i = 0; i < 9; i += 1) {
    const can = k.spot(-1.9 + i * 0.47, -1.95 + ((i * 7) % 5) * 0.07);
    k.rod(can, mats.solid(tones[i % 6]!, 0.35, 0.3), 0.034, 0.17, 0, 0.085, 0);
    k.rod(can, mats.solid(0xdadada, 0.4, 0.4), 0.018, 0.035, 0, 0.19, 0);
  }
}

let muralMap: THREE.Texture | null = null;

function muralTexture(): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  if (muralMap) return muralMap;
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [1024, 400];
  const pen = canvas.getContext('2d')!;
  const fill = (color: string, points: readonly (readonly [number, number])[]): void => {
    pen.fillStyle = color;
    pen.beginPath();
    points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
    pen.fill();
  };
  ['#33265e', '#6b2f74', '#b5406d', '#e8674f', '#f6a04a', '#f9cf6a'].forEach((c, i) => fill(c, [[0, i * 56], [1024, i * 56 - 24], [1024, 400], [0, 400]]));
  pen.fillStyle = '#fff0b8';
  pen.beginPath();
  pen.arc(640, 250, 74, 0, Math.PI * 2);
  pen.fill();
  // Tejados y torres, en sombra.
  const roofs: [number, number][] = [[0, 400], [0, 318]];
  for (let x = 0; x < 1024; x += 64) roofs.push([x + 8, 300 - ((x * 7) % 5) * 11], [x + 34, 282 - ((x * 7) % 5) * 11], [x + 60, 306 - ((x * 3) % 4) * 9]);
  fill('#241b45', [...roofs, [1024, 330], [1024, 400]]);
  for (const [x, w, h] of [[190, 74, 230], [420, 56, 180], [830, 88, 250]] as const) {
    fill('#1a1433', [[x, 400], [x, 400 - h], [x + w, 400 - h], [x + w, 400]]);
    for (let i = 0; i < 4; i += 1) fill('#1a1433', [[x + (i * w) / 3.6, 400 - h + 2], [x + (i * w) / 3.6, 380 - h], [x + (i * w) / 3.6 + w / 7, 380 - h], [x + (i * w) / 3.6 + w / 7, 400 - h + 2]]);
    fill('#f9cf6a', [[x + w * 0.4, 440 - h], [x + w * 0.6, 440 - h], [x + w * 0.6, 470 - h], [x + w * 0.4, 470 - h]]);
  }
  // La cigüeña.
  fill('#f4f1ea', [[470, 120], [560, 92], [650, 40], [610, 104], [690, 118], [610, 134], [560, 138]]);
  fill('#1a1433', [[650, 40], [610, 104], [600, 80]]);
  fill('#e8522f', [[690, 118], [752, 130], [690, 125]]);
  // Lo que falta por pintar sigue siendo tablón.
  fill('#9b8a6c', [[930, 0], [1024, 0], [1024, 400], [968, 400], [944, 300], [978, 210], [930, 110]]);
  pen.font = 'italic 900 92px "Arial Black", Impact, sans-serif';
  pen.lineWidth = 16;
  pen.strokeStyle = '#ffffff';
  pen.fillStyle = '#19a3a8';
  pen.strokeText('CC NORTE', 36, 376);
  pen.fillText('CC NORTE', 36, 376);
  muralMap = new THREE.CanvasTexture(canvas);
  muralMap.colorSpace = THREE.SRGBColorSpace;
  muralMap.anisotropy = 4;
  return muralMap;
}

/** Caja de cartón, tres vasos y una bolita que casi nunca está. */
function vasitos(k: Kit): void {
  const { mats } = k;
  const g = k.spot(0, -0.4);
  k.box(g, mats.solid(0xb58a57, 0.95), 0.72, 0.72, 0.46, 0, 0.36, 0);
  k.box(g, mats.cloth(0x2f6a4a), 0.86, 0.02, 0.58, 0, 0.73, 0);
  for (const x of [-0.24, 0, 0.24]) k.rod(g, mats.solid(0xc8402f, 0.4), 0.055, 0.11, x, 0.795, 0.04, 0.04);
  k.add(g, new THREE.SphereGeometry(0.02, 10, 8), mats.solid(0xf4e23c, 0.5), 0.11, 0.76, 0.16);
  k.solid(0, -0.4, 0.72, 0.46, 0.8);
}

/** Botellón: nevera, hielo, bolsas, botellas en corro y un farol. */
function botellon(k: Kit): void {
  const { mats } = k;
  const lamp = k.spot(0, 0.15);
  k.rod(lamp, mats.solid(0x2a2c30, 0.5), 0.07, 0.05, 0, 0.025, 0);
  k.rod(lamp, new THREE.MeshStandardMaterial({ color: 0xffe2a8, emissive: 0xffb84f, emissiveIntensity: 2.2 }), 0.055, 0.15, 0, 0.125, 0);
  k.rod(lamp, mats.solid(0x2a2c30, 0.5), 0.07, 0.03, 0, 0.215, 0);
  // El resplandor en el suelo, en aros cada vez más tenues.
  const shine = new THREE.MeshBasicMaterial({ color: 0xffb84f, transparent: true, opacity: 0.035, depthWrite: false });
  for (let i = 0; i < 6; i += 1) {
    const glow = k.add(lamp, new THREE.CircleGeometry(0.5 + i * 0.38, 28).rotateX(-Math.PI / 2), shine, 0, 0.03 + i * 0.002, 0);
    [glow.castShadow, glow.receiveShadow] = [false, false];
  }
  const glass = [0x2f5a34, 0x6b3a1c, 0xb9c9c4, 0x2f5a34, 0xc9862e];
  for (let i = 0; i < 9; i += 1) {
    const a = i * 0.7;
    const r = 0.42 + ((i * 5) % 4) * 0.09;
    const b = k.spot(Math.cos(a) * r, 0.15 + Math.sin(a) * r);
    if (i % 2) k.rod(b, mats.solid(0xf0f0ea, 0.5), 0.032, 0.11, 0, 0.055, 0, 0.042);
    else {
      k.rod(b, mats.solid(glass[i % 5]!, 0.15), 0.04, 0.2, 0, 0.1, 0);
      k.rod(b, mats.solid(glass[i % 5]!, 0.15), 0.016, 0.1, 0, 0.25, 0);
    }
  }
  const box = k.spot(-2.7, -1.6, 0.4);
  k.box(box, mats.solid(0xc4452f, 0.5), 0.66, 0.36, 0.4, 0, 0.18, 0);
  k.box(box, mats.solid(0xf0f0ea, 0.5), 0.68, 0.06, 0.42, 0, 0.39, 0);
  k.solid(-2.7, -1.6, 0.66, 0.4, 0.45, 0.4);
  const ice = k.spot(-2.1, -2.1);
  k.add(ice, new THREE.SphereGeometry(0.24, 12, 8).scale(1, 0.55, 0.8), mats.solid(0xd6e8ee, 0.25), 0, 0.12, 0);
  // Altavoz y las mantas de quien vino preparada.
  const sound = k.spot(2.9, -2.3, -0.4);
  k.box(sound, mats.solid(0x1a1b20, 0.6), 0.34, 0.6, 0.3, 0, 0.3, 0);
  for (const y of [0.2, 0.43]) k.add(sound, new THREE.CylinderGeometry(0.1, 0.08, 0.02, 18).rotateX(Math.PI / 2), mats.solid(0x55595f, 0.4, 0.4), 0, y, 0.155);
  k.solid(2.9, -2.3, 0.34, 0.3, 0.6, -0.4);
  const pile = k.spot(3.9, -2);
  [0x7a2a4a, 0x3a6a7a].forEach((c, i) => k.box(pile, mats.cloth(c), 0.5, 0.09, 0.38, 0, 0.045 + i * 0.09, 0));
  for (const [x, z] of [[3.4, 1.9], [-3.3, 1.9]] as const) k.add(k.spot(x, z), new THREE.SphereGeometry(0.26, 12, 10).scale(1, 0.85, 1), mats.solid(0x23262b, 0.35), 0, 0.2, 0);
}

/** Pilón de granito, con su caño y el cubo de las novatadas. */
function pilon(k: Kit): void {
  const { mats } = k;
  const g = k.spot(0, -3.1);
  const stone = mats.surface('granite');
  for (const z of [-0.5, 0.5]) k.box(g, stone, 2.6, 0.62, 0.16, 0, 0.31, z);
  for (const x of [-1.22, 1.22]) k.box(g, stone, 0.16, 0.62, 0.9, x, 0.31, 0);
  k.box(g, mats.solid(0x3f7d86, 0.08, 0.1), 2.3, 0.02, 0.86, 0, 0.5, 0);
  k.box(g, stone, 0.5, 1.35, 0.3, 0, 0.67, -0.72);
  k.add(g, new THREE.CylinderGeometry(0.025, 0.025, 0.3, 10).rotateX(Math.PI / 2), mats.solid(0x8d6f42, 0.35, 0.7), 0, 0.98, -0.44);
  k.solid(0, -3.2, 2.6, 1.4, 1.2);
  const pail = k.spot(1.7, -2.2);
  k.rod(pail, mats.solid(0x2f7fae, 0.5), 0.13, 0.3, 0, 0.15, 0, 0.17);
}

function tertulia(k: Kit): void {
  const g = k.spot(0.1, 0.75);
  const { mats } = k;
  k.add(g, new THREE.CylinderGeometry(0.27, 0.27, 0.03, 20), mats.timber(0x7a5434), 0, 0.5, 0);
  k.rod(g, mats.timber(0x7a5434), 0.035, 0.5, 0, 0.25, 0);
  k.add(g, new THREE.CylinderGeometry(0.075, 0.055, 0.2, 12), mats.solid(0xb0683f, 0.8), 0.06, 0.61, -0.04);
  for (const [x, z] of [[-0.12, 0.08], [0.02, 0.16]] as const) k.rod(g, mats.solid(0xcfe0e4, 0.15), 0.028, 0.08, x, 0.555, z);
  k.solid(0.1, 0.75, 0.45, 0.45, 0.55);
  // Un cuarto asiento, por si viene alguien.
  k.chair(-1.6, 1.15, 1.5, 0x5a3a24);
}

function apuntes(k: Kit): void {
  const { mats } = k;
  const g = k.spot(0, 0.75);
  k.box(g, mats.timber(0x8a6a44), 0.8, 0.04, 0.7, 0, 0.72, 0);
  for (const x of [-0.34, 0.34]) for (const z of [-0.3, 0.3]) k.box(g, mats.solid(0x2a2d2c, 0.5), 0.03, 0.72, 0.03, x, 0.36, z);
  const covers = [0x8c3f45, 0x34495c, 0xc9a13f, 0x5b7a4e];
  for (let i = 0; i < 5; i += 1) k.box(g, mats.solid(covers[i % 4]!, 0.7), 0.2, 0.035, 0.27, -0.2 + (i % 2) * 0.02, 0.76 + i * 0.037, 0.1).rotation.y = i * 0.13;
  k.box(g, mats.solid(0xf0ece0, 0.95), 0.22, 0.008, 0.3, 0.16, 0.745, 0.05).rotation.y = 0.3;
  k.solid(0, 0.75, 0.7, 0.6, 0.8);
  for (const [x, z, tone] of [[-1.8, 0.1, 0x2f5a7a], [1.6, 1.4, 0xc08a2e]] as const) rucksack(k, x, z, tone);
}

function esterillas(k: Kit): void {
  const tones = [0x7a4a6a, 0x3f7f9a, 0x5b7a4e, 0xc8853a];
  ([[0, -1.5], [-1.7, 1.1], [0, 1.4], [1.7, 1.1]] as const).forEach(([x, z], i) => {
    // Un poco por encima del suelo, que en el parque ondula.
    k.box(k.spot(x, z), k.mats.solid(tones[i]!, 0.95), 0.66, 0.05, 1.8, 0, 0.02, 0);
  });
  const g = k.spot(2.9, -0.6, 0.4);
  for (const [x, tone] of [[0, 0x3f7f9a], [0.16, 0xe0e4e6]] as const) k.rod(g, k.mats.solid(tone, 0.4), 0.04, 0.24, x, 0.12, 0);
  rucksack(k, 3.2, 0.3, 0x3b3a40);
}

function picnic(k: Kit): void {
  const { mats } = k;
  const g = k.spot(0, 0.5, 0.15);
  // Mantel a cuadros, cesta, tortilla y dos copas.
  for (let i = 0; i < 4; i += 1) for (let j = 0; j < 4; j += 1) k.box(g, mats.cloth((i + j) % 2 ? 0xb0382a : 0xf0ece0), 0.4, 0.05, 0.4, -0.6 + i * 0.4, 0.03, -0.6 + j * 0.4);
  k.box(g, mats.timber(0x9a7443), 0.46, 0.24, 0.32, -0.42, 0.17, -0.4);
  k.add(g, new THREE.TorusGeometry(0.2, 0.014, 6, 16, Math.PI), mats.timber(0x7a5434), -0.42, 0.28, -0.4);
  k.rod(g, mats.solid(0xf4f2ea, 0.4), 0.17, 0.015, 0.15, 0.065, 0.1);
  k.rod(g, mats.solid(0xd9a63a, 0.8), 0.13, 0.05, 0.15, 0.09, 0.1);
  for (const x of [0.45, 0.6]) k.rod(g, mats.solid(0xdfeef0, 0.1), 0.018, 0.16, x, 0.13, -0.2, 0.032);
  k.rod(g, mats.solid(0x25402c, 0.2), 0.038, 0.28, 0.5, 0.19, 0.1, 0.03);
  k.solid(0, 0.5, 1.5, 1.5, 0.2, 0.15);
  // Velas en tarros, alrededor.
  for (let i = 0; i < 9; i += 1) {
    const t = (i / 9) * Math.PI * 2;
    const jar = k.spot(Math.cos(t) * 2.7, 0.3 + Math.sin(t) * 2.7);
    k.rod(jar, mats.solid(0xe9e2d2, 0.4), 0.05, 0.11, 0, 0.055, 0);
    k.rod(jar, new THREE.MeshStandardMaterial({ color: 0xffc46a, emissive: 0xff9a35, emissiveIntensity: 1.6 }), 0.02, 0.05, 0, 0.13, 0, 0.004);
  }
}

function telescopio(k: Kit): void {
  const { mats } = k;
  const g = k.spot(0.2, 0.3);
  const steel = mats.solid(0x2a2d30, 0.5, 0.4);
  for (let i = 0; i < 3; i += 1) {
    const t = (i / 3) * Math.PI * 2 + 0.5;
    const leg = k.rod(g, steel, 0.016, 1.3, Math.cos(t) * 0.2, 0.62, Math.sin(t) * 0.2);
    leg.rotation.set(-Math.sin(t) * 0.32, 0, Math.cos(t) * 0.32);
  }
  const tube = k.add(g, new THREE.CylinderGeometry(0.055, 0.035, 0.55, 14).rotateX(Math.PI / 2), mats.solid(0x4a5a3a, 0.5), 0, 1.32, 0.05);
  tube.rotation.x = 0.08;
  k.solid(0.2, 0.3, 0.6, 0.6, 1.4);
  // Mesa plegable con la guía y los cuadernos.
  const t = k.spot(2.5, 1, 0.5);
  k.box(t, mats.timber(0x8a6a44), 0.9, 0.03, 0.55, 0, 0.7, 0);
  for (const x of [-0.4, 0.4]) for (const z of [-0.22, 0.22]) k.box(t, steel, 0.025, 0.7, 0.025, x, 0.35, z);
  for (const [x, tone] of [[-0.25, 0x3f6b4e], [0.05, 0xf0ece0], [0.28, 0xc9a13f]] as const) k.box(t, mats.solid(tone, 0.8), 0.2, 0.03, 0.27, x, 0.73, 0).rotation.y = x;
  k.board(t, '104 ESPECIES', 0.8, 0.28, 0, 0.5, 0.29, '#3f6b4e', '#f4f0d8');
  k.solid(2.5, 1, 0.9, 0.55, 0.75, 0.5);
}

function paella(k: Kit): void {
  const { mats } = k;
  const g = k.spot(0, 0.35);
  const iron = mats.solid(0x22252a, 0.6, 0.5);
  for (let i = 0; i < 4; i += 1) {
    const t = (i / 4) * Math.PI * 2 + 0.78;
    k.rod(g, iron, 0.025, 0.55, Math.cos(t) * 0.55, 0.27, Math.sin(t) * 0.55);
  }
  k.rod(g, iron, 0.74, 0.1, 0, 0.6, 0, 0.8);
  k.rod(g, mats.solid(0xd9a02f, 0.95), 0.74, 0.02, 0, 0.645, 0);
  for (let i = 0; i < 26; i += 1) {
    const [t, r] = [i * 2.4, 0.13 * Math.sqrt(i)];
    k.box(g, mats.solid([0xb0382a, 0x4f7a22, 0xe8dcc0][i % 3]!, 0.8), 0.09, 0.025, 0.04, Math.cos(t) * r, 0.665, Math.sin(t) * r).rotation.y = t;
  }
  const ember = new THREE.MeshStandardMaterial({ color: 0xff8a35, emissive: 0xff5a1a, emissiveIntensity: 1.5 });
  for (let i = 0; i < 5; i += 1) k.box(g, i % 2 ? ember : mats.timber(0x5a3a24), 0.5, 0.07, 0.08, Math.cos(i) * 0.12, 0.05 + i * 0.025, Math.sin(i) * 0.12).rotation.y = i * 1.3;
  k.solid(0, 0.35, 1.5, 1.2, 0.7);
  // Mesa con el pan y los platos.
  const t = k.spot(-3, 1.2, 0.5);
  k.box(t, mats.solid(0xf0ece0, 0.8), 1.7, 0.04, 0.7, 0, 0.75, 0);
  for (const x of [-0.75, 0.75]) for (const z of [-0.28, 0.28]) k.rod(t, iron, 0.018, 0.75, x, 0.37, z);
  for (let i = 0; i < 5; i += 1) k.add(t, new THREE.CapsuleGeometry(0.045, 0.4, 4, 8).rotateZ(Math.PI / 2), mats.solid(0xc48a45, 0.9), -0.45, 0.81 + (i > 2 ? 0.07 : 0), -0.18 + (i % 3) * 0.12);
  for (let i = 0; i < 6; i += 1) k.rod(t, mats.solid(0xfafaf6, 0.3), 0.11, 0.014, 0.45, 0.78 + i * 0.016, 0);
  k.solid(-3, 1.2, 1.7, 0.7, 0.8, 0.5);
  const sign = k.spot(3.6, 1.6, -0.3);
  for (const x of [-0.55, 0.55]) k.rod(sign, iron, 0.02, 1.5, x, 0.75, 0);
  k.board(sign, 'ARROZ 3 €', 1.1, 0.55, 0, 1.2, 0.03, '#b0382a', '#fff0c0');
  k.solid(3.6, 1.6, 1.2, 0.12, 1.5, -0.3);
  // La leña.
  const logs = k.spot(-5.2, 3.5, 0.2);
  for (let i = 0; i < 9; i += 1) k.add(logs, new THREE.CylinderGeometry(0.07, 0.07, 0.7, 8).rotateX(Math.PI / 2), mats.timber(0x7a5a3a), -0.3 + (i % 4) * 0.16 + (i > 3 ? 0.08 : 0), 0.07 + Math.floor(i / 4) * 0.13, 0);
  k.solid(-5.2, 3.5, 0.8, 0.7, 0.4, 0.2);
}

function rucksack(k: Kit, x: number, z: number, tone: number): void {
  const g = k.spot(x, z, x * 2);
  const cloth = k.mats.cloth(tone);
  k.add(g, new THREE.CapsuleGeometry(0.15, 0.22, 5, 12).scale(1.1, 1, 0.75), cloth, 0, 0.24, 0).rotation.x = -0.15;
  k.box(g, cloth, 0.22, 0.16, 0.07, 0, 0.18, 0.13);
}

function mochilas(k: Kit): void {
  for (const [x, z, tone] of [[-1.5, 0.5, 0x5b7a4e], [-1.9, 0.1, 0x2f5a7a], [0.9, -0.8, 0x9a3b30]] as const) {
    rucksack(k, x, z, tone);
    // Esterilla enrollada.
    k.add(k.spot(x, z, x * 2), new THREE.CylinderGeometry(0.075, 0.075, 0.42, 12).rotateZ(Math.PI / 2), k.mats.cloth(0x6f8a8c), 0, 0.5, -0.02);
  }
  const staff = k.spot(-1.2, 0.9, 0.4);
  k.rod(staff, k.mats.timber(0x8a5f38), 0.014, 1.6, 0, 0.03, 0).rotation.z = Math.PI / 2;
}

function pedestal(k: Kit): void {
  const cap = k.spot(1.1, 1.3, 0.4);
  k.add(cap, new THREE.CylinderGeometry(0.17, 0.12, 0.09, 18, 1, true), k.mats.cloth(0x3b3a40), 0, 0.05, 0);
  k.rod(cap, k.mats.cloth(0x2f2b30), 0.12, 0.01, 0, 0.012, 0);
  for (let i = 0; i < 6; i += 1) k.rod(cap, k.mats.solid(0xd9b04a, 0.3, 0.8), 0.013, 0.004, ((i * 5) % 7) * 0.02 - 0.06, 0.022, ((i * 3) % 5) * 0.025 - 0.05);
  const sign = k.spot(-1, 0.9, 0.3);
  k.board(sign, 'UNA MONEDA Y DESPIERTA', 0.72, 0.52, 0, 0.42, 0.03).rotation.x = -0.25;
  k.box(sign, k.mats.timber(0x8a6a44), 0.03, 0.5, 0.03, 0, 0.22, -0.12).rotation.x = 0.35;
  // Cerco de tiza alrededor del hidalgo.
  const chalk = k.mats.solid(0xf0ece0, 0.9);
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * Math.PI * 2;
    k.box(k.spot(Math.sin(a) * 0.65, Math.cos(a) * 0.65, a), chalk, 0.13, 0.006, 0.045, 0, 0.012, 0);
  }
}

const SETS: Partial<Record<NonNullable<CornerDef['set']>, (k: Kit) => void>> = { obra, rodaje, mercado, fiesta, reparto, mudanza, tertulia, apuntes, mochilas, pedestal, esterillas, picnic, telescopio, paella, salud, mural, vasitos, botellon, pilon };

/** Decorado montado: se puede recoger entero o pieza a pieza. */
export class SetPiece {
  private readonly gone = new Set<number>();
  private readonly whole = new Map<THREE.BufferGeometry, THREE.TypedArray>();

  constructor(readonly root: THREE.Object3D, readonly parts: readonly Vec2[]) {}

  /** Pone o quita una pieza. */
  show(part: number, on: boolean): void {
    if (this.gone.has(part) !== on) return;
    if (on) this.gone.delete(part);
    else this.gone.add(part);
    for (const child of this.root.children) {
      const mesh = child as THREE.Mesh;
      const runs = (mesh.userData.runs as PartRun[] | undefined)?.filter((run) => run.part === part);
      if (!runs) mesh.visible = !this.gone.has(mesh.userData.part as number);
      else if (runs.length > 0) {
        const index = mesh.geometry.index!;
        let full = this.whole.get(mesh.geometry);
        if (!full) this.whole.set(mesh.geometry, full = index.array.slice() as THREE.TypedArray);
        for (const { start, count } of runs) {
          // Triángulos sin área: no se dibujan, y la malla sigue siendo una.
          if (on) index.array.set(full.subarray(start, start + count), start);
          else index.array.fill(0, start, start + count);
        }
        index.needsUpdate = true;
      }
    }
  }
}

/** Agrupa lo que está junto en piezas que se cogen de una vez, y anota de cuál es cada malla y cada estorbo. */
export function partsOf(root: THREE.Object3D, solids: Solid[]): Vec2[] {
  const near = 0.5;
  const piles: THREE.Object3D[][] = [];
  for (const g of root.children) {
    const touching = piles.filter((pile) => pile.some((o) => Math.hypot(o.position.x - g.position.x, o.position.z - g.position.z) < near));
    const pile = [g, ...touching.flat()];
    for (const old of touching) piles.splice(piles.indexOf(old), 1);
    piles.push(pile);
  }
  const parts = piles.map((pile, part) => {
    for (const g of pile) g.traverse((node) => { node.userData.part = part; });
    return { x: pile.reduce((n, g) => n + g.position.x, 0) / pile.length, z: pile.reduce((n, g) => n + g.position.z, 0) / pile.length };
  });
  for (const s of solids) {
    const [x, z] = [s.poly.reduce((n, p) => n + p.x, 0) / s.poly.length, s.poly.reduce((n, p) => n + p.z, 0) / s.poly.length];
    const off = parts.map((p) => Math.hypot(p.x - x, p.z - z));
    s.part = off.indexOf(Math.min(...off));
  }
  return parts;
}

/** Monta el decorado de un rincón y devuelve lo que estorba al paso. */
export function addSetPiece(parent: THREE.Object3D, mats: Materials, at: CornerDef, y: number, ground: (x: number, z: number) => number = () => y): Solid[] {
  const k = new Kit(parent, mats, at, ground);
  SETS[at.set!]?.(k);
  for (const c of at.cast) {
    if (!c.seated) continue;
    if (c.does[0] !== 'drum') {
      k.chair(c.at[0], c.at[1], c.turn, at.set === 'corro' ? 0x7a5434 : 0x5a3a24);
      continue;
    }
    // El cajón hace de asiento.
    const g = k.spot(c.at[0], c.at[1], c.turn);
    k.box(g, mats.timber(0xb07a42, 0.5), 0.34, 0.46, 0.32, 0, 0.23, -0.02);
    k.add(g, new THREE.CircleGeometry(0.055, 16).rotateY(Math.PI), mats.solid(0x1a1410, 1), 0, 0.27, -0.182);
    k.solid(c.at[0], c.at[1], 0.34, 0.32, 0.5, c.turn);
  }
  if (at.set === 'corro') {
    // Funda abierta de la guitarra, con cuatro monedas.
    const c = k.spot(-3.4, 2.4, 0.4);
    k.add(c, new THREE.CapsuleGeometry(0.17, 0.75, 4, 14).rotateZ(Math.PI / 2).scale(1, 0.35, 1), mats.solid(0x6b3f28, 0.6), 0, 0.06, 0);
    k.add(c, new THREE.CapsuleGeometry(0.13, 0.72, 4, 14).rotateZ(Math.PI / 2).scale(1, 0.2, 1), mats.cloth(0x8c2f3a), 0, 0.105, 0);
    k.solid(-3.4, 2.4, 1, 0.35, 0.15, 0.4);
  }
  return k.solids;
}
