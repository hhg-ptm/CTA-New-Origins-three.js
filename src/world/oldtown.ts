import { cables, doorside, gutter } from './facadeWear';
import { notePortal } from './portals';
import * as THREE from 'three';
import { mulberry32 } from '../core/rng';
import { pointInPolygon, rectPolygon, type Vec2 } from '../core/geom';
import type { Materials } from '../render/materials';
import { edgeFrame, sells } from './flats';
import { climber, ivySheet } from './garden';
import { dressSanJuan } from './sanjuan';
import { Quads } from './quads';
import { arcadeBoard, dressLocal, hang, insideOf, lookFor, overLocal, shine, spansOf } from './locals';
import { tradeAt } from './trades';
import type { WindowKind } from '../render/windows';
import { above, doorway, footing, plinth, type Footing, type Ground } from './slope';
import type { BlockDef, Crown, FlatsDef, LocalDef, OldStyle } from './zone';

/**
 * El casco viejo: casas de cal y piedra con balcón de forja y tejado de teja,
 * palacios de sillería, iglesias, y las torres y lienzos de la muralla.
 */

/** Alto de la planta baja y de cada piso, por estilo. */
const STOREYS: Partial<Record<OldStyle, readonly [number, number]>> = { old: [3.4, 3.1], white: [3, 2.7], manor: [4.4, 3.9], palace: [4.2, 3.8], townhall: [5.6, 4.6], theatre: [6, 5] };
/** Techo de la planta baja, hasta donde pueden subir los locales. */
export const groundCeiling = (flats: FlatsDef, style: OldStyle): number => flats.base + (flats.notch?.arcade ? 3.2 : STOREYS[style]?.[0] ?? 0);
const LIMES = [0xf6f3ea, 0xf4efe2, 0xf1ece0, 0xf6f3ea, 0xefe6d2, 0xf4f1ea, 0xead9b4, 0xf3ead6, 0xe6c9a4, 0xf6f3ea];
/** Zócalos pintados: arena, almagra, gris y tostado. */
const DADOS = [0xc9b48c, 0xc99a7c, 0xa9a69e, 0xb99f78, 0xd2bf9c];
const DOORS = [0x5a3a24, 0x4a2f1e, 0x6b4a2c, 0x38473a, 0x3b2a20];
const SHUTTERS = [0x5b4030, 0x3f5a48, 0xe9e6dc, 0x6d4a30, 0x40352c];

export const oldTint = (id: number, style: OldStyle): number => (style === 'white' ? 0xf7f4ec : style === 'townhall' ? 0xf6f3ea : style === 'theatre' ? 0xf3c198 : style === 'chapel' ? 0xf3eee2 : LIMES[(id * 7) % LIMES.length]!);

/** Con qué está hecho el muro. */
export function oldWall(mats: Materials, def: BlockDef, style: OldStyle): THREE.MeshStandardMaterial {
  const crown = def.flats?.crown;
  if (crown === 'adobe') return mats.plasterTinted(0xc49a68);
  if (crown === 'porch') return mats.surface('rubble');
  if (style === 'tower' || style === 'rampart') return mats.surface('rubble');
  if (style === 'belfry') return crown === 'spire' ? mats.plasterTinted(0xf4f1ea) : crown === 'dome' ? mats.surface('rubble') : mats.surface('ashlar');
  if (style === 'manor' && !def.flats?.limed) return mats.surface(def.id % 4 ? 'rubble' : 'ashlar');
  if (style === 'church') return mats.surface('ashlar');
  if (style === 'palace') return mats.surface(def.id % 3 ? 'ashlar' : 'rubble');
  return mats.plasterTinted(def.tint);
}

/** Las torres y la muralla se rematan con almenas; lo demás, con teja. */
export const pitched = ({ style, clay }: FlatsDef): boolean => (style ? style !== 'tower' && style !== 'rampart' && style !== 'belfry' && style !== 'theatre' : clay !== undefined);

// -------------------------------------------------------------------- tejados

interface Pitch {
  /** Punto del caballete y su dirección. */
  c: Vec2;
  u: Vec2;
  half: number;
  slope: number;
}

/** El caballete sigue el lado largo del rectángulo que mejor ciñe la huella; con `turned`, el corto. */
function pitchOf(poly: readonly Vec2[], turned = false): Pitch {
  let best: Pitch & { area: number } = { c: poly[0]!, u: { x: 1, z: 0 }, half: 1, slope: 0, area: Infinity };
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length]!;
    const len = Math.hypot(q.x - p.x, q.z - p.z);
    if (len < 0.5) return;
    let u = { x: (q.x - p.x) / len, z: (q.z - p.z) / len };
    let [s0, s1, t0, t1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const v of poly) {
      const s = v.x * u.x + v.z * u.z;
      const t = -v.x * u.z + v.z * u.x;
      s0 = Math.min(s0, s);
      s1 = Math.max(s1, s);
      t0 = Math.min(t0, t);
      t1 = Math.max(t1, t);
    }
    const area = (s1 - s0) * (t1 - t0);
    if (area >= best.area) return;
    const [ms, mt] = [(s0 + s1) / 2, (t0 + t1) / 2];
    const c = { x: ms * u.x - mt * u.z, z: ms * u.z + mt * u.x };
    let half = (t1 - t0) / 2;
    if (s1 - s0 < t1 - t0 !== turned) {
      half = (s1 - s0) / 2;
      u = { x: -u.z, z: u.x };
    }
    best = { c, u, half, slope: Math.min(0.36, 2.9 / half), area };
  });
  return best;
}

const across = (roof: Pitch, p: Vec2): number => -(p.x - roof.c.x) * roof.u.z + (p.z - roof.c.z) * roof.u.x;

/** Parte de la huella a un lado del caballete. */
function side(poly: readonly Vec2[], roof: Pitch, sign: 1 | -1): Vec2[] {
  const out: Vec2[] = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length]!;
    const [a, b] = [across(roof, p) * sign, across(roof, q) * sign];
    if (a >= 0) out.push(p);
    if (a * b < 0) out.push({ x: p.x + ((q.x - p.x) * a) / (a - b), z: p.z + ((q.z - p.z) * a) / (a - b) });
  });
  return out;
}

function sheet(material: THREE.Material, positions: number[], uvs: number[]): THREE.Mesh {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(Array.from({ length: positions.length / 3 }, (_, i) => i));
  geometry.computeVertexNormals();
  geometry.userData.metric = true;
  return new THREE.Mesh(geometry, material);
}

/** Cumbrera de la cubierta sobre el arranque `y`, y su altura en cada punto. */
export function roofOver(poly: readonly Vec2[], y: number, turned = false): { ridge: number; at: (p: Vec2) => number } {
  const roof = pitchOf(poly, turned);
  return { ridge: y + roof.half * roof.slope, at: (p) => y + Math.max(-0.15, (roof.half - Math.abs(across(roof, p))) * roof.slope) };
}

/** Tejados de distinta edad: el normal, el soleado y el viejo. */
const ROOFS = ['darkRoof', 'oldRoof', 'newRoof'] as const;
/** Ancho de una hilada de tejas y largo de lo que asoma de cada una: los mismos que lleva dibujados la textura. */
const ROW = 0.24;
const TILE = 0.4;
/** Media sección de una cobija: separación del eje, altura y normal. */
const COVER = [[-0.095, 0, -0.9, 0.44], [-0.05, 0.062, -0.45, 0.89], [0.05, 0.062, 0.45, 0.89], [0.095, 0, 0.9, 0.44]] as const;

/** Tramos de la recta `axis = at` que caen dentro de un recinto. */
function chords(poly: readonly (readonly [number, number])[], axis: 0 | 1, at: number): [number, number][] {
  const cuts: number[] = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length]!;
    if (p[axis] > at !== q[axis] > at) cuts.push(p[1 - axis]! + ((at - p[axis]) * (q[1 - axis]! - p[1 - axis]!)) / (q[axis] - p[axis]));
  });
  cuts.sort((a, b) => a - b);
  const out: [number, number][] = [];
  for (let k = 0; k + 1 < cuts.length; k += 2) out.push([cuts[k]!, cuts[k + 1]!]);
  return out;
}

/** Lo que da bulto al tejado: hiladas de cobijas, cumbrera, alero con su canto y chimenea. */
function reliefRoof(parent: THREE.Object3D, mats: Materials, poly: readonly Vec2[], eaves: readonly Vec2[], roof: Pitch, height: (p: Vec2) => number, clay: THREE.Material, wall: THREE.MeshStandardMaterial, seed: number): void {
  const { c, u, slope } = roof;
  const run = Math.hypot(1, slope);
  const spot = (s: number, t: number): Vec2 => ({ x: c.x + u.x * s - u.z * t, z: c.z + u.z * s + u.x * t });
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  /** `n` va en los ejes del tejado: a lo largo, arriba y hacia el alero. */
  const put = (s: number, y: number, t: number, n: readonly [number, number, number], a: number, b: number): void => {
    const p = spot(s, t);
    position.push(p.x, y, p.z);
    normal.push(u.x * n[0] - u.z * n[2], n[1], u.z * n[0] + u.x * n[2]);
    uv.push(a, b);
  };
  const plan = eaves.map((p) => [(p.x - c.x) * u.x + (p.z - c.z) * u.z, across(roof, p)] as const);
  const [s0, s1] = [Math.min(...plan.map((p) => p[0])), Math.max(...plan.map((p) => p[0]))];
  for (let row = Math.ceil(s0 / ROW - 0.2); (row + 0.8) * ROW < s1; row += 1) {
    const s = (row + 0.5) * ROW;
    for (const [low, high] of chords(plan, 0, s)) for (const sign of [1, -1] as const) {
      const [t0, t1] = [Math.max(0, sign > 0 ? low : -high), sign > 0 ? high : -low];
      if (t1 - t0 < 0.15) continue;
      const first = position.length / 3;
      const end = t1 + 0.04;
      for (const t of [t0, end]) for (const [side, up, across_, rise] of COVER) put(s + side, height(spot(s, t * sign)) + 0.06 + up, t * sign, [across_, rise / run, (sign * rise * slope) / run], s + side, t * run);
      for (let k = 0; k < 3; k += 1) {
        const [a, b] = [first + k, first + k + 4];
        if (sign > 0) index.push(a, b, a + 1, a + 1, b, b + 1);
        else index.push(a, a + 1, b, a + 1, b + 1, b);
      }
      // La boca de la teja, que es lo que dibuja la onda del alero.
      const mouth = position.length / 3;
      for (const [side, up] of COVER) put(s + side, height(spot(s, end * sign)) + 0.06 + up, end * sign, [0, 0, sign], s + side * 0.4, 0.03);
      if (sign > 0) index.push(mouth, mouth + 3, mouth + 1, mouth + 1, mouth + 3, mouth + 2);
      else index.push(mouth, mouth + 1, mouth + 3, mouth + 1, mouth + 2, mouth + 3);
    }
  }
  // Cumbrera: tejas a caballo, cada una montada sobre la anterior.
  const crest = height(c) + 0.05;
  for (const [a, b] of chords(plan, 1, 0)) for (let s = a, k = 0; s < b - 0.1; s += TILE, k += 1) {
    const first = position.length / 3;
    const end = Math.min(b, s + TILE + 0.04);
    for (const [at, r, lift] of [[s, 0.12, 0], [end, 0.145, 0.025]] as const) for (let i = 0; i <= 4; i += 1) {
      const angle = (i / 4) * Math.PI;
      const [side, up] = [Math.cos(angle), Math.sin(angle)];
      put(at, crest + lift - 0.02 + up * r, side * r * 1.15, [0, up, side], ((k * 7) % 10) * ROW + ROW * (0.2 + 0.15 * i), k * TILE + (at === s ? 0.01 : TILE - 0.01));
    }
    for (let i = 0; i < 4; i += 1) index.push(first + i, first + i + 1, first + i + 5, first + i + 1, first + i + 6, first + i + 5);
  }
  if (index.length > 0) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(index);
    geometry.userData.metric = true;
    parent.add(new THREE.Mesh(geometry, clay));
  }
  // Canto del alero y su cara de abajo.
  const edge: number[] = [];
  const edgeUv: number[] = [];
  const under: number[] = [];
  const underUv: number[] = [];
  /** Un lado del contorno, partido donde cruza la cumbrera: el canto sube con el hastial. */
  const slopes = (a: Vec2, b: Vec2): readonly (readonly [Vec2, Vec2])[] => {
    const [p, q] = [across(roof, a), across(roof, b)];
    if (p * q >= 0) return [[a, b]];
    const top = { x: a.x + ((b.x - a.x) * p) / (p - q), z: a.z + ((b.z - a.z) * p) / (p - q) };
    return [[a, top], [top, b]];
  };
  eaves.forEach((from, i) => {
    const j = (i + 1) % eaves.length;
    const outer = slopes(from, eaves[j]!);
    const inner = eaves.length === poly.length ? slopes(poly[i]!, poly[j]!) : [];
    for (const [k, [m, n]] of outer.entries()) {
      const [hm, hn] = [height(m), height(n)];
      const len = Math.hypot(n.x - m.x, n.z - m.z);
      for (const [v, h, s] of [[n, hn - 0.05, len], [m, hm - 0.05, 0], [m, hm + 0.06, 0], [n, hn - 0.05, len], [m, hm + 0.06, 0], [n, hn + 0.06, len]] as const) {
        edge.push(v.x, h, v.z);
        edgeUv.push(s, 0.02);
      }
      if (inner.length !== outer.length) continue;
      const [wm, wn] = inner[k]!;
      for (const v of [m, n, wn, m, wn, wm]) {
        under.push(v.x, height(v) - 0.05, v.z);
        underUv.push(v.x, v.z);
      }
    }
  });
  parent.add(sheet(clay, edge, edgeUv));
  if (under.length > 0) parent.add(sheet(mats.solid(0xd9cfbd, 0.95), under, underUv));
  // Chimenea de obra con su tejadillo, en un faldón y lejos de los bordes.
  if (seed % 5 > 2) return;
  const rnd = mulberry32(seed + 71);
  const quads = new Quads();
  const cap = mats.solid(0xb4704f, 0.92);
  for (let i = 0; i < 6; i += 1) {
    const at = spot(s0 + (s1 - s0) * (0.2 + rnd() * 0.6), (rnd() < 0.5 ? -1 : 1) * roof.half * (0.15 + rnd() * 0.4));
    const reach = [[0.6, 0.6], [-0.6, 0.6], [0.6, -0.6], [-0.6, -0.6]] as const;
    if (!reach.every(([x, z]) => pointInPolygon(at.x + x, at.z + z, poly))) continue;
    const [low, top] = [height(at) - 0.3, height(at) + 1.15 + rnd() * 0.4];
    const w = 0.24 + rnd() * 0.16;
    quads.frame(at, u, { x: -u.z, z: u.x });
    quads.box(wall, -w, w, low, top, 0.24, -0.24);
    quads.box(cap, -w - 0.07, w + 0.07, top, top + 0.06, 0.31, -0.31);
    for (const x of [-w + 0.02, w - 0.1]) quads.box(wall, x, x + 0.08, top + 0.06, top + 0.24, 0.2, -0.2);
    quads.box(cap, -w - 0.09, w + 0.09, top + 0.24, top + 0.31, 0.33, -0.33);
    quads.build(parent);
    break;
  }
}

/** Tejado a dos aguas sobre cualquier huella: faldones de teja y hastiales hasta donde lleguen. */
export function pitchedRoof(parent: THREE.Object3D, mats: Materials, poly: readonly Vec2[], eaves: readonly Vec2[], y: number, wall: THREE.MeshStandardMaterial, seed: number, age: 1 | 2 | 3 = 2, near = false, turned = false): void {
  const clay = mats.surface(ROOFS[age - 1]!);
  const roof = pitchOf(poly, turned);
  const height = roofOver(poly, y, turned).at;
  const position: number[] = [];
  const uv: number[] = [];
  const run = Math.hypot(1, roof.slope);
  for (const sign of [1, -1] as const) {
    const half = side(eaves, roof, sign);
    if (half.length < 3) continue;
    const contour = half.map((p) => new THREE.Vector2(p.x, -p.z));
    // El triangulador quiere el contorno en sentido positivo.
    const flip = THREE.ShapeUtils.area(contour) < 0;
    if (flip) { contour.reverse(); half.reverse(); }
    for (const tri of THREE.ShapeUtils.triangulateShape(contour, [])) {
      for (const k of tri) {
        const p = half[k]!;
        position.push(p.x, height(p) + 0.06, p.z);
        uv.push((p.x - roof.c.x) * roof.u.x + (p.z - roof.c.z) * roof.u.z, Math.abs(across(roof, p)) * run);
      }
    }
  }
  if (position.length > 0) parent.add(sheet(clay, position, uv));
  if (near) reliefRoof(parent, mats, poly, eaves, roof, height, clay, wall, seed);
  // Hastiales: del arranque de la cubierta a la teja.
  const gable: number[] = [];
  const marks: number[] = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length]!;
    const [a, b] = [across(roof, p), across(roof, q)];
    const cut = a * b < 0 ? { x: p.x + ((q.x - p.x) * a) / (a - b), z: p.z + ((q.z - p.z) * a) / (a - b) } : null;
    const chain = cut ? [p, cut, q] : [p, q];
    let along = 0;
    for (let k = 1; k < chain.length; k += 1) {
      const [m, n] = [chain[k - 1]!, chain[k]!];
      const len = Math.hypot(n.x - m.x, n.z - m.z);
      const [hm, hn] = [height(m), height(n)];
      // Visto desde fuera, el contorno corre de derecha a izquierda.
      for (const [v, h, s] of [[n, y - 0.1, len], [m, y - 0.1, 0], [m, hm, 0], [n, y - 0.1, len], [m, hm, 0], [n, hn, len]] as const) {
        gable.push(v.x, h, v.z);
        marks.push(along + s, h);
      }
      along += len;
    }
  });
  parent.add(sheet(wall, gable, marks));
}

const PEAK = 0.36;
/** Tejado a cuatro aguas sobre un rectángulo, o en punta sobre cualquier otra planta; `light`, el lucernario de la cumbre. */
export function hippedRoof(parent: THREE.Object3D, mats: Materials, eaves: readonly Vec2[], y: number, age: 1 | 2 | 3, metal: boolean, light?: Vec2 & { r?: number }): void {
  const n = eaves.length;
  const c = { x: eaves.reduce((s, p) => s + p.x, 0) / n, z: eaves.reduce((s, p) => s + p.z, 0) / n };
  const len = (i: number): number => Math.hypot(eaves[(i + 1) % n]!.x - eaves[i]!.x, eaves[(i + 1) % n]!.z - eaves[i]!.z);
  // La cumbrera va a lo largo y se queda a medio ancho de cada testero.
  const long = n === 4 && len(0) < len(1) ? 1 : 0;
  const [wide, deep] = n === 4 ? [len(long), len(1 - long)] : [0, 0];
  const [a, b] = [eaves[long]!, eaves[(long + 1) % n]!];
  const keep = n === 4 ? (wide - deep) / 2 / wide : 0;
  const ends = [-1, 1].map((s) => ({ x: c.x + (b.x - a.x) * keep * s, z: c.z + (b.z - a.z) * keep * s })) as [Vec2, Vec2];
  const reach = n === 4 ? deep / 2 : Math.max(...eaves.map((p) => Math.hypot(p.x - c.x, p.z - c.z)));
  const peak = y + 0.06 + reach * PEAK;
  const position: number[] = [];
  const uv: number[] = [];
  eaves.forEach((p, i) => {
    const q = eaves[(i + 1) % n]!;
    const l = len(i);
    const u = { x: (q.x - p.x) / l, z: (q.z - p.z) / l };
    const near = (v: Vec2): Vec2 => (Math.hypot(ends[0].x - v.x, ends[0].z - v.z) < Math.hypot(ends[1].x - v.x, ends[1].z - v.z) ? ends[0] : ends[1]);
    const face = [{ ...p, y: y + 0.06 }, { ...q, y: y + 0.06 }, { ...near(q), y: peak }, { ...near(p), y: peak }];
    // El contorno corre de derecha a izquierda visto desde fuera, así que hacia el cielo se recorre al revés.
    const up = Math.sign((q.z - p.z) * (c.x - p.x) - (q.x - p.x) * (c.z - p.z)) > 0;
    for (const k of up ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) {
      const v = face[k]!;
      position.push(v.x, v.y, v.z);
      uv.push((v.x - p.x) * u.x + (v.z - p.z) * u.z, (Math.abs((v.x - p.x) * u.z - (v.z - p.z) * u.x) || 0) * Math.hypot(1, PEAK));
    }
  });
  parent.add(sheet(metal ? mats.solid(0x7a332b, 0.6, 0.2) : mats.surface(ROOFS[age - 1]!), position, uv));
  if (!light) return;
  const r = light.r ?? 3;
  const box = new THREE.Mesh(new THREE.BoxGeometry(r * 2, r * 0.75, r * 1.2), mats.solid(0xe9e8e2, 0.5));
  box.position.set(light.x, peak - r * 0.2, light.z);
  box.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
  parent.add(box);
}

// ------------------------------------------------------------------- fachadas

interface Skin {
  jamb: THREE.Material;
  iron: THREE.Material;
  glass: THREE.Material;
  /** Cristal con habitación detrás, y el azar que decide cuál. */
  window: THREE.Material;
  life: () => number;
  frame: THREE.Material;
  door: THREE.Material;
  shutter: THREE.Material;
}

/** Hueco con jambas y dintel. */
function opening(q: Quads, s: Skin, c: number, half: number, low: number, high: number, trim: number, fill: THREE.Material | WindowKind, seed = s.life()): void {
  if (typeof fill === 'string') q.window(s.window, c - half, c + half, low, high, 0.02, fill, seed);
  else q.pane(fill, c - half, c + half, low, high, 0.02);
  q.box(s.jamb, c - half - trim, c - half, low, high + trim, 0.08);
  q.box(s.jamb, c + half, c + half + trim, low, high + trim, 0.08);
  q.box(s.jamb, c - half, c + half, high, high + trim, 0.09);
}

function window(q: Quads, s: Skin, c: number, half: number, low: number, high: number): void {
  q.box(s.frame, c - 0.03, c + 0.03, low, high, 0.05);
  q.box(s.frame, c - half, c + half, low + (high - low) * 0.66, low + (high - low) * 0.66 + 0.05, 0.05);
}

/** Balcón volado de forja con su losa. */
function balcony(q: Quads, s: Skin, a: number, b: number, y: number, deep: number, slab: THREE.Material): void {
  q.box(slab, a - 0.05, b + 0.05, y - 0.16, y, deep + 0.05);
  for (const h of [0.08, 0.98]) {
    q.box(s.iron, a, b, y + h, y + h + 0.04, 0.035, deep - 0.035);
    for (const x of [a, b - 0.035]) q.box(s.iron, x, x + 0.035, y + h, y + h + 0.04, deep);
  }
  for (let x = a; x <= b + 0.01; x += 0.13) q.box(s.iron, x - 0.01, x + 0.01, y, y + 1, 0.02, deep - 0.03);
  for (const x of [a, b - 0.02]) for (let d = 0.13; d < deep; d += 0.13) q.box(s.iron, x, x + 0.02, y, y + 1, 0.02, d);
}

/** Reja de ventana baja, a paño salido. */
function grille(q: Quads, s: Skin, c: number, half: number, low: number, high: number): void {
  for (let x = c - half; x <= c + half + 0.01; x += (half * 2) / 6) q.box(s.iron, x - 0.012, x + 0.012, low - 0.08, high + 0.05, 0.02, 0.16);
  for (const h of [low, (low + high) / 2, high]) q.box(s.iron, c - half - 0.03, c + half + 0.03, h - 0.02, h + 0.02, 0.18);
}

/** Merlones de una torre o un lienzo. */
function battlements(q: Quads, mat: THREE.Material, len: number, y: number): void {
  const n = Math.max(1, Math.round(len / 1.7));
  const w = len / n;
  q.box(mat, 0, len, y - 0.3, y + 0.45, 0.02, -0.5);
  for (let i = 0; i < n; i += 1) {
    const c = (i + 0.5) * w;
    q.box(mat, c - 0.46, c + 0.46, y + 0.45, y + 1.35, 0.02, -0.5);
  }
}

/** Coloca una figura plana (x a lo largo, y hacia arriba) sobre un lado del edificio. */
function stick(body: THREE.Object3D, frame: ReturnType<typeof edgeFrame>, shape: THREE.Shape, material: THREE.Material, x: number, y: number, from: number, deep: number): void {
  const { origin, along, out } = frame;
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: false, curveSegments: 9 }), material);
  const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(along.x, 0, along.z), new THREE.Vector3(0, 1, 0), new THREE.Vector3(out.x, 0, out.z));
  mesh.applyMatrix4(basis.setPosition(origin.x + along.x * x + out.x * from, y, origin.z + along.z * x + out.z * from));
  body.add(mesh);
}

/** Hueco de medio punto con su rosca de dovelas. `spring` es el alto del arranque sobre `y`. */
function archway(body: THREE.Object3D, frame: ReturnType<typeof edgeFrame>, stone: THREE.Material, fill: THREE.Material, x: number, y: number, half: number, spring: number, band: number): void {
  const gap = new THREE.Shape();
  gap.moveTo(-half, 0);
  gap.lineTo(half, 0);
  gap.lineTo(half, spring);
  gap.absarc(0, spring, half, 0, Math.PI, false);
  gap.closePath();
  stick(body, frame, gap, fill, x, y, 0, 0.03);
  const rim = new THREE.Shape();
  rim.moveTo(half, 0);
  rim.lineTo(half + band, 0);
  rim.lineTo(half + band, spring);
  rim.absarc(0, spring, half + band, 0, Math.PI, false);
  rim.lineTo(-half - band, 0);
  rim.lineTo(-half, 0);
  rim.lineTo(-half, spring);
  rim.absarc(0, spring, half, Math.PI, 0, true);
  rim.closePath();
  stick(body, frame, rim, stone, x, y, 0, 0.09);
}

/** Escudo de piedra con su yelmo. */
function arms(body: THREE.Object3D, frame: ReturnType<typeof edgeFrame>, stone: THREE.Material, x: number, y: number, size: number): void {
  const shield = new THREE.Shape();
  shield.moveTo(-0.5 * size, size);
  shield.lineTo(-0.5 * size, 0.42 * size);
  shield.quadraticCurveTo(-0.45 * size, 0.1 * size, 0, 0);
  shield.quadraticCurveTo(0.45 * size, 0.1 * size, 0.5 * size, 0.42 * size);
  shield.lineTo(0.5 * size, size);
  shield.closePath();
  stick(body, frame, shield, stone, x, y, 0, 0.16);
  const helm = new THREE.Shape();
  helm.absarc(0, size * 1.16, size * 0.2, 0, Math.PI * 2, false);
  stick(body, frame, helm, stone, x, y, 0, 0.2);
  const q = new Quads().frame(frame.origin, frame.along, frame.out);
  q.box(stone, x - size * 0.03, x + size * 0.03, y + size * 0.15, y + size * 0.95, 0.2);
  q.box(stone, x - size * 0.42, x + size * 0.42, y + size * 0.55, y + size * 0.61, 0.2);
  q.build(body);
}

/** Rumbo de la fachada de San Francisco Javier: las cruces de sus torres miran a la plaza. */
const OUT_OF_COMPANY = 2.656;

/** Lo que remata un campanario: pináculos, chapitel o cúpula. */
function crownTower(body: THREE.Object3D, mats: Materials, def: BlockDef, crown: Crown | undefined): void {
  const c = { x: def.poly.reduce((s, p) => s + p.x, 0) / def.poly.length, z: def.poly.reduce((s, p) => s + p.z, 0) / def.poly.length };
  const stone = mats.surface('granite');
  const reach = Math.hypot(def.poly[0]!.x - c.x, def.poly[0]!.z - c.z);
  const turn = Math.atan2(def.poly[0]!.x - c.x, def.poly[0]!.z - c.z);
  const put = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, ry = 0): void => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.y = ry;
    body.add(mesh);
  };
  const lathe = (profile: readonly (readonly [number, number])[], material: THREE.Material, x: number, y: number, z: number, sides = 12): void => put(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), sides), material, x, y, z);
  if (crown === 'spire') {
    // Pirámide baja, de losa verdosa, con su cruz de hierro.
    const cone = new THREE.ConeGeometry(reach + 0.3, 4.2, 4).toNonIndexed();
    cone.computeVertexNormals();
    cone.setIndex(Array.from({ length: cone.getAttribute('position').count }, (_, i) => i));
    put(cone, mats.solid(0x6d6f58, 0.95), c.x, def.y1 + 2.1, c.z, turn);
    const iron = mats.solid(0x23262a, 0.5, 0.5);
    put(new THREE.BoxGeometry(0.06, 1.5, 0.06), iron, c.x, def.y1 + 4.8, c.z, turn);
    put(new THREE.BoxGeometry(0.75, 0.06, 0.06), iron, c.x, def.y1 + 5.15, c.z, OUT_OF_COMPANY);
  } else if (crown === 'dome') {
    const r = reach * 0.66;
    lathe([[r + 0.15, 0], [r + 0.15, 0.6], [r, 0.7], ...Array.from({ length: 8 }, (_, i) => [r * Math.cos(((i + 1) / 9) * Math.PI / 2), 0.7 + r * Math.sin(((i + 1) / 9) * Math.PI / 2)] as [number, number]), [0.45, 0.7 + r], [0.45, 1.7 + r], [0.6, 1.8 + r], [0, 2.6 + r]], mats.solid(0xa9764f, 0.9), c.x, def.y1, c.z, 20);
  }
  for (const p of crown === 'finials' ? def.poly : []) {
    // Pináculo torneado en cada esquina.
    const [x, z] = [p.x + (c.x - p.x) * 0.1, p.z + (c.z - p.z) * 0.1];
    lathe([[0.42, 0], [0.42, 0.8], [0.2, 1], [0.16, 2], [0.55, 2.35], [0.55, 2.55], [0.12, 2.8], [0, 3.3]], stone, x, def.y1, z);
  }
}

/** Lo que bajan los pilares por debajo de la cota de la casa: la calle puede ir en cuesta. */
const BURIED = 2.5;

/** Frente de arcos entre pilares. Devuelve los pilares, en metros a lo largo del lado. */
function arches(body: THREE.Object3D, mat: THREE.Material, trim: THREE.Material, frame: ReturnType<typeof edgeFrame>, y0: number, top: number, thick: number, bay: number): { at: number; w: number }[] {
  const { origin, along, out, len } = frame;
  const w = thick;
  const n = Math.max(1, Math.round((len - w) / bay));
  const span = (len - w) / n;
  const r = (span - w) / 2;
  const rise = Math.min(r, 1.35);
  const spring = top - y0 - rise - 0.32;
  const face = new THREE.Shape();
  face.moveTo(0, -BURIED);
  const piers: { at: number; w: number }[] = [];
  for (let i = 0; i <= n; i += 1) {
    const a = i * span;
    piers.push({ at: a + w / 2, w });
    face.lineTo(a, -BURIED);
    face.lineTo(a + w, -BURIED);
    if (i === n) break;
    face.lineTo(a + w, spring);
    face.absellipse(a + w + r, spring, r, rise, Math.PI, 0, true, 0);
    face.lineTo(a + span, spring);
  }
  face.lineTo(len, top - y0);
  face.lineTo(0, top - y0);
  face.closePath();
  const wall = new THREE.Mesh(new THREE.ExtrudeGeometry(face, { depth: thick, bevelEnabled: false, curveSegments: 14 }), mat);
  const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(along.x, 0, along.z), new THREE.Vector3(0, 1, 0), new THREE.Vector3(out.x, 0, out.z));
  wall.applyMatrix4(basis.setPosition(origin.x - out.x * thick, y0, origin.z - out.z * thick));
  body.add(wall);
  const q = new Quads().frame(origin, along, out);
  for (const p of piers) {
    q.box(trim, p.at - w / 2 - 0.05, p.at + w / 2 + 0.05, y0 - BURIED, y0 + 0.35, 0.05);
    q.box(trim, p.at - w / 2 - 0.07, p.at + w / 2 + 0.07, y0 + spring - 0.14, y0 + spring, 0.07);
  }
  q.build(body);
  return piers;
}

/**
 * Tramos del lado `edge` sin pared a pie de calle, porque por ahí se entra al soportal: el bajo se retira
 * (`notch.poly`) y solo queda el piso de encima. En el lado de los arcos no hay ninguno.
 */
export function arcadeGaps(poly: readonly Vec2[], flats: FlatsDef, edge: number): [number, number][] {
  const { notch } = flats;
  if (!notch?.arcade || notch.edge === edge) return [];
  const { origin, along, out, len } = edgeFrame(poly, edge);
  const gaps: [number, number][] = [];
  const n = Math.max(1, Math.ceil(len / 0.1));
  for (let i = 0; i < n; i += 1) {
    const [a, b] = [(i * len) / n, ((i + 1) * len) / n];
    const s = (a + b) / 2;
    if (pointInPolygon(origin.x + along.x * s - out.x * 0.12, origin.z + along.z * s - out.z * 0.12, notch.poly)) continue;
    const last = gaps[gaps.length - 1];
    if (last && Math.abs(last[1] - a) < 1e-6) last[1] = b;
    else gaps.push([a, b]);
  }
  // Un hueco de un palmo es el canto de la esquina, no un paso.
  return gaps.filter(([a, b]) => b - a > 0.5);
}

/** Fachadas de una pieza del casco viejo. Devuelve los pilares del soportal, si lo tiene. */
export function dressOld(body: THREE.Object3D, mats: Materials, def: BlockDef, flats: FlatsDef, style: OldStyle, street: Ground, open: ReadonlySet<LocalDef> = new Set()): { poly: Vec2[]; top: number }[] {
  if (flats.faculty?.landmark === 'sanjuan') return dressSanJuan(body, mats, def, flats.faculty.rank ?? 0, street);
  const rnd = mulberry32(def.id * 131 + 7);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)]!;
  const quads = new Quads();
  const granite = mats.surface('granite');
  const stone = mats.surface('ashlar');
  const wall = oldWall(mats, def, style);
  const painted = mats.solid(rnd() < 0.5 ? 0xe2d3b2 : 0xf3efe6, 0.9);
  const skin: Skin = {
    jamb: style === 'old' && rnd() < 0.45 ? painted : granite,
    iron: mats.solid(0x1f2224, 0.5, 0.55),
    glass: mats.solid(0x2f3b42, 0.16, 0.25),
    window: mats.window,
    life: mulberry32(def.id * 977 + 5),
    frame: mats.solid(pick(SHUTTERS), 0.7),
    door: mats.timber(pick(DOORS)),
    shutter: mats.solid(pick(SHUTTERS), 0.75),
  };
  const dark = mats.solid(0x17191b, 0.7);
  /** Casa corriente, de color o encalada. */
  const plain = style === 'old' || style === 'white';
  const wear = mulberry32(def.id * 613 + 29);
  const wired = plain && wear() < 0.6;
  const { base } = flats;
  const pillars: { poly: Vec2[]; top: number }[] = [];
  const seenSides = def.poly.map((_, i) => ({ i, len: edgeFrame(def.poly, i).len })).filter(({ i }) => (flats.seen[i] ?? -1) >= 0).sort((a, b) => b.len - a.len);
  const main = seenSides.find(({ i }) => flats.seen[i] === 0)?.i ?? -1;
  const lean = (flats.beside ?? []).map((b) => ({ poly: b.poly, at: roofOver(b.poly, b.y1).at }));
  const [ground, storey] = STOREYS[style] ?? [0, 0];

  const arcade = flats.notch?.arcade ?? 0;
  if (arcade > 0) {
    const edge = flats.notch!.edge;
    const frame = edgeFrame(def.poly, edge);
    const thick = style === 'townhall' ? 0.8 : 0.55;
    const top = arcadeTop(flats, style);
    for (const p of arches(body, style === 'townhall' ? stone : rnd() < 0.4 ? granite : wall, granite, frame, base, top, thick, style === 'townhall' ? 5.6 : 3.3)) {
      const c = { x: frame.origin.x + frame.along.x * p.at - frame.out.x * (thick / 2), z: frame.origin.z + frame.along.z * p.at - frame.out.z * (thick / 2) };
      pillars.push({ poly: rectPolygon(c.x, c.z, p.w, thick, Math.atan2(-frame.along.z, frame.along.x)), top });
    }
    // Fondo del soportal: puertas y escaparates.
    const inner = edgeFrame(flats.notch!.poly, edge);
    const under = footing(street, inner);
    quads.frame(inner.origin, inner.along, inner.out);
    const n = Math.max(1, Math.floor(inner.len / 3));
    const mine = (flats.locals ?? []).filter((l) => l.edge === edge);
    for (const local of mine) {
      dressLocal(body, quads, mats, inner, under, street, base + 3.2, local, open.has(local));
      arcadeBoard(body, quads, mats, frame, top, local);
    }
    quads.frame(inner.origin, inner.along, inner.out);
    for (let k = 0; k < n; k += 1) {
      const c = ((k + 0.5) * inner.len) / n;
      const shop = rnd() < (flats.fronts ? 1 : 0.6) && style !== 'townhall' && sells(flats, edge, c);
      const floor = under(c - 1.05, c + 1.05).high;
      if (base + 2.5 - floor < 1.8 || mine.some((l) => c + 1.2 > l.a && c - 1.2 < l.b)) continue;
      const seed = skin.life();
      opening(quads, skin, c, shop ? 1.05 : 0.75, floor + (shop ? 0.4 : 0.03), base + 2.5, 0.16, shop ? insideOf(tradeAt(def.id, edge, k).kind) : skin.door, seed);
      if (shop) {
        const { kind, name } = tradeAt(def.id, edge, k);
        quads.box(mats.solid(lookFor(kind, name).board, 0.6), c - 1.2, c + 1.2, base + 2.62, base + 3.05, 0.1);
        hang(body, inner, name, lookFor(kind, name), c, base + 2.835, 2.4, 0.4, 0.105);
        shine(quads, mats, inner, street, c - 1.05, c + 1.05, insideOf(kind), seed);
        quads.box(skin.frame, c - 0.03, c + 0.03, floor + 0.4, base + 2.5, 0.06);
      }
    }
  }

  def.poly.forEach((_, i) => {
    const bare = style === 'tower' || style === 'rampart' || style === 'belfry';
    const { crown } = flats;
    // Una torre asoma por encima de lo que tenga pegado.
    const from = bare ? 0 : flats.seen[i] ?? -1;
    if (from < 0) return;
    const frame = edgeFrame(def.poly, i);
    const { origin, along, out, len } = frame;
    quads.frame(origin, along, out);
    /** Calle ante cada tramo de este lado: cada puerta arranca de la suya. */
    const foot = footing(from > 0 && lean.length > 0 ? (x, z) => Math.max(street(x, z), ...lean.map((r) => (pointInPolygon(x, z, r.poly) ? r.at({ x, z }) : -Infinity))) : street, frame);
    // En un soportal el local está al fondo, no en los arcos.
    const locals = arcade > 0 && flats.notch!.edge === i ? [] : (flats.locals ?? []).filter((l) => l.edge === i);
    const taken = [...spansOf(locals, i), ...arcadeGaps(def.poly, flats, i)];
    const middle = foot(len / 2 - Math.min(1.2, len / 2), len / 2 + Math.min(1.2, len / 2));
    if (bare) {
      if (style === 'belfry') {
        const trim = crown === 'spire' ? mats.solid(0x9a8768, 0.95) : crown === 'dome' ? granite : stone;
        const bell = def.y1 - Math.min(5.2, len * 0.72);
        for (let y = def.y0; y < def.y1 - 0.3; y += 0.62) {
          const w = Math.round(y / 0.62) % 2 ? 0.8 : 0.55;
          quads.box(trim, 0, w, y, y + 0.6, 0.04);
          quads.box(trim, len - w, len, y, y + 0.6, 0.04);
        }
        quads.box(granite, -0.1, len + 0.1, bell - 0.5, bell - 0.2, 0.18);
        quads.box(granite, -0.2, len + 0.2, def.y1 - 0.4, def.y1 + 0.02, 0.35);
        // Vanos de campanas; en la casa de la cúpula, ventanas.
        const spots = len > 6.8 ? [0.32, 0.68] : [0.5];
        for (const t of spots) {
          archway(body, frame, granite, dark, len * t, bell + 0.2, len * (spots.length > 1 ? 0.12 : 0.17), len * 0.27, 0.22);
          if (crown !== 'dome') quads.box(mats.solid(0x6a5a36, 0.45, 0.6), len * t - len * 0.075, len * t + len * 0.075, bell + 0.75, bell + 0.75 + len * 0.17, 0.08);
        }
        if (crown === 'dome') for (const f of [0.35, 0.58]) opening(quads, { ...skin, jamb: granite }, len / 2, 0.6, base + (def.y1 - base) * f, base + (def.y1 - base) * f + 1.9, 0.25, skin.glass);
        else if (crown === 'spire') for (const f of [0.46, 0.6, 0.72]) opening(quads, { ...skin, jamb: granite }, len * 0.8, 0.2, base + (def.y1 - base) * f, base + (def.y1 - base) * f + 0.45, 0.16, dark);
        else opening(quads, { ...skin, jamb: granite }, len / 2, 0.2, base + (def.y1 - base) * 0.45, base + (def.y1 - base) * 0.45 + 1.3, 0.2, dark);
        return;
      }
      if (crown === 'ivy') {
        body.add(ivySheet(mats, frame, base + 1.4, def.y1 + 0.1, def.id * 7 + i));
        battlements(quads, wall, len, def.y1);
        return;
      }
      if (crown === 'round') {
        quads.box(stone, 0, len, def.y1 - 0.35, def.y1, 0.1);
        return;
      }
      if (style === 'tower' || i % 2 === 0 || len > 1.9) battlements(quads, wall, len, def.y1);
      if (style === 'rampart' || crown === 'adobe') return;
      // Esquinas de sillar y saeteras.
      for (let y = def.y0; y < def.y1 - 0.3; y += 0.62) {
        const w = Math.round(y / 0.62) % 2 ? 0.75 : 0.5;
        quads.box(stone, 0, w, y, y + 0.6, 0.03);
        quads.box(stone, len - w, len, y, y + 0.6, 0.03);
      }
      const tall = def.y1 - base;
      if (len > 5) for (const f of [0.42, 0.7]) opening(quads, { ...skin, jamb: stone }, len / 2, f > 0.6 ? 0.42 : 0.16, base + tall * f, base + tall * f + 1.5, 0.22, dark);
      if (tall > 20 && len > 6) {
        // Matacanes de la torre de Bujaco: uno al centro, bajo las almenas, y otro a media altura junto a la esquina.
        for (const [c, y] of [[len / 2, def.y1 - 1.5], [len - 2.2, base + tall * 0.36]] as const) {
          for (const x of [-1.2, -0.4, 0.4, 1.2]) {
            quads.box(stone, c + x - 0.16, c + x + 0.16, y - 0.9, y - 0.45, 0.35);
            quads.box(stone, c + x - 0.16, c + x + 0.16, y - 0.45, y, 0.7);
          }
          quads.box(wall, c - 1.45, c + 1.45, y, y + 1.5, 0.25, 0.5);
          for (const s of [-1, 1]) quads.box(wall, c + s * 1.32 - 0.13, c + s * 1.32 + 0.13, y, y + 1.5, 0.5);
        }
      }
      return;
    }
    if (crown === 'porch') {
      // Ermita de la Paz: porche de arcos con rejas y espadaña pequeña.
      const feet = flats.feet ?? [];
      const front = feet[i] === Math.min(...feet);
      const spans = Math.max(1, Math.floor(len / 3.4));
      const gate = ((Math.floor(spans / 2) + 0.5) * len) / spans;
      plinth(quads, granite, 0, len, foot, 0.35, 0.06, front ? [[gate - 1.15, gate + 1.15]] : []);
      quads.box(granite, -0.1, len + 0.1, def.y1 - 0.3, def.y1 + 0.03, 0.24);
      // Los tres arcos miran a la plaza, a nivel; el costado de la escalinata es muro liso.
      if (!front) return;
      for (let k = 0; k < spans; k += 1) {
        const c = ((k + 0.5) * len) / spans;
        archway(body, frame, granite, dark, c, base, 1.15, 1.9, 0.38);
        const step = k === Math.floor(spans / 2) ? 0.04 : 0.95;
        // Los arcos de los lados se cierran con un murete bajo la reja.
        if (step > 0.5) quads.box(granite, c - 1.15, c + 1.15, base - 0.1, base + step, 0.08);
        for (let x = -1.05; x < 1.1; x += 0.21) quads.box(skin.iron, c + x - 0.014, c + x + 0.014, base + step, base + 1.9 + Math.sqrt(1.3 - x * x), 0.07);
        for (const h of [step + 0.1, 1.95]) quads.box(skin.iron, c - 1.13, c + 1.13, base + h, base + h + 0.05, 0.075);
      }
      const c = len / 2;
      quads.box(granite, c - 0.75, c + 0.75, def.y1, def.y1 + 1.9, 0.05, -1.4);
      quads.box(granite, c - 0.95, c + 0.95, def.y1 + 1.9, def.y1 + 2.1, 0.16, -1.55);
      quads.box(dark, c - 0.28, c + 0.28, def.y1 + 0.7, def.y1 + 1.6, 0.08, -1.4);
      return;
    }
    if (style === 'theatre') {
      theatre(body, quads, mats, skin, frame, { base, foot, top: def.y1, front: len > 5 && len < 9, open: from === 0 });
      return;
    }
    // La portada de San Francisco Javier la pone `compania`, en monuments.ts.
    if (crown === 'jesuit' && len > 18 && len < 21 && Math.abs(out.x - 0.467) < 0.1 && out.z < 0) return;
    // La de la ermita de los Mártires, `martires`.
    if (crown === 'martyrs' && i === main) return;
    if (style === 'church' || style === 'chapel') {
      const tall = def.y1 - base;
      plinth(quads, granite, 0, len, foot, 0.7, 0.08, i === main ? [[len / 2 - 1.65, len / 2 + 1.65]] : []);
      const sill = middle.high;
      quads.box(stone, -0.1, len + 0.1, def.y1 - 0.4, def.y1 + 0.05, 0.28);
      if (style === 'church' && len > 5) for (const x of len > 12 ? [0, len / 2 - 0.5, len - 1] : [0, len - 1]) {
        if (i === main && x > 0 && x < len - 1.1) continue;
        quads.box(stone, x, x + 1, Math.min(base, foot(x, x + 1).low) - 0.6, def.y1 - 1.6, 0.8);
        quads.box(granite, x - 0.06, x + 1.06, def.y1 - 1.6, def.y1 - 1.4, 0.86);
      }
      if (i === main) {
        const h = Math.min(tall * 0.42, 4.6);
        archway(body, frame, granite, skin.door, len / 2, sill, 1.15, h * 0.72 - 1.1, 0.5);
        quads.box(granite, len / 2 - 2.1, len / 2 + 2.1, sill + h * 0.72 + 0.5, sill + h * 0.72 + 0.8, 0.35);
        for (const x of [-1.85, 1.85]) quads.box(granite, len / 2 + x - 0.2, len / 2 + x + 0.2, middle.low - 0.3, sill + h * 0.72 + 0.5, 0.25);
        if (crown === 'gable') {
          // Espadaña de dos huecos con su cruz.
          const wide = Math.min(4.4, len * 0.7);
          quads.box(stone, len / 2 - wide / 2, len / 2 + wide / 2, def.y1 - 0.2, def.y1 + 3.4, 0.05, -0.75);
          quads.box(granite, len / 2 - wide / 2 - 0.15, len / 2 + wide / 2 + 0.15, def.y1 + 3.4, def.y1 + 3.65, 0.18, -0.9);
          quads.box(stone, len / 2 - wide * 0.28, len / 2 + wide * 0.28, def.y1 + 3.65, def.y1 + 4.4, 0.05, -0.75);
          quads.box(skin.iron, len / 2 - 0.05, len / 2 + 0.05, def.y1 + 4.4, def.y1 + 5.4, -0.3, -0.4);
          quads.box(skin.iron, len / 2 - 0.32, len / 2 + 0.32, def.y1 + 4.95, def.y1 + 5.05, -0.3, -0.4);
          for (const t of [-0.24, 0.24]) {
            archway(body, frame, granite, dark, len / 2 + wide * t, def.y1 + 0.7, wide * 0.13, 1.2, 0.14);
            quads.box(mats.solid(0x6a5a36, 0.45, 0.6), len / 2 + wide * t - wide * 0.08, len / 2 + wide * t + wide * 0.08, def.y1 + 1.15, def.y1 + 1.8, 0.14);
          }
        }
        if (style === 'church') opening(quads, { ...skin, jamb: granite }, len / 2, 0.9, base + tall * 0.6, base + tall * 0.6 + 1.8, 0.3, skin.glass);
      } else if (len > 4) {
        const n = Math.max(1, Math.floor(len / 7));
        for (let k = 0; k < n; k += 1) opening(quads, { ...skin, jamb: granite }, ((k + 0.28) * len) / n + (n === 1 ? len * 0.02 : 0), 0.35, base + tall * 0.5, base + tall * 0.5 + 2.4, 0.2, dark);
      }
      return;
    }

    if (style === 'manor') {
      const n = len < 2 ? 0 : Math.max(1, Math.floor(len / 4.6));
      const step = len / Math.max(1, n);
      for (let y = Math.min(base, foot(0, len).low); y < def.y1 - 0.5; y += 0.62) {
        const w = Math.round(y / 0.62) % 2 ? 0.7 : 0.45;
        if (len < 2) break;
        quads.box(granite, 0, w, y, y + 0.6, 0.035);
        quads.box(granite, len - w, len, y, y + 0.6, 0.035);
      }
      const ceiling = base + ground;
      for (const local of locals) dressLocal(body, quads, mats, frame, foot, street, ceiling, local, open.has(local));
      const room = (x0: number, x1: number): boolean => taken.every(([p, q]) => x1 <= p || x0 >= q);
      const portal = i === main ? doorway(n, Math.floor(n / 2), (k) => !room((k + 0.5) * step - 1.9, (k + 0.5) * step + 1.9) ? -99 : ceiling - foot((k + 0.5) * step - 1.2, (k + 0.5) * step + 1.2).high, 3.9) : -1;
      if (from === 0) for (let k = 0; k < n; k += 1) {
        const c = (k + 0.5) * step;
        if (!room(c - (k === portal ? 1.9 : 0.75), c + (k === portal ? 1.9 : 0.75))) continue;
        if (k === portal && len > 4) {
          notePortal(def.id, i, frame, c);
          const under = foot(c - 1.2, c + 1.2);
          const sill = under.high;
          const spring = Math.min(1.75, Math.max(0.95, ceiling - sill - 2.05));
          archway(body, frame, granite, skin.door, c, sill, 1.15, spring, 0.72);
          quads.box(granite, c - 1.6, c + 1.6, under.low - 0.4, sill + 0.06, 0.25);
          quads.box(skin.iron, c - 0.012, c + 0.012, sill + 0.1, sill + spring + 1.05, 0.05);
          if (def.y1 - sill > 6) {
            // Alfiz y escudo sobre la portada.
            for (const x of [-2, 2]) if (len > 5) quads.box(granite, c + x - 0.08, c + x + 0.08, sill + 1.9, sill + 4, 0.12);
            if (len > 5) quads.box(granite, c - 2.08, c + 2.08, sill + 4, sill + 4.16, 0.14);
          }
          continue;
        }
        if (rnd() > 0.5) continue;
        const half = 0.4 + rnd() * 0.12;
        const low = Math.max(base + 1.7, foot(c - half, c + half).high + 1.2);
        const high = Math.min(low + 1.1, ceiling - 0.5);
        if (high - low < 0.5) continue;
        opening(quads, skin, c, half, low, high, 0.22, dark);
        grille(quads, skin, c, half + 0.05, low, high);
      }
      for (let f = Math.max(1, from); f < flats.floors; f += 1) {
        const y = base + ground + (f - 1) * storey;
        for (let k = 0; k < n; k += 1) {
          const c = (k + 0.5) * step;
          if (step < 1.8) continue;
          const rise = y - foot(c - 0.7, c + 0.7).high;
          if (rise < -0.4) continue;
          if (k === portal && f === 1) {
            // Sobre la puerta, ventana noble entre dos escudos.
            opening(quads, skin, c, 0.6, y + 0.5, y + 2.2, 0.3, 'home');
            window(quads, skin, c, 0.6, y + 0.5, y + 2.2);
            quads.box(granite, c - 1.05, c + 1.05, y + 2.5, y + 2.66, 0.24);
            if (len > 6) for (const x of [-1.7, 1.7]) arms(body, frame, granite, c + x, y + 0.7, 0.95);
            else arms(body, frame, granite, c, y + 2.75, 0.7);
            continue;
          }
          const kind = rnd();
          if (kind < 0.24) continue;
          if (kind < 0.42) {
            // Ajimez: dos arquillos con parteluz.
            for (const s of [-0.36, 0.36]) archway(body, frame, granite, dark, c + s, y + 0.7, 0.27, 1.05, 0.1);
            quads.box(granite, c - 0.95, c + 0.95, y + 0.55, y + 0.7, 0.16);
            quads.box(granite, c - 0.95, c + 0.95, y + 2.2, y + 2.34, 0.14);
            continue;
          }
          const iron = kind > 0.86 && rise > 2.2;
          const low = iron ? y + 0.05 : y + 0.75;
          opening(quads, skin, c, 0.5, low, y + 2.15, 0.24, 'home');
          window(quads, skin, c, 0.5, low, y + 2.15);
          if (iron) balcony(quads, skin, c - 0.85, c + 0.85, y, 0.5, granite);
          else quads.box(granite, c - 0.72, c + 0.72, low - 0.14, low, 0.14);
        }
      }
      quads.box(granite, -0.05, len + 0.05, def.y1 - 0.28, def.y1 - 0.02, 0.3);
      if (crown === 'crest') {
        // Crestería: antepecho calado con flameros.
        quads.box(granite, 0, len, def.y1, def.y1 + 0.22, 0.12, -0.35);
        quads.box(granite, 0, len, def.y1 + 1, def.y1 + 1.2, 0.12, -0.35);
        for (let x = 0.2; x < len; x += 0.62) quads.box(granite, x, x + 0.3, def.y1 + 0.22, def.y1 + 1, 0.05, -0.25);
        const posts = Math.max(1, Math.round(len / 3.2));
        for (let k = 0; k <= posts; k += 1) {
          const x = (k * len) / posts;
          for (const [w, a, b] of [[0.26, 1.2, 1.6], [0.16, 1.6, 2], [0.24, 2, 2.3], [0.1, 2.3, 2.75]] as const) quads.box(granite, x - w, x + w, def.y1 + a, def.y1 + b, w - 0.12, -w - 0.12);
        }
      }
      return;
    }

    const gap = flats.notch?.edge === i ? [len - flats.notch.to, len - flats.notch.from] as const : null;
    const clear = (x0: number, x1: number): boolean => (!gap || x1 <= gap[0] + 0.01 || x0 >= gap[1] - 0.01) && taken.every(([p, q]) => x1 <= p + 0.01 || x0 >= q - 0.01);
    const hall = style === 'townhall';
    const n = len < 2 ? 0 : Math.max(1, Math.floor((len - 0.5) / (plain ? 2.6 : hall ? 5.6 : 3.8)));
    const step = len / Math.max(1, n);
    const topline = def.y1;
    const doors: [number, number][] = [...taken];
    // Esquinas de sillar en las casas de más porte.
    if (style === 'palace' || def.id % 4 === 0) {
      for (const x of [0, len - 0.4]) quads.box(granite, x, x + 0.4, gap ? base + 3.3 : Math.min(base, foot(0, len).low), topline, 0.035);
    }
    if (from === 0) {
      const ceiling = base + ground;
      for (const local of locals) dressLocal(body, quads, mats, frame, foot, street, ceiling, local, open.has(local));
      quads.frame(origin, along, out);
      const tallest = style === 'palace' ? 2.9 : 2.35;
      const fits = (k: number): number => {
        const c = (k + 0.5) * step;
        return clear(c - 1.35, c + 1.35) ? ceiling - foot(c - 0.7, c + 0.7).high : -99;
      };
      const portal = i === main ? doorway(n, Math.floor(rnd() * n), fits, tallest + 0.45) : -1;
      for (let k = 0; k < n; k += 1) {
        const c = (k + 0.5) * step;
        const room = Math.min(step / 2 - 0.25, 1.15);
        if (!clear(c - room - 0.2, c + room + 0.2) || room < 0.35) continue;
        const under = foot(c - room, c + room);
        const sill = under.high;
        const free = ceiling - sill;
        if (k === portal || (flats.trade && rnd() < 0.15 && free > 2.6 && !(flats.fronts && sells(flats, i, c)))) {
          if (k === portal) notePortal(def.id, i, frame, c);
          const half = style === 'palace' ? 0.95 : 0.62;
          if (plain) doorside(quads, mats, c, half + 0.12, sill, foot, len, wear, taken);
          const tall = Math.min(tallest, Math.max(1.95, free - 0.4));
          doors.push([c - Math.min(half, room), c + Math.min(half, room)]);
          opening(quads, skin, c, Math.min(half, room), sill, sill + tall, style === 'palace' ? 0.55 : 0.2, skin.door);
          quads.box(granite, c - half - 0.15, c + half + 0.15, under.low - 0.4, sill + 0.1, 0.22);
          quads.box(skin.iron, c - 0.012, c + 0.012, sill + 0.1, sill + tall - 0.05, 0.04);
          continue;
        }
        if (flats.trade && rnd() < (flats.fronts ? 1 : 0.8) && free > 2.6 && sells(flats, i, c)) {
          const lift = Math.min(0, free - 3.15);
          const top = sill + lift;
          // Comercio de toda la vida: escaparate de madera y rótulo.
          const trade = tradeAt(def.id, i, k);
          const board = mats.solid(lookFor(trade.kind, trade.name).board, 0.6);
          rnd();
          const seed = skin.life();
          opening(quads, skin, c, room, sill + 0.42, top + 2.45, 0.12, insideOf(trade.kind), seed);
          quads.box(skin.frame, c - 0.04, c + 0.04, sill + 0.42, top + 2.45, 0.07);
          quads.box(board, c - room - 0.12, c + room + 0.12, top + 2.55, base + 3.02, 0.14);
          rnd();
          hang(body, frame, trade.name, lookFor(trade.kind, trade.name), c, (top + 2.55 + base + 3.02) / 2, room * 2 + 0.2, Math.min(0.42, Math.max(0.2, base + 0.47 - top)), 0.145);
          shine(quads, mats, frame, street, c - room, c + room, insideOf(trade.kind), seed);
          if (rnd() < 0.25) quads.box(mats.cloth(pick([0x2f6f5c, 0x7b2d2a, 0xd3c08a])), c - room, c + room, top + 2.4, top + 2.55, 0.9);
          continue;
        }
        if (rnd() < 0.22) continue;
        const half = Math.min(0.5, room);
        // Las ventanas van a nivel; en cuesta, la calle se acerca a ellas y las de arriba se acortan.
        const low = Math.max(base + 1.05, sill + 0.85);
        const high = Math.min(low + 1.3, ceiling - 0.4);
        for (const [a, b] of base - sill > 2.2 ? [[low, high], [sill + 1.1, sill + 2.2]] as const : [[low, high]] as const) {
          if (b - a < 0.5) continue;
          opening(quads, skin, c, half, a, b, 0.14, 'home');
          window(quads, skin, c, half, a, b);
          grille(quads, skin, c, half + 0.05, a, b);
        }
      }
    }
    const balconies = style === 'white' ? rnd() < 0.3 : style !== 'old' || rnd() < 0.8;
    const bow = style === 'old' && rnd() < 0.14 ? Math.floor(rnd() * n) : -1;
    for (let f = Math.max(1, from); f < flats.floors; f += 1) {
      const y = base + ground + (f - 1) * storey;
      if (!plain) for (const [a, b] of above(len, foot, y - 0.14, 1.2)) if (b - a > 2 || b - a === len) quads.box(granite, a, b, y - 0.14, y + 0.06, 0.12);
      const attic = f === flats.floors - 1 && f > 1 && plain;
      for (let k = 0; k < n; k += 1) {
        const c = (k + 0.5) * step;
        const half = Math.min(plain ? 0.52 : 0.68, step / 2 - 0.25);
        if (half < 0.3) continue;
        const rise = y - foot(c - half, c + half).high;
        // El piso que queda por debajo de la calle no tiene huecos.
        if (rise < -0.5) continue;
        if (hall) {
          // Balcón con guardapolvo de frontón y, encima, el ventanuco del desván.
          const tall = y + 2.9;
          if (rise < 1.6) {
            // Por detrás la calle llega a la planta noble: portón a pie de calle, sin balcón.
            const under = foot(c - 1.1, c + 1.1);
            const top = Math.max(tall, under.high + 2.5);
            doors.push([c - 0.95, c + 0.95]);
            opening(quads, { ...skin, jamb: granite }, c, 0.85, under.high, top, 0.32, skin.door);
            quads.box(skin.iron, c - 0.012, c + 0.012, under.high + 0.1, top - 0.05, 0.04);
            quads.box(granite, c - 1.2, c + 1.2, under.low - 0.4, under.high + 0.08, 0.25);
            quads.box(granite, c - 1.25, c + 1.25, top + 0.24, top + 0.38, 0.34);
            continue;
          }
          opening(quads, skin, c, 0.72, y + 0.04, tall, 0.26, 'office');
          window(quads, skin, c, 0.72, y + 0.04, tall);
          const peak = new THREE.Shape([new THREE.Vector2(-1.2, 0), new THREE.Vector2(1.2, 0), new THREE.Vector2(0, 0.62)]);
          stick(body, frame, peak, granite, c, tall + 0.36, 0, 0.3);
          quads.box(granite, c - 1.25, c + 1.25, tall + 0.24, tall + 0.38, 0.34);
          opening(quads, skin, c, 0.62, topline - 1.75, topline - 1.05, 0.14, 'office');
          if (!gap) balcony(quads, skin, c - 1.05, c + 1.05, y, 0.6, granite);
          continue;
        }
        if (attic && def.id % 2) {
          opening(quads, skin, c, half * 0.8, y + 0.9, y + 1.75, 0.12, 'home');
          window(quads, skin, c, half * 0.8, y + 0.9, y + 1.75);
          continue;
        }
        const high = y + (plain ? 2.25 : 2.7);
        if (k === bow) {
          // Mirador acristalado de madera blanca.
          const white = mats.solid(0xf0ece2, 0.7);
          const [a, b] = [c - half - 0.25, c + half + 0.25];
          quads.box(white, a, b, y - 0.1, high + 0.25, 0.7);
          for (let x = a + 0.08; x < b - 0.2; x += (b - a - 0.08) / 3) quads.window(skin.window, x, x + (b - a) / 3 - 0.1, y + 0.8, high, 0.72, 'home', skin.life());
          continue;
        }
        const door = balconies && !(attic && rnd() < 0.5) && rise > 2.2 && !(f === 1 && overLocal(flats.locals, i, c, half + 0.24));
        const low = door ? y + 0.04 : y + 0.95;
        opening(quads, skin, c, half, low, high, plain ? 0.14 : 0.24, 'home');
        rnd();
        window(quads, skin, c, half, low, high);
        if (rnd() < 0.4) for (const s of [-1, 1]) quads.box(skin.shutter, s < 0 ? c - half : c + half * 0.5, s < 0 ? c - half * 0.5 : c + half, low, high, 0.04);
        if (door) balcony(quads, skin, c - half - 0.24, c + half + 0.24, y, plain ? 0.42 : 0.6, granite);
        else quads.box(granite, c - half - 0.12, c + half + 0.12, low - 0.1, low, 0.14);
        if (!plain) quads.box(granite, c - half - 0.4, c + half + 0.4, high + 0.24, high + 0.4, 0.26);
        // Macetas colgadas en la cal.
        if (style === 'white' && !door && rnd() < 0.6) for (const x of [-0.75, 0.75]) {
          quads.box(mats.solid(0x2f64a8, 0.7), c + x - 0.1, c + x + 0.1, y + 0.7, y + 0.9, 0.2);
          quads.plant(mats.foliage('flower'), c + x, y + 0.82, 0.13, 0.46, 0.4);
        }
        // Tiestos en la barandilla.
        if (door && rnd() < 0.3) for (const x of [-0.35, 0, 0.35]) {
          quads.box(mats.solid(0xa2553a, 0.9), c + x - 0.09, c + x + 0.09, y, y + 0.18, 0.2, 0.18);
          quads.plant(mats.foliage('flower'), c + x, y + 0.1, 0.28, 0.42, 0.4);
        }
      }
    }
    // Media casa encalada lleva un zócalo pintado hasta la cintura; las demás, el de granito.
    const dado = style === 'old' && !flats.limed && (def.id * 29) % 11 < 6 ? DADOS[(def.id * 7) % DADOS.length]! : null;
    if (from === 0 && !gap) plinth(quads, dado === null ? granite : mats.plasterTinted(dado), 0, len, foot, dado !== null ? 0.95 + ((def.id * 3) % 5) * 0.1 : style === 'palace' ? 0.9 : 0.55, dado === null ? 0.05 : 0.025, doors);
    // Alguna casa tiene una buganvilla o una hiedra que trepa por la esquina y se abre bajo el alero del primer piso.
    if (i === main && !gap && locals.length === 0 && !hall && len > 4.5 && (def.id * 13) % 17 < 2) {
      const left = (def.id >> 2) % 2 === 0;
      body.add(...climber(mats, frame, left ? 0.35 : len - 0.35, foot(left ? 0 : len - 0.7, left ? 0.7 : len).low, Math.min(base + ground + 0.1, topline - 0.4), (left ? 1 : -1) * Math.min(3.2, len * 0.45), (def.id * 13) % 17 === 0 || plain, def.id));
    }
    // Cornisa, canalón y bajante.
    quads.box(plain ? painted : granite, -0.05, len + 0.05, topline - 0.24, topline - 0.02, plain ? 0.2 : 0.42);
    if (plain) gutter(quads, mats, len, topline - 0.02, 0.2);
    if (wired && from === 0 && !gap && locals.length === 0 && def.y1 - base > ground + 2) cables(quads, mats, len, Math.min(base + ground + 0.12, topline - 0.5), wear, foot, taken);
    if (len > 5 && plain) {
      const zinc = mats.solid(0x7d7a72, 0.5, 0.4);
      quads.box(zinc, len - 0.2, len - 0.1, gap ? base + 3.3 : foot(len - 0.3, len).high + 0.2, topline - 0.2, 0.13);
    }
    if (style === 'townhall' && gap) {
      // Frontón con el escudo y el reloj, y banderas en el balcón corrido.
      const c = len / 2;
      balcony(quads, skin, 0.2, len - 0.2, base + ground, 1, granite);
      // Balaustrada de granito y, al centro, el cuerpo del reloj.
      quads.box(granite, 0, len, topline, topline + 0.22, 0.3, -0.3);
      quads.box(granite, 0, len, topline + 1, topline + 1.18, 0.3, -0.3);
      for (let x = 0.3; x < len; x += 0.42) if (Math.abs(x - c) > 2.4) quads.box(granite, x - 0.09, x + 0.09, topline + 0.22, topline + 1, 0.18, -0.2);
      for (let k = 0; k <= n; k += 1) if (Math.abs(k * step - c) > 2.6) quads.box(granite, Math.max(0, k * step - 0.3), Math.min(len, k * step + 0.3), topline, topline + 1.4, 0.36, -0.33);
      quads.box(stone, c - 2.4, c + 2.4, topline, topline + 2.2, 0.3, -0.4);
      quads.box(granite, c - 2.65, c + 2.65, topline + 2.2, topline + 2.42, 0.45, -0.5);
      stick(body, frame, new THREE.Shape([new THREE.Vector2(-2.6, 0), new THREE.Vector2(2.6, 0), new THREE.Vector2(0, 1.15)]), stone, c, topline + 2.42, -0.4, 0.75);
      const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.1, 28), mats.solid(0xf4f1e6, 0.5));
      dial.position.set(origin.x + along.x * c + out.x * 0.32, topline + 1.2, origin.z + along.z * c + out.z * 0.32);
      dial.rotation.set(Math.PI / 2, Math.atan2(out.x, out.z), 0, 'YXZ');
      body.add(dial);
      quads.box(skin.iron, c - 0.03, c + 0.03, topline + 1.2, topline + 1.75, 0.4);
      quads.box(skin.iron, c, c + 0.36, topline + 1.17, topline + 1.23, 0.4);
      for (const [x, bands] of [[-1.6, [0xc02a2a, 0xe8b92c, 0xe8b92c, 0xc02a2a]], [0, [0x2f7d4a, 0xf4f1e6, 0x1f1f1f]], [1.6, [0x2c4fa0, 0x2c4fa0]]] as const) {
        quads.box(granite, c + x - 0.03, c + x + 0.03, base + ground + 0.9, base + ground + 3.2, 0.06, 1);
        bands.forEach((color, b) => quads.box(mats.cloth(color), c + x + 0.03, c + x + 0.95, base + ground + 3.1 - ((b + 1) * 0.72) / bands.length, base + ground + 3.1 - (b * 0.72) / bands.length, 0.03, 1.02));
      }
    }
  });
  quads.build(body);
  if (style === 'belfry') crownTower(body, mats, def, flats.crown);
  return pillars;
}

/** Letras de 5 × 7 puntos. */
const LETTERS: Record<string, string> = {
  G: '.####|#....|#....|#.###|#...#|#...#|.####', R: '####.|#...#|#...#|####.|#.#..|#..#.|#...#', A: '.###.|#...#|#...#|#####|#...#|#...#|#...#',
  N: '#...#|##..#|#.#.#|#.#.#|#..##|#...#|#...#', T: '#####|..#..|..#..|..#..|..#..|..#..|..#..', E: '#####|#....|#....|####.|#....|#....|#####', O: '.###.|#...#|#...#|#...#|#...#|#...#|.###.',
};

/** Gran Teatro: fachada anaranjada con pilastras y recercados grises; la puerta y el rótulo, en el chaflán. */
function theatre(body: THREE.Object3D, q: Quads, mats: Materials, skin: Skin, frame: ReturnType<typeof edgeFrame>, { base, foot, top, front, open }: { base: number; foot: Footing; top: number; front: boolean; open: boolean }): void {
  const { len } = frame;
  const sill = foot(Math.max(0, len / 2 - 1.7), Math.min(len, len / 2 + 1.7)).high;
  const grey = mats.solid(0xb9b6ae, 0.9);
  const white = mats.solid(0xe9e6dd, 0.85);
  const upper = base + 6;
  // Zócalo, partido por la puerta del chaflán.
  const windows = Math.max(1, Math.round(len / 3.6));
  const doors = !open ? [] : front ? [[len / 2 - 1.95, len / 2 + 1.95] as const] : len < 4 ? [] : Array.from({ length: windows }, (_, k) => k).filter((k) => k % 3 === 1).map((k) => [((k + 0.5) * len) / windows - 0.8, ((k + 0.5) * len) / windows + 0.8] as const);
  plinth(q, grey, 0, len, foot, 0.9, 0.08, doors);
  q.box(grey, 0, len, upper - 0.5, upper - 0.1, 0.2);
  q.box(white, -0.05, len + 0.05, top - 0.5, top - 0.2, 0.3);
  q.box(grey, 0, len, top - 0.2, top + 0.9, 0.12, -0.3);
  for (const x of [0, len - 0.55]) q.box(grey, x, x + 0.55, base, top - 0.5, 0.1);
  if (front) {
    const c = len / 2;
    if (open) {
      opening(q, { ...skin, jamb: grey }, c, 1.7, sill, sill + 2.7, 0.2, 'hall');
      for (let x = -1.7; x <= 1.71; x += 0.68) q.box(white, c + x - 0.05, c + x + 0.05, sill, sill + 2.7, 0.08);
      for (const h of [0.9, 1.8]) q.box(white, c - 1.7, c + 1.7, sill + h, sill + h + 0.08, 0.08);
    }
    q.box(white, c - 2.3, c + 2.3, sill + 2.95, sill + 3.1, 1.2);
    archway(body, frame, white, skin.glass, c, base + 3.25, 1.35, 0.1, 0.3);
    archway(body, frame, white, skin.glass, c, upper + 1.7, 1.25, 0.7, 0.32);
    // Rótulo en el friso.
    const dot = 0.072;
    const words = 'GRAN TEATRO';
    q.box(white, c - 2.6, c + 2.6, upper + 0.25, upper + 1.15, 0.05);
    [...words].forEach((letter, k) => {
      const x0 = c + (k - words.length / 2) * dot * 6;
      LETTERS[letter]?.split('|').forEach((row, j) => [...row].forEach((on, i) => {
        if (on === '#') q.box(skin.iron, x0 + i * dot, x0 + (i + 1) * dot, upper + 0.95 - (j + 1) * dot, upper + 0.95 - j * dot, 0.1);
      }));
    });
    return;
  }
  if (len < 4) return;
  const n = Math.max(1, Math.round(len / 3.6));
  for (let k = 0; k < n; k += 1) {
    const c = ((k + 0.5) * len) / n;
    archway(body, frame, white, skin.glass, c, upper + 1.1, 0.72, 1.7, 0.26);
    if (!open) continue;
    const floor = foot(c - 0.8, c + 0.8).high;
    if (k % 3 === 1) opening(q, { ...skin, jamb: grey }, c, 0.8, floor, Math.max(floor + 2, Math.min(floor + 2.9, upper - 0.8)), 0.18, skin.door);
    else {
      // Ojo de buey con su recerco.
      const at = (r: number, deep: number, material: THREE.Material): void => {
        const disc = new THREE.Shape();
        disc.absarc(0, 0, r, 0, Math.PI * 2, false);
        stick(body, frame, disc, material, c, base + 3.2, 0, deep);
      };
      at(0.85, 0.06, white);
      at(0.55, 0.09, skin.glass);
    }
  }
}

/** Cota del techo del soportal. */
export const arcadeTop = (flats: FlatsDef, style: OldStyle): number => flats.base + (style === 'townhall' ? 5.2 : 3.3);
