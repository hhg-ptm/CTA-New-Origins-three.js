import * as THREE from 'three';
import { rectPolygon, type Vec2 } from '../core/geom';
import { reliefLetters } from '../render/lettering';
import { bakeMetricUv, type Materials } from '../render/materials';
import { mulberry32 } from '../core/rng';
import { mergeStatic } from '../render/merge';
import { Leaves, V } from './flora';
import { Sculpture } from './sculpture';
import { STATUE_BULK, STATUES, type StatueKind } from './statues';
import type { Solid } from './structures';
import type { MonumentDef } from './zone';

/**
 * Piezas únicas de la ciudad, modeladas a mano.
 * Proporciones tomadas de fotos de dominio público (Wikimedia Commons).
 */

const ring = (at: Vec2, r: number, n = 14): Vec2[] => Array.from({ length: n }, (_, i) => ({ x: at.x + Math.cos((i / n) * Math.PI * 2) * r, z: at.z + Math.sin((i / n) * Math.PI * 2) * r }));

const water = new THREE.MeshStandardMaterial({ color: 0x5f8f93, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.78 });
const spray = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, transparent: true, opacity: 0.42, depthWrite: false });

function jet(s: Sculpture, from: readonly [number, number, number], to: readonly [number, number, number], rise: number, thick: number): void {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const mid = a.clone().lerp(b, 0.5).setY(Math.max(a.y, b.y) + rise);
  const mesh = s.add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 12, thick, 6), spray);
  mesh.castShadow = false;
}

/** Macizo de flores apretadas alrededor de algo, a coronas de un color. */
function flowerbed(s: Sculpture, mats: Materials, r0: number, r1: number, colors: readonly number[]): void {
  const earth = new THREE.RingGeometry(r0, r1, 40, 4);
  earth.rotateX(-Math.PI / 2);
  // En cuesta, media corona quedaría bajo el asfalto: sigue el suelo.
  const p = earth.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) p.setY(i, s.floor(p.getX(i), p.getZ(i)) + 0.06);
  s.add(earth, mats.solid(0x4b4a2a, 1)).castShadow = false;
  const rnd = mulberry32(Math.round(r1 * 100));
  const green = new Leaves();
  const bloom = new Leaves();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler(0, 0, 0, 'YXZ');
  const up = V(0, 1, 0);
  const n = Math.round((r1 * r1 - r0 * r0) * Math.PI * 5);
  for (let i = 0; i < n; i += 1) {
    const a = i * 2.39996;
    const r = Math.sqrt(r0 * r0 + ((i + 0.5) / n) * (r1 * r1 - r0 * r0));
    const color = colors[Math.floor(((r - r0) / (r1 - r0)) * colors.length * 0.999)]!;
    const at = V(Math.cos(a) * r, 0, Math.sin(a) * r);
    const low = s.floor(at.x, at.z);
    at.y = low + 0.15;
    green.card(at, q.setFromEuler(e.set(-0.7, rnd() * 6, 0)), 0.44, 0.4, up, green.tint([0x4d6b30, 0x8a9f52], rnd(), 0.65 + rnd() * 0.25));
    bloom.card(at.setY(low + 0.28), q.setFromEuler(e.set(-1.1, rnd() * 6, 0)), 0.32, 0.32, up, bloom.tint([color, color], 0, 0.8 + rnd() * 0.3));
  }
  for (const [leaves, leaf] of [[green, 'leaf'], [bloom, 'bloom']] as const) {
    const material = mats.foliage(leaf);
    material.vertexColors = true;
    s.add(leaves.geometry(), material).castShadow = false;
  }
}

/** Fuente circular con muro de agua en el centro de la rotonda. */
function luminosa(s: Sculpture, mats: Materials, r: number): void {
  const kerb = [mats.solid(0xc23a30, 0.8), mats.solid(0xece6da, 0.8)];
  const n = 32;
  for (let i = 0; i < n; i += 1) {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    s.box(kerb[i % 2]!, (Math.PI * 2 * r) / n, 0.28, 0.28, Math.cos(a) * r, 0, Math.sin(a) * r, Math.PI / 2 - a);
  }
  s.add(new THREE.CylinderGeometry(r - 0.1, r - 0.1, 0.12, 40), mats.solid(0x55702f, 0.95), 0, 0.02, 0);
  flowerbed(s, mats, r * 0.58, r - 0.3, [0x7fae3c, 0xf0c43a, 0xd23b32]);
  const wall = r * 0.52;
  s.lathe(mats.solid(0xb79a70, 0.8), [[wall + 0.12, 0], [wall + 0.12, 0.2], [wall, 0.25], [wall, 1.55], [wall + 0.1, 1.6], [wall + 0.1, 1.75], [wall - 0.3, 1.75], [wall - 0.3, 1.45]], 0, 0, 0, 48);
  const curtain = s.add(new THREE.CylinderGeometry(wall + 0.14, wall + 0.2, 1.4, 48, 1, true), spray, 0, 0.92, 0);
  curtain.castShadow = false;
  s.add(new THREE.CircleGeometry(wall - 0.2, 40), water, 0, 1.6, 0, [-Math.PI / 2, 0, 0]);
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    jet(s, [Math.cos(a) * wall * 0.62, 1.6, Math.sin(a) * wall * 0.62], [Math.cos(a) * 0.4, 1.6, Math.sin(a) * 0.4], 2.4, 0.05);
  }
  s.add(new THREE.CylinderGeometry(0.1, 0.42, 3, 12, 1, true), spray, 0, 3.05, 0).castShadow = false;
}

/** Las dos fuentes de tazas del paseo: pilón redondo, dos platos y figuras. */
function tazas(s: Sculpture, mats: Materials, r: number, swans: boolean): void {
  const stone = mats.surface('granite');
  const marble = mats.solid(0xe2d8c2, 0.7);
  s.lathe(stone, [[r, 0], [r, 0.12], [r - 0.12, 0.16]], 0, 0, 0, 48);
  s.add(new THREE.CircleGeometry(r - 0.12, 48), mats.surface('rubble'), 0, 0.15, 0, [-Math.PI / 2, 0, 0]);
  const pool = r * 0.76;
  s.lathe(stone, [[pool + 0.02, 0.1], [pool + 0.06, 0.5], [pool + 0.16, 0.62], [pool + 0.16, 0.74], [pool - 0.22, 0.74], [pool - 0.26, 0.3]], 0, 0, 0, 48);
  s.add(new THREE.CircleGeometry(pool - 0.2, 48), water, 0, 0.58, 0, [-Math.PI / 2, 0, 0]);
  s.box(marble, 1.3, 0.75, 1.3, 0, 0.3, 0);
  s.lathe(marble, [[0.42, 1.05], [0.3, 1.2], [0.27, 1.75], [0.36, 1.9], [0.75, 2.05], [1.35, 2.32], [1.42, 2.4], [1.36, 2.44], [0.3, 2.32], [0.2, 2.45], [0.17, 3.05], [0.26, 3.2], [0.8, 3.42], [0.86, 3.5], [0.8, 3.53], [0.1, 3.46]]);
  for (const [plate, y] of [[1.28, 2.41], [0.74, 3.5]] as const) s.add(new THREE.CircleGeometry(plate, 32), water, 0, y, 0, [-Math.PI / 2, 0, 0]);
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const [c, n] = [Math.cos(a), Math.sin(a)];
    if (swans) {
      s.add(new THREE.SphereGeometry(0.24, 14, 10), marble, c * 0.5, 1.28, n * 0.5, [0, -a, 0]).scale.set(1.5, 0.9, 0.9);
      s.limb(marble, [c * 0.72, 1.35, n * 0.72], [c * 0.86, 1.66, n * 0.86], 0.09, 0.07);
      s.limb(marble, [c * 0.86, 1.66, n * 0.86], [c * 0.98, 1.6, n * 0.98], 0.08, 0.04);
    } else {
      s.limb(marble, [c * 0.4, 1.2, n * 0.4], [c * 0.72, 1.35, n * 0.72], 0.26, 0.2);
      s.limb(marble, [c * 0.45, 1.3, n * 0.45], [c * 0.34, 1.85, n * 0.34], 0.17, 0.07);
    }
    jet(s, [c * 0.95, 1.5, n * 0.95], [c * pool * 0.72, 0.6, n * pool * 0.72], 0.5, 0.025);
    jet(s, [c * 0.8, 3.48, n * 0.8], [c * 1.12, 2.42, n * 1.12], 0.06, 0.02);
  }
  // Niño sentado en lo alto.
  s.limb(marble, [0, 3.62, 0], [0, 3.95, -0.03], 0.15, 0.13);
  s.add(new THREE.SphereGeometry(0.12, 14, 10), marble, 0, 4.16, 0);
  for (const x of [-0.09, 0.09]) s.limb(marble, [x, 3.62, 0.05], [x * 2, 3.58, 0.34], 0.07, 0.05);
}

/** Templete de la música: basamento ochavado, columnas de fundición y cubierta de cinc. */
function templete(s: Sculpture, mats: Materials, r: number): void {
  const plaster = mats.solid(0xe8d6a6, 0.9);
  const brick = mats.solid(0x9c6a55, 0.9);
  const iron = mats.solid(0x26343a, 0.5, 0.5);
  const zinc = mats.solid(0x6f7a80, 0.45, 0.5);
  const base = Math.min(4.6, r * 0.62);
  const h = 1.55;
  s.add(new THREE.CylinderGeometry(base, base, h, 8), plaster, 0, h / 2, 0, [0, Math.PI / 8, 0]);
  s.add(new THREE.CylinderGeometry(base + 0.08, base + 0.1, 0.35, 8), brick, 0, 0.17, 0, [0, Math.PI / 8, 0]);
  s.add(new THREE.CylinderGeometry(base + 0.16, base + 0.16, 0.14, 8), mats.surface('granite'), 0, h, 0, [0, Math.PI / 8, 0]);
  const top = 4.9;
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const [c, n] = [Math.cos(a) * (base - 0.12), Math.sin(a) * (base - 0.12)];
    s.box(brick, 0.42, h, 0.42, c * 1.005, 0, n * 1.005, -a);
    s.lathe(iron, [[0.1, 0], [0.1, 0.3], [0.05, 0.4], [0.045, 3], [0.1, 3.2], [0.12, 3.32]], c, h + 0.05, n, 12);
    const b = a + Math.PI / 4;
    const [c2, n2] = [Math.cos(b) * (base - 0.12), Math.sin(b) * (base - 0.12)];
    // Un lado abierto para la escalera.
    if (i !== 1) {
      for (const y of [0.18, 0.95]) s.limb(iron, [c, h + y, n], [c2, h + y, n2], 0.022, 0.022);
      for (let k = 1; k < 9; k += 1) {
        const t = k / 9;
        s.box(iron, 0.02, 0.78, 0.02, c + (c2 - c) * t, h + 0.18, n + (n2 - n) * t);
      }
    }
    // Arquillos calados bajo el alero.
    for (const [p, q] of [[c, c2], [c2, c]].map(([m, o], k) => [[m!, k ? n2 : n], [o!, k ? n : n2]] as const)) {
      s.limb(iron, [p[0], top - 0.75, p[1]], [p[0] + (q[0] - p[0]) * 0.32, top - 0.1, p[1] + (q[1] - p[1]) * 0.32], 0.03, 0.02);
    }
    s.limb(iron, [c, top, n], [c2, top, n2], 0.05, 0.05);
  }
  s.lathe(iron, [[base + 0.75, top - 0.12], [base + 0.75, top + 0.08], [base + 0.6, top + 0.1]], 0, 0, 0, 8).rotation.y = Math.PI / 8;
  s.lathe(zinc, [[base + 0.75, top + 0.08], [base * 0.78, top + 0.62], [base * 0.7, top + 1.05], [base * 0.3, top + 1.42], [0.2, top + 1.55], [0, top + 1.95]], 0, 0, 0, 8).rotation.y = Math.PI / 8;
  s.add(new THREE.CylinderGeometry(base + 0.7, base + 0.7, 0.05, 8), mats.solid(0x39444a, 0.8), 0, top - 0.02, 0, [0, Math.PI / 8, 0]);
  // Escalera con zancas de granito.
  for (let i = 0; i < 8; i += 1) s.box(mats.surface('granite'), 1.7, (h * (8 - i)) / 8, 0.32, 0, 0, base - 0.35 + i * 0.3);
  for (const x of [-1, 1]) s.box(brick, 0.34, 0.8, 0.5, x * 1.05, 0, base + 1.95);
}

/** Quiosco de prensa y golosinas: caseta con mostrador, revistas colgadas y tejadillo. */
function quiosco(s: Sculpture, mats: Materials): void {
  const [green, dark, roof] = [mats.solid(0x31483f, 0.55), mats.solid(0x1f2624, 0.4, 0.2), mats.solid(0x26382f, 0.6)];
  s.box(green, 2.2, 0.95, 2.2, 0, 0, 0);
  s.box(green, 2.2, 1.5, 0.12, 0, 0.95, -1.04);
  for (const x of [-1.04, 1.04]) for (const z of [-1.04, 1.04]) s.box(green, 0.12, 1.5, 0.12, x, 0.95, z);
  s.box(dark, 1.96, 1.42, 1.9, 0, 0.98, -0.05);
  s.box(mats.solid(0xd8d2c2, 0.5), 2.4, 0.05, 0.5, 0, 0.95, 1.2);
  s.box(roof, 2.8, 0.14, 2.8, 0, 2.45, 0);
  s.box(roof, 2, 0.16, 2, 0, 2.59, 0);
  s.box(mats.solid(0xe9e2cf, 0.6), 2.1, 0.26, 0.04, 0, 2.18, 1.12);
  const covers = [0xc8453b, 0xe5b93c, 0x3f7fa6, 0xf0ece0, 0x4c8f5a, 0xb9628f];
  // Revistas en los costados y golosinas en el mostrador.
  for (const side of [-1, 1]) for (let i = 0; i < 4; i += 1) for (let j = 0; j < 3; j += 1) s.box(mats.solid(covers[(i * 2 + j + (side > 0 ? 3 : 0)) % 6]!, 0.6), 0.03, 0.34, 0.26, side * 1.11, 1.02 + j * 0.42, -0.72 + i * 0.44);
  for (let i = 0; i < 6; i += 1) s.box(mats.solid(covers[(i * 5) % 6]!, 0.5), 0.2, 0.16, 0.2, -0.8 + i * 0.32, 1, 1.24);
}

/** Quiosco de flores: caseta, toldo y cubos con ramos. */
function floristeria(s: Sculpture, mats: Materials): void {
  const green = mats.solid(0x2f5a46, 0.6);
  s.box(green, 3.6, 2.5, 2.4, 0, 0, 0);
  s.box(mats.solid(0x22282b, 0.3, 0.2), 3, 1.3, 0.06, 0, 0.95, 1.2);
  s.box(mats.solid(0xd9d3c6, 0.8), 4, 0.16, 2.9, 0, 2.5, 0.1);
  s.add(new THREE.BoxGeometry(3.8, 0.05, 1.5), mats.cloth(0x2f6f5c), 0, 2.32, 1.9, [0.28, 0, 0]);
  const petals = [0xd23b4a, 0xf0c43a, 0xf2f0e6, 0xc265a8, 0xe8803a];
  for (let i = 0; i < 9; i += 1) {
    const x = -1.7 + (i % 5) * 0.85 + (i > 4 ? 0.4 : 0);
    const z = 1.75 + (i > 4 ? 0.55 : 0);
    s.lathe(mats.solid(0x8b9296, 0.45, 0.5), [[0.13, 0], [0.18, 0.34]], x, 0, z, 12);
    for (let k = 0; k < 7; k += 1) s.add(new THREE.IcosahedronGeometry(0.085, 0), mats.solid(petals[(i + k) % 2 === 0 ? i % 5 : (i + 1) % 5]!, 0.7), x + Math.cos(k * 0.9) * 0.13 * (k ? 1 : 0), 0.52 + (k % 3) * 0.05, z + Math.sin(k * 0.9) * 0.13 * (k ? 1 : 0));
  }
}

/** Arco de la Estrella: arco rebajado muy abierto, almenas y templete con la Virgen. */
function arco(s: Sculpture, mats: Materials): void {
  const rubble = mats.surface('rubble');
  const stone = mats.surface('ashlar');
  const granite = mats.surface('granite');
  const [half, deep, top] = [4.2, 2.2, 8.3];
  const face = new THREE.Shape();
  face.moveTo(-half, -1);
  face.lineTo(-half, top);
  face.lineTo(half, top);
  face.lineTo(half, -1);
  face.lineTo(3.05, -1);
  face.lineTo(3.05, 3.2);
  face.absellipse(0, 3.2, 3.05, 1.9, 0, Math.PI, false, 0);
  face.lineTo(-3.05, -1);
  s.add(new THREE.ExtrudeGeometry(face, { depth: deep, bevelEnabled: false, curveSegments: 28 }), rubble, 0, 0, -deep / 2);
  // Rosca de dovelas.
  const band = new THREE.Shape();
  band.absellipse(0, 3.2, 3.8, 2.65, 0, Math.PI, false, 0);
  band.absellipse(0, 3.2, 3.02, 1.87, Math.PI, 0, true, 0);
  band.closePath();
  s.add(new THREE.ExtrudeGeometry(band, { depth: deep + 0.14, bevelEnabled: false, curveSegments: 28 }), stone, 0, 0, -deep / 2 - 0.07);
  for (const x of [-3.42, 3.42]) s.box(stone, 0.8, 4.2, deep + 0.14, x, -1, 0);
  for (let i = 0; i < 6; i += 1) {
    const x = -3.7 + i * 1.48;
    for (const z of [-0.85, 0.85]) s.box(rubble, 0.85, 0.95, 0.45, x, top, z);
  }
  // Templete de la Virgen, hacia la ciudad vieja.
  s.box(granite, 2.5, 0.35, 0.9, 0, top - 1.5, -1.1);
  s.box(granite, 2.1, 2.7, 0.35, 0, top - 1.15, -0.95);
  for (const x of [-0.95, 0.95]) s.box(granite, 0.3, 2.7, 0.7, x, top - 1.15, -1.15);
  s.box(granite, 2.5, 0.25, 0.95, 0, top + 1.55, -1.1);
  s.add(new THREE.CylinderGeometry(0.02, 1.45, 0.75, 4), granite, 0, top + 2.15, -1.1, [0, Math.PI / 4, 0]).scale.set(1.15, 1, 0.45);
  s.box(granite, 0.12, 0.85, 0.12, 0, top + 2.45, -1.1);
  s.box(granite, 0.5, 0.12, 0.12, 0, top + 2.9, -1.1);
  s.lathe(mats.solid(0xb9a27c, 0.85), [[0.34, 0], [0.26, 0.6], [0.2, 1.15], [0.09, 1.3], [0.13, 1.45], [0, 1.6]], 0, top - 0.85, -1.3, 14);
  // Faroles a los lados del paso.
  for (const x of [-3.7, 3.7]) {
    s.box(mats.solid(0x1f2224, 0.5, 0.5), 0.06, 0.06, 0.7, x, 4.4, deep / 2 + 0.35);
    s.box(mats.solid(0xf3d9a0, 0.4), 0.26, 0.42, 0.26, x, 3.92, deep / 2 + 0.6);
  }
}

type Outline = readonly (readonly [number, number])[];
const EYELET: Outline = [[0.36, 0.6], [0.66, 0.6], [0.66, 0.74], [0.36, 0.74]];
/** Letras talladas en un cubo: contorno de 0 a 1 y, si lo tiene, su ojo. */
const GLYPHS: Record<string, { out: Outline; eye?: Outline }> = {
  C: { out: [[0, 0], [1, 0], [1, 0.36], [0.36, 0.36], [0.36, 0.64], [1, 0.64], [1, 1], [0, 1]] },
  A: { out: [[0, 0], [0.34, 0], [0.34, 0.32], [0.66, 0.32], [0.66, 0], [1, 0], [1, 1], [0, 1]], eye: EYELET },
  E: { out: [[0, 0], [1, 0], [1, 0.25], [0.34, 0.25], [0.34, 0.4], [1, 0.4], [1, 0.6], [0.34, 0.6], [0.34, 0.75], [1, 0.75], [1, 1], [0, 1]] },
  R: { out: [[0, 0], [0.34, 0], [0.34, 0.34], [0.46, 0.34], [0.64, 0], [1, 0], [1, 0.08], [0.84, 0.4], [1, 0.5], [1, 1], [0, 1]], eye: EYELET },
  S: { out: [[0, 0], [1, 0], [1, 0.6], [0.36, 0.6], [0.36, 0.75], [1, 0.75], [1, 1], [0, 1], [0, 0.4], [0.64, 0.4], [0.64, 0.25], [0, 0.25]] },
};
/** Lado de cada cubo y distancia entre centros. */
const CUBE = 1.12;
const PITCH = 1.6;
/** Las letras de la plaza: cubos amarillos tallados por las dos caras, que se leen desde ambos lados. */
function letras(s: Sculpture, mats: Materials, face = 0xf0ac12, dark = 0x5e3f06): void {
  const word = 'CACERES';
  const yellow = mats.solid(face, 0.55);
  const shade = mats.solid(dark, 0.85);
  const foot = mats.solid(0x26282c, 0.9);
  const depth = CUBE * 0.12;
  const trim = 0.02;
  const place = ([x, y]: readonly [number, number]): THREE.Vector2 => new THREE.Vector2((x - 0.5) * (CUBE - trim * 2), y * (CUBE - trim * 2) + trim);
  [...word].forEach((front, i) => {
    const x = (i - 3) * PITCH;
    // El cubo que por delante es la primera letra, por detrás es la última.
    for (const [letter, side] of [[front, 1], [word[word.length - 1 - i]!, -1]] as const) {
      const { out, eye } = GLYPHS[letter]!;
      const shape = new THREE.Shape(out.map(place));
      if (eye) shape.holes.push(new THREE.Path(eye.map(place)));
      const cut = new THREE.ExtrudeGeometry(shape, { depth: depth - trim, bevelEnabled: true, bevelSize: trim, bevelThickness: trim, bevelSegments: 1, curveSegments: 1 });
      s.add(cut, yellow, x, 0.08, side * (CUBE / 2 - depth), [0, side > 0 ? 0 : Math.PI, 0]);
    }
    // El macizo de en medio, y el fondo de la talla en oscuro para que la letra se lea a pleno sol.
    const core = CUBE - depth * 2 + trim * 2;
    s.box(yellow, CUBE, CUBE, core, x, 0.08, 0);
    s.box(shade, CUBE - 0.03, CUBE - 0.03, core + 0.012, x, 0.095, 0);
    for (const dx of [-0.42, 0.42]) for (const dz of [-0.42, 0.42]) s.box(foot, 0.1, 0.09, 0.1, x + dx, 0, dz);
  });
}

/** Pilar adosado: frontal de granito, caños y pilón con agua. */
function pilar(s: Sculpture, mats: Materials): void {
  const granite = mats.surface('granite');
  s.box(granite, 2.8, 2.1, 0.5, 0, 0, -0.7);
  s.box(granite, 3.1, 0.22, 0.7, 0, 2.1, -0.7);
  s.box(granite, 0.9, 0.9, 0.4, 0, 2.32, -0.7);
  for (const z of [-0.4, 0.8]) s.box(granite, 2.8, 0.62, 0.18, 0, 0, z);
  for (const x of [-1.31, 1.31]) s.box(granite, 0.18, 0.62, 1.3, x, 0, 0.2);
  s.box(water, 2.5, 0.05, 1.1, 0, 0.45, 0.2);
  for (const x of [-0.6, 0.6]) {
    s.limb(mats.solid(0x4b4a44, 0.4, 0.6), [x, 1.15, -0.45], [x, 1.15, -0.2], 0.04, 0.03);
    jet(s, [x, 1.13, -0.2], [x, 0.48, 0.12], 0.08, 0.02);
  }
}

/** Arco del Cristo: puerta romana bajo una casa de tapial, con la hornacina encima. */
function cristo(s: Sculpture, mats: Materials): void {
  const wall = mats.plasterTinted(0xb99a78);
  const stone = mats.surface('ashlar');
  const [half, deep, top] = [4.4, 5.8, 7.2];
  const face = new THREE.Shape();
  face.moveTo(-half, -1.5);
  face.lineTo(-half, top);
  face.lineTo(half, top);
  face.lineTo(half, -1.5);
  face.lineTo(1.75, -1.5);
  face.lineTo(1.75, 2.2);
  face.absarc(0, 2.2, 1.75, 0, Math.PI, false);
  face.lineTo(-1.75, -1.5);
  s.add(new THREE.ExtrudeGeometry(face, { depth: deep, bevelEnabled: false, curveSegments: 20 }), wall, 0, 0, -deep / 2);
  const band = new THREE.Shape();
  band.absarc(0, 2.2, 2.35, 0, Math.PI, false);
  band.absarc(0, 2.2, 1.72, Math.PI, 0, true);
  band.closePath();
  s.add(new THREE.ExtrudeGeometry(band, { depth: deep + 0.12, bevelEnabled: false, curveSegments: 20 }), stone, 0, 0, -deep / 2 - 0.06);
  for (const x of [-2.02, 2.02]) s.box(stone, 0.6, 3.7, deep + 0.12, x, -1.5, 0);
  // Tejado a dos aguas.
  const roof = new THREE.Shape([new THREE.Vector2(-deep / 2 - 0.35, 0), new THREE.Vector2(deep / 2 + 0.35, 0), new THREE.Vector2(0, 1.5)]);
  s.add(new THREE.ExtrudeGeometry(roof, { depth: half * 2 + 0.5, bevelEnabled: false }), mats.surface('oldRoof'), -half - 0.25, top, 0, [0, Math.PI / 2, 0]);
  const dark = mats.solid(0x23262a, 0.6);
  for (const side of [-1, 1]) {
    const z = side * (deep / 2);
    s.box(mats.surface('granite'), 1.3, 1.9, 0.2, 0, 4.75, z);
    s.box(dark, 0.9, 1.45, 0.24, 0, 4.95, z);
    s.box(mats.solid(0xc9a06a, 0.8), 0.12, 1, 0.3, 0, 5.1, z);
    s.box(mats.solid(0xc9a06a, 0.8), 0.6, 0.12, 0.3, 0, 5.65, z);
    s.box(mats.surface('granite'), 0.85, 1.1, 0.1, 2.9, 5.1, z);
    s.box(dark, 0.6, 0.85, 0.14, 2.9, 5.22, z);
  }
}

/** Portada barroca de San Francisco Javier: dos cuerpos de columnas, hornacina, escudo, frontón y cruz, y la baranda de la terraza. */
function compania(s: Sculpture, mats: Materials): void {
  const wall = mats.surface('ashlar');
  // Granito dorado y viejo, más pardo que el de los bordillos.
  const stone = mats.solid(0x9a8768, 0.95);
  const pale = mats.solid(0x9c8b6e, 0.92);
  const dark = mats.solid(0x1b1a1a, 0.8);
  const iron = mats.solid(0x1c1f22, 0.5, 0.5);
  // Lienzo entre las torres, con las esquinas de sillares alternos.
  s.box(wall, 8.8, 16.4, 0.5, 0, -1, 0.12);
  for (let k = 0; k < 25; k += 1) for (const x of [-1, 1]) s.box(stone, k % 2 ? 1.05 : 0.7, 0.58, 0.12, x * (4.62 - (k % 2 ? 0.52 : 0.35)), k * 0.62, 0.4);
  // Cornisa, frontón con su óculo y cruz.
  s.box(stone, 9.1, 0.18, 0.9, 0, 15.2, 0.2);
  s.box(stone, 9.4, 0.2, 1.1, 0, 15.38, 0.2);
  const gable = new THREE.Shape([new THREE.Vector2(-4.5, 0), new THREE.Vector2(4.5, 0), new THREE.Vector2(0, 2.1)]);
  s.add(new THREE.ExtrudeGeometry(gable, { depth: 0.5, bevelEnabled: false }), wall, 0, 15.55, -0.1);
  for (const x of [-1, 1]) s.add(new THREE.BoxGeometry(5.15, 0.24, 1), stone, x * 2.3, 16.72, 0.15, [0, 0, x * -0.436]);
  s.add(new THREE.CylinderGeometry(0.46, 0.46, 0.1, 20).rotateX(Math.PI / 2), stone, 0, 16.4, 0.42);
  s.add(new THREE.CylinderGeometry(0.33, 0.33, 0.12, 20).rotateX(Math.PI / 2), dark, 0, 16.4, 0.44);
  s.box(stone, 0.6, 0.6, 0.6, 0, 17.6, 0.15);
  s.box(stone, 0.2, 1.7, 0.2, 0, 18.2, 0.15);
  s.box(stone, 1.15, 0.2, 0.2, 0, 19.1, 0.15);
  // Puerta de medio punto, con dovelas y clave.
  const [r, spring] = [1.42, 3.6];
  const leaf = new THREE.Shape();
  leaf.moveTo(-r, 0);
  leaf.lineTo(-r, spring);
  leaf.absarc(0, spring, r, Math.PI, 0, true);
  leaf.lineTo(r, 0);
  s.add(new THREE.ShapeGeometry(leaf, 18), mats.timber(0x6b2a2a), 0, 0, 0.42);
  s.box(iron, 0.03, spring + r, 0.03, 0, 0, 0.42);
  for (const h of [0.9, 1.8, 2.7, 3.6]) s.box(iron, r * 2 - 0.1, 0.05, 0.03, 0, h, 0.42);
  const arch = new THREE.Shape();
  arch.absarc(0, spring, r + 0.5, 0, Math.PI, false);
  arch.absarc(0, spring, r, Math.PI, 0, true);
  arch.closePath();
  s.add(new THREE.ExtrudeGeometry(arch, { depth: 0.24, bevelEnabled: false, curveSegments: 18 }), stone, 0, 0, 0.36);
  for (const x of [-1, 1]) {
    s.box(stone, 0.5, spring, 0.24, x * (r + 0.25), 0, 0.48);
    s.box(stone, 0.62, 0.16, 0.36, x * (r + 0.25), spring - 0.08, 0.52);
  }
  s.box(stone, 0.42, 0.75, 0.4, 0, spring + r - 0.05, 0.5);
  const column = (x: number, y: number, h: number, w: number, z: number): void => {
    s.lathe(pale, [[w * 1.35, 0], [w * 1.35, 0.1], [w * 1.1, 0.18], [w, 0.26], [w * 0.88, h - 0.5], [w * 1.05, h - 0.42], [w * 0.95, h - 0.34], [w * 1.4, h - 0.1], [w * 1.4, h]], x, y, z, 14);
    s.box(pale, w * 3, 0.1, w * 3, x, y + h - 0.06, z);
  };
  for (const x of [-1, 1]) {
    // Primer cuerpo: columnas pareadas sobre un pedestal.
    s.box(stone, 1.75, 1.5, 0.95, x * 2.85, 0, 0.8);
    s.box(stone, 1.9, 0.16, 1.05, x * 2.85, 1.42, 0.82);
    for (const off of [-0.4, 0.4]) column(x * 2.85 + off, 1.58, 4.05, 0.21, 0.92);
    s.box(stone, 1.75, 0.85, 0.95, x * 2.85, 5.63, 0.8);
    s.box(stone, 2, 0.2, 1.15, x * 2.85, 6.48, 0.85);
    // Segundo cuerpo: una columna a cada lado, con su plinto y su trozo de frontón partido.
    s.box(stone, 1.05, 0.75, 0.75, x * 2.6, 6.68, 0.7);
    column(x * 2.6, 7.43, 3.45, 0.18, 0.76);
    s.lathe(stone, [[0.2, 0], [0.2, 0.2], [0.09, 0.35], [0.22, 0.75], [0.06, 1.2], [0, 1.5]], x * 3.45, 6.68, 0.75, 10);
    s.box(stone, 1.05, 0.55, 0.75, x * 2.6, 10.88, 0.7);
    s.add(new THREE.BoxGeometry(1.75, 0.22, 0.8), stone, x * 2.25, 11.85, 0.7, [0, 0, x * -0.42]);
    s.box(stone, 1.3, 0.16, 0.9, x * 2.6, 11.4, 0.72);
  }
  s.box(stone, 5, 0.5, 0.5, 0, 5.98, 0.6);
  s.box(stone, 5.2, 0.2, 0.75, 0, 6.48, 0.66);
  s.box(stone, 5.2, 0.3, 0.4, 0, 11.1, 0.55);
  s.box(pale, 4.1, 4.1, 0.1, 0, 6.85, 0.4);
  // Hornacina con el santo, y el escudo encima.
  s.box(stone, 1.15, 1.95, 0.22, 0, 6.85, 0.5);
  s.box(dark, 0.72, 1.35, 0.06, 0, 7.05, 0.6);
  s.add(new THREE.CylinderGeometry(0.36, 0.36, 0.06, 20, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2), dark, 0, 8.4, 0.6);
  s.limb(pale, [0, 7.05, 0.66], [0, 7.95, 0.66], 0.2, 0.15);
  s.add(new THREE.SphereGeometry(0.12, 12, 10), pale, 0, 8.2, 0.67);
  s.box(stone, 1.7, 0.12, 0.3, 0, 9, 0.52);
  s.box(stone, 1.5, 1.35, 0.14, 0, 9.15, 0.5);
  for (const [x, y] of [[-0.35, 9.9], [0.35, 9.9], [-0.35, 9.35], [0.35, 9.35]] as const) s.box(pale, 0.5, 0.4, 0.08, x, y, 0.58);
  s.lathe(pale, [[0.3, 0], [0.42, 0.28], [0.32, 0.3], [0, 0.3]], 0, 10.5, 0.5, 12);
  for (const x of [-1, 1]) s.box(pale, 0.42, 1.5, 0.06, x * 1.5, 8.9, 0.46);
  // Ventana del coro.
  s.box(stone, 1.75, 2.1, 0.16, 0, 12.1, 0.42);
  s.box(mats.solid(0x28344a, 0.2, 0.2), 1.2, 1.55, 0.06, 0, 12.38, 0.5);
  for (const x of [-0.3, 0, 0.3]) s.box(iron, 0.03, 1.55, 0.03, x, 12.38, 0.55);
  for (const h of [12.75, 13.15, 13.55]) s.box(iron, 1.2, 0.03, 0.03, 0, h, 0.55);
  // Baranda: pilares de granito con su bola, y reja.
  const post = (x: number, z: number, y = 0): void => {
    s.box(stone, 0.34, 1.05, 0.34, x, y, z);
    s.add(new THREE.SphereGeometry(0.2, 12, 10), stone, x, y + 1.24, z);
  };
  const rail = (x0: number, z0: number, y0: number, x1: number, z1: number, y1: number): void => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    for (const h of [0.12, 0.92]) s.limb(iron, [x0, y0 + h, z0], [x1, y1 + h, z1], 0.022, 0.022);
    const n = Math.max(1, Math.round(len / 0.17));
    for (let k = 1; k < n; k += 1) s.box(iron, 0.018, 0.8, 0.018, x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n + 0.12, z0 + ((z1 - z0) * k) / n);
  };
  const [turn, landing] = [s.floor(7.7, 13), s.floor(0, 13)];
  for (const x of [-1, 1]) {
    for (const [px, pz, y] of [[1.4, 12, 0], [1.4, 9.5, 0], [5.4, 9.5, 0], [9.4, 9.5, 0], [6.4, 12, turn], [6.4, 14.6, turn], [9, 14.6, turn], [9, 9.6, turn], [2.7, 14.6, landing]] as const) post(x * px, pz, y + 0.1);
    rail(x * 1.4, 9.5, 0.1, x * 5.4, 9.5, 0.1);
    rail(x * 5.4, 9.5, 0.1, x * 9.4, 9.5, 0.1);
    rail(x * 1.4, 12, 0.1, x * 6.4, 12, turn + 0.1);
    rail(x * 6.4, 14.6, turn + 0.1, x * 2.7, 14.6, landing + 0.1);
    rail(x * 6.4, 14.6, turn + 0.1, x * 9, 14.6, turn + 0.1);
    rail(x * 9, 14.6, turn + 0.1, x * 9, 9.6, turn + 0.1);
  }
  rail(-1.4, 12, 0.1, 1.4, 12, 0.1);
  post(-9.4, 2.4, 0.1);
  rail(-9.4, 9.5, 0.1, -9.4, 2.4, 0.1);
  // Marco de la hornacina de San Jorge, bajo la baranda.
  const high = -landing;
  for (const x of [-1, 1]) s.box(stone, 0.45, high - 0.1, 0.9, x * 1.3, landing, 12.55);
  s.box(stone, 3.2, 0.36, 1, 0, landing + high - 0.36, 12.55);
  s.box(stone, 2.2, 0.25, 0.9, 0, landing, 12.55);
}

/** Las letras azules de la Montaña son las de la plaza en pequeño. */
const SMALL = 0.68;
function azules(s: Sculpture, mats: Materials): void {
  letras(s, mats, 0x35c4d6, 0x0f5a68);
  s.group.scale.setScalar(SMALL);
}

/** Las verdes del Paseo Alto, delante de la ermita. */
const PARK_LETTERS = 0.9;
function verdes(s: Sculpture, mats: Materials): void {
  letras(s, mats, 0x86c232, 0x2f4a12);
  s.group.scale.setScalar(PARK_LETTERS);
}

/** Memorial del cementerio: planchas de acero oxidado hincadas en la hierba, en curva, con los nombres grabados. */
const PLATES = 12;
const plateAt = (i: number): { x: number; z: number; turn: number } => {
  const a = (i - (PLATES - 1) / 2) * 0.075;
  return { x: Math.sin(a) * 17, z: (Math.cos(a) - 1) * 17, turn: a };
};
function memorial(s: Sculpture, mats: Materials): void {
  const rust = [0x75543f, 0x7d5a40, 0x66493a].map((c) => mats.solid(c, 0.92));
  const cut = mats.solid(0xc7a583, 0.9);
  for (let i = 0; i < PLATES; i += 1) {
    const { x, z, turn } = plateAt(i);
    const p = s.part(x, s.floor(x, z), z, turn);
    const tall = 2.25 + ((i * 5) % 3) * 0.12;
    p.box(rust[i % 3]!, 0.8, tall + 0.3, 0.06, 0, -0.3, 0);
    // Tres columnas de nombres, cada una con renglones de distinto largo.
    for (let row = 0; row < 26; row += 1) for (let col = 0; col < 2; col += 1) {
      const w = 0.2 + ((row * 7 + col * 5 + i * 3) % 6) * 0.018;
      p.box(cut, w, 0.018, 0.006, -0.32 + col * 0.34 + w / 2, tall - 0.2 - row * 0.066, 0.031);
    }
  }
  // La plancha de la dedicatoria, más ancha y delante de las otras.
  const p = s.part(1.2, s.floor(1.2, 2.6), 2.6, 0.1);
  p.box(rust[1]!, 1.15, 2.1, 0.07, 0, -0.3, 0);
  p.box(cut, 0.86, 0.09, 0.008, 0, 1.52, 0.036);
  for (let row = 0; row < 11; row += 1) { const w = 0.5 + ((row * 5) % 7) * 0.05; p.box(cut, w, 0.026, 0.008, 0, 1.32 - row * 0.09, 0.036); }
  const vase = mats.solid(0xd9d4c8, 0.7);
  p.add(new THREE.CylinderGeometry(0.09, 0.07, 0.26, 10), vase, 0.35, 0.13, 0.4);
  for (let i = 0; i < 9; i += 1) p.ball(mats.solid([0xb3232c, 0xd8442f, 0xf0e8dc][i % 3]!, 0.9), 0.35 + Math.cos(i * 2.4) * 0.1, 0.34 + (i % 3) * 0.05, 0.4 + Math.sin(i * 2.4) * 0.1, 0.05);
}

/** Fuente Barba: caseta cuadrada de mampostería con cúpula, un arco con reja y, a un lado, un hueco rectangular. */
function barba(s: Sculpture, mats: Materials): void {
  const rubble = mats.surface('rubble');
  const lime = mats.solid(0xa89f8c, 0.97);
  const iron = mats.solid(0x25282a, 0.7, 0.4);
  const dark = mats.solid(0x14130f, 1);
  const [side, high, thick] = [3.5, 2.25, 0.5];
  const half = side / 2;
  // Fachada con su arco de medio punto.
  const face = new THREE.Shape([[-half, -0.5], [half, -0.5], [half, high], [-half, high]].map(([x, y]) => new THREE.Vector2(x!, y!)));
  const door = new THREE.Path();
  door.moveTo(-0.65, 0.02);
  door.lineTo(-0.65, 1.05);
  door.absarc(0, 1.05, 0.65, Math.PI, 0, true);
  door.lineTo(0.65, 0.02);
  face.holes.push(door);
  s.add(new THREE.ExtrudeGeometry(face, { depth: thick, bevelEnabled: false, curveSegments: 12 }), rubble, 0, 0, half - thick);
  s.box(rubble, side, high + 0.5, thick, 0, -0.5, -half + thick / 2);
  s.box(rubble, thick, high + 0.5, side - thick * 2, -half + thick / 2, -0.5, 0);
  // Costado del hueco rectangular.
  for (const z of [-0.9, 0.9]) s.box(rubble, thick, high + 0.5, 0.7, half - thick / 2, -0.5, z);
  s.box(rubble, thick, 1.15, 1.1, half - thick / 2, -0.5, 0);
  s.box(rubble, thick, 0.7, 1.1, half - thick / 2, 1.55, 0);
  s.box(dark, side - thick * 2, 0.04, side - thick * 2, 0, 0.02, 0);
  s.box(water, side - thick * 2 - 0.3, 0.03, side - thick * 2 - 0.3, 0, 0.1, 0);
  // Dovelas, cornisa y cúpula.
  for (let i = 0; i < 9; i += 1) {
    const a = ((i + 0.5) / 9) * Math.PI;
    s.add(new THREE.BoxGeometry(0.23, 0.2, 0.1), mats.surface('granite'), Math.cos(a) * 0.76, 1.05 + Math.sin(a) * 0.76, half + 0.02, [0, 0, a - Math.PI / 2]);
  }
  s.box(lime, side + 0.2, 0.14, side + 0.2, 0, high, 0);
  s.add(new THREE.SphereGeometry(1.42, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), lime, 0, high + 0.12, 0).scale.y = 0.72;
  s.lathe(lime, [[1.5, 0], [1.5, 0.14], [1.4, 0.16]], 0, high + 0.1, 0, 28);
  s.ball(lime, 0, high + 1.17, 0, 0.12);
  for (let i = -3; i <= 3; i += 1) s.box(iron, 0.022, 1.05 + Math.sqrt(Math.max(0, 0.42 - (i * 0.17) ** 2)), 0.022, i * 0.17, 0.02, half - 0.2);
  for (const y of [0.4, 1.0]) s.box(iron, 1.28, 0.03, 0.03, 0, y, half - 0.2);
  for (let i = -2; i <= 2; i += 1) s.box(iron, 0.022, 0.92, 0.022, half - 0.15, 0.64, i * 0.19);
}

const LIME = 0xf4f2ec;
/** Fachada de la ermita de los Mártires: hastial encalado con espadaña, óculo y tres arcos sobre unas gradas. */
function martires(s: Sculpture, mats: Materials): void {
  const lime = mats.plasterTinted(LIME);
  const grey = mats.solid(0xa7a194, 0.95);
  const dark = mats.solid(0x2a2622, 0.9);
  const wood = mats.timber(0x5a3a26);
  const [half, eave, rise] = [8.35, 5.05, 2.9];
  // Remate de las dos aguas.
  const tilt = Math.atan2(rise, half);
  for (const side of [-1, 1]) s.add(new THREE.BoxGeometry(Math.hypot(half, rise) + 0.15, 0.26, 0.4), lime, (side * half) / 2, eave + rise / 2 + 0.12, 0.05, [0, 0, -side * tilt]);
  // Espadaña de un hueco, con su campana.
  const top = eave + rise;
  const bell = new THREE.Shape([[-0.95, -0.5], [0.95, -0.5], [0.95, 2], [0, 2.75], [-0.95, 2]].map(([x, y]) => new THREE.Vector2(x!, y!)));
  const gap = new THREE.Path();
  gap.moveTo(-0.42, 0.35);
  gap.lineTo(-0.42, 1.2);
  gap.absarc(0, 1.2, 0.42, Math.PI, 0, true);
  gap.lineTo(0.42, 0.35);
  bell.holes.push(gap);
  s.add(new THREE.ExtrudeGeometry(bell, { depth: 0.55, bevelEnabled: false, curveSegments: 10 }), lime, 0, top, -0.4);
  s.lathe(mats.solid(0x7a6632, 0.45, 0.7), [[0, 0.5], [0.12, 0.48], [0.17, 0.3], [0.2, 0.1], [0.28, 0]], 0, top + 0.72, -0.12, 14);
  s.box(dark, 0.7, 0.07, 0.09, 0, top + 1.22, -0.16);
  for (const [w, h, y] of [[0.05, 0.75, 2.7], [0.42, 0.05, 3.15]] as const) s.box(dark, w, h, 0.05, 0, top + y, -0.12);
  // Óculo.
  s.add(new THREE.CircleGeometry(0.58, 24), dark, 0, 5.75, 0.05);
  s.add(new THREE.TorusGeometry(0.62, 0.11, 8, 28), grey, 0, 5.75, 0.05);
  // Tres arcos: el muro del porche, con el fondo en sombra y la puerta detrás del de en medio.
  const porch = new THREE.Shape([[-5.2, -0.8], [5.2, -0.8], [5.2, 4.25], [-5.2, 4.25]].map(([x, y]) => new THREE.Vector2(x!, y!)));
  for (const x of [-3.3, 0, 3.3]) {
    const hole = new THREE.Path();
    hole.moveTo(x - 1.15, 0.3);
    hole.lineTo(x - 1.15, 2.4);
    hole.absarc(x, 2.4, 1.15, Math.PI, 0, true);
    hole.lineTo(x + 1.15, 0.3);
    porch.holes.push(hole);
  }
  s.add(new THREE.ExtrudeGeometry(porch, { depth: 0.55, bevelEnabled: false, curveSegments: 14 }), lime, 0, 0, 0.12);
  s.box(mats.solid(0xb9b2a4, 0.95), 10.1, 4.1, 0.04, 0, 0, 0.08);
  s.box(wood, 1.7, 2.5, 0.06, 0, 0.3, 0.12);
  s.box(dark, 0.03, 2.5, 0.07, 0, 0.3, 0.12);
  s.box(grey, 10.7, 0.18, 0.85, 0, 4.25, 0.36);
  for (const x of [-4.8, -1.65, 1.65, 4.8]) s.box(grey, x * x > 9 ? 0.86 : 1.06, 0.14, 0.66, x, 2.3, 0.42);
  // Gradas.
  for (let i = 0; i < 3; i += 1) s.box(mats.surface('granite'), 10.8 + i * 0.7, 1, 0.75 + (i + 1) * 0.42, 0, 0.3 - i * 0.16 - 1, (0.75 + (i + 1) * 0.42) / 2);
}


/** Sagrado Corazón de la Montaña: figura de granito con los brazos abiertos sobre un pilar de mampostería. */
function sagrado(s: Sculpture, mats: Materials): void {
  const rubble = mats.surface('rubble');
  const stone = mats.solid(0xb9b3a4, 0.95);
  s.box(rubble, 3.3, 3.6, 3.3, 0, -1.2, 0);
  s.box(rubble, 2.6, 4.5, 2.6, 0, 2.4, 0);
  s.box(rubble, 2.95, 0.95, 2.95, 0, 6.9, 0);
  s.box(rubble, 2.4, 0.35, 2.4, 0, 7.85, 0);
  s.box(mats.solid(0xf0eee6, 0.7), 1.7, 0.9, 0.06, 0, 3.1, 1.32);
  for (let i = 0; i < 5; i += 1) s.box(mats.solid(0x55524a, 0.9), 1.4 - (i % 2) * 0.3, 0.05, 0.02, 0, 3.24 + i * 0.14, 1.36);
  s.box(stone, 1.35, 0.3, 1.35, 0, 8.2, 0);
  s.add(new THREE.SphereGeometry(0.62, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), stone, 0, 8.5, 0).scale.y = 0.5;
  const y = 8.68;
  // Túnica con sus pliegues, manto, brazos y cabeza.
  s.lathe(stone, [[0.52, 0], [0.5, 0.35], [0.43, 1.3], [0.4, 2.1], [0.47, 2.75], [0.5, 3], [0.34, 3.2], [0.13, 3.32], [0.12, 3.5]], 0, y, 0, 22).scale.z = 0.78;
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 8 - 0.5) * 2.3;
    s.limb(stone, [Math.sin(a) * 0.5, y + 0.04, Math.cos(a) * 0.4], [Math.sin(a) * 0.38, y + 2.3, Math.cos(a) * 0.31], 0.055, 0.035);
  }
  for (const side of [-1, 1]) {
    s.limb(stone, [side * 0.42, y + 2.98, 0], [side * 0.86, y + 3.1, 0.16], 0.19, 0.17);
    s.limb(stone, [side * 0.86, y + 3.1, 0.16], [side * 1.18, y + 3.72, 0.3], 0.17, 0.12);
    s.limb(stone, [side * 1.18, y + 3.72, 0.3], [side * 1.24, y + 4.02, 0.34], 0.075, 0.06);
    // El manto cuelga del antebrazo.
    const fall = s.add(new THREE.BoxGeometry(0.42, 1.9, 0.12), stone, side * 0.66, y + 2.05, -0.02, [0, side * 0.35, side * 0.1]);
    fall.scale.x = 0.9;
    for (let i = 0; i < 3; i += 1) s.limb(stone, [side * (0.52 + i * 0.13), y + 1.15 + i * 0.12, 0.06], [side * (0.55 + i * 0.13), y + 2.95, 0.08], 0.05, 0.05);
  }
  s.add(new THREE.SphereGeometry(0.21, 18, 14), stone, 0, y + 3.72, 0.03).scale.set(0.86, 1.18, 0.95);
  s.add(new THREE.SphereGeometry(0.24, 16, 12), stone, 0, y + 3.7, -0.06).scale.set(0.95, 1.2, 0.9);
  s.add(new THREE.ConeGeometry(0.11, 0.26, 10), stone, 0, y + 3.5, 0.15, [Math.PI, 0, 0]);
  s.add(new THREE.SphereGeometry(0.085, 10, 8), stone, 0, y + 2.75, 0.36);
}

/** Templete de la explanada: cuatro pilares encalados, media naranja con linterna y reja. */
function humilladero(s: Sculpture, mats: Materials): void {
  const lime = mats.plasterTinted(LIME);
  const iron = mats.solid(0x1d2022, 0.5, 0.5);
  const half = 2.35;
  s.box(mats.surface('granite'), 5.5, 0.14, 5.5, 0, 0, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    s.box(lime, 0.95, 3.7, 0.95, x * (half - 0.475), 0.1, z * (half - 0.475));
    s.box(lime, 1.12, 0.16, 1.12, x * (half - 0.475), 3.36, z * (half - 0.475));
    // Pináculos.
    s.box(lime, 0.62, 0.75, 0.62, x * (half - 0.4), 4.62, z * (half - 0.4));
    s.box(lime, 0.8, 0.14, 0.8, x * (half - 0.4), 5.3, z * (half - 0.4));
    s.add(new THREE.ConeGeometry(0.48, 0.5, 4).rotateY(Math.PI / 4), lime, x * (half - 0.4), 5.69, z * (half - 0.4));
  }
  // Cada lado con su arco; los tres de detrás, cegados.
  const face = new THREE.Shape();
  face.moveTo(-1.45, 0.1);
  face.lineTo(-1.45, 4.3);
  face.lineTo(1.45, 4.3);
  face.lineTo(1.45, 0.1);
  face.lineTo(1.2, 0.1);
  face.lineTo(1.2, 2.45);
  face.absarc(0, 2.45, 1.2, 0, Math.PI, false);
  face.lineTo(-1.2, 0.1);
  for (let k = 0; k < 4; k += 1) {
    const turn = (k * Math.PI) / 2;
    const at = (d: number): [number, number] => [Math.sin(turn) * d, Math.cos(turn) * d];
    const [x, z] = at(half - 0.55);
    s.add(new THREE.ExtrudeGeometry(face, { depth: 0.35, bevelEnabled: false, curveSegments: 16 }), lime, x, 0, z, [0, turn, 0]);
    if (k) { const [u, v] = at(half - 0.7); s.box(lime, 2.6, 3.8, 0.2, u, 0.1, v, turn); }
  }
  s.box(lime, half * 2 + 0.1, 0.3, half * 2 + 0.1, 0, 4.1, 0);
  s.box(lime, half * 2 + 0.36, 0.2, half * 2 + 0.36, 0, 4.4, 0);
  s.add(new THREE.SphereGeometry(1.75, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2), lime, 0, 4.6, 0);
  s.lathe(lime, [[0.72, 0], [0.62, 0.12], [0.56, 0.2], [0.56, 1.25], [0.72, 1.32], [0.72, 1.42], [0.54, 1.5], [0.48, 1.72], [0.28, 1.92], [0, 2]], 0, 6.2, 0, 20);
  for (let k = 0; k < 4; k += 1) s.box(mats.solid(0x2f4a68, 0.3), 0.2, 0.7, 0.03, Math.sin((k * Math.PI) / 2) * 0.56, 6.6, Math.cos((k * Math.PI) / 2) * 0.56, (k * Math.PI) / 2);
  s.box(iron, 0.05, 0.95, 0.05, 0, 8.18, 0);
  s.box(iron, 0.6, 0.05, 0.05, 0, 8.68, 0);
  // Reja, y dentro el azulejo de la Virgen y la luz.
  const front = half - 0.3;
  for (let x = -1.1; x <= 1.11; x += 0.157) s.box(iron, 0.022, 2.3, 0.022, x, 0.16, front);
  for (const h of [0.2, 1.2, 2.42]) s.box(iron, 2.4, 0.05, 0.03, 0, h, front);
  for (const x of [-0.62, 0.62]) for (const h of [0.7, 1.75]) s.add(new THREE.TorusGeometry(0.1, 0.014, 5, 12), iron, x, h, front);
  for (const side of [-1, 1]) for (const r of [0.22, 0.4]) s.add(new THREE.TorusGeometry(r, 0.018, 5, 16, Math.PI), iron, side * 0.46, 2.45, front);
  s.box(mats.solid(0x4a7fae, 0.35), 1, 1.3, 0.05, 0, 1.55, -half + 0.85);
  s.box(mats.solid(0xe9dfc2, 0.4), 0.42, 0.85, 0.06, 0, 1.75, -half + 0.86);
}

/** Portada del santuario: arco con reja entre pináculos, contrafuerte, ventanas y faroles, sobre el muro del cuerpo alto. */
function portada(s: Sculpture, mats: Materials): void {
  const lime = mats.plasterTinted(LIME);
  const dark = mats.solid(0x23201d, 0.7);
  const iron = mats.solid(0x1a1c1e, 0.5, 0.5);
  const wood = mats.timber(0x5a3a26);
  const grey = mats.solid(0x9a968c, 0.95);
  const door = -1.6;
  // Hueco, puerta y arco de medio punto.
  const leaf = new THREE.Shape();
  leaf.moveTo(-0.95, 0);
  leaf.lineTo(-0.95, 2.1);
  leaf.absarc(0, 2.1, 0.95, Math.PI, 0, true);
  leaf.lineTo(0.95, 0);
  s.add(new THREE.ShapeGeometry(leaf, 14), wood, door, 0, 0.04);
  for (let i = -3; i <= 3; i += 1) s.box(iron, 0.02, 2.85 - Math.abs(i) * 0.08, 0.02, door + i * 0.26, 0, 0.3);
  for (const h of [0.5, 1.4, 2.1]) s.box(iron, 1.9, 0.04, 0.03, door, h, 0.3);
  const arch = new THREE.Shape();
  arch.absarc(0, 2.1, 1.3, 0, Math.PI, false);
  arch.absarc(0, 2.1, 0.95, Math.PI, 0, true);
  arch.closePath();
  s.add(new THREE.ExtrudeGeometry(arch, { depth: 0.42, bevelEnabled: false, curveSegments: 14 }), lime, door, 0, 0);
  for (const side of [-1, 1]) {
    s.box(lime, 0.5, 2.1, 0.45, door + side * 1.2, 0, 0.22);
    s.box(grey, 0.72, 0.13, 0.6, door + side * 1.24, 2.05, 0.28);
    s.box(lime, 0.44, 0.55, 0.42, door + side * 1.42, 2.18, 0.24);
    s.add(new THREE.ConeGeometry(0.32, 0.85, 4).rotateY(Math.PI / 4), lime, door + side * 1.42, 3.15, 0.24);
    s.add(new THREE.BoxGeometry(1.15, 0.2, 0.45), lime, door + side * 0.52, 3.78, 0.22, [0, 0, side * -0.62]);
  }
  s.box(lime, 0.3, 0.35, 0.42, door, 3.95, 0.22);
  s.box(mats.solid(0xb7a88c, 0.8), 0.6, 0.4, 0.05, door - 2.35, 2.9, 0.04);
  // Contrafuerte, con la cara de arriba en talud.
  s.box(lime, 1.75, 2.2, 1.25, 2.05, -0.4, 0.6);
  s.box(lime, 1.55, 3.6, 1.05, 2.05, 1.6, 0.5);
  s.add(new THREE.BoxGeometry(1.62, 0.12, 1.3), grey, 2.05, 5.36, 0.52, [0.42, 0, 0]);
  const pane = (x: number, y: number, w: number, h: number, kind: 'plain' | 'bars' | 'balcony'): void => {
    s.box(dark, w, h, 0.06, x, y, 0.01);
    for (const side of [-1, 1]) s.box(mats.solid(0x4a3626, 0.7), 0.06, h, 0.09, x + (side * (w - 0.06)) / 2, y, 0.03);
    s.box(mats.solid(0x4a3626, 0.7), 0.05, h, 0.09, x, y, 0.03);
    if (kind === 'bars') for (let i = 0; i <= 6; i += 1) s.box(iron, 0.02, h + 0.3, 0.02, x - w / 2 - 0.08 + ((w + 0.16) * i) / 6, y - 0.15, 0.16);
    if (kind !== 'balcony') return;
    for (let i = 0; i <= 8; i += 1) s.box(iron, 0.02, 0.95, 0.02, x - w / 2 - 0.12 + ((w + 0.24) * i) / 8, y - 0.02, 0.2);
    for (const up of [0, 0.93]) s.box(iron, w + 0.28, 0.035, 0.035, x, y - 0.02 + up, 0.2);
  };
  pane(door + 0.1, 4.55, 0.95, 1.15, 'bars');
  pane(door + 0.15, 6.7, 0.95, 1.6, 'balcony');
  pane(3.1, 6.7, 0.9, 1.5, 'balcony');
  for (const x of [-4.2, -1.3, 3.5]) pane(x, 9.05, 0.68, 0.85, 'plain');
  for (const x of [-6.1, 6.15]) {
    s.limb(iron, [x, 3.95, 0], [x, 4.05, 0.42], 0.02, 0.02);
    s.box(mats.solid(0xf6dfa0, 0.4), 0.24, 0.36, 0.24, x, 3.5, 0.42);
    s.box(iron, 0.3, 0.06, 0.3, x, 3.86, 0.42);
  }
}

/** Manchas de color de la tapia pintada de las cocheras: color y vértices, en metros desde el centro del paño. */
const MURAL: readonly (readonly [number, ...number[]])[] = [
  [0x2f6fb5, -15.1, 0, -9, 0, -11.5, 2.9, -15.1, 2.9], [0xd8432f, -11.5, 2.9, -8, 0.4, -5.6, 2.9], [0x3c9a4a, -9, 0, -3.4, 0, -4.4, 1.9, -7.4, 1.1],
  [0xf0b429, -5.6, 2.9, -4.4, 1.9, -1.8, 2.9], [0x6a4b9c, -3.4, 0, 0.6, 0, -0.6, 2.2, -1.8, 2.9, -4.4, 1.9], [0x35b0c9, 0.6, 0, 5.4, 0, 3.4, 1.7, 0.2, 1.4],
  [0xe2702d, -0.6, 2.2, 0.2, 1.4, 3.4, 1.7, 2.8, 2.9, -1.2, 2.9], [0x274f97, 3.4, 1.7, 5.4, 0, 9.4, 0, 6.8, 2.9, 2.8, 2.9], [0x4fae4f, 9.4, 0, 13, 0, 11.2, 1.6, 8.3, 1.2],
  [0xc93a5b, 8.3, 1.2, 11.2, 1.6, 9.8, 2.9, 6.8, 2.9], [0x5b3f8f, 11.2, 1.6, 13, 0, 15.1, 0, 15.1, 2.9, 9.8, 2.9],
];
/** Entrada de las cocheras: tapia pintada a levante, garita de vidrio, marquesina quebrada de hormigón y muro de gaviones. El hueco, de diecisiete metros. */
function cochera(s: Sculpture, mats: Materials): void {
  const concrete = mats.solid(0xb7afa0, 0.95);
  const white = mats.plasterTinted(0xeeece6);
  // La tapia va un poco esviada: sigue la línea de la finca.
  const wall = s.part(-23.9, 0, -0.5, -0.033);
  wall.box(white, 30.4, 4.3, 0.5, 0, -1.4, 0);
  MURAL.forEach(([color, ...at], i) => {
    const shape = new THREE.Shape();
    for (let k = 0; k < at.length; k += 2) shape[k ? 'lineTo' : 'moveTo'](at[k]!, at[k + 1]!);
    wall.add(new THREE.ShapeGeometry(shape), mats.solid(color, 0.85), 0, -0.1, 0.262 + (i % 3) * 0.004).castShadow = false;
  });
  const sign = reliefLetters({ text: 'AUTOBUSES', under: 'URBANOS', ink: '#f4f2ec' }, 6.4, 0.03);
  if (sign) {
    sign.position.set(9.6, 1.75, 0.3);
    wall.group.add(sign);
  }
  // Garita, con el vidrio a dos caras.
  s.box(white, 2.3, 3.1, 3, -10, 0, -1.7);
  s.box(mats.solid(0x223038, 0.15, 0.3), 1.9, 2.5, 0.06, -10, 0.25, -0.17);
  s.box(mats.solid(0x223038, 0.15, 0.3), 0.06, 2.5, 2.2, -8.83, 0.25, -1.5);
  // Marquesina: sube desde la garita, vuela la entrada y sigue sobre los gaviones.
  const roof = new THREE.Shape();
  for (const [i, [x, y]] of ([[-11.4, 3], [-11.4, 2.6], [-3, 3.75], [20, 3.55], [20, 3.9], [-3, 4.25]] as const).entries()) roof[i ? 'lineTo' : 'moveTo'](x, y);
  s.add(new THREE.ExtrudeGeometry(roof, { depth: 3.6, bevelEnabled: false }), concrete, 0, 0, -3.1);
  s.box(concrete, 1.1, 5, 1.1, 9.3, -1.2, -1.2);
  const gabion = mats.surface('rubble');
  s.box(gabion, 10.8, 4.2, 1, 14.2, -1.5, 0);
  const wire = mats.solid(0x80857f, 0.6, 0.5);
  for (let x = 8.9; x < 19.7; x += 1.35) s.box(wire, 0.03, 2.75, 1.03, x, 0, 0);
  for (const y of [0.9, 1.8]) s.box(wire, 10.8, 0.03, 1.03, 14.2, y, 0);
  s.add(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 24), mats.solid(0xc3272b, 0.5), 9.6, 1.9, 0.56, [Math.PI / 2, 0, 0]);
  s.box(mats.solid(0xf4f2ec, 0.5), 0.42, 0.1, 0.02, 9.6, 1.85, 0.59);
}

/** Costado del santuario que da al valle: ventanales de medio punto sobre un basamento de mampostería, y el arco por el que entra el paseo. */
function poniente(s: Sculpture, mats: Materials, _r: number, y: number): void {
  const lime = mats.plasterTinted(LIME);
  const glass = mats.solid(0x4a5a66, 0.12, 0.4);
  const frame = mats.solid(0x4a3a2c, 0.7);
  const iron = mats.solid(0x1a1c1e, 0.5, 0.5);
  /** Cota del suelo de la iglesia. */
  const base = 139.23 - y;
  const [w, r] = [15.85, 1.12];
  s.box(mats.surface('rubble'), w, 6.2, 0.3, 0, base - 5.4, 0);
  const arched = (wide: number, foot: number): THREE.Shape => {
    const shape = new THREE.Shape();
    shape.moveTo(-wide, 0);
    shape.lineTo(-wide, foot);
    shape.absarc(0, foot, wide, Math.PI, 0, true);
    shape.lineTo(wide, 0);
    return shape;
  };
  s.box(lime, w, 3.7, 0.24, 0, base + 0.75, 0);
  for (let i = 0; i < 5; i += 1) {
    const x = (i - 2) * 3.05;
    s.add(new THREE.ExtrudeGeometry(arched(r + 0.16, 1.5), { depth: 0.1, bevelEnabled: false, curveSegments: 14 }), lime, x, base + 1, 0.1);
    s.add(new THREE.ShapeGeometry(arched(r, 1.5), 14), glass, x, base + 1.08, 0.22);
    for (const u of [-0.56, 0, 0.56]) s.box(frame, 0.06, 1.5 + Math.sqrt(r * r - u * u), 0.05, x + u, base + 1.08, 0.23);
    for (const h of [0.05, 0.75, 1.5]) s.box(frame, r * 2, 0.06, 0.05, x, base + 1.08 + h, 0.23);
  }
  // El arco: mira al norte, de cara a quien llega por el paseo.
  const [cos, sin] = [Math.cos(0.741), Math.sin(0.741)];
  const [dx, dz] = [2270.6 - 2274.85, 820.7 - 827.95];
  const gate = s.part(dx * cos + dz * sin, plane(y), -dx * sin + dz * cos, -2.27 + 0.741);
  // Un paño liso detrás: el arco tapa las ventanas de serie de esa fachada.
  gate.box(lime, 3.7, 3.7, 0.25, 0, 0, 0);
  gate.add(new THREE.ExtrudeGeometry(arched(1.5, 1.7), { depth: 0.14, bevelEnabled: false, curveSegments: 14 }), lime, 0, 0, 0);
  gate.add(new THREE.ShapeGeometry(arched(1.2, 1.7), 14), mats.solid(0x2a2622, 0.8), 0, 0, 0.16);
  for (let i = -4; i <= 4; i += 1) gate.box(iron, 0.03, 1.7 + Math.sqrt(1.44 - (i * 0.26) ** 2), 0.03, i * 0.26, 0, 0.2);
  for (const h of [0.15, 1.1, 1.7]) gate.box(iron, 2.4, 0.05, 0.03, 0, h, 0.2);
}
/** Alto del paseo delante del arco, respecto a la pieza. */
const plane = (y: number): number => 141.9 - y;

/** Dos figuras blancas y delgadas que bailan con los brazos en alto, y una cinta de colores en el suelo. */
function danza(s: Sculpture, mats: Materials): void {
  const white = mats.solid(0xf1f1ee, 0.4);
  const steel = mats.solid(0xb9c0c5, 0.2, 0.8);
  for (const [x, z, k, h] of [[-0.9, 0, 1, 4.6], [1.1, 0.3, -1, 4]] as const) {
    s.bar(white, [[x - 0.55 * k, 0, z], [x - 0.35 * k, 1, z + 0.1], [x, 1.9, z], [x + 0.15 * k, 2.7, z], [x - 0.35 * k, h * 0.8, z], [x - 0.4 * k, h, z + 0.05]], 0.13);
    s.bar(white, [[x + 0.6 * k, 0, z + 0.2], [x + 0.5 * k, 0.9, z + 0.1], [x, 1.9, z]], 0.13);
    s.bar(white, [[x + 0.15 * k, 2.6, z], [x + 0.6 * k, 3, z], [x + 0.75 * k, h * 0.85, z], [x + 0.65 * k, h, z]], 0.1);
    s.ball(steel, x + 0.12 * k, h * 0.76, z, 0.24, 0.24, 0.24);
  }
  s.bar(white, [[-0.7, 2.1, 0], [0.2, 1.8, 0.15], [1, 2.1, 0.3]], 0.09);
  [0x3f86b8, 0xd9a02f, 0x4f9a4f, 0xc2452f].forEach((color, i) => s.bar(mats.solid(color, 0.6), [[-1.9 - i * 0.17, 0, 0.3], [-1.7 - i * 0.17, 0.6, 0.3], [-2 - i * 0.17, 1.2, 0.3], [-1.8 - i * 0.17, 1.7, 0.3]], 0.08));
}

const BUILD: Record<MonumentDef['kind'], (s: Sculpture, mats: Materials, r: number, y: number) => void> = {
  ...STATUES,
  luminosa, templete, floristeria, compania, quiosco, arco, pilar, cristo, sagrado, humilladero, portada, cochera, danza, poniente, azules, verdes, memorial, barba, martires,
  // Sin el radio: su tercer dato es el color.
  letras: (s, mats) => letras(s, mats),
  cruz: (s, mats, r) => { flowerbed(s, mats, 3.4, 5, [0xd23b32, 0xf0c43a]); STATUES.cruz(s, mats, r); },
  estatua: (s, mats, r) => { flowerbed(s, mats, 2.1, 2.9, [0xf2f0e6, 0xd23b4a, 0xf3c93f]); STATUES.estatua(s, mats, r); },
  cisnes: (s, mats, r) => tazas(s, mats, r, true),
  tritones: (s, mats, r) => tazas(s, mats, r, false),
};

export function addMonument(parent: THREE.Object3D, mats: Materials, def: MonumentDef, y: number, ground: (x: number, z: number) => number = () => y): Solid[] {
  const [cos, sin] = [Math.cos(def.angle ?? 0), Math.sin(def.angle ?? 0)];
  const s = new Sculpture((x, z) => ground(def.x + x * cos + z * sin, def.z - x * sin + z * cos) - y);
  BUILD[def.kind](s, mats, def.r, y);
  bakeMetricUv(s.group);
  mergeStatic(s.group, mats.paintwork);
  s.group.position.set(def.x, y, def.z);
  s.group.rotation.y = def.angle ?? 0;
  parent.add(s.group);
  if (def.kind === 'cochera') {
    const part = (x: number, z: number, w: number, d: number, top: number, turn = 0): Solid => ({ poly: rectPolygon(def.x + x * cos + z * sin, def.z - x * sin + z * cos, w, d, (def.angle ?? 0) + turn), top: y + top });
    return [part(-23.9, -0.5, 30.4, 0.5, 2.9, -0.033), part(-10, -1.7, 2.3, 3, 3.1), part(9.3, -1.2, 1.1, 1.1, 3.8), part(14.2, 0, 10.8, 1, 2.7)];
  }
  if (def.kind in STATUE_BULK) {
    const [w, d, top] = STATUE_BULK[def.kind as StatueKind];
    return [{ poly: rectPolygon(def.x, def.z, w, d, def.angle), top: y + top }];
  }
  switch (def.kind) {
    case 'arco': {
      const [c, n] = [Math.cos(def.angle ?? 0), Math.sin(def.angle ?? 0)];
      return [-3.62, 3.62].map((off) => ({ poly: rectPolygon(def.x + c * off, def.z - n * off, 1.15, 2.2, def.angle), top: y + 8 }));
    }
    case 'cristo': {
      const [c, n] = [Math.cos(def.angle ?? 0), Math.sin(def.angle ?? 0)];
      return [-3.1, 3.1].map((off) => ({ poly: rectPolygon(def.x + c * off, def.z - n * off, 2.65, 5.9, def.angle), top: y + 7 }));
    }
    case 'compania': return [-2.85, 2.85].map((off) => ({ poly: rectPolygon(def.x + cos * off + sin * 0.6, def.z - sin * off + cos * 0.6, 1.8, 1.4, def.angle), top: y + 15 }));
    case 'letras': return [{ poly: rectPolygon(def.x, def.z, PITCH * 6 + CUBE, CUBE, def.angle), top: y + CUBE + 0.08 }];
    case 'azules': return [{ poly: rectPolygon(def.x, def.z, (PITCH * 6 + CUBE) * SMALL, CUBE * SMALL, def.angle), top: y + (CUBE + 0.08) * SMALL }];
    case 'verdes': return [{ poly: rectPolygon(def.x, def.z, (PITCH * 6 + CUBE) * PARK_LETTERS, CUBE * PARK_LETTERS, def.angle), top: y + (CUBE + 0.08) * PARK_LETTERS }];
    case 'martires': return [{ poly: rectPolygon(def.x + sin * 0.4, def.z + cos * 0.4, 10.4, 0.6, def.angle), top: y + 5 }];
    case 'barba': return [{ poly: rectPolygon(def.x, def.z, 3.7, 3.7, def.angle), top: y + 3.4 }];
    case 'memorial': return [...Array.from({ length: PLATES }, (_, i) => ({ ...plateAt(i), w: 0.8 })), { x: 1.2, z: 2.6, turn: 0.1, w: 1.15 }].map((p) => ({ poly: rectPolygon(def.x + p.x * cos + p.z * sin, def.z - p.x * sin + p.z * cos, p.w, 0.14, (def.angle ?? 0) + p.turn), top: y + 2.2 }));
    case 'sagrado': return [{ poly: rectPolygon(def.x, def.z, 3.3, 3.3, def.angle), top: y + 12.5 }];
    case 'humilladero': return [{ poly: rectPolygon(def.x, def.z, 4.7, 4.7, def.angle), top: y + 6 }];
    case 'portada': {
      const [c, n] = [Math.cos(def.angle ?? 0), Math.sin(def.angle ?? 0)];
      return [{ poly: rectPolygon(def.x + c * 2.05 + n * 0.6, def.z - n * 2.05 + c * 0.6, 1.75, 1.25, def.angle), top: y + 5.3 }];
    }
    case 'danza': return [{ poly: rectPolygon(def.x, def.z, 3.4, 0.7, def.angle), top: y + 4.4 }];
    case 'pilar': return [{ poly: rectPolygon(def.x, def.z, 2.9, 1.9, def.angle), top: y + 2.1 }];
    case 'floristeria': return [{ poly: rectPolygon(def.x, def.z, 3.8, 3.2, def.angle), top: y + 2.5 }];
    case 'quiosco': return [{ poly: rectPolygon(def.x, def.z, 2.4, 2.4, def.angle), top: y + 2.6 }];
    case 'templete': {
      const base = Math.min(4.6, def.r * 0.62);
      const [c, n] = [Math.cos(def.angle ?? 0), Math.sin(def.angle ?? 0)];
      return [{ poly: ring(def, base, 8), top: y + 1.6 }, { poly: rectPolygon(def.x + n * (base + 0.9), def.z + c * (base + 0.9), 2.5, 2.6, def.angle), top: y + 1.5 }];
    }
    case 'luminosa': return [{ poly: ring(def, def.r), top: y + 0.4 }, { poly: ring(def, def.r * 0.52 + 0.1), top: y + 1.75 }];
    default: return [{ poly: ring(def, def.r * 0.76 + 0.16), top: y + 0.8 }];
  }
}
