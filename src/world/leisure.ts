import * as THREE from 'three';
import type { Vec2 } from '../core/geom';
import { edgeFrame } from './flats';
import type { Materials } from '../render/materials';
import { BROOK, POND, POOL_BLUE, POOL_CLEAR, SPRAY } from '../render/water';
import { addBasin, basinOf, WATER_M } from './estates/basin';
import { Quads } from './quads';
import type { Solid } from './structures';
import { HALF_M, type StreamNode } from './streams';
import type { CourtDef, PoolDef } from './zone';

/** Pistas de deporte, piscinas y fuentes. El terreno viene llano debajo de cada una. */

const FLOOR: Record<CourtDef['kind'], number> = { futbol: 0x9a8a5e, patio: 0x4f7d6a, tenis: 0x3f6f9a, baloncesto: 0xa8553c, patines: 0xb9b6ae, atletismo: 0xa4533f };
const TINT = { gris: 0xb4b1a8, rojo: 0xa8553c, azul: 0x3f6f9a, verde: 0x4f7d5a };
const LINE = 0.08;


export function addCourt(parent: THREE.Object3D, mats: Materials, court: CourtDef, around: (x: number, z: number) => number): void {
  const { kind, x, z, w, d, angle } = court;
  const ground = court.y === undefined ? around : (): number => court.y!;
  const quads = new Quads();
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  quads.frame({ x, z }, { x: c, z: -s }, { x: s, z: c });
  const paint = mats.solid(kind === 'futbol' && court.grass ? 0xeef0e8 : 0xe9e6de, 0.75);
  const [a, b] = [w / 2 - 0.9, d / 2 - 0.9];
  const lay = (mat: THREE.Material, x0: number, x1: number, z0: number, z1: number, lift: number): void => {
    // A trozos, para seguir lo poco que se mueva el suelo.
    const nx = Math.max(1, Math.ceil((x1 - x0) / 2));
    const nz = Math.max(1, Math.ceil((z1 - z0) / 2));
    for (let i = 0; i < nx; i += 1) for (let j = 0; j < nz; j += 1) quads.floor(mat, x0 + ((x1 - x0) * i) / nx, x0 + ((x1 - x0) * (i + 1)) / nx, z0 + ((z1 - z0) * j) / nz, z0 + ((z1 - z0) * (j + 1)) / nz, (px, pz) => ground(px, pz) + lift);
  };
  if (kind === 'atletismo') {
    addTrack(parent, mats, court, ground);
    return;
  }
  /** Caja exenta, por sus límites. */
  const block = (mat: THREE.Material, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void => quads.box(mat, x0, x1, y0, y1, z0 < 0 ? z1 : z1 - z0, z0);
  if (court.y !== undefined) {
    // Suelo entero y canto de cada borde: el terreno está recortado justo ahí.
    if (court.grass) lay(mats.solid(0x74884a, 0.95), -w / 2, w / 2, -d / 2, d / 2, 0);
    else lay(mats.solid(court.tint ? TINT[court.tint] : FLOOR[kind], 0.9), -w / 2, w / 2, -d / 2, d / 2, kind === 'futbol' ? 0 : 0.012);
    const level = court.y;
    const edge = mats.surface('concrete');
    const out = (u: number, v: number): number => around(x + c * u + s * v, z - s * u + c * v);
    const lip = (len: number, at: (t: number) => [number, number], put: (t0: number, t1: number, y0: number, y1: number) => void): void => {
      const n = Math.ceil(len);
      for (let k = 0; k < n; k += 1) {
        const [t0, t1] = [-len / 2 + (len * k) / n, -len / 2 + (len * (k + 1)) / n];
        const [g0, g1] = [out(...at(t0)), out(...at(t1))];
        put(t0, t1, Math.min(level, g0, g1) - 0.1, Math.max(level, Math.min(g0, g1)));
      }
    };
    for (const v of [-1, 1]) {
      lip(w, (t) => [t, v * (d / 2 + 0.1)], (t0, t1, y0, y1) => block(edge, t0, t1, y0, y1, v * (d / 2) - 0.05, v * (d / 2) + 0.05));
      lip(d, (t) => [v * (w / 2 + 0.1), t], (t0, t1, y0, y1) => quads.box(edge, v * (w / 2) - 0.05, v * (w / 2) + 0.05, y0, y1, t0 < 0 ? t1 : t1 - t0, t0));
    }
  }
  if (!court.grass) lay(mats.solid(court.tint ? TINT[court.tint] : FLOOR[kind], 0.9), -w / 2 + 0.2, w / 2 - 0.2, -d / 2 + 0.2, d / 2 - 0.2, 0.03);
  const line = (x0: number, z0: number, x1: number, z1: number): void => lay(paint, Math.min(x0, x1) - LINE / 2, Math.max(x0, x1) + LINE / 2, Math.min(z0, z1) - LINE / 2, Math.max(z0, z1) + LINE / 2, 0.045);
  const rect = (x0: number, z0: number, x1: number, z1: number): void => { line(x0, z0, x1, z0); line(x0, z1, x1, z1); line(x0, z0, x0, z1); line(x1, z0, x1, z1); };
  const y = ground(x, z);
  const steel = mats.solid(0xe8e8e4, 0.45, 0.4);
  if (kind === 'patines') {
    // Rampas y un cajón para deslizarse.
    const ramp = mats.surface('concrete');
    quads.box(ramp, -w / 2 + 1.2, -w / 2 + 3.4, y, y + 0.5, 1.6, -1.6);
    quads.box(ramp, -1.4, 1.4, y, y + 0.42, 0.45, -0.45);
    quads.box(steel, w / 2 - 5, w / 2 - 2, y + 0.38, y + 0.44, 0.03, -0.03);
    for (const k of [w / 2 - 4.8, w / 2 - 2.2]) quads.box(steel, k - 0.03, k + 0.03, y, y + 0.4, 0.03, -0.03);
    quads.build(parent);
    return;
  }
  rect(-a, -b, a, b);
  line(0, -b, 0, b);
  if (kind === 'tenis') {
    const single = b * 0.75;
    line(-a, -single, a, -single);
    line(-a, single, a, single);
    for (const k of [-a * 0.54, a * 0.54]) line(k, -single, k, single);
    line(-a * 0.54, 0, a * 0.54, 0);
    // Red.
    for (const k of [-b - 0.3, b + 0.3]) block(steel, -0.04, 0.04, y, y + 1.1, k - 0.04, k + 0.04);
    quads.box(mats.solid(0x23272a, 0.9), -0.015, 0.015, y + 0.12, y + 0.95, b + 0.3, -b - 0.3);
    quads.box(paint, -0.025, 0.025, y + 0.95, y + 1.02, b + 0.3, -b - 0.3);
  } else {
    const ring = Math.min(kind === 'futbol' ? 6 : 1.8, b * 0.5);
    for (let k = 0; k < 24; k += 1) {
      const t = (k / 24) * Math.PI * 2;
      const [px, pz] = [Math.cos(t) * ring, Math.sin(t) * ring];
      lay(paint, px - ring * 0.1, px + ring * 0.1, pz - 0.05, pz + 0.05, 0.045);
    }
    for (const side of [-1, 1]) {
      const deep = kind === 'futbol' ? 9 : kind === 'baloncesto' ? 5.8 : 6;
      const half = Math.min(b - 0.4, kind === 'futbol' ? 11 : kind === 'baloncesto' ? 2.4 : 5);
      line(side * (a - deep), -half, side * (a - deep), half);
      line(side * a, -half, side * (a - deep), -half);
      line(side * a, half, side * (a - deep), half);
      if (kind !== 'futbol') {
        // Canasta.
        const post = side * (a + 0.4);
        quads.box(mats.solid(0x2f5f8a, 0.5, 0.3), post - 0.07, post + 0.07, y, y + 3.3, 0.07, -0.07);
        quads.box(steel, Math.min(post, side * (a - 0.7)), Math.max(post, side * (a - 0.7)), y + 3.1, y + 3.2, 0.05, -0.05);
        quads.box(paint, side * (a - 0.7) - 0.03, side * (a - 0.7) + 0.03, y + 2.8, y + 3.8, 0.85, -0.85);
        quads.box(mats.solid(0xd0562a, 0.5, 0.3), Math.min(side * (a - 0.72), side * (a - 1.18)), Math.max(side * (a - 0.72), side * (a - 1.18)), y + 3.02, y + 3.05, 0.22, -0.22);
      }
      if (kind !== 'baloncesto') {
        // Portería.
        const [mouth, high] = kind === 'futbol' ? [3.4, 2.3] : [1.5, 2];
        for (const k of [-mouth, mouth]) block(steel, side * a - 0.05, side * a + 0.05, y, y + high, k - 0.05, k + 0.05);
        quads.box(steel, side * a - 0.05, side * a + 0.05, y + high - 0.05, y + high + 0.05, mouth, -mouth);
      }
    }
  }
  quads.build(parent);
}

/** Calles de una pista de atletismo y su ancho. */
const LANES = 8;
const LANE_M = 1.22;

/** Pista de atletismo: dos rectas y dos curvas, con el campo de hierba en medio. */
function addTrack(parent: THREE.Object3D, mats: Materials, { x, z, w, d, angle, dark }: CourtDef, ground: (x: number, z: number) => number): void {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const straight = w / 2 - d / 2;
  /** Punto del óvalo que queda a `in` metros del borde de fuera, según el ángulo. */
  const at = (t: number, inner: number): Vec2 => {
    const r = d / 2 - inner;
    // La vuelta entera: media curva, recta, media curva, recta.
    const arc = Math.PI * r;
    const all = 2 * arc + 4 * straight;
    let q = t * all;
    let [u, v] = [0, 0];
    if (q < 2 * straight) [u, v] = [-straight + q, -r];
    else if ((q -= 2 * straight) < arc) [u, v] = [straight + Math.sin(q / r) * r, -Math.cos(q / r) * r];
    else if ((q -= arc) < 2 * straight) [u, v] = [straight - q, r];
    else [u, v] = [-straight - Math.sin((q - 2 * straight) / r) * r, Math.cos((q - 2 * straight) / r) * r];
    return { x: x + c * u + s * v, z: z - s * u + c * v };
  };
  const N = 160;
  const strip = (from: number, to: number, lift: number, mat: THREE.Material): void => {
    const [pos, index]: [number[], number[]] = [[], []];
    for (let i = 0; i <= N; i += 1) for (const inner of [from, to]) { const p = at((i % N) / N, inner); pos.push(p.x, ground(p.x, p.z) + lift, p.z); }
    for (let i = 0; i < N; i += 1) { const k = i * 2; index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    // Hacia arriba, gire como gire la vuelta.
    const [p, q, r] = [0, 1, 2].map((k) => new THREE.Vector3().fromArray(pos, k * 3)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
    g.setIndex(q.clone().sub(p).cross(r.clone().sub(p)).y > 0 ? index : index.reverse());
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, mat);
    mesh.receiveShadow = true;
    parent.add(mesh);
  };
  const lanes = dark ? 6 : LANES;
  const wide = lanes * LANE_M;
  strip(0, wide, 0.03, mats.solid(dark ? 0x34363c : FLOOR.atletismo, 0.95));
  const paint = mats.solid(0xeceae2, 0.75);
  for (let k = 0; k <= lanes; k += 1) strip(k * LANE_M - 0.03 + (k ? 0 : 0.05), k * LANE_M + 0.03 + (k ? 0 : 0.05), 0.045, paint);
  // Las dos medias lunas de dentro también son de tartán; el resto, campo de fútbol.
  const inner = d / 2 - wide;
  if (!dark) for (const side of [-1, 1]) {
    const shape = new THREE.Shape();
    shape.absarc(0, 0, inner, -Math.PI / 2, Math.PI / 2, false);
    const g = new THREE.ShapeGeometry(shape, 20).rotateX(-Math.PI / 2);
    if (side < 0) g.rotateY(Math.PI);
    g.translate(side * straight, 0, 0).rotateY(angle).translate(x, 0, z);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i += 1) p.setY(i, ground(p.getX(i), p.getZ(i)) + 0.028);
    const mesh = new THREE.Mesh(g, mats.solid(FLOOR.atletismo, 0.95));
    mesh.receiveShadow = true;
    parent.add(mesh);
  }
  addCourt(parent, mats, { kind: 'futbol', grass: !dark, x, z, w: straight * 2, d: inner * 2 - 3, angle }, ground);
}

const POSTS = (court: CourtDef): readonly (readonly [number, number])[] => {
  const a = (court.kind === 'atletismo' ? court.w / 2 - court.d / 2 : court.w / 2) - 0.9;
  if (court.kind === 'futbol' || court.kind === 'atletismo') return [[-a, -3.4], [-a, 3.4], [a, -3.4], [a, 3.4]];
  return court.kind === 'patio' || court.kind === 'baloncesto' ? [[-a - 0.4, 0], [a + 0.4, 0]] : [];
};

/** Lo que estorba al paso en una pista: postes, la red y los cajones de patinar. */
export function courtSolids(court: CourtDef, y: number): Solid[] {
  const { x, z, w, d, angle, kind } = court;
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const at = (u0: number, u1: number, v0: number, v1: number, h: number): Solid => ({ poly: [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => ({ x: x + c * u! + s * v!, z: z - s * u! + c * v! })), top: y + h });
  if (kind === 'tenis') return [at(-0.06, 0.06, -d / 2 + 0.6, d / 2 - 0.6, 1)];
  if (kind === 'patines') return [at(-w / 2 + 1.2, -w / 2 + 3.4, -1.6, 1.6, 0.5), at(-1.4, 1.4, -0.45, 0.45, 0.42), at(w / 2 - 5, w / 2 - 2, -0.05, 0.05, 0.44)];
  return POSTS(court).map(([u, v]) => at(u - 0.09, u + 0.09, v - 0.09, v + 0.09, 3));
}

const middle = (poly: readonly Vec2[]): Vec2 => ({ x: poly.reduce((n, p) => n + p.x, 0) / poly.length, z: poly.reduce((n, p) => n + p.z, 0) / poly.length });

/** Cota de una lámina de agua: la más alta de su borde, para que el terreno no asome por ella (en un estanque, la corriente), y la más baja, hasta donde llega el muro. */
export function poolLevels({ kind, poly }: PoolDef, ground: (x: number, z: number) => number): { y: number; foot: number } {
  const m = middle(poly);
  const heights = [m, ...poly.flatMap((p, i) => { const q = poly[(i + 1) % poly.length]!; return [p, { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }, { x: (p.x + m.x) / 2, z: (p.z + m.z) / 2 }]; })].map((p) => ground(p.x, p.z)).sort((a, b) => a - b);
  return { y: heights[kind === 'estanque' ? heights.length >> 1 : heights.length - 1]!, foot: heights[0]! };
}

export function addPool(parent: THREE.Object3D, mats: Materials, pool: PoolDef, y: number, foot = y): void {
  const { kind, poly } = pool;
  if (pool.deep) {
    addBasin(parent, mats, pool, y);
    const { x, z, long, half } = basinOf(pool);
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(half.long * 2, half.n * 2).rotateX(-Math.PI / 2).rotateY(Math.atan2(-long.z, long.x)).translate(x, y + WATER_M, z), POOL_CLEAR);
    sheet.receiveShadow = true;
    parent.add(sheet);
    return;
  }
  const rim = kind === 'fuente' ? 0.5 : kind === 'piscina' ? 0.16 : 0.14;
  const wide = kind === 'piscina' ? 0.42 : 0.34;
  const stone = kind === 'piscina' ? mats.solid(0xe8e2d4, 0.85) : mats.surface('granite');
  const quads = new Quads();
  const area = poly.reduce((sum, p, i) => { const q = poly[(i + 1) % poly.length]!; return sum + p.x * q.z - q.x * p.z; }, 0);
  const ring = area < 0 ? [...poly].reverse() : poly;
  ring.forEach((_, i) => {
    const { origin, along, out, len } = edgeFrame(ring, i);
    quads.frame(origin, along, out).box(stone, -0.05, len + 0.05, foot - 0.7, y + rim, 0.02, -wide);
  });
  quads.build(parent);
  const shape = new THREE.Shape(poly.map((p) => new THREE.Vector2(p.x, -p.z)));
  const water = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, y + rim - 0.06, 0), kind === 'piscina' ? POOL_BLUE : POND);
  water.receiveShadow = true;
  parent.add(water);
  if (kind === 'piscina') {
    // Escalerilla en el lado más largo.
    const steel = mats.solid(0xcfd4d6, 0.25, 0.8);
    const [p, q] = poly.map((a, i) => [a, poly[(i + 1) % poly.length]!] as const).reduce((m, n) => (Math.hypot(n[1].x - n[0].x, n[1].z - n[0].z) > Math.hypot(m[1].x - m[0].x, m[1].z - m[0].z) ? n : m));
    for (const s of [-0.25, 0.25]) {
      const len = Math.hypot(q.x - p.x, q.z - p.z);
      const bar = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.022, 6, 14, Math.PI), steel);
      bar.position.set((p.x + q.x) / 2 + ((q.x - p.x) / len) * s, y + rim + 0.2, (p.z + q.z) / 2 + ((q.z - p.z) / len) * s);
      bar.rotation.y = Math.atan2(-(q.z - p.z), q.x - p.x) + Math.PI / 2;
      bar.castShadow = true;
      parent.add(bar);
    }
    return;
  }
  if (kind !== 'fuente') return;
  const c = middle(poly);
  const r = Math.min(...poly.map((p) => Math.hypot(p.x - c.x, p.z - c.z)));
  const add = (geometry: THREE.BufferGeometry, mat: THREE.Material, px: number, h: number, pz: number): void => {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.position.set(px, y + h, pz);
    mesh.castShadow = mat !== SPRAY;
    parent.add(mesh);
  };
  add(new THREE.CylinderGeometry(0.22, 0.34, 0.9, 12), stone, c.x, 0.45, c.z);
  add(new THREE.CylinderGeometry(Math.min(1.1, r * 0.4), 0.3, 0.2, 20), stone, c.x, 0.95, c.z);
  add(new THREE.CylinderGeometry(0.05, 0.2, 1.5, 8, 1, true), SPRAY, c.x, 1.75, c.z);
  if (r > 2) for (let i = 0; i < 8; i += 1) {
    const t = (i / 8) * Math.PI * 2;
    add(new THREE.CylinderGeometry(0.03, 0.1, 0.8, 6, 1, true), SPRAY, c.x + Math.cos(t) * r * 0.62, rim + 0.35, c.z + Math.sin(t) * r * 0.62);
  }
}

/** A una lámina de agua no se entra andando. */
export const poolSolids = ({ kind, poly }: PoolDef, y: number): Solid[] => [{ poly: [...poly], top: y + (kind === 'fuente' ? 0.5 : 0.2) }];

/** Dónde van los vértices a lo ancho del cauce. */
const ACROSS = [-1, -0.8, -0.56, -0.28, 0, 0.28, 0.56, 0.8, 1].map((s) => s * HALF_M);

/**
 * El agua de un arroyo, solo los tramos que caen en este trozo de ciudad. Es una lámina más ancha
 * que el cauce: la orilla la corta el propio terreno, y donde no la corta baja hasta él y se pierde.
 */
export function addStream(parent: THREE.Object3D, line: readonly StreamNode[], ground: (x: number, z: number) => number, mine: (p: Vec2) => boolean): void {
  const at: number[] = [];
  const depth: number[] = [];
  const flow: number[] = [];
  const bed: number[] = [];
  const index: number[] = [];
  const rows = new Map<number, number>();
  const row = (i: number): number => {
    const known = rows.get(i);
    if (known !== undefined) return known;
    const p = line[i]!;
    const first = depth.length;
    for (const off of ACROSS) {
      const [x, z] = [p.x - p.dz * off, p.z + p.dx * off];
      const floor = ground(x, z);
      const edge = Math.abs(off) === HALF_M;
      at.push(x, edge ? Math.min(p.level, floor - 0.02) : p.level, z);
      depth.push(edge ? Math.min(0, p.level - floor) : p.level - floor);
      flow.push(p.dx, p.dz);
      bed.push(off, p.along, p.rapid);
    }
    rows.set(i, first);
    return first;
  };
  for (let i = 0; i + 1 < line.length; i += 1) {
    const [p, q] = [line[i]!, line[i + 1]!];
    if (!mine({ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 })) continue;
    const [a, b] = [row(i), row(i + 1)];
    for (let k = 0; k + 1 < ACROSS.length; k += 1) index.push(a + k, a + k + 1, b + k, b + k, a + k + 1, b + k + 1);
  }
  if (index.length === 0) return;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(depth.flatMap(() => [0, 1, 0]), 3));
  geometry.setAttribute('aDepth', new THREE.Float32BufferAttribute(depth, 1));
  geometry.setAttribute('aFlow', new THREE.Float32BufferAttribute(flow, 2));
  geometry.setAttribute('aBed', new THREE.Float32BufferAttribute(bed, 3));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, BROOK);
  mesh.name = 'stream';
  mesh.receiveShadow = true;
  // Las balas la atraviesan: la salpicadura se calcula aparte.
  mesh.raycast = () => {};
  parent.add(mesh);
}
