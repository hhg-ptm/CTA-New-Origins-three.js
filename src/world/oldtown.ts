import * as THREE from 'three';
import { mulberry32 } from '../core/rng';
import { rectPolygon, type Vec2 } from '../core/geom';
import type { Materials } from '../render/materials';
import { edgeFrame } from './flats';
import { Quads } from './quads';
import type { BlockDef, FlatsDef, OldStyle } from './zone';

/**
 * El casco viejo: casas de cal y piedra con balcón de forja y tejado de teja,
 * palacios de sillería, iglesias, y las torres y lienzos de la muralla.
 */

/** Alto de la planta baja y de cada piso, por estilo. */
const STOREYS: Partial<Record<OldStyle, readonly [number, number]>> = { old: [3.4, 3.1], palace: [4.2, 3.8], townhall: [5.6, 4.6] };
const LIMES = [0xf1ece0, 0xefe6d2, 0xf4f1ea, 0xe8d6ae, 0xdcc08a, 0xe3c9a0, 0xd9b48a, 0xe9dcc4, 0xf0e2c0, 0xd6a77e];
const DOORS = [0x5a3a24, 0x4a2f1e, 0x6b4a2c, 0x38473a, 0x3b2a20];
const SHUTTERS = [0x5b4030, 0x3f5a48, 0xe9e6dc, 0x6d4a30, 0x40352c];
const FASCIAS = [0x2f4a3c, 0x23262b, 0x7b2d2a, 0x27456b, 0x6b4a2c, 0xd9d3c6];

export const oldTint = (id: number, style: OldStyle): number => (style === 'townhall' ? 0xf0e2bf : style === 'chapel' ? 0xf3eee2 : LIMES[(id * 7) % LIMES.length]!);

/** Con qué está hecho el muro. */
export function oldWall(mats: Materials, def: BlockDef, style: OldStyle): THREE.MeshStandardMaterial {
  if (style === 'tower' || style === 'rampart') return mats.surface('rubble');
  if (style === 'church') return mats.surface('ashlar');
  if (style === 'palace') return mats.surface(def.id % 3 ? 'ashlar' : 'rubble');
  return mats.plasterTinted(def.tint);
}

/** Las torres y la muralla se rematan con almenas; lo demás, con teja. */
export const pitched = (style: OldStyle): boolean => style !== 'tower' && style !== 'rampart';

// -------------------------------------------------------------------- tejados

interface Pitch {
  /** Punto del caballete y su dirección. */
  c: Vec2;
  u: Vec2;
  half: number;
  slope: number;
}

/** El caballete sigue el lado largo del rectángulo que mejor ciñe la huella. */
function pitchOf(poly: readonly Vec2[]): Pitch {
  let best: Pitch & { area: number } = { c: poly[0]!, u: { x: 1, z: 0 }, half: 1, slope: 0, area: Infinity };
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length]!;
    const len = Math.hypot(q.x - p.x, q.z - p.z);
    if (len < 0.5) return;
    let u = { x: (q.x - p.x) / len, z: (q.z - p.z) / len };
    const s = poly.map((v) => v.x * u.x + v.z * u.z);
    const t = poly.map((v) => -v.x * u.z + v.z * u.x);
    const [s0, s1, t0, t1] = [Math.min(...s), Math.max(...s), Math.min(...t), Math.max(...t)];
    const area = (s1 - s0) * (t1 - t0);
    if (area >= best.area) return;
    const [ms, mt] = [(s0 + s1) / 2, (t0 + t1) / 2];
    const c = { x: ms * u.x - mt * u.z, z: ms * u.z + mt * u.x };
    let half = (t1 - t0) / 2;
    if (s1 - s0 < t1 - t0) {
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

/** Tejado a dos aguas sobre cualquier huella: faldones de teja y hastiales hasta donde lleguen. */
export function pitchedRoof(parent: THREE.Object3D, mats: Materials, poly: readonly Vec2[], eaves: readonly Vec2[], y: number, wall: THREE.Material): void {
  const roof = pitchOf(poly);
  const height = (p: Vec2): number => y + Math.max(-0.15, (roof.half - Math.abs(across(roof, p))) * roof.slope);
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
  if (position.length > 0) parent.add(sheet(mats.surface('oldRoof'), position, uv));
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

// ------------------------------------------------------------------- fachadas

interface Skin {
  jamb: THREE.Material;
  iron: THREE.Material;
  glass: THREE.Material;
  frame: THREE.Material;
  door: THREE.Material;
  shutter: THREE.Material;
}

/** Hueco con jambas y dintel. */
function opening(q: Quads, s: Skin, c: number, half: number, low: number, high: number, trim: number, fill: THREE.Material): void {
  q.pane(fill, c - half, c + half, low, high, 0.02);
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

/** Fachadas de una pieza del casco viejo. Devuelve los pilares del soportal, si lo tiene. */
export function dressOld(body: THREE.Object3D, mats: Materials, def: BlockDef, flats: FlatsDef, style: OldStyle): { poly: Vec2[]; top: number }[] {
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
    frame: mats.solid(pick(SHUTTERS), 0.7),
    door: mats.timber(pick(DOORS)),
    shutter: mats.solid(pick(SHUTTERS), 0.75),
  };
  const dark = mats.solid(0x17191b, 0.7);
  const { base } = flats;
  const pillars: { poly: Vec2[]; top: number }[] = [];
  const seenSides = def.poly.map((_, i) => ({ i, len: edgeFrame(def.poly, i).len })).filter(({ i }) => (flats.seen[i] ?? -1) >= 0).sort((a, b) => b.len - a.len);
  const main = seenSides.find(({ i }) => flats.seen[i] === 0)?.i ?? -1;
  const [ground, storey] = STOREYS[style] ?? [0, 0];

  const arcade = flats.notch?.arcade ?? 0;
  if (arcade > 0) {
    const edge = flats.notch!.edge;
    const frame = edgeFrame(def.poly, edge);
    const thick = style === 'townhall' ? 0.8 : 0.55;
    const top = arcadeTop(flats, style);
    for (const p of arches(body, style === 'townhall' || rnd() < 0.4 ? granite : wall, granite, frame, base, top, thick, style === 'townhall' ? 4.6 : 3.3)) {
      const c = { x: frame.origin.x + frame.along.x * p.at - frame.out.x * (thick / 2), z: frame.origin.z + frame.along.z * p.at - frame.out.z * (thick / 2) };
      pillars.push({ poly: rectPolygon(c.x, c.z, p.w, thick, Math.atan2(-frame.along.z, frame.along.x)), top });
    }
    // Fondo del soportal: puertas y escaparates.
    const inner = edgeFrame(flats.notch!.poly, edge);
    quads.frame(inner.origin, inner.along, inner.out);
    const n = Math.max(1, Math.floor(inner.len / 3));
    for (let k = 0; k < n; k += 1) {
      const c = ((k + 0.5) * inner.len) / n;
      const shop = rnd() < 0.6 && style !== 'townhall';
      opening(quads, skin, c, shop ? 1.05 : 0.75, base + (shop ? 0.4 : 0.05), base + 2.5, 0.16, shop ? skin.glass : skin.door);
      if (shop) {
        quads.box(mats.solid(pick(FASCIAS), 0.6), c - 1.2, c + 1.2, base + 2.62, base + 3.05, 0.1);
        quads.box(skin.frame, c - 0.03, c + 0.03, base + 0.4, base + 2.5, 0.06);
      }
    }
  }

  def.poly.forEach((_, i) => {
    const bare = style === 'tower' || style === 'rampart';
    // Una torre asoma por encima de lo que tenga pegado.
    const from = bare ? 0 : flats.seen[i] ?? -1;
    if (from < 0) return;
    const { origin, along, out, len } = edgeFrame(def.poly, i);
    quads.frame(origin, along, out);
    /** Umbral de las puertas de este lado. */
    const sill = Math.min(base + 0.9, Math.max(base - 1.8, flats.feet?.[i] ?? base));
    if (bare) {
      battlements(quads, wall, len, def.y1);
      if (style === 'rampart') return;
      // Esquinas de sillar y saeteras.
      for (let y = def.y0; y < def.y1 - 0.3; y += 0.62) {
        const w = Math.round(y / 0.62) % 2 ? 0.75 : 0.5;
        quads.box(stone, 0, w, y, y + 0.6, 0.03);
        quads.box(stone, len - w, len, y, y + 0.6, 0.03);
      }
      const tall = def.y1 - base;
      if (len > 5) for (const f of [0.42, 0.7]) opening(quads, { ...skin, jamb: stone }, len / 2, f > 0.6 ? 0.42 : 0.16, base + tall * f, base + tall * f + 1.5, 0.22, dark);
      if (tall > 20 && len > 6) {
        // Matacanes y balcón de la torre de Bujaco.
        quads.box(stone, len / 2 - 1.5, len / 2 + 1.5, base + tall * 0.7 - 0.25, base + tall * 0.7, 0.75);
        for (const x of [-1.2, 0, 1.2]) quads.box(stone, len / 2 + x - 0.14, len / 2 + x + 0.14, base + tall * 0.7 - 0.7, base + tall * 0.7 - 0.25, 0.6);
        quads.box(stone, len / 2 - 1.5, len / 2 + 1.5, base + tall * 0.7, base + tall * 0.7 + 0.95, 0.16, 0.59);
      }
      return;
    }
    if (style === 'church' || style === 'chapel') {
      const tall = def.y1 - base;
      quads.box(granite, 0, len, base - 0.6, base + 0.7, 0.08);
      quads.box(stone, -0.1, len + 0.1, def.y1 - 0.4, def.y1 + 0.05, 0.28);
      if (style === 'church' && len > 5) for (const x of len > 12 ? [0, len / 2 - 0.5, len - 1] : [0, len - 1]) {
        if (i === main && x > 0 && x < len - 1.1) continue;
        quads.box(stone, x, x + 1, base - 0.6, def.y1 - 1.6, 0.8);
        quads.box(granite, x - 0.06, x + 1.06, def.y1 - 1.6, def.y1 - 1.4, 0.86);
      }
      if (i === main) {
        const h = Math.min(tall * 0.42, 4.6);
        opening(quads, { ...skin, jamb: granite }, len / 2, 1.05, sill, sill + h * 0.72, 0.5, skin.door);
        quads.box(granite, len / 2 - 2.1, len / 2 + 2.1, sill + h * 0.72 + 0.5, sill + h * 0.72 + 0.8, 0.35);
        for (const x of [-1.85, 1.85]) quads.box(granite, len / 2 + x - 0.2, len / 2 + x + 0.2, sill - 0.3, sill + h * 0.72 + 0.5, 0.25);
        if (style === 'church') opening(quads, { ...skin, jamb: granite }, len / 2, 0.9, base + tall * 0.6, base + tall * 0.6 + 1.8, 0.3, skin.glass);
      } else if (len > 4) {
        const n = Math.max(1, Math.floor(len / 7));
        for (let k = 0; k < n; k += 1) opening(quads, { ...skin, jamb: granite }, ((k + 0.28) * len) / n + (n === 1 ? len * 0.02 : 0), 0.35, base + tall * 0.5, base + tall * 0.5 + 2.4, 0.2, dark);
      }
      return;
    }

    const gap = flats.notch?.edge === i ? [len - flats.notch.to, len - flats.notch.from] as const : null;
    const clear = (x0: number, x1: number): boolean => !gap || x1 <= gap[0] + 0.01 || x0 >= gap[1] - 0.01;
    const n = len < 2 ? 0 : Math.max(1, Math.floor((len - 0.5) / (style === 'old' ? 2.6 : 3.8)));
    const step = len / Math.max(1, n);
    const topline = def.y1;
    if (from === 0 && !gap) {
      quads.box(granite, 0, len, base - 0.7, base + (style === 'palace' ? 0.9 : 0.55), 0.05);
    }
    // Esquinas de sillar en las casas de más porte.
    if (style === 'palace' || def.id % 4 === 0) {
      for (const x of [0, len - 0.4]) quads.box(granite, x, x + 0.4, gap ? base + 3.3 : base, topline, 0.035);
    }
    if (from === 0) {
      const portal = i === main ? Math.floor(rnd() * n) : -1;
      for (let k = 0; k < n; k += 1) {
        const c = (k + 0.5) * step;
        const room = Math.min(step / 2 - 0.25, 1.15);
        if (!clear(c - room - 0.2, c + room + 0.2) || room < 0.35) continue;
        if (k === portal || (flats.trade && rnd() < 0.15)) {
          const half = style === 'palace' ? 0.95 : 0.62;
          opening(quads, skin, c, Math.min(half, room), sill, sill + (style === 'palace' ? 2.9 : 2.35), style === 'palace' ? 0.55 : 0.2, skin.door);
          quads.box(granite, c - half - 0.15, c + half + 0.15, sill - 0.5, sill + 0.1, 0.22);
          quads.box(skin.iron, c - 0.012, c + 0.012, sill + 0.1, sill + 2.3, 0.04);
          continue;
        }
        if (flats.trade && rnd() < 0.8) {
          // Comercio de toda la vida: escaparate de madera y rótulo.
          opening(quads, skin, c, room, base + 0.42, base + 2.45, 0.12, rnd() < 0.3 ? mats.curtain : skin.glass);
          quads.box(skin.frame, c - 0.04, c + 0.04, base + 0.42, base + 2.45, 0.07);
          quads.box(mats.solid(pick(FASCIAS), 0.6), c - room - 0.12, c + room + 0.12, base + 2.55, base + 3.02, 0.14);
          quads.box(painted, c - room * 0.6, c + room * 0.6, base + 2.7, base + 2.88, 0.17);
          if (rnd() < 0.25) quads.box(mats.cloth(pick([0x2f6f5c, 0x7b2d2a, 0xd3c08a])), c - room, c + room, base + 2.4, base + 2.55, 0.9);
          continue;
        }
        if (rnd() < 0.22) continue;
        const half = Math.min(0.5, room);
        opening(quads, skin, c, half, base + 1.05, base + 2.35, 0.14, skin.glass);
        window(quads, skin, c, half, base + 1.05, base + 2.35);
        grille(quads, skin, c, half + 0.05, base + 1.05, base + 2.35);
      }
    }
    const balconies = style !== 'old' || rnd() < 0.8;
    const bow = style === 'old' && rnd() < 0.14 ? Math.floor(rnd() * n) : -1;
    for (let f = Math.max(1, from); f < flats.floors; f += 1) {
      const y = base + ground + (f - 1) * storey;
      if (style !== 'old') quads.box(granite, 0, len, y - 0.14, y + 0.06, 0.12);
      const attic = f === flats.floors - 1 && f > 1 && style === 'old';
      for (let k = 0; k < n; k += 1) {
        const c = (k + 0.5) * step;
        const half = Math.min(style === 'old' ? 0.52 : 0.68, step / 2 - 0.25);
        if (half < 0.3) continue;
        if (attic && def.id % 2) {
          opening(quads, skin, c, half * 0.8, y + 0.9, y + 1.75, 0.12, skin.glass);
          window(quads, skin, c, half * 0.8, y + 0.9, y + 1.75);
          continue;
        }
        const high = y + (style === 'old' ? 2.25 : 2.7);
        if (k === bow) {
          // Mirador acristalado de madera blanca.
          const white = mats.solid(0xf0ece2, 0.7);
          const [a, b] = [c - half - 0.25, c + half + 0.25];
          quads.box(white, a, b, y - 0.1, high + 0.25, 0.7);
          for (let x = a + 0.08; x < b - 0.2; x += (b - a - 0.08) / 3) quads.pane(skin.glass, x, x + (b - a) / 3 - 0.1, y + 0.8, high, 0.72);
          continue;
        }
        const door = balconies && !(attic && rnd() < 0.5);
        const low = door ? y + 0.04 : y + 0.95;
        opening(quads, skin, c, half, low, high, style === 'old' ? 0.14 : 0.24, rnd() < 0.12 ? mats.curtain : skin.glass);
        window(quads, skin, c, half, low, high);
        if (rnd() < 0.4) for (const s of [-1, 1]) quads.box(skin.shutter, s < 0 ? c - half : c + half * 0.5, s < 0 ? c - half * 0.5 : c + half, low, high, 0.04);
        if (door) balcony(quads, skin, c - half - 0.24, c + half + 0.24, y, style === 'old' ? 0.42 : 0.6, granite);
        else quads.box(granite, c - half - 0.12, c + half + 0.12, low - 0.1, low, 0.14);
        if (style !== 'old') quads.box(granite, c - half - 0.4, c + half + 0.4, high + 0.24, high + 0.4, 0.26);
        // Tiestos en la barandilla.
        if (door && rnd() < 0.3) for (const x of [-0.35, 0, 0.35]) {
          quads.box(mats.solid(0xa2553a, 0.9), c + x - 0.09, c + x + 0.09, y, y + 0.18, 0.2, 0.18);
          quads.box(mats.solid(0x4f7a38, 0.9), c + x - 0.13, c + x + 0.13, y + 0.18, y + 0.42, 0.26, 0.15);
          quads.box(mats.solid(0xc8323c, 0.8), c + x - 0.08, c + x + 0.08, y + 0.38, y + 0.48, 0.18, 0.2);
        }
      }
    }
    // Cornisa, canalón y bajante.
    quads.box(style === 'old' ? painted : granite, -0.05, len + 0.05, topline - 0.24, topline - 0.02, style === 'old' ? 0.2 : 0.42);
    if (len > 5 && style === 'old') {
      const zinc = mats.solid(0x7d7a72, 0.5, 0.4);
      quads.box(zinc, len - 0.2, len - 0.1, base + (gap ? 3.3 : 0.2), topline - 0.2, 0.13);
    }
    if (style === 'townhall' && gap) {
      // Frontón con el escudo y el reloj, y banderas en el balcón corrido.
      const c = len / 2;
      balcony(quads, skin, c - 5, c + 5, base + ground, 1, granite);
      quads.box(wall, c - 3.4, c + 3.4, topline - 0.05, topline + 2.3, 0.3, -0.3);
      quads.box(granite, c - 3.7, c + 3.7, topline + 2.3, topline + 2.6, 0.55, -0.4);
      quads.box(granite, c - 1.6, c + 1.6, topline + 2.6, topline + 3.4, 0.3, -0.3);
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
  return pillars;
}

/** Cota del techo del soportal. */
export const arcadeTop = (flats: FlatsDef, style: OldStyle): number => flats.base + (style === 'townhall' ? 5.2 : 3.3);
