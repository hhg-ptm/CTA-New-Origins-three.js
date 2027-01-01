import * as THREE from 'three';
import type { Materials } from '../render/materials';
import { POND } from '../render/water';
import type { P3, Sculpture } from './sculpture';

/**
 * Estatuas de la ciudad, modeladas a mano con la postura, la ropa y el pedestal de cada una.
 * Proporciones tomadas de fotos libres (Wikimedia Commons, CC0) y del catálogo del Ayuntamiento.
 */

type Mat = THREE.Material;
type Build = (s: Sculpture, mats: Materials, r: number) => void;
type Profile = readonly (readonly [number, number])[];

/** Bronce de calle: con pátina mate, que muy metálico sale negro sin nada que reflejar. */
const bronzeOf = (mats: Materials, color: number): Mat => mats.solid(new THREE.Color(color).multiplyScalar(1.7).getHex(), 0.55, 0.2);

interface Head {
  hair?: 'short' | 'bun' | 'long' | 'bald' | 'curlers';
  beard?: 'full' | 'moustache';
  /** Vuelta de la cabeza, en radianes. */
  turn?: number;
  nod?: number;
}

/** Cabeza con su cara: cráneo, mandíbula, nariz, cejas, orejas y pelo. `y` es la altura de la barbilla. */
function head(s: Sculpture, m: Mat, y: number, { hair = 'short', beard, turn = 0, nod = 0 }: Head = {}, z = 0.02): void {
  s.limb(m, [0, y - 0.09, z - 0.03], [0, y + 0.05, z - 0.01], 0.058, 0.054);
  const h = s.part(0, y, z, turn, 1, nod);
  h.ball(m, 0, 0.13, -0.005, 0.078, 0.105, 0.096);
  h.ball(m, 0, 0.055, 0.03, 0.055, 0.06, 0.058);
  h.taper(m, 0.036, 0.05, 0.016, 0.02, 0.055, 0, 0.085, 0.088);
  for (const x of [-1, 1]) {
    h.ball(m, x * 0.03, 0.15, 0.08, 0.026, 0.009, 0.018);
    h.ball(m, x * 0.079, 0.115, -0.005, 0.012, 0.028, 0.018);
  }
  h.ball(m, 0, 0.054, 0.08, 0.018, 0.006, 0.01);
  if (hair === 'short') h.ball(m, 0, 0.165, -0.025, 0.088, 0.088, 0.093);
  if (hair === 'bun') { h.ball(m, 0, 0.16, -0.022, 0.09, 0.092, 0.096); h.ball(m, 0, 0.14, -0.125, 0.05, 0.05, 0.045); }
  if (hair === 'long') { h.ball(m, 0, 0.165, -0.025, 0.094, 0.092, 0.097); h.ball(m, 0, 0.05, -0.06, 0.092, 0.13, 0.06); }
  if (hair === 'curlers') for (let i = 0; i < 5; i += 1) for (let j = -1; j <= 1; j += 1) h.ball(m, j * 0.052, 0.2 + Math.cos(i * 0.62 - 0.7) * 0.055, 0.05 - i * 0.045, 0.034, 0.026, 0.024);
  if (beard === 'full') h.ball(m, 0, 0.025, 0.05, 0.052, 0.07, 0.05);
  if (beard) h.ball(m, 0, 0.074, 0.09, 0.038, 0.011, 0.016);
}

const TORSO: Profile = [[0.155, 0.92], [0.15, 1.02], [0.148, 1.08], [0.175, 1.22], [0.19, 1.34], [0.178, 1.42], [0.11, 1.48], [0.06, 1.52]];

/** Tronco y hombros de una persona de 1,75 m, con los pies en el cero. */
function torso(s: Sculpture, m: Mat, wide = 1, profile: Profile = TORSO): void {
  s.lathe(m, profile.map(([r, h]) => [r * wide, h] as const), 0, 0, 0, 24).scale.z = 0.7;
  s.limb(m, [-0.165 * wide, 1.415, 0], [0.165 * wide, 1.415, 0], 0.066, 0.066);
}

/** Brazo por el codo hasta la mano. `r` es el grueso de la manga. */
function arm(s: Sculpture, m: Mat, side: 1 | -1, elbow: P3, hand: P3, r = 0.055, bare = false): void {
  const w = r > 0.055 ? 0.19 : 0.185;
  s.limb(m, [side * w, 1.405, 0], elbow, r + 0.008, r * (bare ? 0.75 : 0.95));
  s.limb(m, elbow, hand, r * (bare ? 0.72 : 0.92), bare ? 0.027 : r * 0.72);
  const d = new THREE.Vector3(hand[0] - elbow[0], hand[1] - elbow[1], hand[2] - elbow[2]).normalize();
  s.ball(m, hand[0] + d.x * 0.055, hand[1] + d.y * 0.055, hand[2] + d.z * 0.055, 0.032, 0.036, 0.034);
  s.limb(m, [hand[0] + d.x * 0.06, hand[1] + d.y * 0.06, hand[2] + d.z * 0.06], [hand[0] + d.x * 0.13, hand[1] + d.y * 0.13, hand[2] + d.z * 0.13], 0.024, 0.014);
}

/** Pierna de la cadera al pie, con su zapato. */
function leg(s: Sculpture, m: Mat, hip: P3, knee: P3, foot: P3, r = 0.075, calf = 0.05): void {
  s.limb(m, hip, knee, r, r * 0.74);
  s.limb(m, knee, [foot[0], foot[1] + 0.09, foot[2]], r * 0.76, calf);
  shoe(s, m, foot);
}

function shoe(s: Sculpture, m: Mat, [x, y, z]: P3): void {
  s.ball(m, x * 1.08, y + 0.035, z + 0.055, 0.045, 0.036, 0.125, [0, x * 1.6, 0]);
  s.ball(m, x, y + 0.055, z - 0.01, 0.042, 0.055, 0.05);
}

/** Espada envainada o en alto, con su cruz y su pomo. */
function sword(s: Sculpture, m: Mat, from: P3, to: P3): void {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  const d = b.clone().sub(a).normalize();
  s.limb(m, from, to, 0.02, 0.01);
  const side = new THREE.Vector3(0, 0, 1).cross(d).normalize().multiplyScalar(0.11);
  s.limb(m, [a.x + side.x, a.y + side.y, a.z + side.z], [a.x - side.x, a.y - side.y, a.z - side.z], 0.014, 0.014);
  s.limb(m, from, [a.x - d.x * 0.13, a.y - d.y * 0.13, a.z - d.z * 0.13], 0.016, 0.024);
}

/** Lápida o placa con renglones, mirando a +Z. */
function plaque(s: Sculpture, mats: Materials, w: number, h: number, x: number, y: number, z: number, color = 0x3a3d3b): void {
  s.box(mats.solid(color, 0.5, 0.3), w, h, 0.03, x, y, z);
  const line = mats.solid(0x9a9684, 0.7);
  for (let i = 0; i < 4; i += 1) s.box(line, w * (0.78 - (i % 2) * 0.18), h * 0.06, 0.008, x, y + h * (0.76 - i * 0.18), z + 0.017);
}

/** Alfonso IX: estanque ochavado con faldón de lajas, pilar en cruz, el rey en lo alto y las figuras de la Guerra y la Paz. */
const alfonso: Build = (s, mats) => {
  const concrete = mats.solid(0x8d8168, 0.95);
  const slab = mats.solid(0x6f6654, 0.95);
  const shingle = mats.solid(0x8f8878, 0.9);
  const bronze = bronzeOf(mats, 0x47564e);
  const water = POND;
  const turned = (mesh: THREE.Mesh): void => { mesh.rotation.y = Math.PI / 8; };
  turned(s.add(new THREE.CylinderGeometry(7.5, 7.5, 0.35, 8), concrete, 0, 0.1, 0));
  turned(s.add(new THREE.CylinderGeometry(7.25, 7.25, 0.06, 8), water, 0, 0.27, 0));
  turned(s.add(new THREE.CylinderGeometry(6.1, 6.1, 1, 8), mats.solid(0x3f4a42, 0.85), 0, 0.6, 0));
  // Hiladas de lajas, montadas como un tejado, por las que resbala el agua.
  for (let i = 0; i < 9; i += 1) {
    const r = 6.55 - i * 0.29;
    turned(s.add(new THREE.CylinderGeometry(r - 0.27, r, 0.17, 8), i % 2 ? shingle : mats.solid(0x7f7a6c, 0.9), 0, 1.08 + i * 0.125, 0));
  }
  turned(s.add(new THREE.CylinderGeometry(3.9, 3.9, 0.1, 8), water, 0, 2.16, 0));
  s.box(concrete, 2.4, 3.6, 2.4, 0, 1.7, 0);
  // Losa volada de hormigón encofrado con tabla.
  s.box(slab, 5.2, 1.35, 4.6, 0, 5.3, 0);
  for (let i = 0; i < 26; i += 1) {
    const x = -2.5 + i * 0.2;
    for (const z of [-1, 1]) s.box(i % 3 ? slab : concrete, 0.1, 1.33, 0.05, x, 5.31, z * 2.31);
    if (i < 23) for (const u of [-1, 1]) s.box(i % 3 ? slab : concrete, 0.05, 1.33, 0.1, u * 2.61, 5.31, -2.2 + i * 0.2);
  }
  s.box(concrete, 2, 0.4, 2, 0, 6.65, 0);
  s.box(mats.solid(0x9c9078, 0.95), 1.75, 1.75, 1.75, 0, 7.05, 0);
  for (let i = 0; i < 7; i += 1) for (const z of [-1, 1]) s.box(slab, 0.05, 1.2, 0.04, -0.72 + i * 0.24, 7.15, z * 0.88);
  s.box(mats.solid(0xa99a78, 0.9), 1.85, 0.36, 1.85, 0, 8.8, 0);
  for (let i = 0; i < 9; i += 1) if (i !== 7) s.box(mats.solid(0x4c4334, 0.8), 0.07, 0.16, 0.02, -0.6 + i * 0.15, 8.9, 0.93);
  // El rey: manto recogido, túnica larga, corona y la espada sujeta contra el pecho.
  const k = s.part(0, 9.16, 0, 0, 1.62);
  k.box(bronze, 0.72, 0.05, 0.6, 0, 0, 0);
  k.drape(bronze, [[0.27, 0.12], [0.25, 0.4], [0.2, 0.8], [0.165, 1.04], [0.2, 1.3], [0.12, 1.46]], { folds: 8, deep: 0.13, sweep: 0.08 });
  for (const x of [-0.1, 0.1]) shoe(k, bronze, [x, 0.04, 0.08 + x * 0.4]);
  torso(k, bronze, 1.12);
  // Manto por la espalda y sobre un hombro.
  k.drape(bronze, [[0.33, 0.24], [0.3, 0.7], [0.25, 1.15], [0.235, 1.38], [0.12, 1.5]], { folds: 6, deep: 0.16, z: -0.1, flat: 0.62, sweep: -0.1 });
  k.bar(bronze, [[-0.24, 1.42, 0.02], [-0.12, 1.3, 0.17], [0.06, 1.08, 0.2], [0.22, 0.84, 0.13]], 0.055);
  arm(k, bronze, -1, [-0.3, 1.14, 0.08], [-0.1, 1.2, 0.24], 0.07);
  arm(k, bronze, 1, [0.31, 1.13, 0.06], [0.12, 1.1, 0.25], 0.07);
  sword(k, bronze, [0.1, 1.22, 0.28], [0.2, 0.5, 0.26]);
  head(k, bronze, 1.56, { hair: 'long', beard: 'full', turn: 0.35 });
  const crown = k.part(0, 1.775, 0, 0.35);
  crown.lathe(bronze, [[0.093, 0], [0.1, 0.05], [0.094, 0.055], [0.088, 0.01]], 0, 0, 0, 20);
  for (let i = 0; i < 8; i += 1) crown.taper(bronze, 0.045, 0.014, 0.008, 0.01, 0.055, Math.cos((i / 8) * 6.283) * 0.097, 0.045, Math.sin((i / 8) * 6.283) * 0.097);
  // La Guerra: arquero con una rodilla en alto que tira hacia fuera.
  s.box(concrete, 1.5, 1.05, 1.5, 1.7, 1.75, 1.7);
  const w = s.part(1.7, 2.8, 1.7, Math.PI / 4 + 0.5, 1.7);
  w.ball(bronze, 0, 0.1, 0, 0.32, 0.14, 0.3);
  leg(w, bronze, [0.09, 0.62, 0], [0.16, 0.74, 0.4], [0.14, 0.24, 0.42], 0.09, 0.055);
  leg(w, bronze, [-0.09, 0.62, 0], [-0.14, 0.34, 0.26], [-0.12, 0.14, -0.14], 0.09, 0.055);
  w.drape(bronze, [[0.27, 0.3], [0.21, 0.55], [0.16, 0.74]], { folds: 6, deep: 0.2 });
  const chest = w.part(0, -0.36, 0, 0.5);
  torso(chest, bronze, 1.05);
  arm(chest, bronze, 1, [0.44, 1.52, 0.02], [0.68, 1.62, 0.05], 0.05, true);
  arm(chest, bronze, -1, [-0.44, 1.38, -0.06], [-0.18, 1.42, 0.12], 0.05, true);
  chest.bar(bronze, [[0.86, 2.3, 0.05], [0.93, 1.98, 0.05], [0.78, 1.64, 0.05], [0.86, 1.26, 0.05], [0.68, 0.9, 0.05]], 0.016);
  chest.limb(bronze, [-0.16, 1.42, 0.12], [1.02, 1.74, 0.05], 0.01, 0.01);
  chest.limb(bronze, [-0.12, 1.2, -0.16], [-0.26, 1.62, -0.2], 0.05, 0.06);
  head(chest, bronze, 1.56, { hair: 'long', turn: 1.1 });
  // La Paz: mujer sentada, con una rama en alto.
  s.box(concrete, 1.5, 0.95, 1.5, -1.7, 1.75, -1.7);
  const p = s.part(-1.7, 2.7, -1.7, Math.PI + Math.PI / 4, 1.7);
  seated(p, bronze, { skirt: true });
  arm(p, bronze, 1, [0.36, 1.36, 0.1], [0.42, 1.7, 0.16], 0.052, true);
  arm(p, bronze, -1, [-0.27, 1.12, 0.1], [-0.12, 0.98, 0.3], 0.052, true);
  p.bar(bronze, [[0.42, 1.6, 0.16], [0.44, 1.9, 0.2], [0.4, 2.12, 0.26]], 0.012);
  for (let i = 0; i < 6; i += 1) p.ball(bronze, 0.43 + (i % 2 ? 0.05 : -0.05), 1.78 + i * 0.06, 0.2 + i * 0.01, 0.045, 0.016, 0.02, [0, 0, i % 2 ? 0.6 : -0.6]);
  head(p, bronze, 1.56, { hair: 'bun' });
  // Surtidores del estanque.
  const spray = mats.solid(0xdfeaea, 0.3);
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2 + 0.2;
    s.limb(spray, [Math.cos(a) * 3.3, 2.15, Math.sin(a) * 3.3], [Math.cos(a) * 3.15, 3.6 + (i % 2) * 0.5, Math.sin(a) * 3.15], 0.03, 0.012).castShadow = false;
  }
  // Setos en ondas alrededor.
  hedge(s, mats, 9.4, 10.2, 0.75, 8);
};

/** Corona de seto recortado, en lóbulos. */
function hedge(s: Sculpture, mats: Materials, r0: number, r1: number, h: number, lobes: number): void {
  const green = mats.solid(0x4c6b34, 0.95);
  const n = lobes * 7;
  for (let i = 0; i < n; i += 1) {
    if (i % 7 === 3) continue;
    const a = (i / n) * Math.PI * 2;
    const r = r0 + (r1 - r0) * Math.abs(Math.sin((a * lobes) / 2));
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    s.box(green, 1.02 + (r1 - r0) * 0.5, h, 0.62, x, s.floor(x, z) - 0.05, z, Math.PI / 2 - a);
  }
}

/** Cuerpo sentado a 0,45 m del suelo, con la cabeza y los brazos por poner. */
function seated(s: Sculpture, m: Mat, { skirt = false } = {}): void {
  s.box(m, 0.5, 0.46, 0.44, 0, 0, -0.12);
  torso(s, m);
  if (skirt) {
    s.ball(m, 0, 0.66, 0.12, 0.25, 0.17, 0.32);
    s.drape(m, [[0.25, 0.02], [0.24, 0.3], [0.2, 0.62]], { folds: 7, deep: 0.16, z: 0.34, flat: 0.62 });
    s.lathe(m, [[0.2, 0.6], [0.18, 0.95], [0.15, 1.08]], 0, 0, -0.03, 20).scale.z = 0.75;
    for (const x of [-0.09, 0.09]) shoe(s, m, [x, 0, 0.5]);
    return;
  }
  for (const x of [-0.11, 0.11]) leg(s, m, [x, 0.72, 0], [x * 1.4, 0.68, 0.42], [x * 1.3, 0, 0.44], 0.1, 0.062);
  s.ball(m, 0, 0.76, 0, 0.2, 0.17, 0.18);
}

/** Nezahualcóyotl, «el Indio»: brazo tendido, casco, manto abierto y un códice en la otra mano, sobre peana de piedra. */
const indio: Build = (s, mats) => {
  const stone = mats.solid(0xc7a873, 0.92);
  const bronze = bronzeOf(mats, 0x6a5440);
  s.taper(stone, 3.6, 3.6, 2.5, 2.5, 1.45, 0, 0, 0);
  s.add(new THREE.CylinderGeometry(1.24, 1.34, 1.7, 8), stone, 0, 2.3, 0, [0, Math.PI / 8, 0]);
  plaque(s, mats, 0.75, 0.55, 0, 2.05, 1.2, 0x9b9a94);
  const f = s.part(0, 3.15, 0, 0, 2.25);
  f.box(bronze, 0.7, 0.04, 0.6, 0, 0, 0);
  // Pantorrillas con grebas de escamas.
  leg(f, bronze, [-0.1, 0.88, 0], [-0.14, 0.48, 0.05], [-0.15, 0.04, 0.02], 0.09, 0.06);
  leg(f, bronze, [0.1, 0.88, 0], [0.13, 0.48, 0.1], [0.14, 0.04, 0.12], 0.09, 0.06);
  for (const [x, z] of [[-0.145, 0.04], [0.135, 0.11]] as const) for (let i = 0; i < 4; i += 1) f.lathe(bronze, [[0.082 - i * 0.004, 0], [0.068, 0.07]], x, 0.42 - i * 0.075, z, 14);
  // Faldellín, torso desnudo y manto.
  f.drape(bronze, [[0.22, 0.62], [0.2, 0.8], [0.16, 0.98]], { folds: 10, deep: 0.08 });
  f.box(bronze, 0.13, 0.4, 0.03, 0, 0.5, 0.17);
  torso(f, bronze, 1.12);
  for (const x of [-0.075, 0.075]) f.ball(bronze, x, 1.3, 0.1, 0.085, 0.06, 0.05);
  f.bar(bronze, [[-0.2, 1.45, 0.05], [0, 1.28, 0.17], [0.16, 1.02, 0.15], [0.24, 0.7, 0.1]], 0.05);
  cape(f, bronze, 0.34, 0.12);
  f.ball(bronze, -0.17, 1.47, 0.05, 0.06, 0.05, 0.05);
  arm(f, bronze, -1, [-0.45, 1.47, 0.12], [-0.72, 1.6, 0.22], 0.06, true);
  f.limb(bronze, [-0.5, 1.49, 0.14], [-0.6, 1.54, 0.18], 0.062, 0.055);
  for (let i = 0; i < 4; i += 1) f.limb(bronze, [-0.79, 1.64, 0.22 + i * 0.022], [-0.9, 1.72 - i * 0.016, 0.2 + i * 0.045], 0.014, 0.009);
  arm(f, bronze, 1, [0.33, 1.16, 0.08], [0.42, 0.98, 0.26], 0.06, true);
  // Códice desplegado.
  f.limb(bronze, [0.36, 0.95, 0.32], [0.62, 0.99, 0.26], 0.032, 0.032);
  f.bar(bronze, [[0.49, 0.96, 0.31], [0.51, 0.8, 0.34], [0.48, 0.64, 0.3], [0.52, 0.5, 0.33]], 0.02).scale.set(1, 1, 1);
  for (let i = 0; i < 7; i += 1) f.box(bronze, 0.24, 0.085, 0.018, 0.5 + Math.sin(i * 0.9) * 0.012, 0.46 + i * 0.07, 0.31 + Math.cos(i * 0.9) * 0.012, -0.2);
  head(f, bronze, 1.56, { hair: 'long', nod: -0.12 });
  // Casco redondo que baja hasta la nuca.
  f.lathe(bronze, [[0.108, 0], [0.104, 0.04], [0.09, 0.1], [0.055, 0.155], [0, 0.18]], 0, 1.7, 0, 20);
};

/** Manto abierto por delante, que cuelga de los hombros. */
function cape(s: Sculpture, m: Mat, wide: number, low: number): void {
  const g = new THREE.CylinderGeometry(0.2, wide, 1.46 - low, 30, 8, true, Math.PI * 0.32, Math.PI * 1.36);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    const a = Math.atan2(p.getX(i), p.getZ(i));
    const t = 0.5 - p.getY(i) / (1.46 - low);
    const k = 1 + 0.13 * t * Math.cos(a * 9);
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k * 0.72 - t * 0.05);
  }
  g.computeVertexNormals();
  // Las dos caras: se ve por dentro.
  const inside = g.clone();
  const index = inside.getIndex()!;
  for (let i = 0; i < index.count; i += 3) { const a = index.getX(i); index.setX(i, index.getX(i + 1)); index.setX(i + 1, a); }
  inside.computeVertexNormals();
  for (const one of [g, inside]) s.add(one, m, 0, low + (1.46 - low) / 2, 0);
}

/** El minero: gorra, camisa remangada, carburo en una mano y fiambrera en la otra, sobre un dado de granito. */
const minero: Build = (s, mats) => {
  const bronze = bronzeOf(mats, 0x56615a);
  s.box(mats.solid(0xb9ac92, 0.95), 1.35, 1.45, 1.35, 0, 0, 0);
  plaque(s, mats, 0.34, 0.24, 0, 1.05, 0.68);
  const legs = s.part(0, 1.45, 0, 0, 1.12);
  legs.box(bronze, 0.7, 0.07, 0.6, 0, 0, 0);
  const f = workman(legs, bronze, 0.07);
  arm(f, bronze, -1, [-0.3, 1.2, -0.02], [-0.31, 0.93, 0.08], 0.062, true);
  arm(f, bronze, 1, [0.29, 1.2, -0.02], [0.32, 0.94, 0.06], 0.062, true);
  // Carburo colgado de su asa.
  f.bar(bronze, [[-0.36, 0.7, 0.1], [-0.32, 0.86, 0.1], [-0.28, 0.7, 0.1]], 0.008);
  f.lathe(bronze, [[0.055, 0], [0.055, 0.1], [0.035, 0.12], [0.035, 0.16], [0, 0.18]], -0.32, 0.55, 0.1, 14);
  f.limb(bronze, [-0.32, 0.67, 0.14], [-0.32, 0.7, 0.2], 0.012, 0.022);
  f.box(bronze, 0.13, 0.2, 0.26, 0.34, 0.6, 0.06);
  f.bar(bronze, [[0.34, 0.8, -0.02], [0.33, 0.87, 0.06], [0.34, 0.8, 0.14]], 0.01);
  head(f, bronze, 1.56, { turn: 0.25 });
  const cap = f.part(0, 1.78, 0.02, 0.25);
  cap.ball(bronze, 0, 0, -0.015, 0.115, 0.05, 0.125);
  cap.ball(bronze, 0, -0.02, 0.1, 0.07, 0.012, 0.06);
};

/** Pantalón, camisa y cinturón de un hombre de pie. */
function workman(s: Sculpture, m: Mat, y: number): Sculpture {
  leg(s, m, [-0.09, 0.98, 0], [-0.11, 0.54, 0.03], [-0.12, y, -0.02], 0.1, 0.075);
  leg(s, m, [0.09, 0.98, 0], [0.12, 0.54, 0.07], [0.14, y, 0.08], 0.1, 0.075);
  const up = s.part(0, 0.06, 0);
  up.ball(m, 0, 0.94, 0, 0.17, 0.12, 0.125);
  torso(up, m, 1.08);
  up.lathe(m, [[0.17, 0], [0.17, 0.05]], 0, 0.98, 0, 20).scale.z = 0.76;
  for (const x of [-0.045, 0.045]) up.limb(m, [x, 1.5, 0.06], [x * 1.9, 1.4, 0.115], 0.018, 0.016);
  return up;
}

/** La jota: ella con mantón, refajo y mandil; él con chaleco, faja y calzón. */
const redoble: Build = (s, mats) => {
  const bronze = bronzeOf(mats, 0x5d5146);
  s.box(mats.surface('granite'), 2.3, 0.5, 1.4, 0, 0, 0);
  s.box(bronze, 1.7, 0.07, 0.85, 0, 0.5, -0.15);
  plaque(s, mats, 0.7, 0.42, 0, 0.04, 0.7, 0x33383a);
  const she = s.part(-0.4, 0.57, -0.15, 0.22);
  she.drape(bronze, [[0.36, 0.2], [0.35, 0.3], [0.31, 0.34], [0.3, 0.6], [0.24, 0.9], [0.145, 1.06]], { folds: 14, deep: 0.1, flat: 0.95 });
  she.box(bronze, 0.3, 0.5, 0.02, 0, 0.48, 0.28).rotation.x = -0.16;
  for (const x of [-0.08, 0.08]) { she.limb(bronze, [x, 0.3, 0], [x, 0.1, 0], 0.05, 0.04); shoe(she, bronze, [x, 0, 0]); }
  torso(she, bronze, 0.94);
  // Mantón cruzado al pecho.
  she.drape(bronze, [[0.27, 1.08], [0.24, 1.3], [0.12, 1.49]], { folds: 7, deep: 0.1, flat: 0.72 });
  she.bar(bronze, [[-0.18, 1.42, 0.08], [0, 1.22, 0.2], [0.1, 1.06, 0.17]], 0.04);
  arm(she, bronze, -1, [-0.32, 1.17, 0.02], [-0.18, 1.32, 0.2], 0.05);
  arm(she, bronze, 1, [0.31, 1.12, 0.05], [0.36, 0.98, 0.2], 0.05);
  head(she, bronze, 1.54, { hair: 'bun', turn: 0.3 });
  const he = s.part(0.4, 0.57, -0.15, -0.22);
  leg(he, bronze, [-0.09, 0.9, 0], [-0.1, 0.48, 0.05], [-0.11, 0, 0], 0.085, 0.05);
  leg(he, bronze, [0.09, 0.9, 0], [0.12, 0.48, 0.09], [0.16, 0, 0.1], 0.085, 0.05);
  he.ball(bronze, 0, 0.9, 0, 0.16, 0.12, 0.12);
  torso(he, bronze, 1.03);
  he.lathe(bronze, [[0.165, 0], [0.17, 0.06], [0.165, 0.13]], 0, 0.94, 0, 20).scale.z = 0.74;
  for (const x of [-1, 1]) he.limb(bronze, [x * 0.1, 1.46, 0.07], [x * 0.07, 1.06, 0.12], 0.03, 0.03);
  arm(he, bronze, -1, [-0.3, 1.13, 0.05], [-0.36, 0.98, 0.2], 0.055);
  arm(he, bronze, 1, [0.33, 1.15, -0.04], [0.2, 0.98, 0.05], 0.055);
  head(he, bronze, 1.54, { turn: -0.3 });
};

/** La enfermera: cofia, bata abrochada con cinturón y la jeringuilla en la mano, sobre pedestal ochavado. */
const enfermera: Build = (s, mats) => {
  const bronze = bronzeOf(mats, 0x55705f);
  const granite = mats.solid(0xb6b4ad, 0.9);
  s.add(new THREE.CylinderGeometry(0.72, 0.72, 1.3, 6), granite, 0, 0.65, 0, [0, Math.PI / 6, 0]);
  plaque(s, mats, 0.55, 0.6, 0, 0.45, 0.625, 0xd9d8d2);
  const f = s.part(0, 1.3, 0, 0, 1.12);
  f.box(bronze, 0.62, 0.05, 0.5, 0, 0, 0);
  for (const x of [-0.075, 0.075]) { f.limb(bronze, [x, 0.55, 0], [x, 0.14, x * 0.5], 0.056, 0.036); shoe(f, bronze, [x, 0.05, x * 0.5]); }
  f.drape(bronze, [[0.27, 0.45], [0.23, 0.7], [0.19, 0.9], [0.14, 1.06]], { folds: 7, deep: 0.08 });
  f.lathe(bronze, [[0.15, 0], [0.152, 0.055]], 0, 1.04, 0, 20).scale.z = 0.74;
  torso(f, bronze, 0.93);
  for (const x of [-0.065, 0.065]) f.ball(bronze, x, 1.28, 0.085, 0.065, 0.06, 0.05);
  for (let i = 0; i < 6; i += 1) f.ball(bronze, 0, 0.62 + i * 0.13, 0.185 - i * 0.012, 0.011);
  for (const x of [-1, 1]) f.limb(bronze, [x * 0.03, 1.5, 0.06], [x * 0.075, 1.4, 0.11], 0.02, 0.014);
  arm(f, bronze, -1, [-0.27, 1.13, -0.02], [-0.24, 0.9, 0.1], 0.05, true);
  arm(f, bronze, 1, [0.27, 1.13, 0.02], [0.2, 1.06, 0.24], 0.05, true);
  f.limb(bronze, [0.2, 1.06, 0.3], [0.22, 1.32, 0.34], 0.014, 0.004);
  head(f, bronze, 1.55, { hair: 'bun', turn: 0.2 });
  const cap = f.part(0, 1.75, -0.02, 0.2);
  cap.lathe(bronze, [[0.1, 0], [0.115, 0.05], [0.09, 0.075], [0, 0.085]], 0, 0, 0, 18);
};

/** La lavandera: la ropa doblada en la tabla, sobre la cabeza; el cubo en una mano y la otra en la cadera. */
const lavandera: Build = (s, mats) => {
  const bronze = bronzeOf(mats, 0x5c6a68);
  s.taper(bronze, 1.15, 0.95, 1.05, 0.85, 0.22, 0, 0, 0);
  const f = s.part(0, 0.22, 0, 0, 1.08);
  for (const x of [-0.09, 0.1]) { f.limb(bronze, [x, 0.3, 0], [x, 0.08, x * 0.6], 0.05, 0.036); shoe(f, bronze, [x, 0, x * 0.6]); }
  f.drape(bronze, [[0.235, 0.2], [0.225, 0.4], [0.2, 0.42]], { folds: 9, deep: 0.1 });
  f.drape(bronze, [[0.265, 0.34], [0.25, 0.6], [0.2, 0.92], [0.15, 1.07]], { folds: 10, deep: 0.07 });
  f.lathe(bronze, [[0.158, 0], [0.16, 0.05]], 0, 1.04, 0, 20).scale.z = 0.76;
  torso(f, bronze, 1.03);
  for (let i = 0; i < 5; i += 1) f.ball(bronze, 0, 1.12 + i * 0.075, 0.125 + (i < 3 ? i * 0.004 : 0), 0.011);
  f.lathe(bronze, [[0.12, 0], [0.085, 0.05]], 0, 1.44, 0.01, 18);
  arm(f, bronze, -1, [-0.29, 1.12, 0.02], [-0.31, 0.88, 0.1], 0.062);
  arm(f, bronze, 1, [0.34, 1.13, -0.05], [0.2, 0.97, 0.06], 0.062);
  // Cubo de cinc.
  f.bar(bronze, [[-0.42, 0.62, 0.12], [-0.34, 0.82, 0.12], [-0.26, 0.62, 0.12]], 0.008);
  f.lathe(bronze, [[0, 0], [0.1, 0], [0.145, 0.24], [0.155, 0.25], [0.15, 0.26], [0.135, 0.24], [0.1, 0.06]], -0.34, 0.38, 0.12, 20);
  head(f, bronze, 1.54, { hair: 'bun' });
  f.box(bronze, 0.52, 0.03, 0.3, 0, 1.79, 0.02);
  f.box(bronze, 0.03, 0.16, 0.3, -0.25, 1.8, 0.02);
  for (let i = 0; i < 4; i += 1) f.ball(bronze, 0.02 + (i % 2) * 0.02, 1.835 + i * 0.03, 0.02, 0.2 - i * 0.015, 0.026, 0.13);
};

/** Maceteros de hormigón de la isleta del Brocense: x, z y giro. */
const TROUGHS = [[-3.6, 3.4, 0.5], [-1.2, 4, 0], [1.4, 4, 0], [3.4, 3.4, -0.9], [-4, -0.6, 1.57], [-3.2, -3.5, 0.3], [-0.8, -4.2, 0], [1.9, -4.2, 0], [4.2, -0.4, 1.57]] as const;
/** Alcorques de las esquinas; los mismos sitios que en `tools/brocense.mjs`. */
const PITS = [[-5.1, 3.3], [-5.15, -2.9], [4.57, 2.8], [4.4, -3.9]] as const;

/** El Brocense: gorguera, jubón y calzas acuchilladas, leyendo un libro abierto, sobre un pilar de sillares en su redondel de césped. */
const brocense: Build = (s, mats) => {
  const bronze = bronzeOf(mats, 0x363c40);
  const stone = mats.solid(0xcdc6b4, 0.95);
  const joint = mats.solid(0x8f8a7c, 1);
  const kerb = mats.solid(0xb9b4a8, 0.95);
  const white = mats.solid(0xe4e1d8, 0.9);
  const concrete = mats.solid(0xbab5a8, 1);
  const earth = mats.solid(0x4d3d2c, 1);
  const green = mats.solid(0x5d7a35, 1);
  const leaf = mats.solid(0x4f6d2f, 1);
  const lawn = new THREE.CylinderGeometry(2.62, 2.62, 0.5, 40);
  s.add(lawn, green, 0, -0.12, 0);
  s.lathe(kerb, [[2.62, -0.3], [2.62, 0.17], [2.8, 0.17], [2.8, -0.3]]);
  // Basa de dos losas, cinco hiladas de sillar con su llaga y cornisa.
  s.box(stone, 1.95, 0.36, 1.95, 0, 0.1, 0);
  s.box(stone, 1.6, 0.16, 1.6, 0, 0.46, 0);
  for (let i = 0; i < 5; i += 1) {
    s.box(joint, 1.2, 0.03, 1.2, 0, 0.62 + i * 0.4, 0);
    s.box(stone, 1.26, 0.37, 1.26, 0, 0.65 + i * 0.4, 0);
  }
  s.box(stone, 1.42, 0.1, 1.42, 0, 2.62, 0);
  s.box(stone, 1.3, 0.12, 1.3, 0, 2.72, 0);
  plaque(s, mats, 0.7, 0.42, 0, 1.6, 0.645);
  TROUGHS.forEach(([x, z, turn], i) => {
    const y = s.floor(x, z);
    const pot = s.part(x, y, z, turn);
    pot.taper(concrete, 1.05, 0.36, 1.25, 0.5, 0.46, 0, 0, 0);
    pot.box(earth, 1.1, 0.02, 0.36, 0, 0.45, 0);
    for (let k = 0; k < 5; k += 1) pot.ball(leaf, -0.42 + k * 0.21, 0.58 + ((k * 7 + i) % 3) * 0.05, ((k + i) % 2) * 0.12 - 0.06, 0.17, 0.2, 0.17);
    if (i % 3 === 1) for (let k = 0; k < 4; k += 1) pot.ball(mats.solid(0xc2513a, 0.9), -0.35 + k * 0.23, 0.78, 0.05, 0.05, 0.05, 0.05);
  });
  for (const [x, z] of PITS) {
    const y = s.floor(x, z);
    s.box(earth, 1.3, 0.1, 1.3, x, y - 0.05, z);
    for (const side of [-0.72, 0.72]) { s.box(white, 1.6, 0.24, 0.16, x, y - 0.08, z + side); s.box(white, 0.16, 0.24, 1.28, x + side, y - 0.08, z); }
  }
  // Farolillo de dos globos, a la entrada.
  const [px, pz] = [1.2, 3.1];
  const low = s.floor(px, pz);
  const iron = mats.solid(0x23272a, 0.6, 0.4);
  s.limb(iron, [px, low, pz], [px, low + 1.35, pz], 0.05, 0.04);
  s.limb(iron, [px - 0.3, low + 1.3, pz], [px + 0.3, low + 1.3, pz], 0.025, 0.025);
  for (const x of [-0.3, 0.3]) s.ball(mats.solid(0xf0ede2, 0.3), px + x, low + 1.48, pz, 0.17, 0.17, 0.17);
  const f = s.part(0, 2.84, 0, 0, 1.12);
  f.box(bronze, 0.6, 0.04, 0.5, 0, 0, 0);
  leg(f, bronze, [-0.09, 0.85, 0], [-0.11, 0.48, 0.04], [-0.13, 0.04, 0], 0.075, 0.042);
  leg(f, bronze, [0.09, 0.85, 0], [0.11, 0.48, 0.06], [0.13, 0.04, 0.06], 0.075, 0.042);
  // Calzas abullonadas, faldilla del jubón y tronco.
  for (const x of [-1, 1]) for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    f.ball(bronze, x * 0.105 + Math.cos(a) * 0.075, 0.8, Math.sin(a) * 0.08, 0.05, 0.12, 0.05);
  }
  f.drape(bronze, [[0.215, 0.9], [0.18, 0.98], [0.15, 1.06]], { folds: 10, deep: 0.08 });
  torso(f, bronze, 1.05);
  for (const x of [-1, 1]) f.ball(bronze, x * 0.2, 1.4, 0, 0.09, 0.075, 0.085);
  for (let i = 0; i < 22; i += 1) {
    const a = (i / 22) * Math.PI * 2;
    f.ball(bronze, Math.cos(a) * 0.105, 1.51 + (i % 2) * 0.018, Math.sin(a) * 0.1 + 0.01, 0.026, 0.026, 0.03, [0, -a, 0]);
  }
  arm(f, bronze, -1, [-0.31, 1.13, 0.04], [-0.14, 1.2, 0.25], 0.062);
  arm(f, bronze, 1, [0.31, 1.13, 0.04], [0.14, 1.2, 0.25], 0.062);
  const book = f.part(0, 1.24, 0.32, 0, 1, 0.75);
  for (const x of [-1, 1]) book.box(bronze, 0.17, 0.03, 0.23, x * 0.085, 0, 0).rotation.z = x * 0.16;
  head(f, bronze, 1.57, { beard: 'full', nod: 0.2 });
};

/** La azafata: uniforme de falda recta, casquete y los brazos caídos, sobre un dado bajo. */
const azafata: Build = (s, mats) => {
  const bronze = bronzeOf(mats, 0x4b4640);
  s.box(mats.solid(0xb3a88f, 0.95), 1.15, 0.5, 0.8, 0, 0, 0);
  plaque(s, mats, 0.42, 0.26, 0.28, 0.12, 0.4, 0x44625a);
  s.box(bronze, 0.62, 0.12, 0.5, 0, 0.5, 0);
  const f = s.part(0, 0.62, 0, 0, 1.12);
  for (const x of [-0.06, 0.06]) { f.limb(bronze, [x, 0.62, 0], [x, 0.09, 0], 0.062, 0.034); shoe(f, bronze, [x, 0, 0]); }
  f.lathe(bronze, [[0.15, 0.55], [0.165, 0.7], [0.178, 0.86], [0.165, 0.96], [0.13, 1.07]], 0, 0, 0, 24).scale.z = 0.74;
  torso(f, bronze, 0.9);
  for (const x of [-0.06, 0.06]) f.ball(bronze, x, 1.28, 0.08, 0.06, 0.055, 0.048);
  f.bar(bronze, [[-0.1, 1.45, 0.07], [0, 1.38, 0.125], [0.1, 1.45, 0.07]], 0.014);
  for (const x of [-1, 1] as const) arm(f, bronze, x, [x * 0.24, 1.12, -0.01], [x * 0.23, 0.86, 0.05], 0.045, true);
  head(f, bronze, 1.55, { hair: 'bun' });
  f.lathe(bronze, [[0.088, 0], [0.09, 0.055], [0, 0.065]], 0, 1.745, -0.01, 18);
};

/** Mujer encinta, con las manos en el vientre, en su ruedo de arena. */
const embarazada: Build = (s, mats) => {
  const stone = mats.solid(0xd8d2c4, 0.8);
  s.box(mats.surface('granite'), 0.95, 0.4, 0.95, 0, 0, 0);
  const f = s.part(0, 0.4, 0, 0, 1.05);
  f.drape(stone, [[0.24, 0], [0.21, 0.4], [0.19, 0.8], [0.15, 1.08]], { folds: 7, deep: 0.08 });
  torso(f, stone, 0.92);
  f.ball(stone, 0, 1.03, 0.1, 0.165, 0.165, 0.165);
  for (const x of [-0.065, 0.065]) f.ball(stone, x, 1.27, 0.09, 0.065, 0.06, 0.055);
  arm(f, stone, -1, [-0.29, 1.12, 0.03], [-0.1, 1.08, 0.26], 0.048, true);
  arm(f, stone, 1, [0.29, 1.1, 0.03], [0.09, 0.93, 0.26], 0.048, true);
  head(f, stone, 1.54, { hair: 'long', nod: 0.22 });
};

/** Gabriel y Galán: el poeta sentado, con la capa sobre las piernas, en un pedestal con relieves. */
const estatua: Build = (s, mats) => {
  const stone = mats.solid(0xdcc99c, 0.92);
  const relief = mats.solid(0xd2bd8c, 0.95);
  const dark = mats.solid(0xb09a6c, 0.95);
  const bronze = bronzeOf(mats, 0x4a5c56);
  s.box(mats.surface('granite'), 3.7, 0.25, 4, 0, 0, 0);
  s.taper(stone, 3.2, 3.5, 3.05, 3.35, 0.7, 0, 0.25, 0);
  s.taper(stone, 2.75, 3.05, 2.2, 2.5, 2, 0, 0.95, 0);
  s.box(stone, 2.45, 0.16, 2.75, 0, 2.95, 0);
  s.box(relief, 2.3, 0.3, 2.6, 0, 3.11, 0);
  // Greca bajo la figura.
  for (let i = 0; i < 10; i += 1) for (const z of [-1, 1]) s.add(new THREE.ConeGeometry(0.1, 0.22, 3), dark, -1.02 + i * 0.227, 3.26, z * 1.3, [0, 0, i % 2 ? Math.PI : 0]);
  for (let i = 0; i < 11; i += 1) for (const x of [-1, 1]) s.add(new THREE.ConeGeometry(0.1, 0.22, 3), dark, x * 1.15, 3.26, -1.15 + i * 0.23, [0, Math.PI / 2, i % 2 ? Math.PI : 0]);
  // En un costado, el relieve de los pastores con la vaca; delante, el escudo.
  for (const side of [-1, 1]) {
    const panel = s.part(side * 1.27, 1.75, 0, (side * Math.PI) / 2, 1, -0.135);
    panel.box(dark, 1.7, 0.95, 0.03, 0, -0.45, 0);
    panel.box(relief, 1.6, 0.85, 0.05, 0, -0.4, 0);
    panel.ball(stone, -0.25, 0.12, 0.05, 0.42, 0.17, 0.06);
    panel.ball(stone, 0.22, 0.13, 0.05, 0.12, 0.1, 0.05);
    for (const x of [-0.55, -0.42, 0.02, 0.12]) panel.limb(stone, [x, 0, 0.05], [x, -0.25, 0.05], 0.03, 0.022);
    for (const [x, y] of [[-0.12, -0.1], [0.5, -0.02]] as const) {
      panel.ball(stone, x, y + 0.24, 0.08, 0.065, 0.08, 0.05);
      panel.ball(stone, x, y + 0.02, 0.07, 0.12, 0.16, 0.06);
      panel.limb(stone, [x, y - 0.12, 0.08], [x + 0.22, y - 0.18, 0.08], 0.055, 0.04);
    }
  }
  const arms = s.part(0, 1.6, 1.4, 0, 1, -0.135);
  arms.box(dark, 0.95, 1.05, 0.03, 0, -0.4, 0);
  arms.box(stone, 0.8, 0.75, 0.05, 0, -0.18, 0);
  arms.ball(stone, 0, -0.18, 0.005, 0.4, 0.2, 0.03);
  arms.box(relief, 0.26, 0.5, 0.05, -0.18, -0.14, 0.02);
  for (const x of [-0.27, -0.18, -0.09]) arms.box(relief, 0.05, 0.1, 0.05, x, 0.36, 0.02);
  arms.limb(relief, [0.18, -0.12, 0.04], [0.2, 0.28, 0.04], 0.07, 0.06);
  arms.ball(relief, 0.2, 0.38, 0.04, 0.08, 0.08, 0.04);
  const f = s.part(0, 3.41, -0.15, 0, 1.6);
  f.box(bronze, 0.75, 0.05, 0.95, 0, 0, 0.12);
  seated(f, bronze);
  // Capa por los hombros que baja hasta el suelo, y sobre las rodillas.
  cape(f, bronze, 0.42, 0.05);
  f.drape(bronze, [[0.3, 0.12], [0.28, 0.45], [0.24, 0.76]], { folds: 6, deep: 0.13, z: 0.24, flat: 0.72 });
  for (const x of [-1, 1]) {
    f.limb(bronze, [x * 0.05, 1.5, 0.06], [x * 0.11, 1.12, 0.14], 0.035, 0.045);
    f.limb(bronze, [x * 0.21, 1.42, 0.02], [x * 0.3, 0.95, 0.12], 0.09, 0.1);
  }
  arm(f, bronze, -1, [-0.31, 1.06, 0.1], [-0.12, 0.88, 0.38], 0.07);
  arm(f, bronze, 1, [0.32, 1.04, 0.1], [0.2, 0.84, 0.42], 0.07);
  const book = f.part(-0.02, 0.86, 0.4, 0.2, 1, 0.5);
  book.box(bronze, 0.2, 0.035, 0.28, 0, 0, 0);
  head(f, bronze, 1.56, { beard: 'moustache', nod: 0.05 });
};

/** Busto de piedra o de bronce, con los hombros cortados. */
function shoulders(s: Sculpture, m: Mat, y: number, scale: number, look: Head): void {
  const b = s.part(0, y, 0, 0, scale);
  b.lathe(m, [[0.1, 0], [0.15, 0.06], [0.215, 0.2], [0.235, 0.32], [0.17, 0.41], [0.07, 0.47]], 0, 0, 0, 24).scale.set(1.12, 1, 0.6);
  for (const x of [-1, 1]) b.bar(m, [[x * 0.06, 0.46, 0.05], [x * 0.055, 0.36, 0.115], [0, 0.2, 0.135]], 0.014);
  head(b, m, 0.52, look);
}

/** Busto corriente: dado, cornisa y retrato. */
const busto: Build = (s, mats) => {
  const stone = mats.solid(0xcfc6b0, 0.92);
  s.box(mats.surface('granite'), 1.1, 0.22, 1.1, 0, 0, 0);
  s.box(stone, 0.7, 1.05, 0.62, 0, 0.22, 0);
  plaque(s, mats, 0.46, 0.5, 0, 0.5, 0.31, 0xb5ac96);
  s.box(stone, 0.95, 0.16, 0.86, 0, 1.27, 0);
  s.box(stone, 0.62, 0.34, 0.54, 0, 1.43, 0);
  shoulders(s, stone, 1.77, 1.25, { hair: 'bald' });
};

/** Un busto con su verja de hierro alrededor. */
const bustoreja: Build = (s, mats) => {
  busto(s, mats, 1);
  railing(s, mats, 1.35, 1.35);
};

function railing(s: Sculpture, mats: Materials, hx: number, hz: number): void {
  const iron = mats.solid(0x1f2326, 0.5, 0.5);
  for (const [ax, az, bx, bz] of [[-hx, -hz, hx, -hz], [hx, -hz, hx, hz], [hx, hz, -hx, hz], [-hx, hz, -hx, -hz]] as const) {
    for (const y of [0.14, 0.84]) s.limb(iron, [ax, y, az], [bx, y, bz], 0.018, 0.018);
    const n = Math.round(Math.hypot(bx - ax, bz - az) / 0.16);
    for (let i = 0; i < n; i += 1) s.box(iron, 0.018, i === 0 ? 1.05 : 0.95, 0.018, ax + ((bx - ax) * i) / n, 0, az + ((bz - az) * i) / n);
  }
}

/** Muñoz Chaves: pilar alto con el busto y, al pie, la figura sentada de la Justicia; setos y verja. */
const chaves: Build = (s, mats) => {
  const stone = mats.solid(0xd9d2c6, 0.88);
  const old = mats.solid(0xb3a284, 0.95);
  const bronze = bronzeOf(mats, 0x5d6b66);
  s.box(mats.surface('granite'), 2.6, 0.22, 2.6, 0, 0, 0);
  s.box(stone, 1.3, 0.75, 1.15, 0, 0.22, -0.1);
  s.taper(stone, 1.02, 0.9, 0.96, 0.84, 1.35, 0, 0.97, -0.1);
  s.box(stone, 1.1, 0.14, 0.98, 0, 2.32, -0.1);
  s.taper(stone, 0.94, 0.82, 0.86, 0.74, 1.6, 0, 2.46, -0.1);
  s.box(stone, 0.98, 0.1, 0.86, 0, 4.06, -0.1);
  shoulders(s, bronze, 4.14, 1.7, { hair: 'bald', beard: 'full' });
  s.box(old, 0.9, 0.35, 0.75, 0, 0.22, 0.75);
  const f = s.part(0, 0.42, 0.7, 0, 0.98);
  seated(f, old, { skirt: true });
  arm(f, old, -1, [-0.27, 1.1, 0.08], [-0.16, 0.88, 0.3], 0.055);
  arm(f, old, 1, [0.27, 1.1, 0.08], [0.14, 0.9, 0.32], 0.055);
  f.box(old, 0.28, 0.05, 0.36, 0, 0.84, 0.34).rotation.x = 0.3;
  const green = mats.solid(0x3f6230, 0.95);
  for (const [x, z] of [[-1.35, 1], [1.35, 1], [-1.45, -0.6], [1.45, -0.6]] as const) for (const [u, v, k] of [[0, 0, 0.42], [0.22, 0.18, 0.3], [-0.2, 0.2, 0.32], [0.05, -0.24, 0.3]] as const) s.ball(green, x + u, k * 0.8, z + v, k);
  railing(s, mats, 2.1, 2.1);
};

/** Caballo de un metro sesenta a la cruz, mirando a +Z. Las patas van por rodilla y casco. */
function horse(s: Sculpture, m: Mat, legs: readonly (readonly [P3, P3, P3, P3])[], neck: { poll: P3; nose: P3 }): void {
  s.ball(m, 0, 1.28, 0.02, 0.29, 0.31, 0.66);
  s.ball(m, 0, 1.33, -0.48, 0.3, 0.32, 0.36);
  s.ball(m, 0, 1.31, 0.52, 0.27, 0.33, 0.3);
  s.limb(m, [0, 1.42, 0.55], neck.poll, 0.24, 0.12);
  s.limb(m, [0, 1.3, 0.68], [neck.poll[0], neck.poll[1] - 0.12, neck.poll[2] + 0.03], 0.19, 0.11);
  // Cabeza: quijada, hocico, orejas y crin.
  const [p, n] = [neck.poll, neck.nose];
  s.limb(m, [p[0], p[1] + 0.02, p[2] + 0.03], [n[0], n[1], n[2]], 0.115, 0.062);
  s.ball(m, p[0], p[1] - 0.05, p[2] + 0.1, 0.075, 0.12, 0.11);
  s.ball(m, n[0], n[1] - 0.01, n[2] + 0.01, 0.056, 0.06, 0.06);
  for (const x of [-1, 1]) {
    s.add(new THREE.ConeGeometry(0.032, 0.13, 8), m, p[0] + x * 0.055, p[1] + 0.16, p[2] - 0.01, [-0.15, 0, x * -0.15]);
    s.ball(m, (p[0] * 0.65 + n[0] * 0.35) + x * 0.082, p[1] * 0.65 + n[1] * 0.35 + 0.045, p[2] * 0.65 + n[2] * 0.35 + 0.02, 0.016, 0.02, 0.026);
  }
  for (let i = 0; i < 9; i += 1) {
    const t = i / 8;
    const [x, y, z] = [p[0] * t, 1.62 + (p[1] - 1.55) * t, 0.38 + (p[2] - 0.45) * t];
    s.limb(m, [x, y + 0.06, z], [x + 0.13, y - 0.13, z + 0.03], 0.034, 0.018);
  }
  s.bar(m, [[0, 1.5, -0.78], [0, 1.52, -0.95], [0, 1.2, -1.08], [0.02, 0.78, -1.02]], 0.055);
  s.bar(m, [[0.03, 1.48, -0.78], [0.05, 1.46, -0.92], [0.04, 1.1, -1], [0.05, 0.66, -0.97]], 0.045);
  for (const [top, knee, fet, hoof] of legs) {
    s.limb(m, top, knee, 0.135, 0.062);
    s.limb(m, knee, fet, 0.06, 0.04);
    s.limb(m, fet, hoof, 0.042, 0.046);
    s.lathe(m, [[0.066, -0.05], [0.05, 0.03]], hoof[0], hoof[1], hoof[2], 12);
  }
}

/** Hernán Cortés a caballo, al paso, sobre un zócalo bajo de tres bloques de granito claro. */
const jinete: Build = (s, mats) => {
  const bronze = bronzeOf(mats, 0x4b4d47);
  const stone = mats.solid(0xc9c6ba, 0.92);
  s.box(mats.surface('granite'), 2.5, 0.12, 4.9, 0, 0, 0);
  for (const z of [-1.45, 0, 1.45]) s.box(stone, 1.75, 1.02, 1.43, 0, 0.12, z);
  const f = s.part(0, 1.14, -0.1, 0, 1.5);
  const y = 0.05;
  horse(f, bronze, [
    [[-0.17, 1.14, 0.56], [-0.18, 0.72, 0.84], [-0.18, 0.4, 0.72], [-0.18, 0.31, 0.78]],
    [[0.17, 1.14, 0.54], [0.18, 0.62, 0.5], [0.18, 0.17, 0.44], [0.18, y, 0.5]],
    [[-0.18, 1.14, -0.5], [-0.19, 0.64, -0.62], [-0.19, 0.19, -0.86], [-0.19, y, -0.8]],
    [[0.18, 1.14, -0.5], [0.19, 0.66, -0.4], [0.19, 0.2, -0.42], [0.19, y, -0.34]],
  ], { poll: [0, 2.06, 0.98], nose: [0, 1.76, 1.36] });
  // Silla, riendas y petral.
  f.ball(bronze, 0, 1.55, -0.02, 0.25, 0.1, 0.27);
  f.box(bronze, 0.62, 0.42, 0.42, 0, 1.12, -0.04).scale.x = 0.98;
  f.bar(bronze, [[0.08, 1.8, 1.28], [0.18, 1.8, 0.8], [0.1, 1.86, 0.34]], 0.012);
  f.bar(bronze, [[-0.08, 1.8, 1.28], [-0.18, 1.8, 0.8], [-0.1, 1.86, 0.34]], 0.012);
  // Jinete con coraza, faldar, botas y capa.
  const r = f.part(0, 0.66, -0.02, 0, 1);
  torso(r, bronze, 1.14);
  r.ball(bronze, 0, 1.27, 0.06, 0.17, 0.17, 0.12);
  r.drape(bronze, [[0.25, 0.86], [0.22, 0.97], [0.16, 1.07]], { folds: 9, deep: 0.06, flat: 0.85 });
  for (const x of [-1, 1]) {
    f.limb(bronze, [x * 0.12, 1.6, 0.02], [x * 0.35, 1.26, 0.24], 0.125, 0.085);
    f.limb(bronze, [x * 0.35, 1.26, 0.24], [x * 0.38, 0.86, 0.14], 0.075, 0.05);
    f.ball(bronze, x * 0.35, 1.28, 0.27, 0.085, 0.08, 0.08);
    shoe(f, bronze, [x * 0.38, 0.72, 0.13]);
    f.box(bronze, 0.13, 0.02, 0.12, x * 0.39, 0.7, 0.18);
    r.ball(bronze, x * 0.2, 1.42, 0, 0.09, 0.075, 0.09);
  }
  cape(r, bronze, 0.36, 0.62);
  arm(r, bronze, 1, [0.36, 1.17, -0.02], [0.2, 1.05, 0.2], 0.06);
  arm(r, bronze, -1, [-0.33, 1.17, 0.04], [-0.12, 1.12, 0.32], 0.06);
  // Bengala de mando en una mano y espada al costado.
  r.limb(bronze, [-0.18, 1.02, 0.36], [0.06, 1.36, 0.4], 0.026, 0.026);
  sword(r, bronze, [0.29, 0.98, 0.12], [0.42, 0.42, -0.5]);
  head(r, bronze, 1.56, { beard: 'full', turn: 0.35 });
};

/** San Jorge, a caballo en corveta, alanceando al dragón. */
const sanjorge: Build = (s, mats) => {
  s.group.scale.set(0.62, 0.62, 0.62);
  const bronze = bronzeOf(mats, 0x3f4a46);
  s.box(mats.surface('granite'), 1.1, 0.6, 2.7, 0, 0.3, 0);
  const f = s.part(0, 0.72, -0.2, 0, 1.05, -0.42);
  horse(f, bronze, [
    [[-0.17, 1.14, 0.56], [-0.18, 1.02, 0.98], [-0.18, 0.66, 1], [-0.18, 0.58, 1.08]],
    [[0.17, 1.14, 0.54], [0.18, 1.16, 0.98], [0.18, 0.82, 1.1], [0.18, 0.74, 1.18]],
    [[-0.18, 1.14, -0.5], [-0.19, 0.72, -0.42], [-0.19, 0.42, -0.74], [-0.19, 0.24, -0.72]],
    [[0.18, 1.14, -0.5], [0.19, 0.74, -0.3], [0.19, 0.44, -0.62], [0.19, 0.26, -0.6]],
  ], { poll: [0, 1.98, 0.9], nose: [0, 1.62, 1.16] });
  const r = f.part(0, 0.62, 0, 0, 1, 0.42);
  torso(r, bronze, 1.08);
  cape(r, bronze, 0.42, 0.7);
  for (const x of [-1, 1]) { f.limb(bronze, [x * 0.12, 1.55, 0], [x * 0.34, 1.24, 0.24], 0.11, 0.075); f.limb(bronze, [x * 0.34, 1.24, 0.24], [x * 0.36, 0.86, 0.06], 0.068, 0.045); shoe(f, bronze, [x * 0.36, 0.74, 0.05]); }
  arm(r, bronze, 1, [0.36, 1.5, 0.06], [0.24, 1.66, 0.28], 0.055);
  arm(r, bronze, -1, [-0.32, 1.18, 0.1], [-0.12, 1.12, 0.34], 0.055);
  r.limb(bronze, [0.3, 2.15, -0.02], [0.1, 0.02, 1.02], 0.018, 0.014);
  head(r, bronze, 1.56, { nod: 0.3 });
  r.lathe(bronze, [[0.105, 0], [0.1, 0.06], [0.06, 0.13], [0, 0.15]], 0, 1.72, 0.02, 18);
  r.bar(bronze, [[0, 1.87, 0.08], [0, 1.95, -0.04], [0, 1.82, -0.2]], 0.03);
  // Dragón retorcido bajo los cascos: cuerpo, ala, cola y fauces.
  s.bar(bronze, [[0.1, 1, -0.9], [-0.12, 1.04, -0.35], [0.12, 1.1, 0.2], [-0.02, 1.08, 0.75], [0.04, 1.35, 1.05]], 0.15);
  s.bar(bronze, [[0.1, 0.98, -0.85], [0.2, 1.05, -1.15], [0, 1.3, -1.22]], 0.05);
  s.ball(bronze, 0.05, 1.42, 1.15, 0.12, 0.1, 0.18, [-0.5, 0, 0]);
  s.limb(bronze, [0.05, 1.5, 1.2], [0.05, 1.62, 1.36], 0.07, 0.035);
  for (const x of [-1, 1]) for (let i = 0; i < 3; i += 1) s.limb(bronze, [x * 0.1, 1.15, 0.25], [x * (0.42 - i * 0.06), 1.36 - i * 0.12, 0.1 - i * 0.22], 0.035, 0.012);
};

/** El Genio Andrógino, la «diosa Ceres»: figura velada y togada, de mármol, con el cuerno de la abundancia. */
const genio: Build = (s, mats) => {
  const marble = mats.solid(0xe9e3d5, 0.6);
  const granite = mats.surface('granite');
  s.box(granite, 1.5, 0.22, 1.5, 0, 0, 0);
  s.taper(granite, 1.12, 1.12, 1.06, 1.06, 1.15, 0, 0.22, 0);
  s.box(granite, 1.25, 0.14, 1.25, 0, 1.37, 0);
  plaque(s, mats, 0.34, 0.24, 0, 0.85, 0.56, 0x8a7a5a);
  const f = s.part(0, 1.51, 0, 0, 1.18);
  f.box(marble, 0.62, 0.08, 0.5, 0, 0, 0);
  f.drape(marble, [[0.25, 0.09], [0.235, 0.4], [0.2, 0.8], [0.17, 1.05]], { folds: 10, deep: 0.13, sweep: 0.03 });
  for (const x of [-0.09, 0.09]) shoe(f, marble, [x, 0.08, 0.13]);
  torso(f, marble);
  // Toga cruzada: vuelta honda bajo la cintura y paño al hombro.
  for (let i = 0; i < 5; i += 1) f.bar(marble, [[-0.2, 1.3 - i * 0.07, 0.03], [-0.06, 0.98 - i * 0.085, 0.17], [0.1, 0.94 - i * 0.07, 0.17], [0.21, 1.2 - i * 0.05, 0.04]], 0.024);
  for (let i = 0; i < 3; i += 1) f.limb(marble, [0.13 + i * 0.045, 1.44, 0.07 - i * 0.02], [0.15 + i * 0.05, 0.35, 0.14 - i * 0.05], 0.03, 0.036);
  arm(f, marble, -1, [-0.29, 1.12, 0.06], [-0.24, 0.95, 0.24], 0.055, true);
  arm(f, marble, 1, [0.3, 1.13, 0.04], [0.26, 1.15, 0.2], 0.055);
  // Cornucopia sobre el brazo.
  f.lathe(marble, [[0.03, 0], [0.045, 0.2], [0.075, 0.42], [0.09, 0.46]], 0.27, 1.02, 0.14, 14);
  for (const [x, z] of [[0, 0], [0.045, 0.02], [-0.04, 0.03], [0, -0.045]] as const) f.ball(marble, 0.27 + x, 1.51, 0.14 + z, 0.036);
  head(f, marble, 1.55, { hair: 'long', turn: -0.15 });
  // Velo.
  f.ball(marble, 0, 1.69, -0.035, 0.108, 0.125, 0.115);
  f.drape(marble, [[0.17, 1.3], [0.14, 1.5], [0.105, 1.7]], { folds: 6, deep: 0.1, z: -0.06, flat: 0.7 });
};

/** Leoncia, la última voceadora: vestido, delantal con bolsillo, el periódico extendido y los demás bajo el brazo. */
const leoncia: Build = (s, mats) => {
  const bronze = bronzeOf(mats, 0x4f4840);
  const paper = bronzeOf(mats, 0x8a7a5c);
  const f = s.part(0, 0.02, 0, 0, 0.98);
  f.box(bronze, 0.5, 0.03, 0.42, 0, -0.01, 0);
  for (const x of [-0.08, 0.09]) { f.limb(bronze, [x, 0.55, 0], [x, 0.1, x * 1.2], 0.055, 0.036); shoe(f, bronze, [x, 0.01, x * 1.2]); }
  f.drape(bronze, [[0.255, 0.4], [0.235, 0.65], [0.2, 0.9], [0.16, 1.06]], { folds: 8, deep: 0.07 });
  f.box(bronze, 0.13, 0.13, 0.03, -0.09, 0.66, 0.16);
  torso(f, bronze, 1.02);
  for (const x of [-0.07, 0.07]) f.ball(bronze, x, 1.26, 0.085, 0.075, 0.065, 0.055);
  arm(f, bronze, -1, [-0.3, 1.16, 0.06], [-0.1, 1.36, 0.24], 0.056);
  arm(f, bronze, 1, [0.3, 1.13, 0.02], [0.26, 0.98, 0.22], 0.056);
  const sheet = f.part(0.02, 1.0, 0.25, 0.1, 1, -0.08);
  sheet.box(paper, 0.3, 0.5, 0.018, 0, 0, 0);
  sheet.box(bronze, 0.24, 0.05, 0.006, 0, 0.42, 0.011);
  for (let i = 0; i < 6; i += 1) for (const x of [-0.065, 0.065]) sheet.box(bronze, 0.1, 0.012, 0.006, x, 0.06 + i * 0.055, 0.011);
  for (let i = 0; i < 4; i += 1) f.box(paper, 0.07, 0.025, 0.34, 0.31, 0.9 + i * 0.027, 0.14);
  head(f, bronze, 1.54, { hair: 'bun', turn: 0.55 });
};

/** Los dos cofrades: el niño con la capucha echada y la bocina, y el del capirote con la cruz de guía. */
const nazareno: Build = (s, mats) => {
  const bronze = bronzeOf(mats, 0x55585c);
  const stone = mats.solid(0xc9c1b2, 0.92);
  s.box(stone, 1.75, 0.42, 1.35, 0, 0, 0);
  s.box(stone, 1.6, 0.4, 1.2, 0, 0.44, 0);
  s.ball(bronze, 0, 0.84, 0, 0.74, 0.08, 0.5);
  const he = s.part(0.27, 0.88, 0, -0.08, 1.08);
  he.drape(bronze, [[0.29, 0.06], [0.27, 0.5], [0.23, 0.95], [0.19, 1.3], [0.11, 1.47]], { folds: 11, deep: 0.1 });
  for (const x of [-0.09, 0.09]) shoe(he, bronze, [x, -0.02, 0.17]);
  torso(he, bronze, 1.1);
  cape(he, bronze, 0.36, 0.1);
  he.bar(bronze, [[-0.17, 1.02, 0.09], [0, 0.98, 0.2], [0.17, 1.02, 0.09]], 0.026);
  // Antifaz y capirote.
  he.drape(bronze, [[0.2, 1.24], [0.16, 1.42], [0.12, 1.6], [0.105, 1.75]], { folds: 5, deep: 0.06, flat: 0.8 });
  he.add(new THREE.ConeGeometry(0.115, 0.82, 20), bronze, 0, 2.12, -0.03, [-0.05, 0, 0]);
  for (const x of [-0.034, 0.034]) he.ball(mats.solid(0x17181a, 0.7), x, 1.68, 0.09, 0.016, 0.012, 0.01);
  arm(he, bronze, 1, [0.32, 1.16, 0.1], [0.14, 1.26, 0.33], 0.08);
  arm(he, bronze, -1, [-0.3, 1.12, 0.1], [0, 1.08, 0.33], 0.08);
  he.box(bronze, 0.075, 2.35, 0.06, 0.1, 0.12, 0.4);
  he.box(bronze, 0.86, 0.075, 0.06, 0.1, 2.14, 0.4);
  const boy = s.part(-0.34, 0.88, 0.05, 0.12, 0.94);
  boy.drape(bronze, [[0.24, 0.06], [0.22, 0.5], [0.18, 0.95], [0.15, 1.08]], { folds: 9, deep: 0.1 });
  for (const x of [-0.07, 0.07]) shoe(boy, bronze, [x, -0.02, 0.12]);
  torso(boy, bronze, 0.98);
  boy.drape(bronze, [[0.27, 1.05], [0.24, 1.28], [0.12, 1.5]], { folds: 7, deep: 0.08, flat: 0.75 });
  head(boy, bronze, 1.55);
  // Capucha abierta en pico.
  const hood = new THREE.SphereGeometry(0.15, 20, 14, Math.PI * 0.5 + 0.75, Math.PI * 2 - 1.5);
  boy.add(hood, bronze, 0, 1.68, -0.02).scale.set(0.95, 1.2, 1);
  boy.add(new THREE.ConeGeometry(0.1, 0.3, 14), bronze, 0, 1.93, -0.1, [-0.5, 0, 0]);
  arm(boy, bronze, -1, [-0.33, 1.14, 0.08], [-0.4, 1.12, 0.3], 0.066);
  arm(boy, bronze, 1, [0.27, 1.1, 0.06], [0.08, 1.14, 0.22], 0.066);
  const horn = boy.part(-0.42, 1.12, 0.36, -0.5, 1, 1.35);
  horn.lathe(bronze, [[0.02, -0.2], [0.03, 0.05], [0.06, 0.16], [0.12, 0.22], [0.1, 0.21]], 0, 0, 0, 18);
};

/** San Pedro de Alcántara: hábito, capucha a la espalda, la cruz contra el pecho y los pies dorados de tanto besarlos. */
const alcantara: Build = (s, mats) => {
  const bronze = bronzeOf(mats, 0x3f4744);
  const gold = mats.solid(0xb08a3c, 0.35, 0.6);
  const stone = mats.surface('granite');
  s.box(stone, 1.05, 0.2, 1, 0, 0, 0);
  s.taper(stone, 0.88, 0.82, 0.8, 0.74, 1.25, 0, 0.2, 0);
  plaque(s, mats, 0.5, 0.36, 0, 0.8, 0.4, 0x4c4a40);
  const f = s.part(0, 1.45, 0, 0, 1.3);
  f.box(bronze, 0.56, 0.05, 0.5, 0, 0, 0);
  f.drape(bronze, [[0.25, 0.08], [0.225, 0.5], [0.19, 0.92], [0.17, 1.08]], { folds: 12, deep: 0.13 });
  for (const x of [-0.08, 0.08]) shoe(f, gold, [x, 0.04, 0.15]);
  torso(f, bronze, 1.05);
  // Manto corto, escapulario y cordón con sus nudos.
  f.drape(bronze, [[0.29, 0.62], [0.27, 0.95], [0.24, 1.25], [0.13, 1.49]], { folds: 8, deep: 0.1, z: -0.03 });
  f.lathe(bronze, [[0.13, 0], [0.155, 0.05], [0.12, 0.11]], 0, 1.43, -0.03, 20);
  f.limb(bronze, [0.07, 1.02, 0.18], [0.09, 0.4, 0.24], 0.016, 0.016);
  for (const y of [0.85, 0.7, 0.55]) f.ball(bronze, 0.08 + (0.85 - y) * 0.03, y, 0.2 + (0.85 - y) * 0.09, 0.024);
  arm(f, bronze, -1, [-0.31, 1.1, 0.08], [-0.07, 1.16, 0.25], 0.082);
  arm(f, bronze, 1, [0.31, 1.12, 0.08], [0.06, 1.24, 0.26], 0.082);
  f.box(bronze, 0.03, 0.5, 0.025, 0, 1, 0.31);
  f.box(bronze, 0.2, 0.03, 0.025, 0, 1.36, 0.31);
  head(f, bronze, 1.56, { hair: 'bald', nod: 0.18 });
  f.lathe(bronze, [[0.088, 0], [0.093, 0.025], [0.086, 0.045]], 0, 1.67, -0.005, 20);
};

/** Cruz de los Caídos: basamento en talud, tres dados y la cruz de fuste estrecho y brazos cortos. */
const cruz: Build = (s, mats) => {
  const stone = mats.solid(0xcbc4b4, 0.92);
  const joint = mats.solid(0x8f897a, 0.95);
  s.box(mats.surface('granite'), 5.4, 0.2, 5.4, 0, 0, 0);
  s.box(stone, 4.4, 1.15, 4.4, 0, 0.2, 0);
  for (const y of [0.55, 0.95]) s.box(joint, 4.42, 0.025, 4.42, 0, y, 0);
  s.taper(stone, 4.4, 4.4, 2.5, 2.5, 0.75, 0, 1.35, 0);
  for (let k = 0; k < 4; k += 1) plaque(s.part(0, 0, 0, (k * Math.PI) / 2), mats, 1.7, 0.62, 0, 0.5, 2.21, 0xb9b1a0);
  s.box(stone, 2.45, 0.24, 2.45, 0, 2.1, 0);
  s.taper(stone, 1.95, 1.95, 1.85, 1.85, 1.35, 0, 2.34, 0);
  s.taper(stone, 1.55, 1.55, 1.42, 1.42, 1.7, 0, 3.69, 0);
  s.taper(stone, 1.05, 1.05, 0.88, 0.88, 7.1, 0, 5.39, 0);
  for (const y of [3, 4.5, 6.2, 7.1, 8, 8.9, 9.8]) s.box(joint, y < 3.5 ? 1.93 : y < 5 ? 1.52 : 1.05 - (y - 5.39) * 0.02, 0.025, y < 3.5 ? 1.93 : y < 5 ? 1.52 : 1.05 - (y - 5.39) * 0.02, 0, y, 0);
  // Brazos, con su resalte en los extremos.
  s.box(stone, 3, 0.86, 0.84, 0, 10.35, 0);
  for (const x of [-1, 1]) s.box(stone, 0.32, 1.05, 0.98, x * 1.42, 10.25, 0);
  s.box(stone, 1.06, 0.3, 1.02, 0, 12.35, 0);
};

/** Crucero de granito: gradas, dado, columna, capitel y cruz. */
const crucero: Build = (s, mats) => {
  const stone = mats.surface('granite');
  const pale = mats.solid(0xa9a190, 0.95);
  for (let i = 0; i < 4; i += 1) s.box(stone, 3.2 - i * 0.62, 0.24, 3.2 - i * 0.62, 0, i * 0.24, 0);
  s.box(pale, 0.78, 0.7, 0.78, 0, 0.96, 0);
  s.box(pale, 0.9, 0.1, 0.9, 0, 1.66, 0);
  s.add(new THREE.CylinderGeometry(0.17, 0.21, 2.1, 8), pale, 0, 2.81, 0);
  s.lathe(pale, [[0.18, 0], [0.24, 0.05], [0.19, 0.1], [0.3, 0.28]], 0, 3.84, 0, 16);
  s.box(pale, 0.58, 0.1, 0.58, 0, 4.12, 0);
  s.box(pale, 0.19, 1.05, 0.17, 0, 4.22, 0);
  s.box(pale, 0.7, 0.19, 0.17, 0, 4.78, 0);
};

/** Cruz de Santa Clara: columna estriada con capitel corintio, sobre cinco gradas. */
const santaclara: Build = (s, mats) => {
  const stone = mats.surface('granite');
  const pale = mats.solid(0xb7a98a, 0.95);
  for (let i = 0; i < 5; i += 1) s.box(stone, 5 - i * 0.78, 0.17, 5 - i * 0.78, 0, i * 0.17, 0);
  s.box(pale, 0.75, 0.32, 0.75, 0, 0.85, 0);
  s.lathe(pale, [[0.36, 0], [0.38, 0.08], [0.29, 0.16]], 0, 1.17, 0, 24);
  s.drape(pale, [[0.24, 1.3], [0.25, 2.4], [0.205, 3.9]], { folds: 14, deep: 0.05, flat: 1 });
  s.lathe(pale, [[0.2, 0], [0.24, 0.05], [0.2, 0.1], [0.3, 0.45]], 0, 3.88, 0, 16);
  for (let i = 0; i < 8; i += 1) for (const [h, r] of [[4.06, 0.25], [4.22, 0.3]] as const) {
    const a = (i / 8) * Math.PI * 2 + (h > 4.1 ? 0.39 : 0);
    s.ball(pale, Math.cos(a) * r, h, Math.sin(a) * r, 0.055, 0.09, 0.055);
  }
  s.box(pale, 0.62, 0.1, 0.62, 0, 4.33, 0);
  s.box(pale, 0.17, 0.95, 0.15, 0, 4.43, 0);
  s.box(pale, 0.72, 0.17, 0.15, 0, 4.95, 0);
  for (const x of [-0.38, 0.38]) s.ball(pale, x, 5.035, 0, 0.05, 0.11, 0.08);
  s.ball(pale, 0, 5.4, 0, 0.11, 0.05, 0.08);
};

/** Las Ninfas: dos mujeres recostadas, de espaldas, con un delfín erguido entre las dos, sobre un muro de granito. */
const ninfas: Build = (s, mats) => {
  const bronze = bronzeOf(mats, 0x45392f);
  s.box(mats.solid(0xb9b1a0, 0.95), 5.4, 1.7, 1.1, 0, 0, 0);
  s.box(mats.solid(0x7a4a34, 0.8), 5, 0.07, 0.9, 0, 1.7, 0);
  plaque(s, mats, 0.7, 0.36, 0, 0.95, 0.56, 0x8f7a4e);
  for (const side of [-1, 1] as const) {
    const f = s.part(side * 0.62, 1.77, 0, side * (Math.PI / 2), 1.12);
    // Sentada en el suelo, con las piernas tendidas hacia fuera y una rodilla en alto.
    const up = f.part(0, -0.78, 0, 0, 1, -0.12);
    torso(up, bronze, 0.95);
    up.ball(bronze, 0, 0.94, -0.02, 0.19, 0.15, 0.16);
    for (const x of [-0.065, 0.065]) up.ball(bronze, x, 1.28, 0.09, 0.06, 0.055, 0.045);
    up.drape(bronze, [[0.21, 0.82], [0.185, 1.02], [0.17, 1.34]], { folds: 7, deep: 0.08 });
    head(up, bronze, 1.55, { hair: 'long', nod: -0.2 });
    // Un brazo tras la cabeza y el otro apoyado.
    arm(up, bronze, side, [side * 0.36, 1.62, -0.06], [side * 0.12, 1.76, -0.12], 0.045, true);
    arm(up, bronze, side === 1 ? -1 : 1, [side * -0.29, 1.1, -0.1], [side * -0.26, 0.86, -0.16], 0.045, true);
    f.limb(bronze, [-0.09, 0.14, 0.1], [-0.12, 0.13, 0.62], 0.1, 0.07);
    f.limb(bronze, [-0.12, 0.13, 0.62], [-0.1, 0.07, 1.16], 0.066, 0.036);
    f.limb(bronze, [0.09, 0.15, 0.1], [0.1, 0.42, 0.52], 0.1, 0.07);
    f.limb(bronze, [0.1, 0.42, 0.52], [0.08, 0.06, 0.88], 0.066, 0.036);
    shoe(f, bronze, [0.08, 0, 0.92]);
    f.ball(bronze, -0.1, 0.07, 1.26, 0.035, 0.05, 0.1);
  }
  s.bar(bronze, [[0, 1.8, 0.05], [0, 2.05, 0.14], [0, 2.5, 0.02], [0, 2.85, -0.06], [0, 3.05, 0]], 0.13);
  s.ball(bronze, 0, 1.92, 0.1, 0.17, 0.2, 0.18);
  for (const x of [-1, 1]) {
    s.ball(bronze, x * 0.16, 3.16, 0.02, 0.19, 0.05, 0.05, [0, 0, x * 0.75]);
    s.ball(bronze, x * 0.16, 2.2, 0.12, 0.13, 0.035, 0.06, [0, 0, x * -0.6]);
  }
};

/** La Danza: dos bailarines de pletina blanca con la cabeza de espejo, y cuatro ondas de color. */
const danza: Build = (s, mats) => {
  const white = mats.solid(0xf2f2ee, 0.4);
  const chrome = mats.solid(0xc9d0d4, 0.12, 0.85);
  const strip = (m: Mat, points: readonly P3[], thick = 0.13): void => { s.bar(m, points, thick, 4); };
  // El de la izquierda, con los brazos en alto; el otro, inclinado, le da la mano.
  strip(white, [[-1.95, 0, 0.25], [-1.6, 1.1, 0.1], [-1.05, 2.2, 0], [-0.75, 3.1, 0], [-0.8, 4, 0], [-0.55, 4.7, 0]]);
  strip(white, [[-0.35, 0, -0.25], [-0.75, 1.1, -0.1], [-1.25, 2.2, 0.02], [-1.7, 3.1, 0.02], [-1.75, 3.8, 0], [-2, 4.5, 0]]);
  s.ball(chrome, -1.22, 3.5, 0.02, 0.27);
  strip(white, [[-1.35, 2.62, 0.12], [-0.4, 2.45, 0.2], [0.6, 2.15, 0.15], [1.25, 1.95, 0.02]]);
  strip(white, [[0.75, 0, 0.25], [0.8, 0.9, 0.1], [1.15, 1.8, 0], [1.7, 2.6, 0], [2.15, 3.2, 0], [2.4, 3.9, 0]]);
  strip(white, [[1.95, 0, -0.25], [1.5, 0.9, -0.1], [1.2, 1.8, 0.02], [1.9, 2.4, 0.02], [2.9, 3, 0], [3.35, 3.85, 0]]);
  s.ball(chrome, 2.15, 2.55, 0.12, 0.25);
  const wave = (color: number, x: number, z: number, h: number): void => {
    strip(mats.solid(color, 0.45), Array.from({ length: 7 }, (_, i): P3 => [x + Math.sin((i / 6) * Math.PI * 3) * 0.16, (h * i) / 6, z]), 0.1);
  };
  wave(0xc4282c, -2.6, 1, 2.6);
  wave(0x3a8fc9, -2.2, 1.35, 2);
  wave(0x8fb52c, -1.65, 1.2, 1.6);
  wave(0xe2c421, -1.9, 1.75, 1.15);
};

/** Trazos de cada letra en una caja de alto 1: polilíneas. */
const arc = (x: number, y: number, r: number, a0: number, a1: number, n = 7): [number, number][] => Array.from({ length: n }, (_, i) => { const a = a0 + ((a1 - a0) * i) / (n - 1); return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
const PI = Math.PI;
const STROKES: Record<string, { w: number; lines: [number, number][][] }> = {
  m: { w: 0.9, lines: [[[0, 0], [0, 0.6]], [...arc(0.2, 0.4, 0.2, PI, 0), [0.4, 0]], [...arc(0.6, 0.4, 0.2, PI, 0), [0.8, 0]]] },
  a: { w: 0.74, lines: [arc(0.25, 0.27, 0.25, 0, PI * 2, 13), [[0.5, 0.58], [0.5, 0]]] },
  l: { w: 0.22, lines: [[[0, 0], [0, 1]]] },
  t: { w: 0.46, lines: [[[0.14, 0.9], [0.14, 0.12], [0.3, 0]], [[-0.02, 0.58], [0.34, 0.58]]] },
  r: { w: 0.42, lines: [[[0, 0], [0, 0.58]], arc(0.22, 0.34, 0.22, PI, PI * 0.35)] },
  v: { w: 0.62, lines: [[[0, 0.58], [0.25, 0], [0.5, 0.58]]] },
  i: { w: 0.22, lines: [[[0, 0], [0, 0.58]], [[0, 0.78], [0, 0.88]]] },
  e: { w: 0.62, lines: [[[0, 0.3], [0.5, 0.3]], arc(0.25, 0.28, 0.25, 0.1, PI * 1.75, 11)] },
  s: { w: 0.54, lines: [[...arc(0.2, 0.43, 0.16, 0.4, PI * 1.5, 7), ...arc(0.2, 0.13, 0.16, PI * 0.5, -PI * 0.85, 7)]] },
  o: { w: 0.62, lines: [arc(0.25, 0.28, 0.26, 0, PI * 2, 13)] },
};

/** Las manos de Maltravieso: dos siluetas de acero oxidado, sin meñique, y el nombre en letras sueltas al borde de la rotonda. */
const manos: Build = (s, mats, r) => {
  const rust = mats.solid(0x7a4e35, 0.85, 0.2);
  const earth = mats.solid(0xb99a72, 1);
  const outline: readonly (readonly [number, number])[] = [
    [0.25, 0], [0.9, -0.1], [1.25, 0.35], [1.45, 0.95], [1.8, 1.35], [2.02, 1.72], [1.86, 1.9], [1.55, 1.72], [1.3, 1.55], [1.32, 2.05], [1.4, 2.6], [1.27, 2.78], [1.1, 2.62], [0.98, 2], [0.88, 2.05], [0.86, 2.75], [0.72, 2.92], [0.57, 2.75], [0.58, 2], [0.48, 1.98], [0.32, 2.55], [0.17, 2.66], [0.06, 2.48], [0.17, 1.85], [0.05, 1.2], [-0.1, 0.55], [0, 0.12],
  ];
  const hand = (x: number, z: number, turn: number, size: number, lean: number, flip: number): void => {
    const h = s.part(x, s.floor(x, z) + 0.35, z, turn, size);
    h.group.rotation.z = lean;
    h.bar(rust, outline.map(([u, v]): P3 => [(u - 0.9) * flip, v, 0]), 0.075, 4, true);
    h.limb(rust, [0, -0.6, 0], [0, 0, 0], 0.05, 0.05);
  };
  hand(-1.9, 0.6, 0.1, 1.15, 0.12, 1);
  hand(1.9, 0.9, -0.15, 0.85, -0.2, -1);
  const rock = mats.solid(0xb88a66, 0.95);
  for (let i = 0; i < 9; i += 1) s.add(new THREE.DodecahedronGeometry(0.32 + (i % 3) * 0.12, 0), rock, -2.9 + (i % 5) * 0.55, s.floor(-2.5, 1.4) + 0.1, 1.3 + (i % 2) * 0.45, [i, i * 2, 0]);
  s.ball(earth, 0, s.floor(0, 0) - 0.55, 0, r * 0.62, 0.72, r * 0.62).castShadow = false;
  // Las letras, en arco por el sur.
  const word = 'maltravieso';
  const size = 1.05;
  const total = [...word].reduce((n, c) => n + STROKES[c]!.w * size, 0);
  let run = -total / 2;
  const far = r + 1.6;
  for (const c of word) {
    const g = STROKES[c]!;
    const a = (run + (g.w * size) / 2) / far;
    const [x, z] = [Math.sin(a) * far, Math.cos(a) * far];
    const l = s.part(x, s.floor(x, z) + 0.06, z, a, size);
    for (const line of g.lines) for (let i = 1; i < line.length; i += 1) {
      const [p, q] = [line[i - 1]!, line[i]!];
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const bar = l.add(new THREE.BoxGeometry(len + 0.06, 0.14, 0.13), rust, (p[0] + q[0]) / 2 - g.w / 2 + 0.07, (p[1] + q[1]) / 2 + 0.07, 0, [0, 0, Math.atan2(q[1] - p[1], q[0] - p[0])]);
      bar.receiveShadow = false;
    }
    run += g.w * size;
  }
};

/** El Pensador: chapa y hormigón en curvas, doblado sobre sí mismo. */
const pensador: Build = (s, mats) => {
  const rust = mats.solid(0x95512c, 0.8, 0.25);
  const concrete = mats.solid(0x9c9586, 0.95);
  s.taper(concrete, 0.95, 0.8, 0.8, 0.66, 0.75, 0, 0, 0);
  const cut = (shape: THREE.Shape, m: Mat, depth: number, y: number): void => { s.add(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 12 }), m, 0, y, -depth / 2); };
  // Espalda y hombro: una L tumbada con la axila en arco.
  const back = new THREE.Shape();
  back.moveTo(0.06, 0); back.lineTo(0.4, 0); back.lineTo(0.46, 1.2); back.quadraticCurveTo(0.44, 1.42, 0.24, 1.42); back.lineTo(-0.62, 1.42); back.lineTo(-0.62, 0.98); back.lineTo(-0.36, 0.98); back.quadraticCurveTo(0.08, 0.94, 0.06, 0.5);
  cut(back, concrete, 0.42, 0.75);
  cut(back, rust, 0.36, 0.77);
  // Antebrazo que baja hasta la rodilla.
  const fore = new THREE.Shape();
  fore.moveTo(0.16, 0.62); fore.lineTo(-0.36, 0.52); fore.quadraticCurveTo(-0.66, 0.44, -0.66, 0.12); fore.lineTo(-0.66, -0.12); fore.lineTo(-0.4, -0.04); fore.quadraticCurveTo(-0.38, 0.28, -0.14, 0.32); fore.lineTo(0.16, 0.36);
  cut(fore, rust, 0.4, 0.78);
  // Cabeza: disco con su hueco, inclinado.
  const face = new THREE.Shape();
  face.absellipse(0, 0, 0.27, 0.4, 0, PI * 2, false, 0);
  const eye = new THREE.Path();
  eye.absellipse(0.05, -0.06, 0.09, 0.16, 0, PI * 2, true, 0);
  face.holes.push(eye);
  s.add(new THREE.ExtrudeGeometry(face, { depth: 0.3, bevelEnabled: false, curveSegments: 18 }), rust, -0.02, 2.5, -0.15, [0, 0, 0.12]);
};

/** Dos muñecos de guiñol en bronce, uno con boina y otro con el pelo rizado, en sus peanas. */
const titeres: Build = (s, mats) => {
  const bronze = bronzeOf(mats, 0x6b6964);
  for (const [x, curly] of [[-0.85, true], [0.85, false]] as const) {
    s.lathe(mats.solid(0x7c4a3a, 0.85), [[0.34, 0], [0.34, 0.55], [0.3, 0.6], [0, 0.6]], x, 0, 0, 20);
    const f = s.part(x, 0.6, 0, x * -0.15, 0.85);
    if (curly) {
      for (const u of [-0.09, 0.09]) { f.limb(bronze, [u, 0.4, 0], [u, 0.08, 0], 0.08, 0.055); f.ball(bronze, u, 0.04, 0.05, 0.07, 0.05, 0.12); }
      f.lathe(bronze, [[0.19, 0.34], [0.2, 0.5], [0.19, 0.75], [0.09, 0.84]], 0, 0, 0, 20).scale.z = 0.75;
    } else f.drape(bronze, [[0.24, 0], [0.21, 0.4], [0.18, 0.7], [0.08, 0.84]], { folds: 7, deep: 0.08 });
    for (const u of [-1, 1]) f.limb(bronze, [u * 0.17, 0.74, 0], [u * 0.27, curly ? 0.45 : 0.6, 0.06], 0.06, 0.045);
    f.ball(bronze, 0, 1.04, 0.01, 0.19, 0.2, 0.18);
    f.ball(bronze, 0, 1.01, 0.2, 0.035, 0.04, 0.05);
    for (const u of [-1, 1]) { f.ball(bronze, u * 0.07, 1.09, 0.17, 0.028, 0.035, 0.02); f.ball(bronze, u * 0.1, 0.96, 0.15, 0.05, 0.045, 0.04); }
    if (curly) for (let i = 0; i < 22; i += 1) { const a = i * 2.4; const up = 1 - (i / 22) * 0.75; f.ball(bronze, Math.cos(a) * 0.19 * Math.sqrt(1 - up * up), 1.08 + up * 0.17, Math.sin(a) * 0.18 * Math.sqrt(1 - up * up) - 0.03, 0.05); }
    else { f.ball(bronze, 0.03, 1.23, -0.01, 0.22, 0.055, 0.21, [0, 0, -0.15]); f.ball(bronze, 0.04, 1.29, 0, 0.025); }
  }
};

/** Torso clásico de bronce verdoso, sin cabeza ni brazos, sobre un cajón de hierro oxidado. */
const torsoverde: Build = (s, mats) => {
  const bronze = bronzeOf(mats, 0x5f8271);
  s.box(mats.solid(0x8d9a99, 0.8, 0.2), 0.85, 0.95, 0.85, 0, 0, 0);
  for (const [x, y] of [[-0.25, 0.3], [0.2, 0.65], [0.05, 0.1]] as const) s.box(mats.solid(0x8a4a2a, 0.95), 0.28, 0.22, 0.87, x, y, 0);
  const f = s.part(0, 0.1, 0, 0.3, 1.25, 0.06);
  f.ball(bronze, 0.02, 0.8, 0, 0.22, 0.16, 0.17);
  f.lathe(bronze, TORSO.filter(([, h]) => h < 1.5).map(([r, h]) => [r * 1.12, h] as const), 0, 0, 0, 24).scale.z = 0.75;
  for (const x of [-1, 1]) { f.ball(bronze, x * 0.08, 1.33, 0.1, 0.09, 0.07, 0.055); f.ball(bronze, x * 0.2, 1.42, 0, 0.08, 0.075, 0.08); }
  for (let i = 0; i < 3; i += 1) for (const x of [-1, 1]) f.ball(bronze, x * 0.04, 1.2 - i * 0.075, 0.115, 0.036, 0.032, 0.022);
};

/** Mujer con rulos: vestido verde de verano y los brazos cruzados. */
const rulos: Build = (s, mats) => {
  const skin = bronzeOf(mats, 0x5c3836);
  const dress = bronzeOf(mats, 0x5f9280);
  s.box(mats.solid(0x4a2c2c, 0.6, 0.2), 0.8, 0.45, 0.65, 0, 0, 0);
  const f = s.part(0, 0.45, 0, 0, 1.12);
  for (const x of [-0.075, 0.075]) { f.limb(skin, [x, 0.55, 0], [x, 0.09, x * 0.4], 0.062, 0.042); shoe(f, skin, [x, 0, x * 0.4]); }
  f.lathe(dress, [[0.2, 0.48], [0.205, 0.7], [0.2, 0.88], [0.165, 1.06]], 0, 0, 0, 24).scale.z = 0.78;
  torso(f, dress, 1.04);
  for (const x of [-1, 1]) f.ball(dress, x * 0.19, 1.38, 0, 0.075, 0.085, 0.075);
  arm(f, skin, -1, [-0.28, 1.14, 0.06], [0.08, 1.16, 0.2], 0.05, true);
  arm(f, skin, 1, [0.28, 1.13, 0.06], [-0.1, 1.12, 0.22], 0.05, true);
  head(f, skin, 1.53, { hair: 'curlers' });
};

/** Árbol de hierro con dos cigüeñas. */
const arbolciguenas: Build = (s, mats) => {
  const rust = mats.solid(0x54342a, 0.85, 0.25);
  s.bar(rust, [[0, 0, 0], [0.1, 1, 0.1], [-0.15, 2.1, 0], [0.15, 3.3, -0.1], [0.1, 4.4, 0]], 0.14);
  for (const [a, y, l] of [[0.4, 1.7, 1.6], [2.3, 2.2, 1.5], [3.9, 1.9, 1.8], [5.2, 2.7, 1.2], [1.2, 3.1, 1]] as const) {
    const [c, n] = [Math.cos(a), Math.sin(a)];
    s.bar(rust, [[0, y, 0], [c * l * 0.5, y + 0.35, n * l * 0.5], [c * l, y + 1, n * l]], 0.055);
    s.bar(rust, [[c * l * 0.55, y + 0.4, n * l * 0.55], [c * l * 0.95, y + 0.35, n * l * 0.7]], 0.03);
  }
  for (const [x, y, z, t] of [[0.95, 2.45, 0.6, 0.5], [-0.75, 3.1, -0.6, 3.6]] as const) {
    const b = s.part(x, y, z, t);
    b.ball(rust, 0, 0.55, 0, 0.17, 0.18, 0.34, [0.3, 0, 0]);
    b.limb(rust, [0, 0.66, 0.25], [0, 1.02, 0.36], 0.06, 0.04);
    b.ball(rust, 0, 1.05, 0.38, 0.055);
    b.limb(rust, [0, 1.04, 0.42], [0, 0.92, 0.75], 0.024, 0.008);
    for (const u of [-1, 1]) { b.limb(rust, [u * 0.06, 0.45, 0], [u * 0.06, 0, 0.02], 0.016, 0.014); b.ball(rust, u * 0.34, 0.68, -0.08, 0.32, 0.03, 0.17, [0, 0, u * 0.35]); }
  }
};

/** Emblema de cinco metros: un cuadrado enlazado con el círculo que lo rodea, de acero. */
const emblema: Build = (s, mats) => {
  const steel = mats.solid(0x8a5a3c, 0.75, 0.3);
  const concrete = mats.solid(0xb3ada0, 0.95);
  s.box(concrete, 2.4, 0.5, 1.2, 0, 0, 0);
  s.add(new THREE.TorusGeometry(2.35, 0.13, 8, 48), steel, 0, 3, 0);
  const c: P3[] = [[0, 4.4, 0], [1.4, 3, 0], [0, 1.6, 0], [-1.4, 3, 0]];
  c.forEach((a, i) => s.limb(steel, a, c[(i + 1) % 4]!, 0.12, 0.12));
  for (const x of [-1, 1]) s.limb(steel, [x * 1.4, 3, 0], [x * 2.3, 3, 0], 0.12, 0.12);
};

export const STATUES = {
  alfonso, indio, minero, redoble, enfermera, lavandera, brocense, azafata, embarazada, estatua, busto, bustoreja, chaves, jinete, sanjorge, genio, leoncia, nazareno, alcantara, cruz, crucero, santaclara, ninfas, danza, manos,
  pensador, titeres, torsoverde, rulos, arbolciguenas, emblema,
} satisfies Record<string, Build>;

export type StatueKind = keyof typeof STATUES;

/** Lo que estorba al paso: ancho, fondo y alto. */
export const STATUE_BULK: Record<StatueKind, readonly [number, number, number]> = {
  alfonso: [13, 13, 9], indio: [3.6, 3.6, 5], minero: [1.35, 1.35, 3], redoble: [2.3, 1.4, 2.3], enfermera: [1.3, 1.3, 3], lavandera: [1.15, 0.95, 2], brocense: [1.95, 1.95, 4.9], azafata: [1.15, 0.8, 2.4], embarazada: [0.95, 0.95, 2],
  estatua: [3.7, 4, 5], busto: [1.1, 1.1, 2.4], bustoreja: [2.75, 2.75, 1], chaves: [4.25, 4.25, 1.05], jinete: [2.5, 4.9, 4], sanjorge: [0.75, 1.75, 2.2], genio: [1.5, 1.5, 3], leoncia: [0.65, 0.55, 1.7], nazareno: [1.75, 1.35, 3], alcantara: [1.05, 1, 3.6],
  cruz: [5.4, 5.4, 4], crucero: [3.2, 3.2, 0.9], santaclara: [5, 5, 0.8], ninfas: [5.4, 1.1, 3], danza: [4.4, 1.2, 3], manos: [5.6, 1.6, 3], pensador: [1, 0.8, 2.4], titeres: [2.4, 0.7, 1.6], torsoverde: [0.85, 0.85, 1.8], rulos: [0.8, 0.65, 2.2],
  arbolciguenas: [1.4, 1.4, 3], emblema: [4.8, 1.2, 5],
};
