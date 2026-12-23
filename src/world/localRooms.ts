import * as THREE from 'three';
import { pointInPolygon, type Vec2 } from '../core/geom';
import { mulberry32 } from '../core/rng';
import type { Gesture } from '../core/gesture';
import { bakeMetricUv, type Materials } from '../render/materials';
import { mergeStatic } from '../render/merge';
import { box, buildArmchair, buildBookshelf, buildDesk, buildPlant, buildRug, lathe } from './kit';
import * as fit from './shopfit';
import type { LocalDef } from './zone';

/**
 * Interiores que se ven tras los escaparates. No se entra en ellos: son un hueco
 * de verdad en la planta baja, con sus muebles y su gente, que se monta al
 * acercarse y se suelta al alejarse.
 */
export interface LocalRoom {
  readonly local: LocalDef;
  /** Esquina izquierda del hueco vista desde la calle, sobre la fachada, y rumbo de la calle. */
  readonly at: Vec2;
  readonly turn: number;
  readonly wide: number;
  readonly deep: number;
  /** Cota del suelo y del dintel. */
  readonly floor: number;
  readonly top: number;
  /** Centro de la puerta, desde la esquina izquierda. */
  readonly door: number;
  /** Cota del umbral y alto de la hoja. */
  readonly sill: number;
  readonly leaf: number;
  /** Donde cuelgan los muebles: así se esconden con su edificio. */
  readonly holder: THREE.Object3D;
}

/** Sitio de una persona, en ejes del local: `x` a la derecha, `z` hacia la calle. */
export interface RoomSpot {
  x: number;
  z: number;
  /** Hacia dónde mira, en los mismos ejes. */
  dx: number;
  dz: number;
  staff?: boolean;
  sit?: boolean;
  /** Va y viene entre este punto y el otro. */
  to?: readonly [number, number];
  does: readonly (Gesture | undefined)[];
}

/** Grosor del marco a cada lado del hueco. */
export const JAMB_M = 0.2;
const DEEPEST = 3.9;
export const SHALLOWEST = 1.7;

/** Lo que se puede ahondar tras la fachada sin salirse de la casa ni pisar otro local. */
export function roomDepth(ring: readonly Vec2[], origin: Vec2, along: Vec2, out: Vec2, a: number, b: number, others: readonly (readonly Vec2[])[]): number {
  const clear = (d: number): boolean => {
    for (let k = 0; k <= 6; k += 1) {
      const s = a - 0.12 + ((b - a + 0.24) * k) / 6;
      const [x, z] = [origin.x + along.x * s - out.x * d, origin.z + along.z * s - out.z * d];
      if (!pointInPolygon(x, z, ring) || others.some((o) => pointInPolygon(x, z, o))) return false;
    }
    return true;
  };
  let deep = 0;
  for (let d = 0.1; d <= DEEPEST + 0.2; d += 0.2) {
    if (!clear(d)) break;
    deep = d;
  }
  deep -= 0.2;
  return deep >= SHALLOWEST ? deep : 0;
}

/** Contorno `ring` con los huecos quitados. Cada hueco va de calle a fondo y vuelta: `[p, q, r, s]`, con `p` y `s` en la fachada. */
export function carve(ring: readonly Vec2[], holes: readonly (readonly Vec2[])[]): Vec2[] {
  const result: Vec2[] = [];
  ring.forEach((v, i) => {
    const w = ring[(i + 1) % ring.length]!;
    const len = Math.hypot(w.x - v.x, w.z - v.z);
    result.push(v);
    if (len < 0.01) return;
    const [ux, uz] = [(w.x - v.x) / len, (w.z - v.z) / len];
    const spot = (p: Vec2): number | null => {
      const [dx, dz] = [p.x - v.x, p.z - v.z];
      const s = dx * ux + dz * uz;
      return Math.abs(dx * uz - dz * ux) < 0.03 && s > -0.02 && s < len + 0.02 ? s : null;
    };
    const mine = holes.flatMap((hole) => {
      const [from, to] = [spot(hole[0]!), spot(hole[3]!)];
      return from === null || to === null ? [] : [{ s: Math.min(from, to), hole: from < to ? hole : [...hole].reverse() }];
    });
    for (const { hole } of mine.sort((p, q) => p.s - q.s)) result.push(...hole);
  });
  return result;
}

// ------------------------------------------------------------------ mobiliario

type Build = (g: THREE.Group) => void;
/** Hacia la calle lo que de por sí mira a +X, hacia el fondo y de lado. */
const STREET = -Math.PI / 2;

class Fitter {
  readonly root = new THREE.Group();
  readonly spots: RoomSpot[] = [];
  readonly rnd: () => number;

  constructor(readonly mats: Materials, readonly wide: number, readonly deep: number, readonly door: number, seed: number) {
    this.rnd = mulberry32(seed);
  }

  put(x: number, z: number, build: Build, turn = 0, stretch = 1): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = turn;
    g.scale.x = stretch;
    build(g);
    this.root.add(g);
  }

  pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.rnd() * list.length)]!;
  }

  /** Escaparates a los lados de la puerta. */
  get windows(): { x: number; w: number }[] {
    return [[0.05, this.door - 0.65], [this.door + 0.65, this.wide - 0.05]].flatMap(([a, b]) => (b! - a! > 0.95 ? [{ x: (a! + b!) / 2, w: b! - a! }] : []));
  }

  /** Cabe un mostrador con su dependiente detrás. */
  get roomy(): boolean {
    return this.deep > 2.6;
  }

  /** Mostrador al fondo con quien atiende y, delante, quien espera. */
  counter(build: (g: THREE.Group, w: number) => void, does: RoomSpot['does'], clients = 1): void {
    if (!this.roomy) return;
    const w = Math.min(2.6, this.wide - 0.9);
    const x = this.wide - 0.2 - w / 2;
    const z = -(this.deep - 1.25);
    this.put(x, z, (g) => build(g, 2.6), 0, w / 2.6);
    this.spots.push({ x: x + w * 0.2, z: -(this.deep - 0.66), dx: 0, dz: 1, staff: true, does });
    for (let k = 0; k < clients; k += 1) this.spots.push({ x: x + w * (0.2 - k * 0.42), z: z + 0.68, dx: 0, dz: -1, does: ['talk', 'listen', undefined, 'pick', 'phone'] });
  }

  /** Muebles de pared al fondo, a todo lo ancho. */
  back(build: (g: THREE.Group, w: number) => void, thick = 0.2): void {
    this.put(this.wide / 2, -(this.deep - thick), (g) => build(g, this.wide - 0.3));
  }

  /** Quien mira el género, de un lado a otro del escaparate. */
  browse(x: number, z: number, to?: number, does: RoomSpot['does'] = [undefined, 'pick', 'hips', 'phone', 'scratch']): void {
    this.spots.push({ x, z, dx: 0, dz: -1, does, ...(to === undefined ? {} : { to: [to, z] as const }) });
  }

  /** Mesas pegadas al cristal, con sitio para dos en cada una. */
  tables(style: Table, z = -0.62): void {
    for (const { x, w } of this.windows) {
      const n = Math.max(1, Math.floor(w / 1.72));
      for (let k = 0; k < n; k += 1) {
        const c = x + (k - (n - 1) / 2) * Math.min(1.85, w / n);
        this.put(c, z, (g) => table(g, this.mats, style, k));
        for (const s of [-1, 1]) this.spots.push({ x: c + s * 0.57, z, dx: -s, dz: 0, sit: true, does: ['talk', 'listen', 'drink', undefined, 'talk', 'phone'] });
      }
    }
  }
}

interface Table {
  top: number;
  chair: number;
  /** Mantel hasta media pata. */
  cloth?: boolean;
  food: 'burger' | 'plate' | 'coffee' | 'pint';
}

/** Mesa cuadrada con dos sillas enfrentadas y lo que se está tomando. */
function table(g: THREE.Group, mats: Materials, { top, chair, cloth, food }: Table, seed: number): void {
  const metal = mats.solid(0x3a3c40, 0.45, 0.5);
  const seat = mats.solid(chair, 0.6);
  box(g, 0.07, 0.7, 0.07, 0, 0.36, 0, metal);
  box(g, 0.42, 0.03, 0.42, 0, 0.02, 0, metal);
  box(g, 0.72, 0.04, 0.72, 0, 0.74, 0, cloth ? mats.cloth(top) : mats.solid(top, 0.4));
  if (cloth) for (const [w, d, x, z] of [[0.73, 0.012, 0, 0.36], [0.73, 0.012, 0, -0.36], [0.012, 0.73, 0.36, 0], [0.012, 0.73, -0.36, 0]] as const) box(g, w, 0.24, d, x, 0.63, z, mats.cloth(top));
  for (const s of [-1, 1]) {
    const x = s * 0.62;
    box(g, 0.4, 0.05, 0.4, x, 0.44, 0, seat);
    box(g, 0.04, 0.4, 0.4, x + s * 0.2, 0.72, 0, seat);
    for (const dx of [-0.17, 0.17]) for (const z of [-0.17, 0.17]) box(g, 0.03, 0.43, 0.03, x + dx, 0.22, z, metal);
    const at = s * 0.2;
    const white = mats.solid(0xf4f1ea, 0.3);
    if (food === 'burger') {
      box(g, 0.24, 0.015, 0.34, at, 0.77, 0, mats.solid(0x8a4a2a, 0.5));
      for (const [r, y, color] of [[0.05, 0.79, 0xd08a3a], [0.054, 0.81, 0x5a2c18], [0.056, 0.825, 0x5f9a3a], [0.05, 0.84, 0xd99546]] as const) lathe(g, mats.solid(color, 0.6), [[0, 0], [r, 0], [r * 0.85, 0.022], [0, 0.026]], at, y - 0.01, -0.07);
      box(g, 0.07, 0.07, 0.05, at, 0.81, 0.05, mats.solid(0xb8281e, 0.6));
      for (let i = 0; i < 4; i += 1) box(g, 0.01, 0.07, 0.01, at - 0.022 + i * 0.015, 0.86, 0.05, mats.solid(0xf0c650, 0.6));
      lathe(g, white, [[0, 0], [0.028, 0], [0.036, 0.13], [0, 0.13]], at, 0.77, 0.13);
      box(g, 0.006, 0.1, 0.006, at, 0.93, 0.13, mats.solid(0xb8281e, 0.5));
    } else if (food === 'coffee') {
      lathe(g, white, [[0, 0], [0.065, 0.005], [0.07, 0.015], [0, 0.012]], at, 0.76, 0.04);
      lathe(g, white, [[0, 0], [0.025, 0], [0.036, 0.05], [0, 0.045]], at, 0.77, 0.04);
      if ((seed + s) % 2) lathe(g, mats.solid(0xc88a48, 0.8), [[0, 0], [0.06, 0], [0.05, 0.04], [0, 0.05]], at, 0.765, -0.14);
    } else if (food === 'pint') {
      lathe(g, mats.solid(0xe0a232, 0.25), [[0, 0], [0.03, 0], [0.038, 0.13], [0, 0.13]], at, 0.76, 0.06);
      lathe(g, mats.solid(0xfdf7ea, 0.7), [[0, 0], [0.038, 0], [0.04, 0.025], [0, 0.03]], at, 0.89, 0.06);
    } else {
      lathe(g, white, [[0, 0], [0.08, 0], [0.12, 0.018], [0, 0.012]], at, 0.76, 0);
      lathe(g, mats.solid([0x8a4a2a, 0x6f8a3a, 0xc9793c][(seed + s + 3) % 3]!, 0.7), [[0, 0], [0.07, 0], [0.045, 0.03], [0, 0.035]], at, 0.772, 0);
      lathe(g, mats.solid(0x7a1f2a, 0.25), [[0, 0], [0.026, 0], [0.03, 0.08], [0, 0.08]], at * 0.8, 0.79, 0.19);
    }
  }
  if (food === 'plate') lathe(g, mats.solid(0x2c3b22, 0.22), [[0, 0], [0.036, 0], [0.038, 0.18], [0.013, 0.24], [0.013, 0.31], [0, 0.31]], 0, 0.76, -0.2);
}

/** Estante de pared a la calle: baldas claras con género de los colores dados, de `w` metros. */
function wallShelves(g: THREE.Group, mats: Materials, w: number, colors: readonly number[], tall = 0.16, wood = 0xf0eee6): void {
  const board = mats.solid(wood, 0.6);
  box(g, w, 2.1, 0.03, 0, 1.05, -0.15, board);
  for (let row = 0; row < 5; row += 1) {
    const y = 0.3 + row * 0.4;
    box(g, w, 0.03, 0.3, 0, y, 0, board);
    for (let x = -w / 2 + 0.1, i = 0; x < w / 2 - 0.08; x += 0.15, i += 1) {
      if ((i * 7 + row * 5) % 11 === 0) continue;
      const h = tall * (0.75 + ((i * 3 + row) % 4) * 0.16);
      box(g, 0.11, h, 0.14, x, y + 0.015 + h / 2, 0.04, mats.solid(colors[(Math.floor(i / 2) + row * 2) % colors.length]!, 0.6));
    }
  }
}

/** Expositor bajo del escaparate con piezas sobre peanas. */
function showcase(g: THREE.Group, mats: Materials, w: number, colors: readonly number[], base = 0xe6e0d2): void {
  box(g, w, 0.4, 0.5, 0, 0.2, 0, mats.solid(base, 0.6));
  const n = Math.max(2, Math.floor(w / 0.34));
  for (let i = 0; i < n; i += 1) {
    const x = -w / 2 + ((i + 0.5) * w) / n;
    const h = 0.08 + ((i * 5) % 3) * 0.09;
    box(g, 0.24, h, 0.24, x, 0.4 + h / 2, (i % 2) * 0.12 - 0.06, mats.solid(0xf6f2e8, 0.5));
    lathe(g, mats.solid(colors[i % colors.length]!, 0.3, 0.1), [[0, 0], [0.06, 0], [0.085, 0.07], [0.05, 0.16], [0.03, 0.2], [0, 0.2]], x, 0.4 + h, (i % 2) * 0.12 - 0.06);
  }
}

/** Panes, hojaldres o tartas en bandejas inclinadas hacia la calle. */
function pastries(g: THREE.Group, mats: Materials, w: number, sweet: boolean): void {
  box(g, w, 0.46, 0.5, 0, 0.23, 0, mats.timber(0xb08a5e));
  for (const [row, z] of [-0.13, 0.12].entries()) {
    const y = 0.62 - row * 0.12;
    box(g, w - 0.04, 0.02, 0.24, 0, y, z, mats.solid(0xf2ead8, 0.6)).rotation.x = 0.16;
    for (let x = -w / 2 + 0.12, i = 0; x < w / 2 - 0.08; x += sweet ? 0.2 : 0.17, i += 1) {
      if (sweet && row === 0) {
        lathe(g, mats.solid([0xf0d8dc, 0x6a3a26, 0xf4e8c8, 0xc0405a][i % 4]!, 0.5), [[0, 0], [0.08, 0], [0.08, 0.08], [0, 0.085]], x, y + 0.02, z);
        lathe(g, mats.solid(0xb8283a, 0.4), [[0, 0], [0.018, 0.01], [0, 0.035]], x, y + 0.105, z);
      } else if (!sweet && row === 0) box(g, 0.07, 0.07, 0.24, x, y + 0.05, z, mats.solid(0xc88a48, 0.85)).rotation.set(0.16, 0.2, 0);
      else lathe(g, mats.solid([0xc88a48, 0xd9a050, 0xa86a34][i % 3]!, 0.8), [[0, 0], [0.06, 0.01], [0.055, 0.05], [0, 0.065]], x, y + 0.02, z);
    }
  }
}

/** Macetas y cubos con flores, en dos alturas. */
function flowers(g: THREE.Group, mats: Materials, w: number): void {
  for (const [row, z] of [-0.16, 0.12].entries()) {
    const y = row === 0 ? 0.4 : 0;
    if (row === 0) box(g, w, 0.4, 0.3, 0, 0.2, z, mats.timber(0x8a6a45));
    for (let x = -w / 2 + 0.16, i = 0; x < w / 2 - 0.1; x += 0.32, i += 1) {
      lathe(g, mats.solid([0x8f9a9c, 0xb0643f][i % 2]!, 0.6, 0.2), [[0, 0], [0.09, 0], [0.12, 0.24], [0, 0.22]], x, y, z);
      const petal = mats.solid([0xd0405a, 0xf0c640, 0xf4f0ea, 0xb060a8, 0xe8803a][(i + row * 2) % 5]!, 0.7);
      for (let k = 0; k < 7; k += 1) {
        const [px, pz] = [Math.cos(k * 2.4) * 0.09, Math.sin(k * 2.4) * 0.09];
        box(g, 0.012, 0.24, 0.012, x + px * 0.7, y + 0.34, z + pz * 0.7, mats.solid(0x4f7a3c, 0.8));
        const bloom = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 0), petal);
        bloom.position.set(x + px * 1.2, y + 0.46 + (k % 3) * 0.04, z + pz * 1.2);
        g.add(bloom);
      }
    }
  }
}

/** Bicicleta de paseo, de lado a la calle. */
function bicycle(g: THREE.Group, mats: Materials, color: number): void {
  const paint = mats.solid(color, 0.35, 0.2);
  const dark = mats.solid(0x1c1e20, 0.7);
  const tube = (x0: number, y0: number, x1: number, y1: number, r = 0.017): void => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, Math.hypot(x1 - x0, y1 - y0), 6), paint);
    mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0);
    mesh.rotation.z = Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2;
    g.add(mesh);
  };
  for (const x of [-0.5, 0.5]) {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.022, 6, 22), dark);
    wheel.position.set(x, 0.33, 0);
    g.add(wheel);
    for (let k = 0; k < 4; k += 1) box(g, 0.6, 0.006, 0.006, x, 0.33, 0, mats.solid(0xb4b8ba, 0.3, 0.8)).rotation.z = (k * Math.PI) / 4;
  }
  tube(-0.5, 0.33, -0.08, 0.3);
  tube(-0.5, 0.33, -0.18, 0.76);
  tube(-0.08, 0.3, -0.2, 0.86);
  tube(-0.17, 0.74, 0.34, 0.78);
  tube(-0.08, 0.3, 0.36, 0.72);
  tube(0.5, 0.33, 0.32, 0.92);
  box(g, 0.24, 0.05, 0.13, -0.21, 0.88, 0, dark);
  box(g, 0.04, 0.03, 0.5, 0.31, 0.95, 0, dark);
}

/** Mesa de atención con dos sillas para el público; se atiende de cara a la calle. */
function serviceDesk(g: THREE.Group, mats: Materials, color: number): void {
  box(g, 1.3, 0.05, 0.62, 0, 0.74, 0, mats.timber(0xc9a878));
  box(g, 1.26, 0.6, 0.03, 0, 0.42, 0.27, mats.solid(color, 0.6));
  for (const x of [-0.6, 0.6]) box(g, 0.04, 0.72, 0.58, x, 0.36, 0, mats.solid(0xe8e6e0, 0.5));
  box(g, 0.46, 0.3, 0.04, -0.3, 0.98, 0.04, mats.solid(0x1f252d, 0.35, 0.2));
  box(g, 0.22, 0.02, 0.3, 0.25, 0.77, 0.02, mats.solid(0xf6f2e6, 0.85));
  for (const x of [-0.34, 0.34]) {
    box(g, 0.42, 0.06, 0.42, x, 0.44, 0.72, mats.cloth(color));
    box(g, 0.42, 0.42, 0.05, x, 0.72, 0.93, mats.cloth(color));
    for (const dx of [-0.17, 0.17]) box(g, 0.03, 0.42, 0.36, x + dx, 0.21, 0.72, mats.solid(0x8f9498, 0.3, 0.7));
  }
}

const DRUGS = [0xffffff, 0x8fd0b8, 0xe8f0f4, 0x3f9a78, 0xf4d8a0, 0x9ac0e0];
const TOYS = [0x2f3a4a, 0xd8dce0, 0xb0394a, 0x3f6a9a, 0xe0b040];
const BOTTLES = [0x5a2030, 0x2c4a2a, 0xc9a050, 0x3a2a20];

const FLOORS: Record<string, number> = { pub: 0x4a3426, tavern: 0x8a5a3a, restaurant: 0x8a6240, cafe: 0xa87c54, burger: 0xd8cdb8, pharmacy: 0xe8eae6, clinic: 0xe4e8e6, dentist: 0xe4eaec, bank: 0xb8b4aa, hotel: 0xb09474 };
const WALLS: Record<string, number> = { pub: 0x3a2c34, tavern: 0xe0c89a, restaurant: 0xd8b890, cafe: 0xe8d4b0, burger: 0xf0c060, icecream: 0xf4d0d8, pharmacy: 0xf4f6f2, books: 0xc8b48a, cinema: 0x6a2434, bank: 0xdfe4ea };

/** Un negocio nuevo es una entrada más; lo que no está aquí lleva estanterías y escaparate corrientes. */
const FITTINGS: Record<string, (f: Fitter) => void> = {
  burger: (f) => {
    f.tables({ top: 0xf2ead8, chair: 0xb8281e, food: 'burger' });
    f.back((g, w) => {
      // Cocina y carteles del menú encendidos.
      box(g, w, 0.9, 0.36, 0, 0.45, 0, f.mats.solid(0xb4b8ba, 0.3, 0.7));
      for (let i = 0; i < Math.floor(w / 0.9); i += 1) {
        const x = -w / 2 + 0.5 + i * 0.9;
        box(g, 0.82, 0.5, 0.05, x, 1.85, -0.12, f.mats.solid(0x2a1c18, 0.5));
        box(g, 0.3, 0.26, 0.02, x - 0.2, 1.87, -0.09, f.mats.solid([0xf0b040, 0xe07030, 0xf4e0b0][i % 3]!, 0.6));
        for (let k = 0; k < 3; k += 1) box(g, 0.28, 0.03, 0.02, x + 0.18, 1.96 - k * 0.09, -0.09, f.mats.solid(0xf4ecd8, 0.6));
      }
    });
    f.counter((g, w) => {
      box(g, w, 1, 0.55, 0, 0.5, 0, f.mats.solid(0xb8281e, 0.45));
      box(g, w + 0.04, 0.05, 0.62, 0, 1.02, 0, f.mats.solid(0xe8e4da, 0.3));
      for (const x of [-0.8, 0.1]) {
        box(g, 0.36, 0.24, 0.06, x, 1.2, -0.08, f.mats.solid(0x1f252d, 0.35, 0.2));
        box(g, 0.3, 0.02, 0.36, x + 0.42, 1.06, 0.05, f.mats.solid(0x8a4a2a, 0.5));
      }
    }, ['till', 'talk', 'till', 'wipe'], 2);
  },
  pub: (f) => {
    for (const { x, w } of f.windows) {
      const n = Math.max(1, Math.floor(w / 1.3));
      for (let k = 0; k < n; k += 1) {
        const c = x + (k - (n - 1) / 2) * (w / n);
        f.put(c, -0.7, (g) => fit.buildBarrel(g, f.mats, true));
        f.spots.push({ x: c - 0.5, z: -0.62, dx: 1, dz: -0.1, does: ['drink', 'talk', 'listen', 'sway'] }, { x: c + 0.48, z: -0.86, dx: -1, dz: 0.15, does: ['talk', 'drink', 'listen'] });
      }
    }
    f.back((g, w) => fit.buildBottles(g, f.mats, w), 0.18);
    f.counter((g, w) => fit.buildCounter(g, f.mats, true, w), ['wipe', 'till', 'talk'], 2);
  },
  cafe: (f) => {
    f.tables({ top: 0xe9e2d2, chair: 0x6a4630, food: 'coffee' });
    f.back((g, w) => fit.buildBottles(g, f.mats, w), 0.18);
    f.counter((g, w) => fit.buildCounter(g, f.mats, true, w), ['wipe', 'till', 'talk', 'till'], 2);
  },
  bakery: (f) => goods(f, (g, w) => pastries(g, f.mats, w, false), [0xc88a48, 0xe0c090, 0xa86a34, 0xd9a050]),
  pastry: (f) => goods(f, (g, w) => pastries(g, f.mats, w, true), [0xf0d8dc, 0xc0405a, 0xf4e8c8, 0x8a4a2a]),
  icecream: (f) => {
    for (const { x, w } of f.windows) f.put(x, -0.42, (g) => {
      // Vitrina con las cubetas a la vista.
      box(g, w, 0.8, 0.6, 0, 0.4, 0, f.mats.solid(0xf6e4e8, 0.4));
      for (let i = 0; i < Math.floor(w / 0.24); i += 1) for (const z of [-0.14, 0.14]) box(g, 0.2, 0.07, 0.24, -w / 2 + 0.16 + i * 0.24, 0.83, z, f.mats.solid([0xf4e8c8, 0x6a3a26, 0xf0a0b0, 0xa8d088, 0xf4c860, 0xc86080][(i + (z > 0 ? 3 : 0)) % 6]!, 0.6));
    });
    f.spots.push({ x: f.wide * 0.66, z: -1.1, dx: 0, dz: 1, staff: true, does: ['till', 'talk', 'till', 'wipe'] }, { x: f.door, z: -1.2, dx: 0.8, dz: 0.5, does: ['talk', 'point', 'listen'] });
    f.back((g, w) => wallShelves(g, f.mats, w, [0xf0a0b0, 0xf4e8c8, 0xa8d8d0, 0xf4c860]));
  },
  super: (f) => {
    for (const [i, { x, w }] of f.windows.entries()) f.put(x, -0.5, (g) => (i % 2 ? fit.buildGroceryWindow(g, f.mats, w) : fit.buildGreengrocer(g, f.mats, w)), i % 2 ? 0 : STREET);
    f.back((g, w) => { g.rotation.y = STREET; fit.buildShelves(g, f.mats, w, 3, 4); });
    if (f.deep > 3) for (const { x, w } of f.windows) if (w > 1.6) {
      f.put(x, -(f.deep - 1.25), (g) => fit.buildGondola(g, f.mats, Math.min(2.4, w - 0.4)), STREET);
      f.browse(x - w * 0.3, -1.25, x + w * 0.3);
    }
    f.spots.push({ x: f.door, z: -1.5, dx: 0.6, dz: 0.8, staff: true, does: ['till', 'talk', undefined, 'till'] });
  },
  greengrocer: (f) => {
    for (const { x, w } of f.windows) {
      f.put(x, -0.5, (g) => fit.buildGreengrocer(g, f.mats, w), STREET);
      f.browse(x - w * 0.3, -1.25, x + w * 0.25);
    }
    f.back((g, w) => { g.rotation.y = STREET; fit.buildShelves(g, f.mats, w, 1, 4); });
    f.counter((g, w) => fit.buildCounter(g, f.mats, false, w), ['till', 'talk', 'wipe']);
  },
  deli: (f) => {
    for (const { x, w } of f.windows) f.put(x, -0.5, (g) => fit.buildDeli(g, f.mats, w));
    f.spots.push({ x: f.wide * 0.62, z: -1.15, dx: 0, dz: 1, staff: true, does: ['till', 'talk', 'wipe'] }, { x: f.door, z: -1.3, dx: 0.9, dz: 0.3, does: ['talk', 'point', 'listen'] });
    f.back((g, w) => { g.rotation.y = STREET; fit.buildShelves(g, f.mats, w, 2, 4); });
  },
  clothes: (f) => {
    for (const { x, w } of f.windows) f.put(x, -0.4, (g) => fit.buildFashionWindow(g, f.mats, w));
    f.put(0.45, -(f.deep * 0.62), (g) => fit.buildRail(g, f.mats, Math.min(1.8, f.deep - 1.4), 2));
    if (f.deep > 2.4) {
      f.put(f.wide * 0.45, -1.7, (g) => fit.buildRoundRack(g, f.mats));
      f.browse(f.wide * 0.45 + 0.75, -1.5, f.wide * 0.45 + 1.3, ['pick', undefined, 'hips', 'pick']);
    }
    f.counter((g, w) => fit.buildClothesCounter(g, f.mats, w), ['talk', undefined, 'till']);
  },
  shoes: (f) => {
    for (const { x, w } of f.windows) f.put(x, -0.45, (g) => showcase(g, f.mats, w, [0x6a3a26, 0x1f2024, 0xb0394a, 0xd8c0a0]));
    f.back((g, w) => { g.rotation.y = STREET; fit.buildCubbies(g, f.mats, w); });
    f.put(f.wide * 0.6, -1.5, (g) => fit.buildPouf(g, f.mats));
    f.spots.push({ x: f.wide * 0.6, z: -1.5, dx: 0, dz: 1, sit: true, does: [undefined, 'phone'] }, { x: f.wide * 0.35, z: -1.5, dx: 1, dz: 0.1, staff: true, does: ['talk', 'kneel', 'point'] });
  },
  hairdresser: (f) => {
    for (const { x, w } of f.windows) {
      const n = Math.max(1, Math.floor(w / 1.5));
      for (let k = 0; k < n; k += 1) {
        const c = x + (k - (n - 1) / 2) * (w / n);
        // De perfil a la calle: se ve el espejo, el sillón y quien peina.
        f.put(c + 0.56, -0.95, (g) => fit.buildBarberStation(g, f.mats));
        f.put(c - 0.2, -0.95, (g) => fit.buildBarberChair(g, f.mats));
        f.spots.push({ x: c - 0.16, z: -0.95, dx: 1, dz: 0, sit: true, does: [undefined, 'phone', 'talk'] }, { x: c - 0.3, z: -1.5, dx: 0.15, dz: 1, staff: true, does: ['till', 'talk', 'till'] });
      }
    }
    f.back((g, w) => wallShelves(g, f.mats, w, [0xe07a9a, 0x2f8a8a, 0xf0e0a0, 0x6a4a8a]));
  },
  books: (f) => {
    for (const { x, w } of f.windows) {
      f.put(x, -0.45, (g) => books(g, f.mats, w));
      f.browse(x - w * 0.25, -1.25, x + w * 0.3, ['read', 'read', 'pick', 'read']);
    }
    for (let x = 0.7; x < f.wide - 0.5; x += 1.08) f.put(x, -(f.deep - 0.22), (g) => buildBookshelf(g, f.mats, 0x7a5434), STREET);
    f.counter((g, w) => fit.buildClothesCounter(g, f.mats, w), ['read', 'talk', undefined]);
  },
  florist: (f) => {
    for (const { x, w } of f.windows) f.put(x, -0.45, (g) => flowers(g, f.mats, w));
    f.back((g, w) => flowers(g, f.mats, w), 0.3);
    for (const x of [0.4, f.wide - 0.4]) f.put(x, -1.35, (g) => buildPlant(g, f.mats));
    f.spots.push({ x: f.wide * 0.55, z: -1.3, dx: 0.1, dz: 1, staff: true, does: ['till', 'wipe', 'talk'] }, { x: f.door, z: -1.5, dx: 1, dz: 0.2, does: ['talk', 'point', 'listen'] });
  },
  bike: (f) => {
    for (const [i, { x, w }] of f.windows.entries()) for (let k = 0; k < Math.max(1, Math.floor(w / 1.7)); k += 1) f.put(x + (k - (Math.max(1, Math.floor(w / 1.7)) - 1) / 2) * 1.75, -0.5 - k * 0.12, (g) => bicycle(g, f.mats, [0xb8322a, 0x2f7a9a, 0xe0b030, 0x3f8a4a][(i + k) % 4]!));
    f.put(f.wide * 0.35, -1.5, (g) => bicycle(g, f.mats, 0x5a4a8a), 0.3);
    f.spots.push({ x: f.wide * 0.35 + 0.2, z: -2.05, dx: 0, dz: 1, staff: true, does: ['kneel', 'kneel', 'hips'] });
    f.back((g, w) => wallShelves(g, f.mats, w, [0x2a2c30, 0xc0402a, 0xd8d8d4, 0x2f6a9a], 0.16, 0x9a7a54));
    f.browse(f.wide * 0.72, -1.4, undefined, ['hips', 'point', 'talk']);
  },
  hardware: (f) => goods(f, (g, w) => showcase(g, f.mats, w, [0xc0402a, 0x8f9498, 0xe0b030, 0x2f5a8a], 0x8a6a45), [0x8f9498, 0xc0402a, 0x2f5a8a, 0xe0b030, 0x4a4a4a]),
  pharmacy: (f) => goods(f, (g, w) => showcase(g, f.mats, w, DRUGS, 0xf4f6f2), DRUGS),
  bank: (f) => office(f, 0x2f4f80),
  office: (f) => office(f, 0x55606a),
  travel: (f) => office(f, 0x2f8a8a),
  post: (f) => office(f, 0xd0a020),
  clinic: (f) => office(f, 0x3f8a72),
  dentist: (f) => office(f, 0x3f8aa8),
  hotel: (f) => {
    for (const { x, w } of f.windows) {
      f.put(x, -0.85, (g) => buildRug(g, f.mats, Math.min(2.2, w - 0.1), 1.3, 0x7a3530));
      f.put(x - w * 0.24, -0.85, (g) => buildArmchair(g, f.mats, 0x4a5f6a, 0x5e3a24), STREET);
      if (w > 1.8) f.put(x + w * 0.26, -0.85, (g) => buildArmchair(g, f.mats, 0x4a5f6a, 0x5e3a24), Math.PI / 2);
      f.spots.push({ x: x - w * 0.24 + 0.05, z: -0.85, dx: 1, dz: 0, sit: true, does: ['phone', 'read', undefined] });
    }
    f.put(f.wide - 0.4, -1.8, (g) => buildPlant(g, f.mats));
    f.back((g, w) => box(g, w, 2.1, 0.06, 0, 1.05, -0.12, f.mats.timber(0x6a4630)));
    f.counter((g, w) => fit.buildClothesCounter(g, f.mats, w), ['talk', undefined, 'till'], 1);
  },
  cinema: (f) => {
    for (const { x, w } of f.windows) for (let i = 0; i < Math.floor(w / 0.9); i += 1) f.put(x - w / 2 + 0.5 + i * 0.95, -0.35, (g) => {
      // Carteles de cine de pie.
      box(g, 0.7, 1.1, 0.05, 0, 0.72, 0, f.mats.solid(0x1c1a20, 0.5));
      box(g, 0.6, 1, 0.02, 0, 0.72, 0.03, f.mats.solid([0xc0402a, 0x2f5a8a, 0xe0b030, 0x5a3a7a][i % 4]!, 0.6));
      box(g, 0.3, 0.44, 0.02, 0.02, 0.8, 0.045, f.mats.solid([0xf0c060, 0xe8e0d0, 0x3a2a20, 0xe07a9a][i % 4]!, 0.6));
      box(g, 0.44, 0.07, 0.02, 0, 0.36, 0.045, f.mats.solid(0xf6f0e0, 0.6));
    });
    f.back((g, w) => { g.rotation.y = STREET; fit.buildDrinks(g, f.mats, w); }, 0.4);
    f.counter((g, w) => fit.buildCounter(g, f.mats, false, w), ['till', 'talk'], 2);
  },
};
for (const [kind, same] of [['pizza', 'burger'], ['kebab', 'burger'], ['sandwich', 'burger'], ['store', 'super'], ['butcher', 'deli'], ['fish', 'deli']] as const) FITTINGS[kind] = FITTINGS[same]!;
FITTINGS.restaurant = (f) => dining(f, { top: f.pick([0xf4efe4, 0xb84a3a, 0xe8d8b0]), chair: 0x5a3824, cloth: true, food: 'plate' });
FITTINGS.tavern = (f) => dining(f, { top: 0x9a6a40, chair: 0x6a4428, food: 'pint' });
FITTINGS.wine = FITTINGS.tavern;
for (const [kind, colors] of Object.entries({ phone: TOYS, computer: TOYS, optician: [0x2a2c30, 0x8a5a34, 0xb8c0c8], perfume: [0xe8b0c0, 0xf0d890, 0xa8c8d8, 0xc890c0], jewelry: [0xe0c060, 0xd8dce0, 0x3a6a5a], tobacco: [0x8a4a2a, 0xd8c090, 0xb0302a], stationery: [0xe05a3a, 0x3f7ab0, 0xf0c840, 0x5a9a50], music: [0x9a5a2a, 0x1f2024, 0xc08040], gift: [0xc0704a, 0x4a8a8a, 0xe0c080], art: [0xc0405a, 0x3f6a9a, 0xe0b040], tea: [0x5a7a4a, 0xc09050, 0x8a3a2a], press: [0xf0ece0, 0xc0402a, 0x3f6a9a], photo: [0x1f2024, 0x8f9498, 0xc0a050], kiosk: BOTTLES })) FITTINGS[kind] = (f) => goods(f, (g, w) => showcase(g, f.mats, w, colors), colors);

function dining(f: Fitter, style: Table): void {
  f.tables(style);
  f.back((g, w) => fit.buildBottles(g, f.mats, w), 0.18);
  f.counter((g, w) => fit.buildCounter(g, f.mats, true, w), ['wipe', 'till', 'talk']);
}

/** Tienda corriente: género en el escaparate, estantes al fondo y mostrador. */
function goods(f: Fitter, display: (g: THREE.Group, w: number) => void, colors: readonly number[]): void {
  for (const { x, w } of f.windows) f.put(x, -0.4, (g) => display(g, w));
  f.back((g, w) => wallShelves(g, f.mats, w, colors));
  f.counter((g, w) => fit.buildClothesCounter(g, f.mats, w), ['talk', 'till', undefined], 1);
  const wide = f.windows.at(-1);
  if (wide) f.browse(wide.x - wide.w * 0.35, -1.05, wide.x + wide.w * 0.1);
}

function office(f: Fitter, color: number): void {
  for (const { x, w } of f.windows) {
    const n = Math.max(1, Math.floor(w / 1.9));
    for (let k = 0; k < n; k += 1) {
      const c = x + (k - (n - 1) / 2) * (w / n);
      const z = Math.max(-1.75, -(f.deep - 0.75));
      f.put(c, z, (g) => serviceDesk(g, f.mats, color));
      f.spots.push({ x: c, z: z - 0.5, dx: 0, dz: 1, staff: true, sit: false, does: ['talk', undefined, 'till', 'listen'] }, { x: c + (k % 2 ? 0.34 : -0.34), z: z + 0.72, dx: 0, dz: -1, sit: true, does: ['listen', 'talk', undefined] });
    }
  }
  f.put(f.door - 0.1, -(f.deep - 0.8), (g) => buildPlant(g, f.mats));
  if (f.wide > 7 && f.deep > 3) f.put(f.wide - 0.7, -(f.deep - 1.15), (g) => buildDesk(g, f.mats, 0xc9a878, color), Math.PI / 2);
  f.back((g, w) => {
    // Banda de color con carteles.
    box(g, w, 0.5, 0.03, 0, 1.7, -0.14, f.mats.solid(color, 0.6));
    for (let x = -w / 2 + 0.6, i = 0; x < w / 2 - 0.4; x += 1.2, i += 1) box(g, 0.56, 0.74, 0.03, x, 1.05, -0.13, f.mats.solid([0xf4efe2, 0xe8c070, 0xa8c8d8][i % 3]!, 0.7));
  });
}

/** Mesa de novedades con pilas de libros. */
function books(g: THREE.Group, mats: Materials, w: number): void {
  box(g, w, 0.44, 0.52, 0, 0.22, 0, mats.timber(0x8a6240));
  for (let x = -w / 2 + 0.15, i = 0; x < w / 2 - 0.08; x += 0.25, i += 1) for (const [row, z] of [-0.13, 0.13].entries()) {
    const color = mats.solid([0x8b4c3d, 0x45637a, 0xd0a040, 0x5c7055, 0xb04a5a, 0xd8d0b8][(i * 2 + row * 3) % 6]!, 0.7);
    if (row === 0) box(g, 0.17, 0.25, 0.03, x, 0.57, z, color).rotation.x = -0.18;
    else for (let k = 0; k < 1 + ((i * 3) % 4); k += 1) box(g, 0.17, 0.03, 0.22, x, 0.46 + k * 0.032, z, color).rotation.y = (k * 0.3) % 0.4;
  }
}

/** Monta el interior por partes, para no gastar un fotograma entero en una tienda. */
export function* furnish(mats: Materials, room: LocalRoom): Generator<void, { root: THREE.Group; spots: RoomSpot[] }, void> {
  const { kind, name } = room.local;
  const seed = [...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, Math.round(room.at.x * 13));
  const f = new Fitter(mats, room.wide, room.deep, room.door, seed);
  const [W, D] = [room.wide, room.deep];
  const tall = room.top - room.floor + 0.05;
  const wall = mats.innerWall(WALLS[kind] ?? f.pick([0xe8dcc2, 0xe0e4dc, 0xe8d4b8, 0xd8dee0]));
  const shell = new THREE.Group();
  const flat = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material): void => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    shell.add(mesh);
  };
  const boards = FLOORS[kind];
  flat(W, 0.06, D, W / 2, -0.01, -D / 2, boards === undefined ? mats.surface(f.rnd() < 0.5 ? 'wood' : 'clayTile') : kind === 'pub' || kind === 'tavern' || kind === 'restaurant' || kind === 'cafe' || kind === 'hotel' ? mats.timber(boards) : mats.solid(boards, 0.35));
  flat(W, tall, 0.04, W / 2, tall / 2, -D + 0.02, wall);
  for (const x of [0.02, W - 0.02]) flat(0.04, tall, D, x, tall / 2, -D / 2, wall);
  f.root.add(shell);
  yield;
  (FITTINGS[kind] ?? FITTINGS.gift!)(f);
  yield;
  const { root } = f;
  root.name = `local-${name}`;
  root.position.set(room.at.x, room.floor, room.at.z);
  root.rotation.y = room.turn;
  // Los cristales de vitrinas y arcones no se aprecian desde la calle y cada uno es otra llamada de dibujo.
  const glass: THREE.Object3D[] = [];
  root.traverse((o) => { if (o instanceof THREE.Mesh && o.material === mats.glass) glass.push(o); });
  for (const o of glass) o.removeFromParent();
  bakeMetricUv(root);
  yield;
  // Se funde fuera de la escena, en sus propios ejes.
  mergeStatic(root, mats.paintwork);
  root.traverse((o) => {
    o.castShadow = false;
    o.receiveShadow = true;
  });
  return { root, spots: f.spots };
}
