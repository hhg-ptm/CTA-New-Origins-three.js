import * as THREE from 'three';
import { pointInPolygon, segmentPolygon, type Vec2 } from '../core/geom';
import { askedFrom } from '../core/level';
import { mergeStatic } from '../render/merge';
import { bakeMetricUv, type Materials } from '../render/materials';
import type { Ground } from './slope';
import type { Solid } from './structures';
import type { DeckDef, DeckSlab } from './zone';

/** Lo más que se sube de un paso al tablero: quien está más abajo va por la calle. */
const REACH_M = 1.5;
/** Canto del tablero, de coches y de andar. */
const THICK = { road: 0.95, foot: 0.3, rail: 1.1 } as const;
const RAIL_M = 1.05;

/** Cota del tablero en un punto. */
export function slabY({ a, b }: DeckSlab, x: number, z: number): number {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
  return a.y + (b.y - a.y) * t;
}

/** ¿Le corresponde el tablero a quien pregunta? Si no dice desde dónde, el de coches manda y la pasarela no. */
const above = (y: number, kind: DeckDef['kind']): boolean => {
  const eye = askedFrom();
  return eye === null ? kind === 'road' : eye > y - REACH_M;
};

/** Los tableros seguidos y con su recuadro: se pregunta por ellos miles de veces en cada fotograma. */
interface Framed { s: DeckSlab; kind: DeckDef['kind']; x0: number; x1: number; z0: number; z1: number }
const framed = new WeakMap<readonly DeckDef[], Framed[]>();
/** Por cuadros de este lado: en cada punto de la ciudad solo se miran los tableros que pasan cerca. */
const CELL_M = 32;
const cellAt = (x: number, z: number): number => Math.floor(x / CELL_M) * 65536 + Math.floor(z / CELL_M);
const shelves = new WeakMap<readonly DeckDef[], Map<number, Framed[]>>();
const NONE: readonly Framed[] = [];
function slabsOf(decks: readonly DeckDef[]): readonly Framed[] {
  let list = framed.get(decks);
  if (!list) {
    list = decks.flatMap((d) => d.slabs.map((s) => {
      const [xs, zs] = [s.poly.map((p) => p.x), s.poly.map((p) => p.z)];
      // Con una pizca de margen por el redondeo, y sin pasar de 90 m de su arranque.
      return { s, kind: d.kind, x0: Math.max(Math.min(...xs) - 0.01, s.a.x - 90), x1: Math.min(Math.max(...xs) + 0.01, s.a.x + 90), z0: Math.max(Math.min(...zs) - 0.01, s.a.z - 90), z1: Math.min(Math.max(...zs) + 0.01, s.a.z + 90) };
    }));
    framed.set(decks, list);
  }
  return list;
}

/** Los que pueden pasar por un punto, en el mismo orden. */
function slabsNear(decks: readonly DeckDef[], x: number, z: number): readonly Framed[] {
  let cells = shelves.get(decks);
  if (!cells) {
    cells = new Map();
    for (const slab of slabsOf(decks)) {
      for (let i = Math.floor(slab.x0 / CELL_M); i <= Math.floor(slab.x1 / CELL_M); i += 1) for (let j = Math.floor(slab.z0 / CELL_M); j <= Math.floor(slab.z1 / CELL_M); j += 1) {
        const key = i * 65536 + j;
        const list = cells.get(key);
        if (list) list.push(slab);
        else cells.set(key, [slab]);
      }
    }
    shelves.set(decks, cells);
  }
  return cells.get(cellAt(x, z)) ?? NONE;
}

/** Cota del puente en el que se está en ese punto, o `null` si se pisa la calle. */
export function deckAt(decks: readonly DeckDef[], x: number, z: number): number | null {
  let best: number | null = null;
  for (const { s, kind, x0, x1, z0, z1 } of slabsNear(decks, x, z)) {
    if (x < x0 || x > x1 || z < z0 || z > z1 || !pointInPolygon(x, z, s.poly)) continue;
    const y = slabY(s, x, z);
    if (above(y, kind) && (best === null || y > best)) best = y;
  }
  return best;
}

/** ¿Toca el tablero casi el suelo en ese punto? Lo que crece o se levanta debajo asomaría por la calzada. */
export function buried(decks: readonly DeckDef[], ground: Ground, x: number, z: number): boolean {
  return slabsNear(decks, x, z).some(({ s, x0, x1, z0, z1 }) => x > x0 && x < x1 && z > z0 && z < z1 && pointInPolygon(x, z, s.poly) && ground(x, z) > slabY(s, x, z) - 1.4);
}

/** Cota de la plataforma del tren: el terreno, o el tablero donde la vía pasa por un puente. */
export function trackBed(decks: readonly DeckDef[], ground: Ground): Ground {
  const slabs = decks.filter((d) => d.kind === 'rail').flatMap((d) => d.slabs);
  return (x, z) => {
    const s = slabs.find((o) => pointInPolygon(x, z, o.poly));
    return s ? slabY(s, x, z) : ground(x, z);
  };
}

/** Lo que se pisa en un puente de coches: calzada o acera. */
export function deckSurface(decks: readonly DeckDef[], x: number, z: number): 'asphalt' | 'paving' {
  return decks.some((d) => d.slabs.some((s) => {
    if (!pointInPolygon(x, z, s.poly)) return false;
    const [dx, dz] = [s.b.x - s.a.x, s.b.z - s.a.z];
    const off = ((x - s.a.x) * -dz + (z - s.a.z) * dx) / Math.hypot(dx, dz);
    return d.lanes?.some(([t, w]) => Math.abs(off - t) < w / 2) ?? false;
  })) ? 'asphalt' : 'paving';
}

/** Un obstáculo del puente: las barandillas estorban a quien va por arriba; los estribos, a quien va por abajo. */
export const deckBlocks = ({ deck }: Solid): boolean => !deck || (deck.over === above(deck.y, deck.kind));

/** Puente o pasarela. Si tapa al jugador, que pasa por debajo, se quita el tablero y quedan los apoyos. */
export class Deck {
  readonly root = new THREE.Group();
  readonly solids: Solid[] = [];
  private readonly upper = new THREE.Group();

  constructor(mats: Materials, private readonly def: DeckDef, readonly id: number, ground: Ground) {
    this.root.name = `deck-${def.name}`;
    const { kind } = def;
    const thick = THICK[kind];
    const concrete = mats.surface('concrete');
    const steel = mats.solid(kind !== 'foot' ? 0x8d9296 : 0xaeb6bb, 0.5, 0.4);
    const pavement = mats.solid(0xb7aea2, 0.92);
    /** Las pilas de un viaducto son de hormigón y gruesas; las de una pasarela, un tubo. */
    const radius = kind === 'road' ? 0.6 : 0.2;
    const piers = new THREE.Group();
    const add = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, mat: THREE.Material): void => {
      const mesh = new THREE.Mesh(geometry, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
    };
    /** Listón entre dos puntos con altura. */
    const bar = (parent: THREE.Object3D, mat: THREE.Material, p: THREE.Vector3, q: THREE.Vector3, wide: number, high: number): void => {
      const g = new THREE.BoxGeometry(wide, high, p.distanceTo(q));
      g.applyMatrix4(new THREE.Matrix4().lookAt(q, p, new THREE.Vector3(0, 1, 0)).setPosition(p.clone().add(q).multiplyScalar(0.5)));
      add(parent, g, mat);
    };
    for (const s of def.slabs) {
      add(this.upper, plate(s, thick), concrete);
      const len = Math.hypot(s.b.x - s.a.x, s.b.z - s.a.z);
      const [ux, uz] = [(s.b.x - s.a.x) / len, (s.b.z - s.a.z) / len];
      if (kind === 'road') {
        const strip = (t0: number, t1: number, lift: number, mat: THREE.Material, from = -40, to = len + 40): void => {
          const poly = clipTo([[from, t0], [to, t0], [to, t1], [from, t1]].map(([u, t]) => ({ x: s.a.x + ux * u! - uz * t!, z: s.a.z + uz * u! + ux * t! })), s.poly);
          if (poly.length > 2) add(this.upper, sheet(poly, (x, z) => slabY(s, x, z) + lift), mat);
        };
        const lanes = def.lanes ?? [];
        const [lo, hi] = [Math.min(...lanes.map(([t, w]) => t - w / 2)), Math.max(...lanes.map(([t, w]) => t + w / 2))];
        strip(-40, lo, 0.02, pavement);
        strip(hi, 40, 0.02, pavement);
        for (const [t, w] of lanes) {
          strip(t - w / 2, t + w / 2, 0.012, mats.solid(0x55565a, 0.95));
          for (let u = 2; u < len - 2; u += 5) strip(t - 0.06, t + 0.06, 0.025, mats.solid(0xe9e6de, 0.75), u, u + 2);
        }
        // Mediana entre las dos calzadas.
        lanes.slice(1).forEach(([t, w], i) => {
          const [m0, m1] = [lanes[i]![0] + lanes[i]![1] / 2, t - w / 2];
          if (m1 - m0 > 0.2) strip(m0, m1, 0.14, mats.surface('granite'));
        });
        // Una fila de pilas a cada lado de la calle de abajo no cabe: vigas y dos estribos.
        for (const t of [-0.32, 0, 0.32]) {
          const wide = Math.max(...s.poly.map((p) => Math.abs((p.x - s.a.x) * -uz + (p.z - s.a.z) * ux)));
          const [p, q] = [0.16, 0.84].map((k) => new THREE.Vector3(s.a.x + ux * len * k - uz * wide * t * 2, 0, s.a.z + uz * len * k + ux * wide * t * 2)) as [THREE.Vector3, THREE.Vector3];
          p.y = slabY(s, p.x, p.z) - thick - 0.2;
          q.y = slabY(s, q.x, q.z) - thick - 0.2;
          bar(this.upper, concrete, p, q, 0.7, 0.5);
        }
      }
      for (const at of def.piers ?? []) {
        if (!pointInPolygon(at.x, at.z, s.poly)) continue;
        const [y, foot] = [slabY(s, at.x, at.z) - thick, ground(at.x, at.z)];
        const g = new THREE.CylinderGeometry(radius, radius * 1.2, y - foot + 0.4, 12);
        g.translate(at.x, (y + foot - 0.4) / 2, at.z);
        add(piers, g, kind === 'road' ? concrete : steel);
        this.solids.push({ poly: segmentPolygon({ x: at.x - radius, z: at.z }, { x: at.x + radius, z: at.z }, radius * 2), top: y, deck: { over: false, y: y + thick, kind } });
      }
    }
    const heightAt = (p: Vec2): number => {
      const ys = def.slabs.map((s) => ({ y: slabY(s, p.x, p.z), d: gapTo(p, s.poly) }));
      return ys.reduce((a, b) => (b.d < a.d - 0.02 ? b : a)).y;
    };
    for (const [a, b] of def.rails) {
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const n = Math.max(1, Math.round(len / 1.8));
      const at = (k: number, h: number): THREE.Vector3 => {
        const p = { x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n };
        return new THREE.Vector3(p.x, heightAt(p) + h, p.z);
      };
      for (let k = 0; k <= n; k += 1) bar(this.upper, steel, at(k, 0), at(k, RAIL_M).add(new THREE.Vector3(0.001, 0, 0.001)), 0.06, 0.06);
      for (let k = 0; k < n; k += 1) {
        for (const h of [0.2, 0.62, RAIL_M]) bar(this.upper, steel, at(k, h), at(k + 1, h), h === RAIL_M ? 0.09 : 0.03, h === RAIL_M ? 0.07 : 0.03);
        const [p, q] = [at(k, 0), at(k + 1, 0)];
        this.solids.push({ poly: segmentPolygon({ x: p.x, z: p.z }, { x: q.x, z: q.z }, 0.16), top: Math.max(p.y, q.y) + RAIL_M, deck: { over: true, y: (p.y + q.y) / 2, kind } });
      }
    }
    for (const [x, z, w, d] of def.low) {
      const y = heightAt({ x: x + w / 2, z: z + d / 2 });
      this.solids.push({ poly: [{ x, z }, { x: x + w, z }, { x: x + w, z: z + d }, { x, z: z + d }], top: y, deck: { over: false, y, kind } });
    }
    for (const g of [this.upper, piers]) {
      bakeMetricUv(g);
      mergeStatic(g, mats.paintwork);
      this.root.add(g);
    }
  }

  hides(from: THREE.Vector3, camera: THREE.Vector3): boolean {
    for (const s of this.def.slabs) {
      const y = slabY(s, from.x, from.z);
      if (from.y > y - 0.2 || camera.y < y) continue;
      // Dónde cruza la mirada la altura del tablero.
      const t = (y - from.y) / (camera.y - from.y);
      if (pointInPolygon(from.x + (camera.x - from.x) * t, from.z + (camera.z - from.z) * t, s.poly)) return true;
    }
    return false;
  }

  setHidden(hidden: boolean): void {
    this.upper.visible = !hidden;
  }
}

/** Metros de un punto a un recinto; cero dentro. */
function gapTo(p: Vec2, poly: readonly Vec2[]): number {
  if (pointInPolygon(p.x, p.z, poly)) return 0;
  return Math.min(...poly.map((a, i) => {
    const b = poly[(i + 1) % poly.length]!;
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t);
  }));
}

/** Parte de un recinto que cae dentro de otro convexo. */
function clipTo(poly: readonly Vec2[], frame: readonly Vec2[]): Vec2[] {
  const turn = Math.sign(frame.reduce((s, p, i) => { const q = frame[(i + 1) % frame.length]!; return s + p.x * q.z - q.x * p.z; }, 0));
  let out = [...poly];
  frame.forEach((a, i) => {
    const b = frame[(i + 1) % frame.length]!;
    const side = (p: Vec2): number => ((b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x)) * turn;
    out = out.flatMap((p, k) => {
      const q = out[(k + 1) % out.length]!;
      const [m, n] = [side(p), side(q)];
      const cut = m / (m - n);
      return [...(m >= 0 ? [p] : []), ...(m >= 0 !== n >= 0 ? [{ x: p.x + (q.x - p.x) * cut, z: p.z + (q.z - p.z) * cut }] : [])];
    });
  });
  return out;
}

/** Lámina horizontal que sigue una altura; el recinto es convexo. */
function sheet(poly: readonly Vec2[], y: (x: number, z: number) => number): THREE.BufferGeometry {
  const g = new THREE.ShapeGeometry(new THREE.Shape(poly.map((p) => new THREE.Vector2(p.x, -p.z)))).rotateX(-Math.PI / 2);
  const at = g.getAttribute('position');
  for (let i = 0; i < at.count; i += 1) at.setY(i, y(at.getX(i), at.getZ(i)));
  g.computeVertexNormals();
  return g;
}

/** El tablero, con su canto. */
function plate(s: DeckSlab, thick: number): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(s.poly.map((p) => new THREE.Vector2(p.x, -p.z))), { depth: thick, bevelEnabled: false }).rotateX(-Math.PI / 2);
  const at = g.getAttribute('position');
  for (let i = 0; i < at.count; i += 1) at.setY(i, at.getY(i) - thick + slabY(s, at.getX(i), at.getZ(i)));
  g.computeVertexNormals();
  return g;
}
