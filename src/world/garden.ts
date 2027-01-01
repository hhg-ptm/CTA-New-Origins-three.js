import * as THREE from 'three';
import { segmentPolygon, type Vec2 } from '../core/geom';
import { mulberry32 } from '../core/rng';
import type { Materials } from '../render/materials';
import { cloud, Leaves, V } from './flora';
import type { Portal } from './portals';
import type { Solid } from './structures';
import type { HedgeDef, ShrubDef, ShrubKind, WallDef } from './zone';

/** Orden de los arbustos en los datos de la zona. */
export const SHRUBS: readonly ShrubKind[] = ['ball', 'bush', 'oleander', 'lavender', 'roses', 'flowers', 'broom', 'rock'];

type Tints = readonly [number, number];
type Ground = (x: number, z: number) => number;

const CLIPPED: Tints = [0x3f5f2c, 0x748f48];
const LOOSE: Tints = [0x4d6b30, 0x8a9f52];
const PETALS: readonly Tints[] = [[0xc62f3e, 0xe8606a], [0xe0a01e, 0xf6cf4e], [0xc9569a, 0xeba0cc], [0xe9e2d6, 0xffffff], [0x7a4bb0, 0xa884d8]];
/** Buganvilla: brácteas fucsia, moradas o, alguna vez, blancas. */
const BRACTS: readonly Tints[] = [[0xb01e68, 0xe04a98], [0x93207a, 0xc850b0], [0xb01e68, 0xe04a98]];
const IVY: Tints = [0x2f4f26, 0x6c8a40];

const q = new THREE.Quaternion();
const e = new THREE.Euler(0, 0, 0, 'YXZ');

/**
 * Lo verde que no llega a árbol: arbustos, setos, flores, macetas y lo que trepa por las
 * tapias. Todo el trozo va en dos mallas, una de hoja y otra de flor.
 */
export class Garden {
  readonly solids: Solid[] = [];
  private readonly green = new Leaves();
  private readonly bloom = new Leaves();

  constructor(private readonly mats: Materials, private readonly statics: THREE.Object3D, private readonly ground: Ground) {}

  /** Lo planta en el trozo. */
  finish(root: THREE.Object3D): void {
    for (const [leaves, leaf] of [[this.green, 'leaf'], [this.bloom, 'bloom']] as const) {
      if (leaves.empty) continue;
      const material = this.mats.foliage(leaf);
      material.vertexColors = true;
      const mesh = new THREE.Mesh(leaves.geometry(), material);
      mesh.name = `garden-${leaf}`;
      mesh.castShadow = leaf === 'leaf';
      mesh.receiveShadow = true;
      root.add(mesh);
    }
  }

  private solid(geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, turn = 0): void {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.y = turn;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.statics.add(mesh);
  }

  shrub({ kind, x, z, size }: ShrubDef): void {
    const rnd = mulberry32(Math.round(x * 100) * 7 + Math.round(z * 100) * 13);
    const y = this.ground(x, z);
    const dark = this.mats.solid(0x4c6630, 1);
    const at = (dx: number, dy: number, dz: number): THREE.Vector3 => V(x + dx * size, y + dy * size, z + dz * size);
    const r = (a: number, b = a): THREE.Vector3 => V(a * size, b * size, a * size);
    if (kind === 'rock') {
      // Granito a medio enterrar: un canto achatado, cada uno con su forma.
      const stone = new THREE.IcosahedronGeometry(0.62 * size, 1);
      const [sx, sy, sz] = [0.9 + rnd() * 0.7, 0.45 + rnd() * 0.4, 0.8 + rnd() * 0.5];
      const p = stone.getAttribute('position');
      for (let i = 0; i < p.count; i += 1) {
        const k = 1 + Math.sin(p.getX(i) * 5.1 / size + z) * Math.cos(p.getZ(i) * 4.3 / size + x) * 0.13;
        p.setXYZ(i, p.getX(i) * sx * k, p.getY(i) * sy * k, p.getZ(i) * sz * k);
      }
      stone.computeVertexNormals();
      this.solid(stone, this.mats.solid([0x8d8a80, 0x9b968a, 0x7e7d76][Math.floor(rnd() * 3)]!, 1), x, y + 0.08 * size, z, rnd() * 6);
      this.solids.push({ poly: segmentPolygon({ x: x - 0.45 * size, z }, { x: x + 0.45 * size, z }, 0.9 * size), top: y + 0.5 * size * sy + 0.08 * size });
      return;
    }
    if (kind === 'ball') {
      this.solid(new THREE.IcosahedronGeometry(0.44 * size, 1), dark, x, y + 0.42 * size, z);
      cloud(this.green, [{ at: at(0, 0.44, 0), r: r(0.5, 0.48) }], { cards: 34, size: 0.42 * size, tints: CLIPPED, skin: true, shade: 0.55 }, rnd);
      this.solids.push({ poly: segmentPolygon({ x: x - 0.3 * size, z }, { x: x + 0.3 * size, z }, 0.6 * size), top: y + 0.8 * size });
      return;
    }
    if (kind === 'bush' || kind === 'broom') {
      const masses = [0, 1, 2].map((i) => ({ at: at(Math.cos(i * 2.1 + x) * 0.26, 0.34 + rnd() * 0.16, Math.sin(i * 2.1 + x) * 0.26), r: r(0.38 + rnd() * 0.12, 0.36) }));
      cloud(this.green, masses, { cards: 11, size: 0.5 * size, tints: kind === 'broom' ? [0x5d6b38, 0x9aa25a] : LOOSE, shade: 0.45 }, rnd);
      if (kind === 'broom') cloud(this.bloom, masses, { cards: 5, size: 0.42 * size, tints: [0xd9ac1c, 0xf4d44a], skin: true, shade: 0.7 }, rnd);
      return;
    }
    if (kind === 'oleander') {
      const masses = [0, 1, 2, 3].map((i) => ({ at: at(Math.cos(i * 1.7 + z) * 0.34, 0.78 + rnd() * 0.4, Math.sin(i * 1.7 + z) * 0.34), r: r(0.45, 0.6) }));
      cloud(this.green, masses, { cards: 13, size: 0.6 * size, tints: [0x4b6a36, 0x8fa45e], shade: 0.45 }, rnd);
      cloud(this.bloom, masses, { cards: 7, size: 0.44 * size, tints: Math.abs(Math.round(x)) % 3 ? [0xd2587f, 0xf0a0b8] : [0xe9e2d6, 0xffffff], skin: true, shade: 0.75 }, rnd);
      this.solids.push({ poly: segmentPolygon({ x: x - 0.25, z }, { x: x + 0.25, z }, 0.5), top: y + 1.2 * size });
      return;
    }
    if (kind === 'lavender') {
      const mass = [{ at: at(0, 0.24, 0), r: r(0.34, 0.24) }];
      cloud(this.green, mass, { cards: 11, size: 0.36 * size, tints: [0x7c8a6a, 0xb4be9a] }, rnd);
      cloud(this.bloom, [{ at: at(0, 0.42, 0), r: r(0.32, 0.2) }], { cards: 7, size: 0.3 * size, tints: [0x6d56a0, 0xa58cd0], shade: 0.8 }, rnd);
      return;
    }
    const tall = kind === 'roses' ? 0.38 : 0.2;
    cloud(this.green, [{ at: at(0, tall * 0.8, 0), r: r(0.34, tall) }], { cards: 10, size: 0.4 * size, tints: LOOSE, shade: 0.5 }, rnd);
    // Las flores de temporada van por rodales del mismo color.
    const patch = Math.abs(Math.round(x / 2.5) * 3 + Math.round(z / 2.5) * 5) % PETALS.length;
    cloud(this.bloom, [{ at: at(0, tall * 1.3, 0), r: r(0.32, tall * 0.7) }], { cards: kind === 'roses' ? 7 : 9, size: 0.27 * size, tints: PETALS[kind === 'roses' ? patch % 4 : patch]!, skin: kind === 'roses', shade: 0.8 }, rnd);
  }

  /** Seto recortado: un cuerpo oscuro forrado de hojas. */
  hedge({ h, line }: HedgeDef): void {
    const wide = h > 0.8 ? 0.62 : 0.44;
    for (let i = 1; i < line.length; i += 1) {
      const [a, b] = [line[i - 1]!, line[i]!];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const [ux, uz] = [(b.x - a.x) / len, (b.z - a.z) / len];
      const rnd = mulberry32(Math.round(a.x * 100) + Math.round(a.z * 100) * 31);
      const turn = Math.atan2(-uz, ux);
      // A tramos cortos: sigue el suelo y se funde bien con él.
      const parts = Math.ceil(len / 2);
      for (let k = 0; k < parts; k += 1) {
        const c = ((k + 0.5) / parts) * len;
        const p = { x: a.x + ux * c, z: a.z + uz * c };
        this.solid(new THREE.BoxGeometry(len / parts + 0.02, h * 0.92, wide * 0.8), this.mats.solid(0x4c6630, 1), p.x, this.ground(p.x, p.z) + h * 0.44, p.z, turn);
      }
      const cards = Math.round(len * (h * 2 + wide) * 17);
      for (let k = 0; k < cards; k += 1) {
        const s = rnd() * len;
        // Dos costados y la mesa de arriba, según lo que ocupa cada uno.
        const pick = rnd() * (h * 2 + wide);
        const top = pick > h * 2;
        const side = pick < h ? 1 : -1;
        const out = top ? (rnd() - 0.5) * wide : side * wide * 0.46;
        const up = top ? h * 0.97 : 0.06 + rnd() * (h - 0.1);
        const p = V(a.x + ux * s - uz * out, 0, a.z + uz * s + ux * out);
        p.y = this.ground(p.x, p.z) + up;
        const n = top ? V(0, 1, 0) : V(-uz * side, 0.45, ux * side).normalize();
        q.setFromUnitVectors(V(0, 0, 1), n).multiply(new THREE.Quaternion().setFromEuler(e.set((rnd() - 0.5) * 0.7, (rnd() - 0.5) * 0.7, rnd() * 6)));
        this.green.card(p, q, 0.36, 0.36, n, this.green.tint(CLIPPED, rnd(), (top ? 1 : 0.55 + (up / h) * 0.35) * (0.85 + rnd() * 0.25)));
      }
      this.solids.push({ poly: segmentPolygon(a, b, wide), top: this.ground((a.x + b.x) / 2, (a.z + b.z) / 2) + h });
    }
  }

  /** Flores apretadas y a franjas: las isletas de la avenida de España. */
  bedding(inside: (x: number, z: number) => boolean, x0: number, z0: number, x1: number, z1: number): void {
    const step = 0.52;
    for (let x = Math.ceil(x0 / step) * step; x < x1; x += step) {
      for (let z = Math.ceil(z0 / step) * step; z < z1; z += step) {
        if (!inside(x, z)) continue;
        const rnd = mulberry32(Math.round(x * 50) * 7 + Math.round(z * 50) * 17);
        const [px, pz] = [x + (rnd() - 0.5) * 0.2, z + (rnd() - 0.5) * 0.2];
        const y = this.ground(px, pz);
        const band = PETALS[Math.abs(Math.floor((x * 0.6 + z * 0.8) / 2.2)) % 3]!;
        for (let k = 0; k < 2; k += 1) {
          this.green.card(V(px, y + 0.12, pz), q.setFromEuler(e.set(-0.7, k * 1.6 + rnd() * 3, 0)), 0.5, 0.44, V(0, 1, 0), this.green.tint(LOOSE, rnd(), 0.6 + rnd() * 0.25));
          this.bloom.card(V(px + (rnd() - 0.5) * 0.25, y + 0.25, pz + (rnd() - 0.5) * 0.25), q.setFromEuler(e.set(-1.1, k * 2 + rnd() * 3, 0)), 0.34, 0.34, V(0, 1, 0), this.bloom.tint(band, rnd(), 0.85 + rnd() * 0.2));
        }
      }
    }
  }

  /** Hiedra o buganvilla que asoma por encima de una tapia y cae por los dos lados. */
  overWall(wall: WallDef): void {
    const seed = Math.round(wall.a.x * 10) * 3 + Math.round(wall.a.z * 10) * 7;
    const rnd = mulberry32(seed);
    // Por rodales de varios tramos, no salteada.
    const patch = mulberry32(Math.round(wall.a.x / 11) * 977 + Math.round(wall.a.z / 11) * 131)();
    if (patch > 0.42) return;
    const [dx, dz] = [wall.b.x - wall.a.x, wall.b.z - wall.a.z];
    const len = Math.hypot(dx, dz);
    const [nx, nz] = [-dz / len, dx / len];
    const flowery = patch < 0.17;
    for (let i = 0; i < len * 15; i += 1) {
      const t = rnd();
      const side = rnd() < 0.5 ? -1 : 1;
      const top = wall.topA + (wall.topB - wall.topA) * t;
      const hang = rnd() ** 1.6 * (0.5 + 0.5 * Math.sin(t * 5 + seed) ** 2) * 1.1;
      const out = side * (hang < 0.12 ? rnd() * wall.thick * 0.6 : wall.thick / 2 + 0.06 + rnd() * 0.12);
      const p = V(wall.a.x + dx * t + nx * out, top + 0.2 - hang + rnd() * 0.08, wall.a.z + dz * t + nz * out);
      const n = V(nx * side, 0.8, nz * side).normalize();
      q.setFromUnitVectors(V(0, 0, 1), n).multiply(new THREE.Quaternion().setFromEuler(e.set((rnd() - 0.5) * 0.9, (rnd() - 0.5) * 0.9, rnd() * 6)));
      const light = (0.95 - hang * 0.4) * (0.8 + rnd() * 0.3);
      if (flowery && rnd() < 0.55) this.bloom.card(p, q, 0.36, 0.36, n, this.bloom.tint(BRACTS[seed % 3 === 0 ? 1 : 0]!, rnd(), light));
      else this.green.card(p, q, 0.42, 0.42, n, this.green.tint(flowery ? LOOSE : IVY, rnd(), light));
    }
  }

  /** Dos macetas de barro a los lados de una puerta. */
  doorPots({ x, z, face, id }: Portal, seed: number): void {
    const rnd = mulberry32(seed * 97 + id.length);
    const clay = this.mats.solid(rnd() < 0.8 ? 0xa8603f : 0x8d8a80, 0.9);
    for (const s of [-1, 1]) {
      if (rnd() < 0.25) continue;
      const k = 0.8 + rnd() * 0.45;
      // `face` mira a la puerta: la maceta va pegada al muro, fuera del paso.
      const p = { x: x + Math.cos(face) * 1.12 * s + Math.sin(face) * 0.5, z: z - Math.sin(face) * 1.12 * s + Math.cos(face) * 0.5 };
      const y = this.ground(p.x, p.z);
      this.solid(new THREE.CylinderGeometry(0.2 * k, 0.13 * k, 0.34 * k, 10), clay, p.x, y + 0.17 * k, p.z);
      const tall = rnd() < 0.5;
      const mass = [{ at: V(p.x, y + (tall ? 0.72 : 0.5) * k, p.z), r: V(0.24 * k, (tall ? 0.4 : 0.22) * k, 0.24 * k) }];
      cloud(this.green, mass, { cards: tall ? 16 : 11, size: 0.3 * k, tints: rnd() < 0.5 ? CLIPPED : LOOSE, shade: 0.5 }, rnd);
      if (!tall || rnd() < 0.4) cloud(this.bloom, mass, { cards: 6, size: 0.2 * k, tints: PETALS[Math.floor(rnd() * 3)]!, skin: true, shade: 0.8 }, rnd);
    }
  }

  /** Hierbajos al pie de los muros viejos y en las juntas. */
  weeds(a: Vec2, b: Vec2, seed: number): void {
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const rnd = mulberry32(seed);
    // `out` como en `edgeFrame`.
    const [ox, oz] = [(b.z - a.z) / len, (a.x - b.x) / len];
    for (let s = 0.4 + rnd() * 3; s < len - 0.2; s += 1.2 + rnd() * 5) {
      const n = 1 + Math.floor(rnd() * 3);
      for (let k = 0; k < n; k += 1) {
        const c = s + k * 0.17;
        const out = 0.09 + rnd() * 0.07;
        const p = V(a.x + ((b.x - a.x) * c) / len + ox * out, 0, a.z + ((b.z - a.z) * c) / len + oz * out);
        p.y = this.ground(p.x, p.z) + 0.07;
        const size = 0.16 + rnd() * 0.16;
        this.green.card(p, q.setFromEuler(e.set(-0.5, rnd() * 6, 0)), size, size, V(ox * 0.4, 0.9, oz * 0.4).normalize(), this.green.tint([0x5c6d34, 0xa8a65c], rnd(), 0.75 + rnd() * 0.25));
      }
    }
  }

  /** Hojas caídas alrededor de un árbol. */
  litter(x: number, z: number, reach: number, tints: Tints, seed: number): void {
    const rnd = mulberry32(seed);
    for (let i = 0; i < 16; i += 1) {
      const a = rnd() * Math.PI * 2;
      const d = 0.5 + Math.sqrt(rnd()) * reach;
      const p = V(x + Math.cos(a) * d, 0, z + Math.sin(a) * d);
      p.y = this.ground(p.x, p.z) + 0.025;
      const size = 0.1 + rnd() * 0.09;
      this.green.card(p, q.setFromEuler(e.set(-Math.PI / 2, rnd() * 6, 0)), size, size, V(0, 1, 0), this.green.tint(tints, rnd(), 0.8));
    }
  }

  /** Margaritas y tréboles sueltos por el césped. */
  daisies(spots: readonly Vec2[], seed: number): void {
    const rnd = mulberry32(seed);
    for (const { x, z } of spots) {
      const tints = PETALS[rnd() < 0.7 ? 3 : 1]!;
      this.bloom.card(V(x, this.ground(x, z) + 0.09, z), q.setFromEuler(e.set(-1.2, rnd() * 6, 0)), 0.24, 0.24, V(0, 1, 0), this.bloom.tint(tints, rnd(), 0.9));
    }
  }
}

/** Mata que sube por una fachada junto a la esquina y se abre sobre la puerta: va con la casa, para irse con ella si estorba. */
export function climber(mats: Materials, frame: { origin: Vec2; along: Vec2; out: Vec2 }, x: number, low: number, high: number, spread: number, flowery: boolean, seed: number): THREE.Mesh[] {
  const rnd = mulberry32(seed);
  const { origin, along, out } = frame;
  const green = new Leaves();
  const bloom = new Leaves();
  const n = V(out.x, 0.35, out.z).normalize();
  const face = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n);
  const tints = BRACTS[seed % 3]!;
  const put = (s: number, y: number, deep: number): void => {
    const p = V(origin.x + along.x * s + out.x * deep, y, origin.z + along.z * s + out.z * deep);
    q.copy(face).multiply(new THREE.Quaternion().setFromEuler(e.set((rnd() - 0.5) * 0.8, (rnd() - 0.5) * 0.8, rnd() * 6)));
    const light = (0.62 + 0.38 * ((y - low) / (high - low))) * (0.8 + rnd() * 0.35);
    if (flowery && rnd() < 0.6) bloom.card(p, q, 0.4, 0.4, n, bloom.tint(tints, rnd(), light));
    else green.card(p, q, 0.46, 0.46, n, green.tint(flowery ? LOOSE : IVY, rnd(), light));
  };
  const tall = high - low;
  for (let i = 0; i < tall * 13; i += 1) {
    const t = rnd();
    put(x + Math.sin(t * 5 + seed) * 0.14 + (rnd() - 0.5) * (0.28 + t * 0.5), low + 0.3 + t * (tall - 0.4), 0.08 + rnd() * 0.16);
  }
  // La melena de arriba, que tira hacia un lado.
  for (let i = 0; i < Math.abs(spread) * 26; i += 1) {
    const t = rnd() ** 1.3;
    put(x + spread * t, high - 0.12 - rnd() * 0.75 * (1 - t * 0.6), 0.1 + rnd() * 0.24);
  }
  return ([[green, 'leaf'], [bloom, 'bloom']] as const).flatMap(([leaves, leaf]) => {
    if (leaves.empty) return [];
    const material = mats.foliage(leaf);
    material.vertexColors = true;
    return [new THREE.Mesh(leaves.geometry(), material)];
  });
}

/** Hiedra que cubre un paño entero, con claros. */
export function ivySheet(mats: Materials, frame: { origin: Vec2; along: Vec2; out: Vec2; len: number }, low: number, high: number, seed: number): THREE.Mesh {
  const rnd = mulberry32(seed);
  const { origin, along, out, len } = frame;
  const leaves = new Leaves();
  const n = V(out.x, 0.35, out.z).normalize();
  const face = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n);
  for (let i = 0; i < len * (high - low) * 9; i += 1) {
    const [s, y] = [rnd() * len, low + rnd() * (high - low)];
    const edge = low + 1.2 + Math.sin(s * 1.7) * 0.8 + Math.sin(s * 0.6 + 2) * 0.7;
    if (y < edge && rnd() < 0.8) continue;
    const deep = 0.06 + rnd() * 0.2;
    q.copy(face).multiply(new THREE.Quaternion().setFromEuler(e.set((rnd() - 0.5) * 0.9, (rnd() - 0.5) * 0.9, rnd() * 6)));
    // Rodales que ya se han puesto rojizos.
    const red = Math.sin(s * 0.9 + y * 0.5) + Math.sin(y * 0.8 - s * 0.3) > 1.25;
    leaves.card(V(origin.x + along.x * s + out.x * deep, y, origin.z + along.z * s + out.z * deep), q, 0.6, 0.6, n, leaves.tint(red ? [0x6b3038, 0x9a5a48] : IVY, rnd(), 0.7 + rnd() * 0.45));
  }
  const material = mats.foliage('leaf');
  material.vertexColors = true;
  return new THREE.Mesh(leaves.geometry(), material);
}
