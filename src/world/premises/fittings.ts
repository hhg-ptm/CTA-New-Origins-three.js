import * as THREE from 'three';
import type { PremisesKind } from '../../empire/catalog';
import type { Levels } from '../../empire/upgrades';
import { bakeMetricUv, type Materials } from '../../render/materials';
import { mergeStatic } from '../../render/merge';
import { betterments, tape, wreckage } from './betterments';
import { gearOf, GLOW, labWork, workshopWork, type Put, type Tube } from './gear';
import { deskAt, feedAt, loftAt, racksOf, traysOf, TRAY, type Rack } from './layout';

/** Lo que se ve del negocio desde dentro. Son escalones: el local solo se rehace cuando cambia uno. */
export interface PremisesLook {
  /** Sin dueño está vacío, con polvo y cuatro trastos. */
  owned: boolean;
  /** Cajas en las estanterías, de 0 a `STOCK_STEPS`, y de qué color son. */
  stock: number;
  tint: number;
  /** Sacos en el palé, de 0 a `FEED_STEPS`. */
  feed: number;
  /** Cómo va el lote, de 0 a `STAGES`; 0, máquinas vacías. */
  stage: number;
  /** Con las máquinas y las lámparas en marcha. */
  busy: boolean;
  /** Mejoras puestas, y si la policía lo ha cerrado. */
  levels?: Levels;
  sealed?: boolean;
  /** Le han reventado la puerta. */
  broken?: boolean;
}
export const STOCK_STEPS = 12;
export const FEED_STEPS = 6;
export const STAGES = 4;
export const BARE: PremisesLook = { owned: false, stock: 0, tint: 0, feed: 0, stage: 0, busy: false };

type Layer = 'gear' | 'stock' | 'feed' | 'work' | 'extras' | 'tape' | 'wreck';
/** Lo que se quita de la vista junto con un muro o con la cubierta. */
export type Side = 'left' | 'right' | 'back' | 'front' | 'roof';
interface Size { w: number; d: number; h: number; door?: number | undefined; gate?: number | undefined }

/** El interior de un local, por capas: se rehace solo la que ha cambiado. */
export class Fittings {
  readonly root = new THREE.Group();
  private readonly layers = new Map<Layer, { key: string; group: THREE.Group }>();
  /** Muros y cubierta que ahora no se dibujan, y lo que va colgado de cada uno. */
  private readonly gone: Record<Side, boolean> = { left: false, right: false, back: false, front: false, roof: false };

  constructor(private readonly mats: Materials, private readonly kind: PremisesKind, private readonly size: Size) {
    this.show(BARE);
  }

  show(look: PremisesLook): boolean {
    const { owned, stock, tint, feed, stage, busy, levels = {}, sealed = false, broken = false } = look;
    const [more, loft] = [levels.almacen ?? 0, (levels.ampliacion ?? 0) > 0];
    return [
      this.layer('gear', `${owned} ${more}`, (put, tube) => { if (owned) this.gear(put, tube, more); else this.derelict(put); }),
      this.layer('stock', owned ? `${stock} ${tint} ${more} ${loft}` : '', (put) => this.boxes(put, stock, tint, more, loft), loft),
      this.layer('feed', owned ? `${feed}` : '', (put) => this.sacks(put, feed)),
      this.layer('work', owned ? `${stage} ${busy}` : '', (put, tube, group) => this.work(put, tube, group, stage, busy)),
      this.layer('extras', owned ? JSON.stringify(levels) : '', (put, tube) => betterments(put, tube, this.mats, this.kind, this.size, levels), true),
      this.layer('tape', sealed ? 'sí' : '', (put) => tape(put, this.mats, this.size)),
      this.layer('wreck', broken ? 'sí' : '', (put) => wreckage(put, this.mats, this.size)),
    ].some(Boolean);
  }

  /** Quita o pone lo que cuelga de un muro: sin él, flotaría delante de la cámara. */
  cut(side: Side, gone: boolean): void {
    if (this.gone[side] === gone) return;
    this.gone[side] = gone;
    for (const { group } of this.layers.values()) for (const part of group.children) if (part.name === side) part.visible = !gone;
  }

  /** De qué cuelga lo que hay en un punto; `null`, si se apoya en el suelo o en un mueble. */
  private side = (x: number, y: number, z: number): Side | null => {
    const { w, d, h } = this.size;
    const loft = loftAt(this.kind, this.size);
    if (y > loft.y - 0.3 && Math.abs(x - loft.x) < loft.w / 2 + 0.1 && Math.abs(z - loft.z) < loft.d / 2 + 0.1 && Math.abs(x) > 1) return loft.x > 0 ? 'right' : 'left';
    if (Math.abs(x) > w / 2 - 0.5) return x > 0 ? 'right' : 'left';
    if (z > -0.5) return 'front';
    if (z < -d + 0.65 && (y > 1.3 || z < -d + 0.3)) return 'back';
    return y > h - 1.65 ? 'roof' : null;
  };

  private layer(name: Layer, key: string, build: (put: Put, tube: Tube, group: THREE.Group) => void, hangs = false): boolean {
    const had = this.layers.get(name);
    if (had?.key === key) return false;
    had?.group.removeFromParent();
    // Los materiales son comunes: solo se sueltan las mallas.
    had?.group.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    const group = new THREE.Group();
    this.layers.set(name, { key, group });
    if (key) {
      const parts = new Map<Side, THREE.Group>();
      const home = (x: number, y: number, z: number): THREE.Group => {
        const side = hangs ? this.side(x, y, z) : null;
        if (!side) return group;
        const part = parts.get(side) ?? new THREE.Group();
        part.name = side;
        part.visible = !this.gone[side];
        parts.set(side, part);
        return part;
      };
      const add = (geometry: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
        const mesh = new THREE.Mesh(geometry, mat);
        mesh.position.set(x, y, z);
        mesh.castShadow = mat !== GLOW.white && mat !== GLOW.grow && mat !== GLOW.amber && mat !== this.mats.pane;
        mesh.receiveShadow = true;
        home(x, y, z).add(mesh);
        return mesh;
      };
      build((mat, w, h, d, x, y, z) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z), (mat, r, long, x, y, z, lie = '') => {
        const mesh = add(new THREE.CylinderGeometry(r, r, long, r > 0.3 ? 24 : 12), mat, x, y, z);
        if (lie) mesh.rotation[lie === 'x' ? 'z' : 'x'] = Math.PI / 2;
        return mesh;
      }, group);
      for (const part of [group, ...parts.values()]) {
        bakeMetricUv(part);
        mergeStatic(part, this.mats.paintwork);
      }
      for (const part of parts.values()) group.add(part);
    }
    this.root.add(group);
    // Lo montado a media partida ya no lo coloca nadie más.
    group.updateMatrixWorld(true);
    return true;
  }

  /** Como lo deja el dueño anterior. */
  private derelict(put: Put): void {
    const { mats, size: { w, d } } = this;
    const wood = mats.timber(0x8a6a44);
    for (let i = 0; i < 3; i += 1) for (const s of [-0.45, 0, 0.45]) put(wood, 1.1, 0.03, 0.18, -w / 2 + 1.1, 0.05 + i * 0.12, -d + 1.1 + s);
    for (let i = 0; i < 3; i += 1) for (const s of [-0.45, 0.45]) put(wood, 0.1, 0.09, 1.1, -w / 2 + 1.1 + s, 0.0 + i * 0.12, -d + 1.1);
    const card = mats.solid(0x9c7a50, 0.95);
    put(card, 0.5, 0.36, 0.4, w / 2 - 0.8, 0.2, -d + 0.8);
    put(card, 0.42, 0.3, 0.36, w / 2 - 1.5, 0.17, -d + 0.7);
    put(mats.solid(0x5a5f63, 0.7), 0.3, 0.34, 0.3, w / 2 - 0.9, 0.19, -d * 0.45);
  }

  private gear(put: Put, tube: Tube, more: number): void {
    const { mats, kind, size } = this;
    this.desk(put);
    for (const r of racksOf(kind, size, more)) this.rack(put, r);
    gearOf[kind](put, tube, mats, size);
  }

  /** Mesa con el ordenador desde el que se lleva el negocio. */
  private desk(put: Put): void {
    const { mats, size } = this;
    const { x, z } = deskAt(size);
    const [dark, steel, paper] = [mats.solid(0x24282c, 0.5), mats.solid(0x8d9296, 0.4, 0.6), mats.solid(0xeae6da, 0.8)];
    put(mats.timber(0x9a7248), 1.5, 0.05, 0.75, x, 0.76, z);
    for (const s of [-1, 1]) for (const t of [-1, 1]) put(steel, 0.05, 0.74, 0.05, x + s * 0.68, 0.38, z + t * 0.3);
    put(dark, 0.42, 0.62, 0.5, x + 0.45, 0.34, z - 0.05);
    put(dark, 0.68, 0.42, 0.04, x - 0.12, 1.1, z - 0.16);
    put(GLOW.screen, 0.62, 0.36, 0.01, x - 0.12, 1.1, z - 0.135);
    for (const [k, long] of [0.42, 0.3, 0.36].entries()) put(GLOW.ink, long, 0.025, 0.006, x - 0.36 + long / 2, 1.2 - k * 0.07, z - 0.127);
    put(dark, 0.08, 0.14, 0.06, x - 0.12, 0.84, z - 0.18);
    put(dark, 0.24, 0.015, 0.16, x - 0.12, 0.79, z - 0.18);
    put(dark, 0.44, 0.02, 0.14, x - 0.14, 0.795, z + 0.12);
    put(paper, 0.21, 0.02, 0.3, x + 0.45, 0.795, z + 0.08);
    // Corcho con papeles.
    put(mats.timber(0xa8875a), 1.1, 0.7, 0.03, x, 1.85, z - 0.36);
    for (const [u, v, tint] of [[-0.35, 0.12, 0xf0ead8], [-0.05, -0.1, 0xe8d27a], [0.3, 0.1, 0xd8e2e8], [0.32, -0.18, 0xf0ead8]] as const) put(mats.solid(tint, 0.85), 0.2, 0.24, 0.006, x + u, 1.85 + v, z - 0.34);
  }

  private rack(put: Put, { x, z, w, d, shelves, gap }: Rack): void {
    const { mats } = this;
    const big = gap > 1;
    const post = mats.solid(big ? 0x2f5a8a : 0x7d8488, 0.45, 0.5);
    const board = big ? mats.solid(0xc8641e, 0.5, 0.3) : mats.solid(0xa4aaac, 0.45, 0.5);
    const posts = Math.max(1, Math.round(d / 2.6));
    for (const s of [-1, 1]) for (let k = 0; k <= posts; k += 1) put(post, 0.06, shelves * gap, 0.06, x + s * (w / 2 - 0.03), (shelves * gap) / 2, z - d / 2 + 0.03 + (k * (d - 0.06)) / posts);
    for (let k = 0; k < shelves; k += 1) {
      const y = shelfY(gap, k);
      if (!big) put(board, w, 0.03, d, x, y, z);
      else {
        for (const s of [-1, 1]) put(board, 0.06, 0.11, d, x + s * (w / 2 - 0.04), y - 0.05, z);
        put(mats.timber(0x9a7a50), w - 0.1, 0.03, d - 0.1, x, y + 0.02, z);
      }
    }
  }

  /** Las cajas llenan primero la estantería que queda más a mano del ordenador y, al final, el altillo. */
  private boxes(put: Put, stock: number, tint: number, more: number, loft: boolean): void {
    const { mats, kind, size } = this;
    const racks = racksOf(kind, size, more);
    const slots = racks.flatMap((r) => {
      const big = r.gap > 1;
      const [step, rows] = [big ? 0.82 : 0.44, big ? 2 : 1];
      const n = Math.floor((r.d - 0.16) / step);
      return Array.from({ length: r.shelves }, (_, k) => Array.from({ length: n * rows }, (_, i) => ({ r, big, step, i, x: r.x + (rows === 1 ? 0 : (i % 2 ? 0.28 : -0.28)), y: shelfY(r.gap, k) + (big ? 0.04 : 0.02), z: r.z - ((n - 1) * step) / 2 + Math.floor(i / rows) * step }))).flat();
    });
    if (loft) {
      const l = loftAt(kind, size);
      const [step, across] = [0.62, Math.floor((l.w - 0.3) / 0.56)];
      const along = Math.floor((l.d - 0.2) / step);
      // Arrimadas al muro, en dos alturas.
      const wall = l.x > 0 ? 1 : -1;
      for (let up = 0; up < 2; up += 1) for (let u = 0; u < across - up; u += 1) for (let i = 0; i < along; i += 1) slots.push({ r: racks[0]!, big: false, step, i, x: l.x + wall * (l.w / 2 - 0.34 - u * 0.56), y: l.y + 0.03 + up * 0.38, z: l.z - ((along - 1) * step) / 2 + i * step });
    }
    const count = stock === 0 ? 0 : Math.max(1, Math.round((slots.length * stock) / STOCK_STEPS));
    const [card, band, dark] = [mats.solid(0xa98352, 0.95), mats.solid(tint, 0.55), mats.solid(0x8a6a42, 0.95)];
    slots.slice(0, count).forEach(({ big, step, i, x, y, z }) => {
      const tall = (big ? 0.66 : 0.3) + ((i * 7) % 3) * 0.035;
      const wide = big ? 0.5 : 0.42;
      put(i % 3 ? card : dark, wide, tall, step - 0.06, x, y + tall / 2, z);
      put(band, wide + 0.01, tall * 0.28, step - 0.05, x, y + tall * 0.5, z);
    });
  }

  private sacks(put: Put, feed: number): void {
    const { mats, kind, size } = this;
    const at = feedAt(kind, size);
    if (!at) return;
    const wood = mats.timber(0x9a7a50);
    for (const s of [-0.45, -0.15, 0.15, 0.45]) put(wood, 1.1, 0.025, 0.2, at.x, 0.14, at.z + s);
    for (const s of [-0.45, 0, 0.45]) put(wood, 0.1, 0.1, 1.1, at.x + s, 0.08, at.z);
    const [a, b] = ({ cultivo: [0x4a5a3a, 0xd8d2b8], procesado: [0xb9b2a0, 0x5a7a8a], laboratorio: [0xe8e8e4, 0xe0862a], trastero: [0, 0], centro: [0, 0] } as const)[kind];
    for (let i = 0; i < feed; i += 1) {
      const [u, v] = [i % 2 ? 0.27 : -0.27, 0.16 + Math.floor(i / 2) * 0.24];
      put(mats.solid(a, 0.9), 0.5, 0.22, 0.86, at.x + u, v + 0.11, at.z);
      put(mats.solid(b, 0.8), 0.3, 0.225, 0.4, at.x + u, v + 0.112, at.z);
    }
  }

  /** Lo que se está haciendo ahora mismo. */
  private work(put: Put, tube: Tube, group: THREE.Group, stage: number, busy: boolean): void {
    const { mats, kind, size } = this;
    if (kind === 'cultivo') {
      for (const { x, z } of traysOf(size)) for (const s of [-0.45, 0.45]) put(busy ? GLOW.grow : mats.solid(0xd0d0d4, 0.5), 0.08, 0.03, TRAY.d - 0.5, x + s, 2.16, z);
      if (stage > 0) group.add(crop(traysOf(size), stage / STAGES, mats.solid(stage === STAGES ? 0x6f8f3f : 0x4f8a3c, 0.75)));
    } else if (kind === 'procesado') workshopWork(put, mats, size, stage, busy);
    else if (kind === 'laboratorio') labWork(put, tube, mats, size, stage, busy);
  }
}

const shelfY = (gap: number, k: number): number => (k === 0 ? 0.14 : 0.14 + k * gap);

/** Las matas de todas las bancadas en una sola malla: tallo y hojas que crecen con el lote. */
function crop(trays: readonly { x: number; z: number }[], grown: number, leaf: THREE.Material): THREE.Mesh {
  const at: number[] = [];
  const turned: number[] = [];
  const tri = (a: readonly number[], b: readonly number[], c: readonly number[]): void => {
    const [ux, uy, uz, vx, vy, vz] = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!, c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!];
    const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const len = Math.hypot(nx, ny, nz) || 1;
    // Por las dos caras.
    for (const [p, q, r, s] of [[a, b, c, 1], [a, c, b, -1]] as const) for (const v of [p, q, r]) {
      at.push(v[0]!, v[1]!, v[2]!);
      turned.push((nx / len) * s, (ny / len) * s, (nz / len) * s);
    }
  };
  trays.forEach(({ x, z }, t) => {
    for (let i = 0; i < 6; i += 1) {
      const [px, pz] = [x + (i % 2 ? 0.45 : -0.45), z + (Math.floor(i / 2) - 1) * 0.68];
      const size = grown * (0.88 + ((t * 5 + i * 3) % 5) * 0.06);
      const tall = 0.18 + size * 0.82;
      const base = 0.88;
      tri([px - 0.02, base, pz], [px + 0.02, base, pz], [px, base + tall, pz]);
      tri([px, base, pz - 0.02], [px, base, pz + 0.02], [px, base + tall, pz]);
      const tiers = 2 + Math.round(size * 4);
      for (let k = 0; k < tiers; k += 1) {
        const up = base + tall * (0.2 + (0.8 * k) / tiers);
        const reach = (0.12 + size * 0.24) * (1 - (k / tiers) * 0.55);
        for (let n = 0; n < 5; n += 1) {
          const a = n * 1.257 + k * 0.7 + i;
          const [c, s] = [Math.cos(a), Math.sin(a)];
          const mid = reach * 0.5;
          const wide = reach * 0.2;
          const tip = [px + c * reach, up - reach * 0.12, pz + s * reach];
          const [l, r] = [[px + c * mid - s * wide, up + reach * 0.16, pz + s * mid + c * wide], [px + c * mid + s * wide, up + reach * 0.16, pz + s * mid - c * wide]];
          tri([px, up, pz], l, tip);
          tri([px, up, pz], tip, r);
        }
      }
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(turned, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((at.length / 3) * 2), 2));
  const mesh = new THREE.Mesh(geometry, leaf);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

