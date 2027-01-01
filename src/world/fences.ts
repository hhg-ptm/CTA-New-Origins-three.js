import * as THREE from 'three';
import { segmentPolygon, type Vec2 } from '../core/geom';
import type { Materials } from '../render/materials';
import type { Solid } from './structures';

/** Clases de cerramiento, en el orden de `tools/lindes.mjs` y `tools/cercas.mjs`. */
export const FENCES = ['railed', 'party', 'wicket', 'garage', 'mesh', 'barrier', 'guard', 'striped', 'brick', 'blockwork', 'slats', 'cage', 'rails', 'net', 'wire', 'pale', 'plinth', 'kerbed', 'corten'] as const;
/** `[clase, x, z, dx, dz]` en centímetros; el patio queda a la izquierda de quien va de una punta a otra. */
export type FenceDef = readonly number[];

type Ground = (x: number, z: number) => number;

/** Un tramo largo se parte para que siga la cuesta. */
const PIECE_M = 3;
const BAR_M = 0.17;

/** Bloque visto, encalado, enfoscado y ocre. */
const BLOCKWORK = [0x98958c, 0xdedacf, 0xb3a996, 0xc2a57a] as const;

interface Style { wall: number; metal: number; low: number; rail: number }
/** Cada calle lleva un modelo: las urbanizaciones se hicieron de una vez. */
const STYLES: readonly Style[] = [
  { wall: 0xd9cfbb, metal: 0x23282b, low: 0.8, rail: 0.75 },
  { wall: 0x9a5a42, metal: 0x2b2f2c, low: 0.95, rail: 0.65 },
  { wall: 0xe6e1d4, metal: 0x2f4a38, low: 0.6, rail: 0.95 },
  { wall: 0xcbb793, metal: 0x4a3526, low: 1.45, rail: 0 },
  { wall: 0xb5ab98, metal: 0x3a3f44, low: 0.9, rail: 0.7 },
];
/** Lo que levantan, más o menos, las verjas de la calle. */
export const RAILED_M = 1.45;
/** Las tablillas de la valla de un parque infantil. */
const SLATS = [0xb8432f, 0xd9a42c, 0x3f7f4a, 0x2f679c] as const;
/** Las vallas de barrotes que arrancan del suelo: alto, separación, grueso y color. */
const RAILINGS = { rails: [1.75, 0.15, 0.03, 0x2c3330], pale: [1.2, 0.13, 0.035, 0xdfe0db] } as const;
/** Verja sobre murete: alto y color del murete y de su albardilla, alto y color de los barrotes, y si lleva machones. */
const PLINTHS = {
  plinth: { low: 0.6, wall: 0x9d5b41, cap: 0xb58a6c, rail: 1.15, metal: 0x24282a, pier: true },
  kerbed: { low: 0.28, wall: 0xaaa699, cap: 0xc4c0b4, rail: 1.1, metal: 0x4d3a31, pier: false },
} as const;
/** Las de malla: alto, color y separación de los alambres a lo alto y a lo largo. */
const NETS = { cage: [3.6, 0x50625a, 0.45, 0.5], net: [1.9, 0x6d7a70, 0.3, 0.5], wire: [1.15, 0x7a7367, 0.28, 0] } as const;
const PARTY = 0xd2c8b4;
const PARTY_H = 1.85;

/** Triángulos de un color, para fundirlos en una malla. */
class Lump {
  private readonly at: number[] = [];
  private readonly out: number[] = [];

  quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3): void {
    const n = b.clone().sub(a).cross(d.clone().sub(a)).normalize();
    for (const p of [a, b, c, a, c, d]) {
      this.at.push(p.x, p.y, p.z);
      this.out.push(n.x, n.y, n.z);
    }
  }

  /** Pieza derecha entre dos puntos: `y0` y `y1` son la base y el remate en cada punta. */
  slab(a: Vec2, b: Vec2, thick: number, a0: number, b0: number, a1: number, b1: number): void {
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const [nx, nz] = [((b.z - a.z) / len) * thick / 2, (-(b.x - a.x) / len) * thick / 2];
    const v = (p: Vec2, s: number, y: number): THREE.Vector3 => new THREE.Vector3(p.x + nx * s, y, p.z + nz * s);
    this.quad(v(b, 1, b0), v(a, 1, a0), v(a, 1, a1), v(b, 1, b1));
    this.quad(v(a, -1, a0), v(b, -1, b0), v(b, -1, b1), v(a, -1, a1));
    this.quad(v(a, -1, a1), v(b, -1, b1), v(b, 1, b1), v(a, 1, a1));
    this.quad(v(a, 1, a0), v(a, -1, a0), v(a, -1, a1), v(a, 1, a1));
    this.quad(v(b, -1, b0), v(b, 1, b0), v(b, 1, b1), v(b, -1, b1));
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.at, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.out, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((this.at.length / 3) * 2), 2));
    return g;
  }
}

/** Tapias, verjas, cancelas y portones de un trozo del mapa. Devuelve contra qué se choca. */
export function addFences(parent: THREE.Object3D, mats: Materials, defs: readonly FenceDef[], ground: Ground): Solid[] {
  const lumps = new Map<number, Lump>();
  const of = (color: number): Lump => {
    const lump = lumps.get(color) ?? new Lump();
    lumps.set(color, lump);
    return lump;
  };
  const solids: Solid[] = [];
  const block = (a: Vec2, b: Vec2, thick: number, topA: number, topB: number, airy = false): void => {
    solids.push({ poly: segmentPolygon(a, b, thick), top: Math.max(topA, topB), slope: { a, b, topA, topB }, ...(airy ? { airy } : {}) });
  };
  for (const [code, x, z, dx, dz] of defs) {
    const kind = FENCES[code!]!;
    const from = { x: x! / 100, z: z! / 100 };
    const to = { x: from.x + dx! / 100, z: from.z + dz! / 100 };
    const len = Math.hypot(to.x - from.x, to.z - from.z);
    const [ux, uz] = [(to.x - from.x) / len, (to.z - from.z) / len];
    const style = STYLES[Math.abs(Math.floor(from.x / 90) * 7 + Math.floor(from.z / 90) * 3) % STYLES.length]!;
    const pillar = (p: Vec2, tall: number): void => {
      const y = ground(p.x, p.z);
      const [a, b] = [{ x: p.x - ux * 0.16, z: p.z - uz * 0.16 }, { x: p.x + ux * 0.16, z: p.z + uz * 0.16 }];
      of(style.wall).slab(a, b, 0.32, y - 0.4, y - 0.4, y + tall, y + tall);
      block(a, b, 0.32, y + tall, y + tall);
    };
    const bars = (a: Vec2, b: Vec2, a0: number, b0: number, tall: number, color = style.metal): void => {
      const metal = of(color);
      const run = Math.hypot(b.x - a.x, b.z - a.z);
      const [vx, vz] = [(b.x - a.x) / run, (b.z - a.z) / run];
      metal.slab(a, b, 0.045, a0 + tall - 0.05, b0 + tall - 0.05, a0 + tall, b0 + tall);
      metal.slab(a, b, 0.035, a0 + 0.08, b0 + 0.08, a0 + 0.12, b0 + 0.12);
      const n = Math.max(1, Math.round(run / BAR_M));
      for (let i = 0; i < n; i += 1) {
        const t = (i + 0.5) / n;
        const [px, pz, y] = [a.x + vx * run * t, a.z + vz * run * t, a0 + (b0 - a0) * t];
        const s = 0.012;
        const p = (h: number, side: number): THREE.Vector3 => new THREE.Vector3(px + vx * s * side, h, pz + vz * s * side);
        // Dos caras, una a cada lado: los cantos no se ven.
        metal.quad(p(y, -1), p(y, 1), p(y + tall + 0.05, 1), p(y + tall + 0.05, -1));
        metal.quad(p(y, 1), p(y, -1), p(y + tall + 0.05, -1), p(y + tall + 0.05, 1));
      }
    };
    if (kind === 'wicket') {
      const tall = style.low + style.rail;
      pillar(from, tall + 0.15);
      pillar(to, tall + 0.15);
      // Abierta hacia dentro, para que se pueda pasar.
      const y = ground(from.x, from.z);
      bars({ x: from.x + ux * 0.2 - uz * 0.05, z: from.z + uz * 0.2 + ux * 0.05 }, { x: from.x + ux * 0.32 - uz * (len - 0.3), z: from.z + uz * 0.32 + ux * (len - 0.3) }, y + 0.06, y + 0.06, tall - 0.15);
      continue;
    }
    if (kind === 'garage') {
      const [ya, yb] = [ground(from.x, from.z), ground(to.x, to.z)];
      const tall = Math.max(1.6, style.low + style.rail);
      const low = Math.min(ya, yb);
      const top = Math.max(ya, yb) + tall;
      const metal = of(style.metal);
      metal.slab(from, to, 0.05, low + 0.04, low + 0.04, top, top);
      for (let s = 0.28; s < len - 0.1; s += 0.28) {
        const p = { x: from.x + ux * s, z: from.z + uz * s };
        metal.slab({ x: p.x - ux * 0.02, z: p.z - uz * 0.02 }, { x: p.x + ux * 0.02, z: p.z + uz * 0.02 }, 0.085, low + 0.06, low + 0.06, top - 0.04, top - 0.04);
      }
      pillar(from, tall + 0.15);
      pillar(to, tall + 0.15);
      block(from, to, 0.14, top, top);
      continue;
    }
    const n = Math.max(1, Math.ceil(len / PIECE_M));
    for (let i = 0; i < n; i += 1) {
      const [a, b] = [i / n, (i + 1) / n].map((t) => ({ x: from.x + ux * len * t, z: from.z + uz * len * t })) as [Vec2, Vec2];
      const [ya, yb] = [ground(a.x, a.z), ground(b.x, b.z)];
      if (kind === 'corten') {
        of(0x9a4a2c).slab(a, b, 0.12, ya - 0.5, yb - 0.5, ya + 1.5, yb + 1.5);
        of(0x6d3320).slab({ x: a.x - ux * 0.02, z: a.z - uz * 0.02 }, { x: a.x + ux * 0.02, z: a.z + uz * 0.02 }, 0.15, ya - 0.4, ya - 0.4, ya + 1.5, ya + 1.5);
        block(a, b, 0.14, ya + 1.5, yb + 1.5);
      } else if (kind === 'party') {
        of(PARTY).slab(a, b, 0.18, ya - 0.5, yb - 0.5, ya + PARTY_H, yb + PARTY_H);
        block(a, b, 0.18, ya + PARTY_H, yb + PARTY_H);
      } else if (kind === 'railed') {
        of(style.wall).slab(a, b, 0.24, ya - 0.5, yb - 0.5, ya + style.low, yb + style.low);
        of(0xb9b0a0).slab(a, b, 0.3, ya + style.low, yb + style.low, ya + style.low + 0.05, yb + style.low + 0.05);
        if (style.rail) bars(a, b, ya + style.low + 0.05, yb + style.low + 0.05, style.rail);
        block(a, b, 0.24, ya + style.low, yb + style.low);
      } else if (kind === 'plinth' || kind === 'kerbed') {
        const { low, wall, cap, rail, metal, pier } = PLINTHS[kind];
        of(wall).slab(a, b, 0.26, ya - 0.5, yb - 0.5, ya + low, yb + low);
        of(cap).slab(a, b, 0.32, ya + low, yb + low, ya + low + 0.05, yb + low + 0.05);
        bars(a, b, ya + low + 0.05, yb + low + 0.05, rail, metal);
        const post = pier ? [0.2, 0.42, low + rail + 0.12] as const : [0.03, 0.06, low + rail + 0.1] as const;
        of(pier ? wall : metal).slab({ x: a.x - ux * post[0], z: a.z - uz * post[0] }, { x: a.x + ux * post[0], z: a.z + uz * post[0] }, post[1], ya - 0.4, ya - 0.4, ya + post[2], ya + post[2]);
        block(a, b, 0.26, ya + low, yb + low);
        block(a, b, 0.08, ya + low + rail, yb + low + rail, true);
      } else if (kind === 'barrier') {
        // La valla de las medianas: postes y dos tubos, para que no se cruce por medio.
        const tube = of(0x8a9094);
        tube.slab({ x: a.x - ux * 0.03, z: a.z - uz * 0.03 }, { x: a.x + ux * 0.03, z: a.z + uz * 0.03 }, 0.06, ya, ya, ya + 1, ya + 1);
        for (const h of [0.45, 0.93]) tube.slab(a, b, 0.05, ya + h, yb + h, ya + h + 0.05, yb + h + 0.05);
        block(a, b, 0.08, ya + 0.98, yb + 0.98);
      } else if (kind === 'guard') {
        // Quitamiedos: postes y una banda de acero con su acanaladura.
        const steel = of(0x9ba2a6);
        steel.slab({ x: a.x - ux * 0.06, z: a.z - uz * 0.06 }, { x: a.x + ux * 0.06, z: a.z + uz * 0.06 }, 0.1, ya - 0.2, ya - 0.2, ya + 0.7, ya + 0.7);
        for (const h of [0.43, 0.61]) steel.slab(a, b, 0.17, ya + h, yb + h, ya + h + 0.14, yb + h + 0.14);
        of(0x70777b).slab(a, b, 0.09, ya + 0.56, yb + 0.56, ya + 0.62, yb + 0.62);
        block(a, b, 0.2, ya + 0.75, yb + 0.75);
      } else if (kind === 'striped') {
        // Bordillo pintado a trozos rojos y blancos. Se puede pasar por encima.
        const at = (t: number): Vec2 => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
        [0xb23a31, 0xe4e1d8].forEach((color, k) => {
          const [s, t] = [k / 2, (k + 1) / 2];
          const [ys, yt] = [ya + (yb - ya) * s, ya + (yb - ya) * t];
          of(color).slab(at(s), at(t), 0.22, ys - 0.1, yt - 0.1, ys + 0.16, yt + 0.16);
        });
      } else if (kind === 'blockwork') {
        // Tapia de bloque: a la vista, enfoscada o encalada, según la finca, con sus llagas.
        const tone = BLOCKWORK[Math.abs(Math.floor(from.x / 40) * 5 + Math.floor(from.z / 55) * 3) % BLOCKWORK.length]!;
        const tall = 1.75 + (Math.abs(Math.floor(from.z / 55)) % 3) * 0.15;
        of(tone).slab(a, b, 0.2, ya - 0.5, yb - 0.5, ya + tall, yb + tall);
        if (tone === BLOCKWORK[0]) for (let h = 0.4; h < tall - 0.1; h += 0.4) of(0x77746c).slab(a, b, 0.206, ya + h, yb + h, ya + h + 0.02, yb + h + 0.02);
        else of(0x8f8a7f).slab(a, b, 0.26, ya + tall, yb + tall, ya + tall + 0.05, yb + tall + 0.05);
        block(a, b, 0.2, ya + tall, yb + tall);
      } else if (kind === 'brick') {
        of(0x9c6a4c).slab(a, b, 0.26, ya - 0.5, yb - 0.5, ya + 1.5, yb + 1.5);
        of(0x86583f).slab(a, b, 0.32, ya + 1.5, yb + 1.5, ya + 1.57, yb + 1.57);
        bars(a, b, ya + 1.57, yb + 1.57, 0.6);
        block(a, b, 0.26, ya + 2.1, yb + 2.1);
      } else if (kind === 'slats') {
        const run = Math.hypot(b.x - a.x, b.z - a.z);
        const at = (s: number): Vec2 => ({ x: a.x + ux * s, z: a.z + uz * s });
        const m = Math.max(1, Math.round(run / 0.16));
        for (let k = 0; k < m; k += 1) {
          const s = ((k + 0.5) * run) / m;
          const y = ya + ((yb - ya) * s) / run;
          of(SLATS[(k >> 1) % SLATS.length]!).slab(at(s - 0.045), at(s + 0.045), 0.03, y + 0.08, y + 0.08, y + 0.8, y + 0.8);
        }
        for (const h of [0.22, 0.58]) of(0x8d6f4b).slab(a, b, 0.05, ya + h, yb + h, ya + h + 0.06, yb + h + 0.06);
        block(a, b, 0.1, ya + 0.8, yb + 0.8);
      } else if (kind === 'rails' || kind === 'pale') {
        const [tall, gap, thick, color] = RAILINGS[kind];
        const metal = of(color);
        const run = Math.hypot(b.x - a.x, b.z - a.z);
        metal.slab({ x: a.x - ux * 0.035, z: a.z - uz * 0.035 }, { x: a.x + ux * 0.035, z: a.z + uz * 0.035 }, 0.07, ya - 0.3, ya - 0.3, ya + tall + 0.05, ya + tall + 0.05);
        for (const h of [0.12, tall - 0.14]) metal.slab(a, b, 0.04, ya + h, yb + h, ya + h + 0.04, yb + h + 0.04);
        const m = Math.max(1, Math.round(run / gap));
        for (let k = 0; k < m; k += 1) {
          const t = (k + 0.5) / m;
          const y = ya + (yb - ya) * t;
          const p = (side: number, h: number): THREE.Vector3 => new THREE.Vector3(a.x + (b.x - a.x) * t + ux * side * thick / 2, h, a.z + (b.z - a.z) * t + uz * side * thick / 2);
          metal.quad(p(-1, y + 0.05), p(1, y + 0.05), p(1, y + tall), p(-1, y + tall));
          metal.quad(p(1, y + 0.05), p(-1, y + 0.05), p(-1, y + tall), p(1, y + tall));
        }
        block(a, b, 0.1, ya + tall, yb + tall, true);
      } else if (kind === 'cage' || kind === 'net' || kind === 'wire') {
        const [tall, color, rise, gap] = NETS[kind];
        const wire = of(color);
        const post = kind === 'cage' ? 0.045 : 0.03;
        wire.slab({ x: a.x - ux * post, z: a.z - uz * post }, { x: a.x + ux * post, z: a.z + uz * post }, post * 2, ya - 0.3, ya - 0.3, ya + tall, ya + tall);
        for (let h = rise; h < tall + 0.01; h += rise) wire.slab(a, b, 0.016, ya + h - 0.016, yb + h - 0.016, ya + h, yb + h);
        const m = gap ? Math.max(1, Math.round(Math.hypot(b.x - a.x, b.z - a.z) / gap)) : 0;
        for (let k = 1; k < m; k += 1) {
          const t = k / m;
          const y = ya + (yb - ya) * t;
          const p = (side: number, h: number): THREE.Vector3 => new THREE.Vector3(a.x + (b.x - a.x) * t + ux * side * 0.008, h, a.z + (b.z - a.z) * t + uz * side * 0.008);
          wire.quad(p(-1, y), p(1, y), p(1, y + tall), p(-1, y + tall));
          wire.quad(p(1, y), p(-1, y), p(-1, y + tall), p(1, y + tall));
        }
        block(a, b, 0.1, ya + tall, yb + tall, true);
      } else {
        // Zócalo de hormigón, postes y alambres: la malla de las naves.
        of(0xa8a49b).slab(a, b, 0.2, ya - 0.5, yb - 0.5, ya + 0.5, yb + 0.5);
        const wire = of(0x8d9391);
        wire.slab({ x: a.x - ux * 0.03, z: a.z - uz * 0.03 }, { x: a.x + ux * 0.03, z: a.z + uz * 0.03 }, 0.06, ya + 0.5, ya + 0.5, ya + 2.1, ya + 2.1);
        for (let h = 0.75; h < 2.15; h += 0.27) wire.slab(a, b, 0.018, ya + h, yb + h, ya + h + 0.018, yb + h + 0.018);
        block(a, b, 0.2, ya + 0.95, yb + 0.95);
      }
    }
  }
  for (const [color, lump] of lumps) {
    const mesh = new THREE.Mesh(lump.geometry(), mats.solid(color, 0.88));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
  }
  return solids;
}
