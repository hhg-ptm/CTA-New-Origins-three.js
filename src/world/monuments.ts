import * as THREE from 'three';
import { rectPolygon, type Vec2 } from '../core/geom';
import { bakeMetricUv, type Materials } from '../render/materials';
import { mulberry32 } from '../core/rng';
import { mergeStatic } from '../render/merge';
import { Leaves, V } from './flora';
import type { Solid } from './structures';
import type { MonumentDef } from './zone';

/**
 * Piezas únicas de la ciudad, modeladas a mano.
 * Proporciones tomadas de fotos de dominio público (Wikimedia Commons).
 */

const ring = (at: Vec2, r: number, n = 14): Vec2[] => Array.from({ length: n }, (_, i) => ({ x: at.x + Math.cos((i / n) * Math.PI * 2) * r, z: at.z + Math.sin((i / n) * Math.PI * 2) * r }));

function flatten(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const flat = geometry.toNonIndexed();
  flat.computeVertexNormals();
  flat.setIndex(Array.from({ length: flat.getAttribute('position').count }, (_, i) => i));
  return flat;
}

class Sculpture {
  readonly group = new THREE.Group();

  /** `floor`: suelo en un punto de la pieza, respecto a su base. */
  constructor(readonly floor: (x: number, z: number) => number = () => 0) {}

  add(geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0, turn: [number, number, number] = [0, 0, 0]): THREE.Mesh {
    // Pocas caras: aristas vivas, no un bulto redondeado.
    const faces = geometry instanceof THREE.CylinderGeometry ? geometry.parameters.radialSegments : Infinity;
    const shape = faces <= 8 ? flatten(geometry) : geometry;
    const mesh = new THREE.Mesh(shape, material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(...turn);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    return mesh;
  }

  box(material: THREE.Material, w: number, h: number, d: number, x: number, base: number, z: number, turn = 0): THREE.Mesh {
    return this.add(new THREE.BoxGeometry(w, h, d), material, x, base + h / 2, z, [0, turn, 0]);
  }

  /** Pieza torneada a partir de su perfil [radio, altura]. */
  lathe(material: THREE.Material, profile: readonly (readonly [number, number])[], x = 0, y = 0, z = 0, sides = 40): THREE.Mesh {
    return this.add(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), sides), material, x, y, z);
  }

  /** Miembro redondeado entre dos puntos. */
  limb(material: THREE.Material, a: readonly [number, number, number], b: readonly [number, number, number], r0: number, r1: number): THREE.Mesh {
    const from = new THREE.Vector3(...a);
    const to = new THREE.Vector3(...b);
    const dir = to.clone().sub(from);
    const mesh = this.add(new THREE.CylinderGeometry(r1, r0, dir.length(), 12, 1), material);
    mesh.position.copy(from).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    for (const [p, r] of [[from, r0], [to, r1]] as const) this.add(new THREE.SphereGeometry(r, 12, 8), material, p.x, p.y, p.z);
    return mesh;
  }
}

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

/** Cruz de piedra de la plaza de América, sobre gradas y pedestal. */
function cruz(s: Sculpture, mats: Materials): void {
  const stone = mats.surface('granite');
  const shaft = mats.solid(0xcfc6b2, 0.92);
  flowerbed(s, mats, 3.4, 5, [0xd23b32, 0xf0c43a]);
  s.box(stone, 5.2, 0.34, 5.2, 0, 0, 0);
  s.box(stone, 4.4, 0.34, 4.4, 0, 0.34, 0);
  s.box(stone, 3.6, 0.34, 3.6, 0, 0.68, 0);
  s.box(shaft, 2.7, 1.5, 2.7, 0, 1.02, 0);
  s.box(stone, 2.95, 0.2, 2.95, 0, 2.52, 0);
  s.box(shaft, 2, 1.15, 2, 0, 2.72, 0);
  s.box(stone, 2.2, 0.16, 2.2, 0, 3.87, 0);
  s.add(new THREE.CylinderGeometry(0.62, 0.8, 8.6, 4), shaft, 0, 8.33, 0, [0, Math.PI / 4, 0]);
  s.box(shaft, 3.5, 0.9, 0.86, 0, 10, 0);
  // Sillares: juntas finas en el fuste.
  for (let y = 4.9; y < 12.4; y += 0.95) s.box(stone, 1.08, 0.03, 1.08, 0, y, 0).scale.setScalar(1);
}

/** Figura sentada con libro, en bronce, sobre pedestal de piedra tallada. */
function estatua(s: Sculpture, mats: Materials): void {
  const stone = mats.solid(0xd9c79c, 0.92);
  const bronze = mats.solid(0x4b5a58, 0.45, 0.55);
  flowerbed(s, mats, 2.1, 2.9, [0xf2f0e6, 0xd23b4a, 0xf3c93f]);
  s.box(mats.surface('granite'), 3, 0.35, 3.4, 0, 0, 0);
  s.box(stone, 2.4, 0.75, 2.8, 0, 0.35, 0);
  s.add(new THREE.CylinderGeometry(1.24, 1.5, 1.9, 4), stone, 0, 2.05, 0, [0, Math.PI / 4, 0]);
  s.box(stone, 1.94, 0.3, 1.94, 0, 3, 0);
  s.box(bronze, 0.95, 0.75, 0.85, 0, 3.3, -0.2);
  // Torso con chaqueta, piernas, brazos cruzados sobre el libro y cabeza.
  s.limb(bronze, [0, 4, -0.16], [0, 4.75, -0.2], 0.36, 0.33);
  s.limb(bronze, [-0.3, 4.8, -0.2], [0.3, 4.8, -0.2], 0.16, 0.16);
  for (const x of [-0.2, 0.2]) {
    s.limb(bronze, [x, 4.08, 0], [x * 1.2, 4.05, 0.62], 0.19, 0.16);
    s.limb(bronze, [x * 1.2, 4.05, 0.62], [x * 1.2, 3.42, 0.72], 0.16, 0.12);
    s.limb(bronze, [x * 1.2, 3.37, 0.72], [x * 1.3, 3.35, 0.95], 0.1, 0.08);
    s.limb(bronze, [x * 1.9, 4.78, -0.18], [x * 2.1, 4.35, 0.05], 0.13, 0.11);
    s.limb(bronze, [x * 2.1, 4.35, 0.05], [x * 0.4, 4.3, 0.42], 0.11, 0.08);
  }
  s.add(new THREE.BoxGeometry(0.34, 0.05, 0.42), bronze, 0.16, 4.32, 0.5, [0.5, 0.2, 0]);
  s.limb(bronze, [0, 4.9, -0.18], [0, 5.06, -0.16], 0.1, 0.1);
  s.add(new THREE.SphereGeometry(0.2, 18, 14), bronze, 0, 5.24, -0.13).scale.set(0.86, 1.12, 1);
  s.box(bronze, 0.16, 0.035, 0.05, 0, 5.16, 0.05);
}

function busto(s: Sculpture, mats: Materials): void {
  const stone = mats.solid(0xddd3bd, 0.9);
  const bronze = mats.solid(0x57483a, 0.45, 0.55);
  s.box(mats.surface('granite'), 1.6, 0.3, 1.6, 0, 0, 0);
  s.box(stone, 0.95, 1.9, 0.85, 0, 0.3, 0);
  s.box(stone, 1.1, 0.14, 1, 0, 2.2, 0);
  s.add(new THREE.SphereGeometry(0.4, 18, 12), bronze, 0, 2.52, 0).scale.set(1, 0.72, 0.6);
  s.limb(bronze, [0, 2.7, 0], [0, 2.92, 0.02], 0.13, 0.11);
  s.add(new THREE.SphereGeometry(0.21, 18, 14), bronze, 0, 3.1, 0.04).scale.set(0.86, 1.15, 1);
}

/** Jinete en bronce de la plaza de Hernán Cortés. */
function jinete(s: Sculpture, mats: Materials): void {
  const bronze = mats.solid(0x4a4238, 0.45, 0.55);
  s.box(mats.surface('granite'), 2, 1.5, 4, 0, 0, 0);
  s.box(mats.surface('granite'), 2.3, 0.25, 4.3, 0, 0, 0);
  s.add(new THREE.SphereGeometry(0.55, 20, 14), bronze, 0, 3.15, -0.05).scale.set(0.85, 0.95, 1.9);
  s.limb(bronze, [0, 3.4, 0.8], [0, 4.2, 1.35], 0.36, 0.22);
  s.limb(bronze, [0, 4.25, 1.3], [0, 3.95, 1.95], 0.22, 0.12);
  s.limb(bronze, [0, 3.4, -1.05], [0, 2.5, -1.4], 0.12, 0.05);
  for (const [x, z, bend] of [[-0.26, 0.75, 0.5], [0.26, 0.75, 0], [-0.28, -0.75, 0], [0.28, -0.75, -0.2]] as const) {
    s.limb(bronze, [x, 2.95, z], [x, 2.25, z + bend], 0.2, 0.1);
    s.limb(bronze, [x, 2.25, z + bend], [x, bend > 0.3 ? 1.85 : 1.55, z + bend * 0.6], 0.09, 0.08);
  }
  s.limb(bronze, [0, 3.7, -0.05], [0, 4.5, -0.05], 0.27, 0.27);
  s.add(new THREE.SphereGeometry(0.17, 16, 12), bronze, 0, 4.9, -0.03);
  s.lathe(bronze, [[0.27, 0], [0.19, 0.06], [0.15, 0.2], [0, 0.26]], 0, 4.95, -0.03, 16);
  for (const x of [-1, 1]) {
    s.limb(bronze, [x * 0.2, 3.65, 0], [x * 0.56, 3.05, 0.3], 0.17, 0.13);
    s.limb(bronze, [x * 0.56, 3.05, 0.3], [x * 0.56, 2.45, 0.2], 0.12, 0.09);
    s.limb(bronze, [x * 0.3, 4.4, -0.05], [x * 0.4, 3.95, 0.35], 0.11, 0.08);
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
function letras(s: Sculpture, mats: Materials): void {
  const word = 'CACERES';
  const yellow = mats.solid(0xf0ac12, 0.55);
  const shade = mats.solid(0x5e3f06, 0.85);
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

/** Figura togada de mármol en su pedestal: el Genio Andrógino. */
function genio(s: Sculpture, mats: Materials): void {
  const marble = mats.solid(0xe6e0d2, 0.55);
  s.box(mats.surface('granite'), 1.5, 0.3, 1.5, 0, 0, 0);
  s.box(mats.surface('granite'), 1.05, 1.5, 1.05, 0, 0.3, 0);
  s.lathe(marble, [[0.36, 0], [0.3, 0.5], [0.24, 0.95], [0.3, 1.3], [0.12, 1.5]], 0, 1.8, 0, 18);
  s.limb(marble, [-0.27, 3.05, 0], [-0.45, 2.6, 0.12], 0.09, 0.07);
  s.limb(marble, [0.27, 3.05, 0], [0.42, 2.65, 0.2], 0.09, 0.07);
  s.limb(marble, [0.42, 2.65, 0.2], [0.3, 2.95, 0.42], 0.07, 0.05);
  s.add(new THREE.SphereGeometry(0.15, 16, 12), marble, 0, 3.43, 0).scale.set(0.9, 1.15, 1);
}

/** Leoncia, la vendedora de periódicos, en bronce y a ras de suelo. */
function leoncia(s: Sculpture, mats: Materials): void {
  const bronze = mats.solid(0x5a4a38, 0.45, 0.55);
  s.box(mats.surface('granite'), 1.1, 0.12, 1.1, 0, 0, 0);
  s.lathe(bronze, [[0.36, 0], [0.33, 0.4], [0.22, 0.85], [0.25, 1.2], [0.1, 1.36]], 0, 0.12, 0, 18);
  s.add(new THREE.SphereGeometry(0.13, 16, 12), bronze, 0, 1.6, 0.02).scale.set(0.9, 1.12, 1);
  s.add(new THREE.SphereGeometry(0.07, 10, 8), bronze, 0, 1.66, -0.14);
  s.limb(bronze, [0.23, 1.26, 0], [0.42, 1.5, 0.18], 0.07, 0.05);
  s.limb(bronze, [0.42, 1.5, 0.18], [0.36, 1.82, 0.26], 0.05, 0.04);
  s.box(mats.solid(0x8a7a60, 0.5, 0.4), 0.3, 0.36, 0.03, 0.34, 1.8, 0.28);
  s.limb(bronze, [-0.23, 1.26, 0], [-0.32, 0.98, 0.1], 0.07, 0.05);
  s.limb(bronze, [-0.32, 0.98, 0.1], [-0.12, 0.95, 0.28], 0.05, 0.04);
  s.box(mats.solid(0x8a7a60, 0.5, 0.4), 0.42, 0.14, 0.3, -0.18, 0.96, 0.24);
}

/** Cofrade con túnica y capirote, en bronce. */
function nazareno(s: Sculpture, mats: Materials): void {
  const bronze = mats.solid(0x44423c, 0.45, 0.55);
  s.box(mats.surface('granite'), 1.5, 0.45, 1.5, 0, 0, 0);
  s.lathe(bronze, [[0.42, 0], [0.34, 0.6], [0.27, 1.1], [0.29, 1.42], [0.17, 1.55], [0.17, 1.75], [0, 2.75]], 0, 0.45, 0, 18);
  s.limb(bronze, [0.27, 1.8, 0], [0.45, 1.45, 0.25], 0.08, 0.06);
  s.limb(bronze, [0.5, 0.45, 0.3], [0.5, 2.6, 0.3], 0.03, 0.03);
  s.limb(bronze, [-0.27, 1.8, 0], [-0.2, 1.4, 0.28], 0.08, 0.06);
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

/** San Pedro de Alcántara, de bronce, en la esquina de la concatedral. */
function alcantara(s: Sculpture, mats: Materials): void {
  const bronze = mats.solid(0x4a4036, 0.45, 0.55);
  s.box(mats.surface('granite'), 1.2, 0.5, 1.2, 0, 0, 0);
  s.box(mats.surface('granite'), 0.9, 0.7, 0.9, 0, 0.5, 0);
  s.lathe(bronze, [[0.46, 0], [0.38, 0.5], [0.31, 1.2], [0.33, 1.75], [0.36, 1.95], [0.14, 2.15], [0.1, 2.25]], 0, 1.2, 0, 14);
  s.add(new THREE.SphereGeometry(0.17, 14, 10), bronze, 0, 3.58, 0.08).scale.set(0.85, 1.15, 1);
  s.limb(bronze, [0.33, 3, 0], [0.32, 2.5, 0.28], 0.11, 0.09);
  s.limb(bronze, [-0.33, 3, 0], [-0.3, 2.5, 0.28], 0.11, 0.09);
  s.box(bronze, 0.3, 1.5, 0.07, 0, 1.6, 0.36);
  s.limb(bronze, [0.18, 2.3, 0.4], [0.2, 1.5, 0.44], 0.02, 0.02);
}

/** San Jorge a caballo alanceando al dragón, sobre su repisa. */
function sanjorge(s: Sculpture, mats: Materials): void {
  const bronze = mats.solid(0x3f423f, 0.42, 0.55);
  s.box(mats.surface('granite'), 1.1, 1.1, 3, 0, 0, 0);
  s.add(new THREE.SphereGeometry(0.42, 16, 12), bronze, 0, 2.35, -0.1, [-0.45, 0, 0]).scale.set(0.8, 0.95, 1.75);
  s.limb(bronze, [0, 2.7, 0.45], [0, 3.35, 0.85], 0.27, 0.17);
  s.limb(bronze, [0, 3.38, 0.82], [0, 3.05, 1.25], 0.16, 0.09);
  s.limb(bronze, [0, 2.1, -0.75], [0, 1.45, -1.25], 0.09, 0.03);
  for (const x of [-0.18, 0.18]) {
    s.limb(bronze, [x, 2, -0.6], [x, 1.1, -0.65], 0.15, 0.07);
    s.limb(bronze, [x, 2.45, 0.6], [x, 2.15, 1.05 + x], 0.13, 0.08);
    s.limb(bronze, [x, 2.15, 1.05 + x], [x, 1.75, 0.95 + x], 0.07, 0.06);
  }
  s.limb(bronze, [0, 2.75, -0.1], [0, 3.35, -0.05], 0.2, 0.21);
  s.add(new THREE.SphereGeometry(0.15, 12, 10), bronze, 0, 3.68, -0.03);
  s.lathe(bronze, [[0.18, 0], [0.13, 0.12], [0, 0.22]], 0, 3.72, -0.03, 10);
  s.limb(bronze, [0.22, 3.3, 0], [0.3, 3.35, 0.35], 0.08, 0.06);
  s.limb(bronze, [0.3, 3.9, -0.1], [0.12, 1.35, 1.25], 0.025, 0.02);
  // El dragón, a los pies.
  s.limb(bronze, [0, 1.25, 0.2], [0.05, 1.3, 1], 0.16, 0.13);
  s.limb(bronze, [0.05, 1.3, 1], [0.05, 1.55, 1.35], 0.11, 0.07);
}

const BUILD: Record<MonumentDef['kind'], (s: Sculpture, mats: Materials, r: number) => void> = {
  cruz, estatua, busto, jinete, luminosa, templete, floristeria, arco, letras, genio, leoncia, nazareno, pilar, cristo, alcantara, sanjorge,
  cisnes: (s, mats, r) => tazas(s, mats, r, true),
  tritones: (s, mats, r) => tazas(s, mats, r, false),
};

export function addMonument(parent: THREE.Object3D, mats: Materials, def: MonumentDef, y: number, ground: (x: number, z: number) => number = () => y): Solid[] {
  const [cos, sin] = [Math.cos(def.angle ?? 0), Math.sin(def.angle ?? 0)];
  const s = new Sculpture((x, z) => ground(def.x + x * cos + z * sin, def.z - x * sin + z * cos) - y);
  BUILD[def.kind](s, mats, def.r);
  bakeMetricUv(s.group);
  mergeStatic(s.group, mats.paintwork);
  s.group.position.set(def.x, y, def.z);
  s.group.rotation.y = def.angle ?? 0;
  parent.add(s.group);
  switch (def.kind) {
    case 'arco': {
      const [c, n] = [Math.cos(def.angle ?? 0), Math.sin(def.angle ?? 0)];
      return [-3.62, 3.62].map((off) => ({ poly: rectPolygon(def.x + c * off, def.z - n * off, 1.15, 2.2, def.angle), top: y + 8 }));
    }
    case 'cristo': {
      const [c, n] = [Math.cos(def.angle ?? 0), Math.sin(def.angle ?? 0)];
      return [-3.1, 3.1].map((off) => ({ poly: rectPolygon(def.x + c * off, def.z - n * off, 2.65, 5.9, def.angle), top: y + 7 }));
    }
    case 'alcantara': return [{ poly: rectPolygon(def.x, def.z, 1.2, 1.2, def.angle), top: y + 3 }];
    case 'sanjorge': return [{ poly: rectPolygon(def.x, def.z, 1.1, 3, def.angle), top: y + 3 }];
    case 'letras': return [{ poly: rectPolygon(def.x, def.z, PITCH * 6 + CUBE, CUBE, def.angle), top: y + CUBE + 0.08 }];
    case 'pilar': return [{ poly: rectPolygon(def.x, def.z, 2.9, 1.9, def.angle), top: y + 2.1 }];
    case 'genio': return [{ poly: rectPolygon(def.x, def.z, 1.5, 1.5, def.angle), top: y + 3 }];
    case 'leoncia': return [{ poly: rectPolygon(def.x, def.z, 1, 1, def.angle), top: y + 1.8 }];
    case 'nazareno': return [{ poly: rectPolygon(def.x, def.z, 1.5, 1.5, def.angle), top: y + 3 }];
    case 'estatua': return [{ poly: rectPolygon(def.x, def.z, 3, 3.4, def.angle), top: y + 5 }];
    case 'busto': return [{ poly: rectPolygon(def.x, def.z, 1.6, 1.6, def.angle), top: y + 3 }];
    case 'jinete': return [{ poly: rectPolygon(def.x, def.z, 2.3, 4.3, def.angle), top: y + 5 }];
    case 'floristeria': return [{ poly: rectPolygon(def.x, def.z, 3.8, 3.2, def.angle), top: y + 2.5 }];
    case 'cruz': return [{ poly: rectPolygon(def.x, def.z, 5.2, 5.2, def.angle), top: y + 4 }];
    case 'templete': {
      const base = Math.min(4.6, def.r * 0.62);
      const [c, n] = [Math.cos(def.angle ?? 0), Math.sin(def.angle ?? 0)];
      return [{ poly: ring(def, base, 8), top: y + 1.6 }, { poly: rectPolygon(def.x + n * (base + 0.9), def.z + c * (base + 0.9), 2.5, 2.6, def.angle), top: y + 1.5 }];
    }
    case 'luminosa': return [{ poly: ring(def, def.r), top: y + 0.4 }, { poly: ring(def, def.r * 0.52 + 0.1), top: y + 1.75 }];
    default: return [{ poly: ring(def, def.r * 0.76 + 0.16), top: y + 0.8 }];
  }
}
