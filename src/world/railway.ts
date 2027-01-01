import * as THREE from 'three';
import { segmentHitsPrism, segmentPolygon, type Vec2 } from '../core/geom';
import { mergeStatic } from '../render/merge';
import { reliefLetters } from '../render/lettering';
import { bakeMetricUv, type Materials } from '../render/materials';
import { Quads } from './quads';
import type { Ground } from './slope';
import type { Solid } from './structures';
import type { CanopyDef, RailwayDef } from './zone';

/** Mitad del ancho ibérico y paso de las traviesas. */
const GAUGE = 0.86;
const SLEEPER_M = 0.75;
/** Un poste de catenaria cada tantos metros. */
const POLE_M = 45;

const BALLAST = 0x8b8073;
const RUST = 0x6d5546;
const WOOD = 0x5a4d42;

/** Caja exenta entre dos distancias al eje, a cualquier lado de él. */
const block = (quads: Quads, mat: THREE.Material, x0: number, x1: number, y0: number, y1: number, z1: number, z0: number): void => quads.box(mat, x0, x1, y0, y1, z0 < 0 ? z1 : z1 - z0, z0);

/** Dice si un punto está entre los raíles o pegado a ellos: por ahí no se pasea. */
export function onTracks({ tracks }: RailwayDef): (x: number, z: number) => boolean {
  const cells = new Set<number>();
  const key = (x: number, z: number): number => Math.floor(x) * 8192 + Math.floor(z);
  for (const { line } of tracks) for (let i = 2; i < line.length; i += 2) {
    const [ax, az, bx, bz] = [line[i - 2]!, line[i - 1]!, line[i]!, line[i + 1]!];
    const len = Math.hypot(bx - ax, bz - az);
    for (let s = 0; s <= len; s += 0.7) for (const t of [-1.6, -0.8, 0, 0.8, 1.6]) cells.add(key(ax + ((bx - ax) * s - (bz - az) * t) / len, az + ((bz - az) * s + (bx - ax) * t) / len));
  }
  return (x, z) => cells.has(key(x, z));
}

/** Parte de las vías que cae en un trozo de ciudad. */
export function addRailway(parent: THREE.Object3D, mats: Materials, railway: RailwayDef, mine: (p: Vec2) => boolean, ground: Ground): Solid[] {
  const quads = new Quads();
  const solids: Solid[] = [];
  const steel = mats.solid(0xb4b2ac, 0.35, 0.7);
  const [bed, wood, rust] = [mats.solid(BALLAST, 1), mats.solid(WOOD, 0.95), mats.solid(RUST, 0.7, 0.3)];
  const pole = mats.solid(0x8f9698, 0.55, 0.4);
  railway.tracks.forEach(({ line, wired }, n) => {
    let run = 0;
    for (let i = 2; i < line.length; i += 2) {
      const [a, b] = [{ x: line[i - 2]!, z: line[i - 1]! }, { x: line[i]!, z: line[i + 1]! }];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const [ux, uz] = [(b.x - a.x) / len, (b.z - a.z) / len];
      const parts = Math.max(1, Math.round(len / 9));
      const step = len / parts;
      for (let k = 0; k < parts; k += 1) {
        const o = { x: a.x + ux * step * k, z: a.z + uz * step * k };
        const c = { x: o.x + (ux * step) / 2, z: o.z + (uz * step) / 2 };
        run += step;
        if (!mine(c)) continue;
        const y = ground(c.x, c.z);
        quads.frame(o, { x: ux, z: uz }, { x: -uz, z: ux });
        block(quads, bed, 0, step, y - 0.2, y + 0.06, 1.7, -1.7);
        for (let s = SLEEPER_M / 2; s < step; s += SLEEPER_M) block(quads, wood, s - 0.12, s + 0.12, y + 0.06, y + 0.11, 1.25, -1.25);
        for (const side of [-GAUGE, GAUGE]) {
          block(quads, rust, 0, step, y + 0.1, y + 0.21, side + 0.05, side - 0.05);
          block(quads, steel, 0, step, y + 0.21, y + 0.235, side + 0.035, side - 0.035);
        }
        if (!wired) continue;
        block(quads, mats.solid(0x33363a, 0.6), 0, step, y + 5.6, y + 5.63, 0.015, -0.015);
        if (Math.floor(run / POLE_M) === Math.floor((run - step) / POLE_M) || n % 2) continue;
        block(quads, pole, -0.13, 0.13, y, y + 7.1, 2.75, 2.5);
        block(quads, pole, -0.05, 0.05, y + 6.2, y + 6.3, 2.6, -0.4);
        solids.push({ poly: segmentPolygon({ x: o.x - ux * 0.13 - uz * 2.62, z: o.z - uz * 0.13 + ux * 2.62 }, { x: o.x + ux * 0.13 - uz * 2.62, z: o.z + uz * 0.13 + ux * 2.62 }, 0.26), top: y + 7 });
      }
    }
  });
  // Borde de cada andén: bordillo claro y franja amarilla.
  const [kerb, yellow] = [mats.solid(0xd9d4c8, 0.85), mats.solid(0xd8b23a, 0.8)];
  for (const edge of railway.platforms) edge.forEach((_, i) => {
    const area = edge.reduce((s, p, k) => { const q = edge[(k + 1) % edge.length]!; return s + p.x * q.z - q.x * p.z; }, 0);
    const poly = area > 0 ? edge : [...edge].reverse();
    const [a, b] = [poly[i]!, poly[(i + 1) % poly.length]!];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 0.5) return;
    const parts = Math.max(1, Math.round(len / 8));
    const [ux, uz] = [(b.x - a.x) / len, (b.z - a.z) / len];
    for (let k = 0; k < parts; k += 1) {
      const o = { x: a.x + (ux * len * k) / parts, z: a.z + (uz * len * k) / parts };
      const c = { x: o.x + (ux * len) / parts / 2, z: o.z + (uz * len) / parts / 2 };
      if (!mine(c)) continue;
      const y = ground(c.x, c.z);
      quads.frame(o, { x: ux, z: uz }, { x: -uz, z: ux });
      block(quads, kerb, 0, len / parts, y - 0.1, y + 0.14, 0.3, 0);
      block(quads, yellow, 0, len / parts, y, y + 0.02, 0.95, 0.8);
    }
  });
  quads.build(parent);
  return solids;
}

/** Marquesina: si tapa a alguien se quita la cubierta y quedan los postes. */
export class Canopy {
  readonly root = new THREE.Group();
  readonly solids: Solid[] = [];
  private readonly upper = new THREE.Group();
  /** Letras de la cenefa. */
  private readonly names = new THREE.Group();
  private readonly top: number;

  constructor(mats: Materials, private readonly def: CanopyDef, readonly id: number, ground: Ground) {
    this.root.name = `canopy-${id}`;
    const { high, kind } = def;
    const span = (i: number): number => Math.hypot(def.poly[i + 1]!.x - def.poly[i]!.x, def.poly[i + 1]!.z - def.poly[i]!.z);
    // Los postes van a lo largo: el primer lado ha de ser de los cortos.
    const poly = def.poly.length === 4 && kind !== 'galeria' && span(0) > span(1) ? [...def.poly.slice(1), def.poly[0]!] : def.poly;
    if (kind === 'aparcamiento') {
      this.top = this.carport(mats, poly, ground);
      return;
    }
    const y = Math.max(...poly.map((p) => ground(p.x, p.z)));
    this.top = y + high + 0.5;
    const station = kind !== 'gasolinera';
    const branded = def.name !== undefined;
    const covered = kind === 'galeria';
    const shade = covered;
    const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(poly.map((p) => new THREE.Vector2(p.x, -p.z))), { depth: station ? 0.28 : 0.75, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y + high, 0), mats.solid(covered ? 0x7d4038 : branded ? 0x1b2338 : station && !shade ? 0x46525f : 0xe8e4da, covered ? 0.9 : 0.7, covered ? 0 : 0.1));
    roof.castShadow = true;
    roof.receiveShadow = true;
    this.upper.add(roof);
    // Eje largo: de mitad a mitad de los lados cortos.
    const [a, b, c, d] = poly as [Vec2, Vec2, Vec2, Vec2];
    const mid = (p: Vec2, q: Vec2): Vec2 => ({ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 });
    const [m, n] = [mid(a, b), mid(c, d)];
    const len = Math.hypot(n.x - m.x, n.z - m.z);
    const [ux, uz] = [(n.x - m.x) / len, (n.z - m.z) / len];
    const quads = new Quads();
    const low = new Quads();
    quads.frame(m, { x: ux, z: uz }, { x: -uz, z: ux });
    low.frame(m, { x: ux, z: uz }, { x: -uz, z: ux });
    const wide = Math.hypot(b.x - a.x, b.z - a.z);
    const steel = mats.solid(station ? 0x5d6a72 : 0xcfd2d2, 0.5, 0.4);
    const count = covered ? 0 : station ? Math.max(2, Math.round(len / 7)) : 2;
    const foot = (s: number, r: number, t = 0): void => {
      const at = (k: number): Vec2 => ({ x: m.x + ux * k - uz * t, z: m.z + uz * k + ux * t });
      this.solids.push({ poly: segmentPolygon(at(s - r), at(s + r), r * 2), top: this.top });
    };
    if (covered) {
      // Galería: pies derechos encalados a los dos lados, y el paso libre por el medio.
      const n = Math.max(1, Math.round(len / 4.2));
      for (let k = 0; k <= n; k += 1) for (const t of [-1, 1]) {
        const s = 0.25 + ((len - 0.5) * k) / n;
        const off = t * (wide / 2 - 0.22);
        block(low, mats.solid(0xece8de, 0.9), s - 0.11, s + 0.11, y - 0.6, y + high, off + 0.11, off - 0.11);
        foot(s, 0.11, off);
      }
    }
    for (let k = 0; k < count; k += 1) {
      const s = (len * (k + 0.5)) / count;
      const r = station ? 0.14 : 0.22;
      block(low, steel, s - r, s + r, y - 0.3, y + high, r, -r);
      foot(s, r);
      if (station) block(quads, steel, s - 0.09, s + 0.09, y + high - 0.28, y + high, wide / 2 - 0.3, -wide / 2 + 0.3);
    }
    if (station) {
      // Bancos entre poste y poste, y luz colgada.
      for (let k = 1; k < count && !shade; k += 2) block(low, mats.solid(0x7b5a3c, 0.8), (len * k) / count - 0.9, (len * k) / count + 0.9, y + 0.38, y + 0.46, 0.25, -0.25);
    } else {
      // Franja de color al borde y surtidores entre los postes.
      const band = mats.solid(branded ? 0xe07a1e : 0x2f7d6b, 0.6);
      // La de cenefa oscura solo lleva el color en una esquina, junto al nombre.
      if (branded) this.brand(mats, quads, low, { m, ux, uz, len, wide, y, high }, ground);
      else for (const side of [-1, 1]) block(quads, band, 0.05, len - 0.05, y + high + 0.18, y + high + 0.56, side > 0 ? wide / 2 + 0.03 : -wide / 2 + 0.01, side > 0 ? wide / 2 - 0.01 : -wide / 2 - 0.03);
      for (const s of [len * 0.25 + 3, len * 0.75 - 3]) {
        block(low, mats.solid(0xb9b6ae, 0.9), s - 1.3, s + 1.3, y - 0.1, y + 0.16, 0.6, -0.6);
        for (const t of [-0.65, 0.65]) {
          block(low, mats.solid(0xf0ede6, 0.5), s + t - 0.38, s + t + 0.38, y + 0.16, y + 1.75, 0.26, -0.26);
          block(low, band, s + t - 0.38, s + t + 0.38, y + 1.75, y + 2.0, 0.26, -0.26);
          for (const side of [0.265, -0.275]) block(low, mats.solid(0x1d2326, 0.3), s + t - 0.26, s + t + 0.26, y + 1.15, y + 1.55, side + 0.01, side);
        }
        foot(s, 1.2);
      }
    }
    quads.build(this.upper);
    const base = new THREE.Group();
    low.build(base);
    for (const g of [this.upper, base]) {
      bakeMetricUv(g);
      mergeStatic(g, mats.paintwork);
      this.root.add(g);
    }
    // Después de fundir: las letras traen su propia lámina.
    if (this.names.children.length > 0) this.upper.add(this.names);
  }

  /** El nombre en la cenefa, las placas solares de la cubierta y el poste de precios. */
  private brand(mats: Materials, upper: Quads, low: Quads, at: { m: Vec2; ux: number; uz: number; len: number; wide: number; y: number; high: number }, ground: Ground): void {
    const { m, ux, uz, len, wide, y, high } = at;
    const [orange, navy, panel] = [mats.solid(0xe07a1e, 0.6), mats.solid(0x1b2338, 0.6), mats.solid(0x141c2e, 0.25, 0.4)];
    const letters = (text: string, x: number, h: number, z: number, turn: number, w: number, tall: number, parent: THREE.Object3D): void => {
      const sign = reliefLetters({ text, ink: '#ffffff' }, w, tall);
      if (!sign) return;
      sign.position.set(x, h, z);
      sign.rotation.y = turn;
      parent.add(sign);
    };
    for (const side of [-1, 1]) {
      const out = side * (wide / 2);
      block(upper, orange, 0.05, len * 0.22, y + high + 0.04, y + high + 0.71, Math.max(out, out + side * 0.03), Math.min(out, out + side * 0.03));
      const [s, t] = [len * 0.6, out + side * 0.05];
      letters(this.def.name!, m.x + ux * s - uz * t, y + high + 0.38, m.z + uz * s + ux * t, Math.atan2(-uz * side, ux * side), 7.6, 0.06, this.names);
    }
    for (let s = 1.2; s < len - 2; s += 1.9) for (const t of [-wide / 4, wide / 4]) block(upper, panel, s, s + 1.7, y + high + 0.78, y + high + 0.84, t + wide / 5, t - wide / 5);
    const { totem } = this.def;
    if (!totem) return;
    const foot = ground(totem.x, totem.z);
    const along = (totem.x - m.x) * ux + (totem.z - m.z) * uz;
    const off = (totem.x - m.x) * -uz + (totem.z - m.z) * ux;
    block(low, navy, along - 0.22, along + 0.22, foot - 0.4, foot + 6.6, off + 0.95, off - 0.95);
    block(low, orange, along - 0.24, along + 0.24, foot + 5.1, foot + 6.62, off + 0.97, off - 0.97);
    for (const side of [-1, 1]) for (const [i, price] of ['1,489', '1,429', '0,959'].entries()) {
      const [s, t] = [along + side * 0.26, off];
      letters(price, m.x + ux * s - uz * t, foot + 4.3 - i * 0.85, m.z + uz * s + ux * t, Math.atan2(ux * side, uz * side), 5.8, 0.04, this.root);
    }
    this.solids.push({ poly: segmentPolygon({ x: totem.x + uz * 0.95, z: totem.z - ux * 0.95 }, { x: totem.x - uz * 0.95, z: totem.z + ux * 0.95 }, 0.5), top: foot + 6.6 });
  }

  /** Sombra de aparcamiento: chapa ondulada en cuesta sobre una fila de postes con las tornapuntas en arco. */
  private carport(mats: Materials, poly: readonly Vec2[], ground: Ground): number {
    const [a, b, c, d] = poly as [Vec2, Vec2, Vec2, Vec2];
    const [m, n] = [{ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, { x: (c.x + d.x) / 2, z: (c.z + d.z) / 2 }];
    const len = Math.hypot(n.x - m.x, n.z - m.z);
    const [ux, uz] = [(n.x - m.x) / len, (n.z - m.z) / len];
    const wide = Math.hypot(b.x - a.x, b.z - a.z);
    const half = wide / 2;
    const sheet = mats.solid(0xa9aaa4, 0.55, 0.45);
    const steel = mats.solid(0x51433b, 0.65, 0.35);
    const count = Math.max(2, Math.round(len / 5) + 1);
    const inset = Math.min(0.6, len / 8);
    const at = (s: number, t: number): Vec2 => ({ x: m.x + ux * s - uz * t, z: m.z + uz * s + ux * t });
    const feet = Array.from({ length: count }, (_, i) => { const s = inset + ((len - inset * 2) * i) / (count - 1); const p = at(s, 0); return { s, p, y: ground(p.x, p.z) }; });
    // La cubierta sigue la cuesta de la fila, sin escalones: la recta que deja el paso libre en todos los postes.
    const [first, last] = [feet[0]!, feet[count - 1]!];
    const slope = (last.y - first.y) / Math.max(1, last.s - first.s);
    const lift = Math.max(...feet.map((f) => f.y - first.y - slope * (f.s - first.s)));
    const tilt = 0.09;
    const roofAt = (s: number, t: number): number => first.y + lift + slope * (s - first.s) + this.def.high - 0.55 + tilt * t + tilt * half;
    const [frame, cover] = [new THREE.Group(), this.upper];
    const put = (g: THREE.BufferGeometry, mat: THREE.Material, to: THREE.Object3D): void => {
      const mesh = new THREE.Mesh(g, mat);
      mesh.castShadow = mesh.receiveShadow = true;
      to.add(mesh);
    };
    // Chapa: las ondas van de alero a alero, para que corra el agua.
    const waves = Math.max(8, Math.round(len / 0.3));
    const edge: { s: number; y: number }[] = [];
    for (let i = 0; i <= waves; i += 1) for (const [k, up] of [[0, 0], [0.28, 0.055], [0.62, 0.055], [0.9, 0]] as const) if (i < waves || k === 0) edge.push({ s: Math.min(len, ((i + k) * len) / waves), y: up });
    const [spots, faces]: [number[], number[]] = [[], []];
    for (const { s, y } of edge) for (const under of [0.012, 0]) for (const t of [-half, half]) { const p = at(s, t); spots.push(p.x, roofAt(s, t) + y - under, p.z); }
    for (let i = 0; i + 1 < edge.length; i += 1) {
      const [p, q] = [i * 4, i * 4 + 4];
      faces.push(p + 2, p + 3, q + 2, p + 3, q + 3, q + 2, p, q, p + 1, p + 1, q, q + 1);
    }
    const tin = new THREE.BufferGeometry();
    tin.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
    tin.setIndex(faces);
    const flat = tin.toNonIndexed();
    flat.computeVertexNormals();
    flat.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((flat.attributes.position!.count) * 2), 2));
    put(flat, sheet, cover);
    const beam = (from: THREE.Vector3, to: THREE.Vector3, thick: number, into: THREE.Object3D): void => {
      const long = from.distanceTo(to);
      const g = new THREE.BoxGeometry(thick, thick, long);
      g.applyMatrix4(new THREE.Matrix4().lookAt(from, to, new THREE.Vector3(0, 1, 0)).setPosition(from.clone().lerp(to, 0.5)));
      put(g, steel, into);
    };
    const point = (s: number, t: number, y: number): THREE.Vector3 => { const p = at(s, t); return new THREE.Vector3(p.x, y, p.z); };
    for (const { s, p, y } of feet) {
      const head = roofAt(s, 0) - 0.12;
      beam(point(s, 0, y - 0.3), point(s, 0.001, head), 0.13, frame);
      beam(point(s, -half + 0.12, roofAt(s, -half) - 0.08), point(s, half - 0.12, roofAt(s, half) - 0.08), 0.1, cover);
      // Tornapuntas: arrancan a media altura y se abren en arco hasta la viga.
      for (const side of [-1, 1]) for (const reach of [0.42, 0.78]) {
        const start = y + (head - y) * (reach > 0.5 ? 0.55 : 0.7);
        let from = point(s, 0, start);
        for (let k = 1; k <= 3; k += 1) {
          const u = (k / 3) * (Math.PI / 2);
          const t = side * half * reach * (1 - Math.cos(u));
          const to = point(s, t, start + (roofAt(s, t) - 0.1 - start) * Math.sin(u));
          beam(from, to, 0.05, cover);
          from = to;
        }
      }
      this.solids.push({ poly: segmentPolygon({ x: p.x - ux * 0.09, z: p.z - uz * 0.09 }, { x: p.x + ux * 0.09, z: p.z + uz * 0.09 }, 0.18), top: head });
    }
    for (const t of [-half + 0.2, -half * 0.45, half * 0.45, half - 0.2]) beam(point(0.05, t, roofAt(0.05, t) - 0.04), point(len - 0.05, t, roofAt(len - 0.05, t) - 0.04), 0.06, cover);
    for (const g of [cover, frame]) {
      bakeMetricUv(g);
      mergeStatic(g, mats.paintwork);
      this.root.add(g);
    }
    return Math.max(roofAt(0, half), roofAt(len, half));
  }

  hides(from: THREE.Vector3, camera: THREE.Vector3): boolean {
    return from.y < this.top && segmentHitsPrism(from, camera, this.def.poly, this.top);
  }

  setHidden(hidden: boolean): void {
    this.upper.visible = !hidden;
  }
}

/** Coches de un tren regional y lo que mide cada uno. */
export const TRAIN_CARS = 3;

/** Un coche entre dos distancias al origen del marco de `quads`; las puntas del tren acaban en cuña. Los bajos pueden ir aparte. */
export function trainCar(quads: Quads, mats: Materials, s0: number, s1: number, first: boolean, last: boolean, y: number, low = quads): void {
  const [body, trim, glass, dark, roof] = [mats.solid(0xe9e8e3, 0.4, 0.1), mats.solid(0x4b7f58, 0.5), mats.solid(0x1c262c, 0.12, 0.3), mats.solid(0x2b2e31, 0.8), mats.solid(0xa9adae, 0.6)];
  const long = s1 - s0;
  const [n0, n1] = [first ? 1.5 : 0, last ? 1.5 : 0];
  block(low, dark, s0 + 0.4, s1 - 0.4, y + 0.25, y + 0.95, 1.2, -1.2);
  block(quads, body, s0, s1, y + 0.9, y + 2.0, 1.45, -1.45);
  block(quads, body, s0 + n0 * 0.5, s1 - n1 * 0.5, y + 2.0, y + 2.95, 1.43, -1.43);
  block(quads, body, s0 + n0, s1 - n1, y + 2.95, y + 3.7, 1.35, -1.35);
  block(quads, roof, s0 + n0 + 0.2, s1 - n1 - 0.2, y + 3.7, y + 3.85, 1.1, -1.1);
  block(quads, roof, s0 + long * 0.4, s0 + long * 0.62, y + 3.85, y + 4.15, 0.8, -0.8);
  for (const side of [1, -1]) {
    const face = (mat: THREE.Material, a: number, b: number, h0: number, h1: number): void => { block(quads, mat, a, b, y + h0, y + h1, side > 0 ? 1.47 : -1.45, side > 0 ? 1.45 : -1.47); };
    face(trim, s0, s1, 1.15, 1.4);
    for (let s = s0 + 1.6 + n0; s + 1.5 < s1 - n1 - 0.6; s += 1.9) face(glass, s, s + 1.5, 2.02, 2.85);
    for (const d of [0.28, 0.72]) face(trim, s0 + long * d - 0.65, s0 + long * d + 0.65, 1.0, 2.95);
  }
  if (n0) block(quads, glass, s0 + 0.72, s0 + 0.78, y + 2.1, y + 2.9, 1.2, -1.2);
  if (n1) block(quads, glass, s1 - 0.78, s1 - 0.72, y + 2.1, y + 2.9, 1.2, -1.2);
  for (const d of [0.16, 0.84]) for (const t of [-1.1, 1.1]) for (const side of [GAUGE, -GAUGE]) block(low, dark, s0 + long * d + t - 0.42, s0 + long * d + t + 0.42, y, y + 0.84, side + 0.07, side - 0.07);
}

/** Tren regional parado en su vía. */
export function addTrain(parent: THREE.Object3D, mats: Materials, { from, to }: NonNullable<RailwayDef['train']>, ground: Ground): Solid[] {
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const [ux, uz] = [(to[0] - from[0]) / len, (to[1] - from[1]) / len];
  const y = ground((from[0] + to[0]) / 2, (from[1] + to[1]) / 2) + 0.23;
  const quads = new Quads();
  quads.frame({ x: from[0], z: from[1] }, { x: ux, z: uz }, { x: -uz, z: ux });
  const long = len / TRAIN_CARS;
  for (let k = 0; k < TRAIN_CARS; k += 1) trainCar(quads, mats, long * k + (k ? 0.3 : 0), long * (k + 1) - (k < TRAIN_CARS - 1 ? 0.3 : 0), k === 0, k === TRAIN_CARS - 1, y);
  quads.build(parent);
  return [{ poly: segmentPolygon({ x: from[0], z: from[1] }, { x: to[0], z: to[1] }, 2.95), top: y + 3.8 }];
}
