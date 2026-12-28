import * as THREE from 'three';
import type { Vec2 } from '../core/geom';
import { mulberry32 } from '../core/rng';
import { reliefLetters } from '../render/lettering';
import type { Materials } from '../render/materials';
import type { Quads } from './quads';
import type { Ground } from './slope';
import type { BlockDef, FacultyDef } from './zone';

export type StationPart = 'cnp' | 'cnptorre' | 'jefatura' | 'cuello' | 'octogono' | 'cuartel';
const PARTS: ReadonlySet<string> = new Set<StationPart>(['cnp', 'cnptorre', 'jefatura', 'cuello', 'octogono', 'cuartel']);
export const isStation = (kind: NonNullable<FacultyDef['landmark']>): kind is StationPart => PARTS.has(kind);

type Solids = { poly: Vec2[]; top: number }[];

/** Las sedes policiales, vistas en fotografías de la calle. La planta, en `zones/caceres-policia.ts`. */
export function dressStation(kind: StationPart, body: THREE.Object3D, quads: Quads, mats: Materials, def: BlockDef, street: Ground, rank: number): Solids {
  const solids: Solids = [];
  const rnd = mulberry32(def.id);
  let edge = { a: { x: 0, z: 0 }, along: { x: 1, z: 0 }, out: { x: 0, z: 1 } };
  /** Sistema local en el paño de `a` a `b`, con la calle a la izquierda de la marcha. Devuelve su largo. */
  const face = (a: Vec2, b: Vec2): number => {
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const along = { x: (b.x - a.x) / len, z: (b.z - a.z) / len };
    edge = { a, along, out: { x: -along.z, z: along.x } };
    quads.frame(a, along, edge.out);
    return len;
  };
  const spot = (s: number, d: number): Vec2 => ({ x: edge.a.x + edge.along.x * s + edge.out.x * d, z: edge.a.z + edge.along.z * s + edge.out.z * d });
  const floorAt = (s: number, d = 0.4): number => { const p = spot(s, d); return street(p.x, p.z); };
  const letters = (s: number, y: number, w: number, d: number, text: string, ink: string, serif = false, under?: string): void => {
    const sign = reliefLetters({ text, ink, ...(serif ? { serif } : {}), ...(under ? { under } : {}) }, w, 0.06);
    if (!sign) return;
    const p = spot(s, d);
    sign.position.set(p.x, y, p.z);
    sign.rotation.y = Math.atan2(edge.out.x, edge.out.z);
    body.add(sign);
  };
  const tube = (material: THREE.Material, p: Vec2, y0: number, y1: number, r: number, r1 = r): void => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(r1, r, y1 - y0, 10), material);
    post.position.set(p.x, (y0 + y1) / 2, p.z);
    body.add(post);
  };
  /** Tejado en pendiente: un canto por esquina, desde la coronación de los muros. */
  const wedge = (tops: readonly number[], material: THREE.Material): void => {
    const at: number[] = [];
    const n = def.poly.length;
    const low = def.y1 - 0.02;
    const push = (...v: (readonly [Vec2, number])[]): void => { for (const [p, y] of v) at.push(p.x, y, p.z); };
    const turn = def.poly.reduce((s, p, i) => { const q = def.poly[(i + 1) % n]!; return s + p.x * q.z - q.x * p.z; }, 0) > 0;
    def.poly.forEach((p, i) => {
      const j = (i + 1) % n;
      const q = def.poly[j]!;
      const ring = [[p, low], [q, low], [q, tops[j]!], [p, tops[i]!]] as const;
      const order = turn ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
      push(...order.map((k) => ring[k]!));
    });
    for (let i = 1; i < n - 1; i += 1) {
      const tri = [0, i, i + 1].map((k) => [def.poly[k]!, tops[k]!] as const);
      push(...(turn ? [tri[0]!, tri[2]!, tri[1]!] : [tri[0]!, tri[1]!, tri[2]!]));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((at.length / 3) * 2), 2));
    g.computeVertexNormals();
    body.add(new THREE.Mesh(g, material));
  };
  const steel = mats.solid(0x9da2a5, 0.45, 0.5);
  const dark = mats.solid(0x23272a, 0.5, 0.3);
  const concrete = mats.surface('concrete');

  if (kind === 'cnp') {
    const [nw, ne, se, sw] = def.poly as [Vec2, Vec2, Vec2, Vec2];
    const base = def.flats!.base;
    const high = def.y1 - base;
    // La cubierta sube hacia levante y remata en pico en la esquina del sur, salvo en el ala de la entrada.
    const rise = rank === 0 ? 0.3 : Math.min(3, high * 0.26);
    const lean = rank === 0 ? 0.25 : Math.min(1.5, high * 0.15);
    const tops = [def.y1 + 0.15, def.y1 + rise, def.y1 + rise + lean * 0.6, def.y1 + lean];
    wedge(tops, mats.solid(0x3d3f41, 0.62, 0.12));
    const joint = mats.solid(0x1c1e21, 0.8);
    const sheen = [0xcfd5d6, 0xc2c9cb, 0xd8dcdb, 0xb4bdc0].map((c) => mats.solid(c, 0.3, 0.12));
    const frame = mats.solid(0x8f9699, 0.4, 0.5);
    const seams = (len: number, from: number, to: number): void => {
      for (let y = def.y1 - 0.95; y > base - 0.4; y -= 0.95) quads.pane(joint, from, to, y, y + 0.03, 0.012);
      let row = 0;
      for (let y = def.y1; y > base - 0.4; y -= 0.95, row += 1) for (let x = from + (row % 2 ? 1.1 : 2.2); x < Math.min(len, to) - 0.3; x += 2.2) quads.pane(joint, x, x + 0.03, Math.max(base - 0.4, y - 0.95), y, 0.012);
    };
    /** Paño de vidrio traslúcido en cuadrícula, con alguna luna transparente. */
    const screen = (x0: number, x1: number, y0: number, y1: number): void => {
      const [cols, rows] = [Math.max(2, Math.round((x1 - x0) / 1.5)), Math.max(2, Math.round((y1 - y0) / 0.72))];
      const [w, h] = [(x1 - x0) / cols, (y1 - y0) / rows];
      for (let r = 0; r < rows; r += 1) for (let c = 0; c < cols; c += 1) {
        const [a, b, p, q] = [x0 + c * w, x0 + (c + 1) * w, y0 + r * h, y0 + (r + 1) * h];
        if (r % 4 === 1 && rnd() < 0.45) quads.window(mats.window, a, b, p, q, 0.05, 'office', rnd());
        else quads.pane(sheen[Math.floor(rnd() * sheen.length)]!, a, b, p, q, 0.05);
      }
      for (let r = 0; r <= rows; r += 1) quads.box(frame, x0, x1, y0 + r * h - 0.025, y0 + r * h + 0.025, 0.09);
      for (let c = 0; c <= cols; c += 1) quads.box(frame, x0 + c * w - 0.025, x0 + c * w + 0.025, y0, y1, 0.09);
    };
    // Testero de poniente, de cara a la avenida: vidrio en dos tercios y pizarra en el resto.
    const west = face(nw, sw);
    seams(west, 0, west);
    if (rank === 0) screen(0.6, west - 0.7, base + 0.9, base + 3.2);
    else screen(0.35, west * 0.7, base + 0.5, def.y1 - Math.max(0.9, high * 0.14));
    const south = face(sw, se);
    seams(south, 0, south);
    for (let f = 0; f < Math.floor(high / 3.6); f += 1) {
      const y = base + 1 + f * 3.6;
      for (let x = 1.4; x + 2.6 < south * 0.62; x += 4.4) {
        quads.window(mats.window, x, x + 2.6, y, y + 0.95, 0.04, 'office', rnd());
        quads.box(frame, x, x + 2.6, y - 0.05, y, 0.08);
        quads.box(frame, x + 1.28, x + 1.33, y, y + 0.95, 0.08);
      }
    }
    seams(face(se, ne), 0, 8);
    const north = face(ne, nw);
    seams(north, 0, north);
    if (rank !== 0) return solids;
    // Fachada de la entrada: el marco claro de la puerta, la placa y la franja de vidrio de la izquierda del portal.
    const [a, b] = [6.4, 11.4];
    const step = floorAt((a + b) / 2);
    const top = step + 3;
    quads.window(mats.window, a, b, step + 0.05, top, 0.06, 'hall', 0.3);
    for (let i = 0; i <= 4; i += 1) { const x = a + ((b - a) * i) / 4; quads.box(steel, x - 0.035, x + 0.035, step, top, 0.12); }
    const rim = mats.solid(0xe6e8e7, 0.4, 0.2);
    quads.box(rim, a - 0.22, a, step - 0.3, top + 0.24, 0.55);
    quads.box(rim, b, b + 0.22, step - 0.3, top + 0.24, 0.55);
    quads.box(rim, a - 0.22, b + 0.22, top, top + 0.24, 0.55);
    screen(north - 7.8, north - 0.4, step + 1, step + 3.1);
    quads.box(mats.solid(0xd9b64a, 0.5, 0.2), b + 1, b + 1.7, step + 1.75, step + 2.1, 0.04);
    quads.box(mats.solid(0xf1f0ea, 0.5), b + 1.7, b + 2.5, step + 1.75, step + 2.1, 0.04);
    // Rampa entre dos pretiles, mástil con la bandera y tótem.
    for (const x of [a - 0.5, b + 0.2]) {
      const [p, q] = [spot(x, 0.6), spot(x, 9.4)];
      const y = Math.min(street(p.x, p.z), street(q.x, q.z));
      quads.box(concrete, x, x + 0.3, y - 0.5, Math.max(street(p.x, p.z), street(q.x, q.z)) + 0.32, 8.8, 0.6);
      solids.push({ poly: [spot(x, 0.6), spot(x + 0.3, 0.6), spot(x + 0.3, 9.4), spot(x, 9.4)], top: Math.max(street(p.x, p.z), street(q.x, q.z)) + 0.32 });
    }
    const pole = spot(b + 2.6, 8);
    const foot = street(pole.x, pole.z);
    tube(mats.solid(0xe9eaea, 0.4, 0.3), pole, foot - 0.2, foot + 8.2, 0.07, 0.05);
    for (const [y, h, c] of [[6.6, 0.3, 0xb3202a], [6.9, 0.6, 0xeab52f], [7.5, 0.3, 0xb3202a]] as const) quads.box(mats.solid(c, 0.8), b + 2.66, b + 3.12, foot + y, foot + y + h, 0.05, 7.98);
    const tall = floorAt(b + 5, 7.4);
    quads.box(concrete, b + 4.6, b + 5.6, tall - 0.3, tall + 3.1, 0.35, 7.1);
    quads.box(dark, b + 4.58, b + 5.62, tall + 3.1, tall + 4.1, 0.4, 7.08);
    letters(b + 5.1, tall + 3.6, 0.92, 7.49, 'CNP', '#f1efe8');
    solids.push({ poly: [spot(b + 4.6, 7.1), spot(b + 5.6, 7.1), spot(b + 5.6, 7.45), spot(b + 4.6, 7.45)], top: tall + 4.1 });
    // El rótulo va sobre la pizarra, como en el resto de edificios públicos.
    letters(b + 3.6, step + 3.75, 6.2, 0.05, 'POLICÍA NACIONAL', '#e8e8e4');
    return solids;
  }

  if (kind === 'cnptorre') {
    const [nw, ne, se, sw] = def.poly as [Vec2, Vec2, Vec2, Vec2];
    wedge([def.y1 + 1, def.y1 + 0.3, def.y1 + 0.1, def.y1 + 0.7], mats.solid(0xe9ebeb, 0.6, 0.08));
    const seam = mats.solid(0xc3c8c9, 0.7);
    for (const [a, b] of [[ne, nw], [sw, se], [se, ne]] as const) {
      const len = face(a, b);
      for (let x = 1.05; x < len - 0.3; x += 1.05) quads.pane(seam, x, x + 0.03, def.y0, def.y1, 0.012);
    }
    // A poniente, vidrio detrás de lamas de barro cocido.
    const len = face(nw, sw);
    const [slat, back, rim] = [mats.solid(0xb0644a, 0.8), mats.solid(0x6a3a2c, 0.6, 0.1), mats.solid(0xf0f1f0, 0.5)];
    const y0 = def.flats!.base + 0.2;
    quads.box(back, 0.25, len - 0.25, y0, def.y1 - 0.15, 0.04);
    for (let y = y0 + 0.3; y < def.y1 - 0.3; y += 0.42) quads.box(slat, 0.25, len - 0.25, y, y + 0.2, 0.16);
    for (let i = 1; i < 4; i += 1) quads.box(rim, (len * i) / 4 - 0.03, (len * i) / 4 + 0.03, y0, def.y1 - 0.15, 0.19);
    for (const x of [0, len - 0.25]) quads.box(rim, x, x + 0.25, y0, def.y1, 0.24);
    quads.box(rim, 0, len, def.y1 - 0.15, def.y1 + 0.1, 0.24);
    return solids;
  }

  if (kind === 'cuartel') {
    const brick = mats.solid(0xbd7352, 0.85);
    const course = mats.solid(0x9c5a40, 0.9);
    const metal = mats.solid(0x6d7478, 0.45, 0.45);
    const louvre = mats.solid(0x7d8589, 0.5, 0.4);
    const white = mats.solid(0xe6e6e1, 0.6);
    const base = def.flats!.base;
    const top = def.y1;
    const n = def.poly.length;
    // El contorno del plano corre con la calle a la derecha: se recorre al revés.
    const ring = [...def.poly].reverse();
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % n]!;
      const len = face(a, b);
      // Patio de armas: el paño largo que da al norte.
      const front = Math.hypot(a.x - 2285.6, a.z + 862.1) < 0.2;
      for (let y = base + 0.5; y < top - 1.7; y += 0.32) quads.pane(course, 0, len, y, y + 0.03, 0.01);
      quads.box(concrete, 0, len, base - 3, base + 0.35, 0.04);
      // Lamas de ventilación bajo el alero.
      quads.box(louvre, 0, len, top - 1.6, top - 0.25, 0.03);
      for (let y = top - 1.5; y < top - 0.3; y += 0.2) quads.box(metal, 0, len, y, y + 0.05, 0.1);
      const door: readonly [number, number] | null = front ? [len / 2 - 6.6, len / 2 + 6.6] : null;
      const bays = Math.max(1, Math.round(len / 6.4));
      const w = len / bays;
      for (let k = 0; k <= bays; k += 1) {
        const x = Math.max(0.2, Math.min(len - 0.2, k * w));
        if (door && x > door[0] + 0.6 && x < door[1] - 0.6) continue;
        const p = spot(x, 0.32);
        tube(metal, p, Math.min(base, street(p.x, p.z)) - 0.5, top + 0.05, 0.17);
      }
      for (let k = 0; k < bays; k += 1) {
        const [p, q] = [k * w + 0.45, (k + 1) * w - 0.45];
        for (const [y, h] of [[base + 1.7, 0.85], [base + 4.6, 1.35]] as const) {
          if (door && y < base + 4 && q > door[0] && p < door[1]) continue;
          const parts = Math.max(2, Math.round((q - p) / 1.6));
          for (let j = 0; j < parts; j += 1) quads.window(mats.window, p + ((q - p) * j) / parts, p + ((q - p) * (j + 1)) / parts, y, y + h, 0.03, 'office', rnd());
          for (let j = 0; j <= parts; j += 1) { const x = p + ((q - p) * j) / parts; quads.box(white, x - 0.035, x + 0.035, y, y + h, 0.07); }
          for (const e of [y, y + h]) quads.box(white, p, q, e - 0.035, e + 0.035, 0.08);
        }
      }
      if (!door) return;
      const [c, step] = [len / 2, Math.max(base, floorAt(len / 2, 1)) + 0.3];
      // Escalinata, puertas de cristal entre machones y el cuerpo volado con el nombre.
      for (let s = 0; s < 3; s += 1) quads.box(concrete, c - 7 - s * 0.35, c + 7 + s * 0.35, step - 1.5, step - s * 0.15, 1.7 + s * 0.4);
      solids.push({ poly: [spot(c - 7, 0), spot(c + 7, 0), spot(c + 7, 1.7), spot(c - 7, 1.7)], top: step });
      quads.window(mats.window, c - 4.6, c - 0.2, step, step + 2.75, 0.05, 'hall', 0.2);
      quads.window(mats.window, c + 0.2, c + 4.6, step, step + 2.75, 0.05, 'hall', 0.6);
      quads.box(metal, c - 0.2, c + 0.2, step, step + 2.75, 0.24);
      for (const x of [-4.6, -2.9, -1.5, 1.5, 2.9, 4.6]) quads.box(white, c + x - 0.04, c + x + 0.04, step, step + 2.75, 0.1);
      for (const s of [-1, 1]) quads.box(brick, s > 0 ? c + 4.75 : c - 6.4, s > 0 ? c + 6.4 : c - 4.75, step - 0.4, step + 2.2, 0.3);
      quads.box(white, c - 6.9, c + 6.9, step + 2.75, step + 2.9, 1.7);
      quads.box(brick, c - 7, c + 7, step + 2.9, step + 4.35, 1.75);
      for (let y = step + 3.05; y < step + 4.3; y += 0.16) quads.pane(course, c - 7, c + 7, y, y + 0.02, 1.76);
      letters(c, step + 3.72, 8.4, 1.78, 'GUARDIA CIVIL', '#f4f1e8', true);
      quads.box(mats.solid(0xf4f1e8, 0.6), c - 4.1, c + 4.1, step + 3.1, step + 3.16, 0.05, 1.75);
      const pole = spot(c + 11, 5.5);
      const foot = street(pole.x, pole.z);
      tube(mats.solid(0xe9eaea, 0.4, 0.3), pole, foot - 0.2, foot + 8.6, 0.07, 0.05);
      for (const [y, h, colour] of [[7, 0.3, 0xb3202a], [7.3, 0.6, 0xeab52f], [7.9, 0.3, 0xb3202a]] as const) quads.box(mats.solid(colour, 0.8), c + 11.06, c + 11.5, foot + y, foot + y + h, 0.05, 5.48);
    });
    // Cubierta de chapa, volada todo alrededor, y la antena.
    ring.forEach((a, i) => { const len = face(a, ring[(i + 1) % n]!); quads.box(metal, -0.9, len + 0.9, top, top + 0.22, 1.1, -0.3); });
    const mast = { x: 2263, z: -856 };
    tube(mats.solid(0xb0463c, 0.6, 0.2), mast, top, top + 9, 0.16, 0.05);
    return solids;
  }

  // Jefatura de la Policía Local: enfoscado crema, canalón y carpintería granates y toldos azules.
  const maroon = mats.solid(0x7c2329, 0.6, 0.1);
  const joint = mats.solid(0xbfae92, 0.9);
  const awning = mats.solid(0x1f5fb8, 0.85);
  const hem = mats.solid(0xe9edf2, 0.85);
  const base = def.flats!.base;
  const ring = [...def.poly];
  const area = ring.reduce((s, p, i) => { const q = ring[(i + 1) % ring.length]!; return s + p.x * q.z - q.x * p.z; }, 0);
  if (area > 0) ring.reverse();
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const len = face(a, b);
    const front = kind === 'jefatura' && Math.hypot(a.x + 622.4, a.z - 949) < 0.2;
    quads.box(maroon, -0.1, len + 0.1, def.y1 - 0.16, def.y1 + 0.1, 0.5);
    quads.pane(joint, 0, len, base + 2.05, base + 2.09, 0.01);
    for (let x = 2.4; x < len - 1; x += 2.4) quads.pane(joint, x, x + 0.03, base - 0.6, def.y1 - 0.2, 0.01);
    if (kind === 'cuello') return;
    const door = front ? len * 0.68 : -99;
    const window = (x: number, w: number, shaded: boolean): void => {
      const [y0, y1] = [base + 1.45, base + 3.35];
      quads.window(mats.window, x, x + w, y0, y1, 0.03, 'office', rnd());
      for (const k of [0, 0.5, 1]) quads.box(maroon, x + w * k - 0.05, x + w * k + 0.05, y0, y1, 0.09);
      for (const y of [y0, y0 + 1.25, y1]) quads.box(maroon, x, x + w, y - 0.045, y + 0.045, 0.09);
      quads.box(concrete, x - 0.15, x + w + 0.15, y0 - 0.18, y0 - 0.05, 0.16);
      // Ventanuco del semisótano.
      if (front) {
        quads.window(mats.window, x + 0.2, x + w - 0.2, base + 0.25, base + 0.85, 0.03, 'office', rnd());
        for (const y of [base + 0.25, base + 0.85]) quads.box(maroon, x + 0.2, x + w - 0.2, y - 0.04, y + 0.04, 0.08);
      }
      if (!shaded) return;
      // Toldo: lona en pendiente, por tiras, con el faldón ribeteado.
      for (let k = 0; k < 6; k += 1) quads.box(awning, x - 0.25, x + w + 0.25, y1 + 0.32 - k * 0.2, y1 + 0.52 - k * 0.2, 0.22, 0.03 + k * 0.2);
      quads.box(awning, x - 0.25, x + w + 0.25, y1 - 0.98, y1 - 0.68, 0.03, 1.22);
      quads.box(hem, x - 0.25, x + w + 0.25, y1 - 1.02, y1 - 0.96, 0.035, 1.22);
    };
    const w = 2.3;
    const bays = Math.max(1, Math.floor(len / 3.9));
    for (let k = 0; k < bays; k += 1) {
      const c = ((k + 0.5) * len) / bays;
      if (Math.abs(c - door) < 5.4) continue;
      window(c - w / 2, w, front && (k % 3 !== 0 || c > door));
    }
    if (!front) return;
    // Portal: hueco en sombra bajo un frontoncillo, con el rótulo negro delante.
    const [c, floor] = [door, base + 0.95];
    const cream = mats.plasterTinted(0xe3d5b8);
    quads.box(cream, c - 2.9, c - 1.7, base - 0.6, def.y1 + 0.35, 0.5);
    quads.box(cream, c + 1.7, c + 2.9, base - 0.6, def.y1 + 0.35, 0.5);
    quads.box(cream, c - 1.7, c + 1.7, floor + 2.55, def.y1 + 0.35, 0.5);
    for (let k = 0; k < 6; k += 1) quads.box(cream, c - 2.9 + k * 0.48, c + 2.9 - k * 0.48, def.y1 + 0.35 + k * 0.22, def.y1 + 0.57 + k * 0.22, 0.5, -0.9);
    quads.pane(mats.solid(0x8d8067, 0.95), c - 1.7, c + 1.7, floor, floor + 2.55, 0.02);
    quads.box(dark, c - 0.95, c + 0.25, floor, floor + 2.2, 0.06);
    quads.box(mats.solid(0x14181f, 0.5), c - 2.3, c + 2.3, def.y1 - 0.42, def.y1 + 0.32, 0.12, 0.52);
    letters(c, def.y1 - 0.04, 4.2, 0.65, 'POLICÍA LOCAL', '#f3f4f4');
    // Escalinata de tres lados y, a la derecha, la rampa con barandilla granate.
    const sand = mats.solid(0xcdb991, 0.9);
    for (let s = 0; s < 6; s += 1) quads.box(sand, c - 2.5 - s * 0.36, c + 2.5 + s * 0.36, base - 0.7, floor - s * 0.16, 1.5 + s * 0.34);
    for (let s = 0; s < 6; s += 2) solids.push({ poly: [spot(c - 2.5 - s * 0.36, 0), spot(c + 2.5 + s * 0.36, 0), spot(c + 2.5 + s * 0.36, 1.5 + s * 0.34), spot(c - 2.5 - s * 0.36, 1.5 + s * 0.34)], top: floor - s * 0.16 });
    quads.box(sand, c + 4.6, Math.min(len, c + 13), base - 0.7, base + 0.5, 1.3);
    solids.push({ poly: [spot(c + 4.6, 0), spot(Math.min(len, c + 13), 0), spot(Math.min(len, c + 13), 1.3), spot(c + 4.6, 1.3)], top: base + 0.5 });
    for (let x = c + 4.7; x < Math.min(len, c + 13); x += 1.35) quads.box(maroon, x - 0.03, x + 0.03, base + 0.4, base + 1.5, 0.06, 1.2);
    for (const y of [0.8, 1.15, 1.5]) quads.box(maroon, c + 4.6, Math.min(len, c + 13), base + y - 0.03, base + y + 0.03, 0.06, 1.2);
    // Farol de pared a cada lado y mástiles en la acera.
    for (const x of [c - 4.4, c + 4]) {
      quads.box(dark, x - 0.04, x + 0.04, base + 3, base + 3.5, 0.3);
      quads.box(mats.solid(0xf0dfae, 0.4), x - 0.2, x + 0.2, base + 3.5, base + 3.72, 0.4, 0.12);
    }
    for (let k = 0; k < 3; k += 1) {
      const p = spot(c + 7.5 + k * 1.3, 3);
      const y = street(p.x, p.z);
      tube(steel, p, y - 0.2, y + 6.4, 0.05, 0.035);
    }
    // Bolardos de fundición en el borde de la acera.
    for (let x = 3; x < len; x += 4.4) {
      const p = spot(x, 4.6);
      const y = street(p.x, p.z);
      tube(dark, p, y - 0.1, y + 0.5, 0.13, 0.1);
      tube(dark, p, y + 0.5, y + 0.62, 0.18, 0.18);
      solids.push({ poly: [[-0.14, -0.14], [0.14, -0.14], [0.14, 0.14], [-0.14, 0.14]].map(([dx, dz]) => ({ x: p.x + dx!, z: p.z + dz! })), top: y + 0.62 });
    }
  });
  return solids;
}
