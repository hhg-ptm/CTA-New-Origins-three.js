import * as THREE from 'three';
import { pointInPolygon, type Vec2 } from '../core/geom';
import { mulberry32 } from '../core/rng';
import type { Materials } from '../render/materials';
import { dressLocal, hang, spansOf } from './locals';
import { Quads } from './quads';
import { footing, plinth, type Ground } from './slope';
import type { BlockDef, FacultyDef, FlatsDef, LocalDef } from './zone';

/** Altos de planta y reparto de lados, los de `flats.ts`; se pasan para no importarlo en círculo. */
interface Measures {
  ground: number;
  storey: number;
  frame: (poly: readonly Vec2[], i: number) => { origin: Vec2; along: Vec2; out: Vec2; len: number };
}

/** Ventanas de cada facultad: ranuras altas en grupos, cuadradas, corridas, de cuadrícula, tras lamas, o muro ciego con una franja arriba. */
export type Openings = 'slots' | 'small' | 'ribbon' | 'grid' | 'slats' | 'blind';

export interface FacultyLook {
  wall: number;
  low: Openings;
  high: Openings;
  /** Carpintería. */
  frame: number;
  /** Paños entre las ventanas corridas. */
  between?: number;
  /** Peto de la azotea de otro material, con su alto. */
  crown?: { color: number; h: number };
  /** Despiece del muro: paneles de este ancho y alto, o chapa ondulada en horizontal. */
  panel?: { w: number; h: number } | 'ribbed';
  roof: number;
  solar?: boolean;
  letters: string;
  /** Marquesina de la entrada; con `round`, pórtico de columnas blancas. */
  porch: { color: number; round?: boolean };
}

/** Vistas en fotografías del campus y, las cubiertas, en la ortofoto. */
export const FACULTY: Record<FacultyDef['look'], FacultyLook> = {
  letras: { wall: 0xcac6ba, low: 'ribbon', high: 'blind', frame: 0x2c3136, panel: { w: 3.6, h: 1.8 }, roof: 0x9b9489, solar: true, letters: '#3a3d40', porch: { color: 0x8f8b82 } },
  biblioteca: { wall: 0xd2c8b4, low: 'blind', high: 'grid', frame: 0x3b4146, panel: { w: 3.6, h: 1.8 }, roof: 0xb9a78d, letters: '#3a3d40', porch: { color: 0x7d3b2c } },
  profesorado: { wall: 0xd6cdb6, low: 'small', high: 'slots', frame: 0x2f3437, panel: { w: 4.8, h: 1.55 }, roof: 0x8f7a68, solar: true, letters: '#4a3b30', porch: { color: 0x5d4f43 } },
  derecho: { wall: 0xb79b76, low: 'grid', high: 'grid', frame: 0xe9e6dc, crown: { color: 0x9c7a56, h: 0.5 }, roof: 0xe6e5e0, letters: '#2d2a27', porch: { color: 0xb59c7a, round: true } },
  politecnica: { wall: 0xd5c2a0, low: 'slots', high: 'slots', frame: 0xdad3c2, panel: { w: 4.2, h: 1.55 }, roof: 0xa9957d, solar: true, letters: '#6b6a68', porch: { color: 0xb8a27c } },
  teleco: { wall: 0xdedbd2, low: 'ribbon', high: 'ribbon', frame: 0x53606a, panel: { w: 3.6, h: 1.55 }, roof: 0xe9e8e3, letters: '#4b4f55', porch: { color: 0xc9c6bd } },
  investigacion: { wall: 0xc6cbd0, low: 'ribbon', high: 'ribbon', frame: 0x2d5f8f, between: 0x7f8fb4, panel: 'ribbed', roof: 0xa9957d, letters: '#2d4f7a', porch: { color: 0x9fa6ad } },
  anexo: { wall: 0xc9c4b9, low: 'blind', high: 'blind', frame: 0x4b565e, panel: { w: 2.4, h: 1.2 }, roof: 0xb3a28a, letters: '#4b4f55', porch: { color: 0xaaa69c } },
  enfermeria: { wall: 0xa36c50, low: 'ribbon', high: 'ribbon', frame: 0xeeece6, between: 0xe8e5dd, crown: { color: 0x9ba0a4, h: 1.5 }, roof: 0xa08f7b, solar: true, letters: '#24272a', porch: { color: 0xa9adb0 } },
  veterinaria: { wall: 0xd9c6b8, low: 'small', high: 'small', frame: 0xeae6dd, crown: { color: 0xcfd0c8, h: 0.6 }, roof: 0xdad9cd, letters: '#7a3f2c', porch: { color: 0xc9cbc6 } },
  hospital: { wall: 0xa63c30, low: 'ribbon', high: 'ribbon', frame: 0x2b2f33, crown: { color: 0x5c6169, h: 0.45 }, roof: 0x8c8d8e, letters: '#f1ede2', porch: { color: 0xd8a93f } },
  deporte: { wall: 0xd9dad8, low: 'blind', high: 'blind', frame: 0x4d565c, panel: { w: 3, h: 1.2 }, crown: { color: 0xb9c0c5, h: 0.5 }, roof: 0xcfd2d2, solar: true, letters: '#3b4045', porch: { color: 0x9ea4a7 } },
  tecnologico: { wall: 0x7a3b31, low: 'grid', high: 'slats', frame: 0x4a1f22, crown: { color: 0x4a1f22, h: 0.55 }, roof: 0xbfa58c, letters: '#f0e8d8', porch: { color: 0x4a1f22 } },
  institutos: { wall: 0xd7d5ce, low: 'ribbon', high: 'ribbon', frame: 0x46525b, panel: { w: 3.6, h: 1.55 }, roof: 0xe4e3de, solar: true, letters: '#43484d', porch: { color: 0xb5b4ad } },
};

const WOOD = 0xb39a7c;

/** Fachadas de una facultad. Devuelve las columnas que estorban el paso. */
export function dressFaculty(body: THREE.Object3D, mats: Materials, def: BlockDef, flats: FlatsDef, faculty: FacultyDef, street: Ground, open: ReadonlySet<LocalDef>, m: Measures): { poly: Vec2[]; top: number }[] {
  const look = FACULTY[faculty.look];
  const rnd = mulberry32(def.id * 337);
  const quads = new Quads();
  const wall = mats.plasterTinted(look.wall);
  const frame = mats.solid(look.frame, 0.5, 0.15);
  const joint = mats.solid(new THREE.Color(look.wall).multiplyScalar(0.72).getHex(), 0.95);
  const between = look.between === undefined ? null : mats.solid(look.between, 0.6, 0.1);
  const stone = mats.surface('concrete');
  const glaze = (x0: number, x1: number, y0: number, y1: number, z: number, kind: 'office' | 'hall' = 'office'): void => quads.window(mats.window, x0, x1, y0, y1, z, kind, rnd());
  const solids: { poly: Vec2[]; top: number }[] = [];
  const crown = look.crown?.h ?? 0;

  /** Un paño de ventanas entre `x0` y `x1`, con el suelo del piso en `y` y el techo en `top`. */
  const windows = (kind: Openings, x0: number, x1: number, y: number, top: number): void => {
    const span = x1 - x0;
    if (span < 1.6 || top - y < 2.2) return;
    if (kind === 'blind') {
      // Muro ciego: la luz entra por una franja bajo la cubierta.
      if (span < 4) return;
      glaze(x0 + 0.5, x1 - 0.5, top - 0.85, top - 0.3, 0.04);
      for (let x = x0 + 0.5; x < x1 - 0.4; x += 1.2) quads.box(frame, x - 0.03, x + 0.03, top - 0.88, top - 0.27, 0.07);
      return;
    }
    if (kind === 'ribbon') {
      const [low, high] = [y + 1, Math.min(top - 0.35, y + 2.25)];
      const n = Math.max(1, Math.round((span - 0.8) / 1.5));
      const w = (span - 0.8) / n;
      for (let k = 0; k < n; k += 1) {
        const a = x0 + 0.4 + k * w;
        if (between && k % 3 === 2) quads.box(between, a, a + w, low, high, 0.05);
        else glaze(a, a + w, low, high, 0.04);
        quads.box(frame, a - 0.03, a + 0.03, low, high, 0.08);
      }
      for (const [p, q] of [[low - 0.07, low], [high, high + 0.07]] as const) quads.box(frame, x0 + 0.4, x1 - 0.4, p, q, 0.1);
      return;
    }
    if (kind === 'grid' || kind === 'slats') {
      const [low, high] = [y + (kind === 'slats' ? 0.15 : 0.5), top - (kind === 'slats' ? 0.2 : 0.5)];
      const n = Math.max(1, Math.round((span - 0.6) / 3.4));
      const w = (span - 0.6) / n;
      for (let k = 0; k < n; k += 1) {
        const [a, b] = [x0 + 0.3 + k * w + 0.22, x0 + 0.3 + (k + 1) * w - 0.22];
        glaze(a, b, low, high, 0.04);
        for (let x = a; x <= b + 0.01; x += (b - a) / 4) quads.box(frame, x - 0.025, x + 0.025, low, high, 0.07);
        for (let h = low; h <= high + 0.01; h += (high - low) / 3) quads.box(frame, a, b, h - 0.025, h + 0.025, 0.07);
      }
      if (kind === 'slats') {
        // Lamas de madera de suelo a techo, colgadas de un vuelo de acero.
        const [steel, wood] = [mats.solid(look.frame, 0.55, 0.35), mats.timber(WOOD)];
        for (const [p, q] of [[y - 0.28, y], [top - 0.2, top + 0.1]] as const) quads.box(steel, x0, x1, p, q, 1.05);
        for (let x = x0 + 0.3; x < x1 - 0.2; x += 0.62) quads.box(wood, x - 0.13, x + 0.13, y, top - 0.2, 0.09, 0.9);
        for (let x = x0; x <= x1; x += 6) quads.box(steel, Math.max(x0, x - 0.12), Math.min(x1, x + 0.12), y, top, 0.2, 0.85);
      }
      return;
    }
    // Huecos sueltos por grupos, con paños ciegos en medio.
    const slots = kind === 'slots';
    const [half, gap, many] = slots ? [0.33, 1.35, 7] : [0.52, 2.1, 3];
    const [low, high] = slots ? [y + 0.55, Math.min(top - 0.4, y + 2.5)] : [y + 1.05, Math.min(top - 0.4, y + 2.1)];
    const group = many * gap + (slots ? 2.6 : 2.2);
    const n = Math.max(1, Math.round(span / group));
    for (let g = 0; g < n; g += 1) {
      const c = x0 + ((g + 0.5) * span) / n;
      const fit = Math.min(many, Math.floor((span / n - 0.7) / gap));
      for (let k = 0; k < fit; k += 1) {
        const x = c + (k - (fit - 1) / 2) * gap;
        glaze(x - half, x + half, low, high, 0.03);
        for (const s of [-1, 1]) quads.box(frame, x + s * half - 0.035, x + s * half + 0.035, low - 0.04, high + 0.04, 0.07);
        for (const h of [low, high]) quads.box(frame, x - half, x + half, h - 0.04, h + 0.04, 0.09);
        if (rnd() < 0.4) quads.box(mats.solid(0xddd6c6, 0.8), x - half + 0.03, x + half - 0.03, high - (high - low) * (0.2 + rnd() * 0.6), high, 0.05);
      }
    }
  };

  const nearest = (p: Vec2): { edge: number; at: number } => {
    let best = { edge: -1, at: 0, far: Infinity };
    def.poly.forEach((_, i) => {
      if (flats.seen[i] !== 0) return;
      const { origin, along, len } = m.frame(def.poly, i);
      if (len < 3) return;
      const at = Math.max(0, Math.min(len, (p.x - origin.x) * along.x + (p.z - origin.z) * along.z));
      const far = Math.hypot(origin.x + along.x * at - p.x, origin.z + along.z * at - p.z);
      if (far < best.far) best = { edge: i, at, far };
    });
    return best;
  };
  const gate = faculty.gate ? nearest(faculty.gate) : null;
  const plate = faculty.sign ? nearest(faculty.sign) : null;

  def.poly.forEach((_, i) => {
    const from = flats.seen[i] ?? -1;
    if (from < 0) return;
    const side = m.frame(def.poly, i);
    const { origin, along, out, len } = side;
    const foot = footing(street, side);
    quads.frame(origin, along, out);
    const floorY = (n: number): number => (n === 0 ? flats.base : flats.base + m.ground + (n - 1) * m.storey);
    const roof = def.y1 - crown;

    // Despiece de los paneles, o la chapa.
    const start = from === 0 ? foot(0, len).high + 0.4 : floorY(from);
    if (look.panel === 'ribbed') for (let y = start; y < roof; y += 0.32) quads.box(joint, 0, len, y, y + 0.035, 0.012);
    else if (look.panel) {
      for (let y = def.y1 - look.panel.h; y > start; y -= look.panel.h) quads.pane(joint, 0, len, y, y + 0.03, 0.008);
      for (let x = look.panel.w; x < len - 0.6; x += look.panel.w) quads.pane(joint, x, x + 0.03, start, roof, 0.008);
    }

    let door: readonly [number, number] | null = null;
    if (from === 0) {
      const notch = flats.notch?.edge === i ? [len - flats.notch.to, len - flats.notch.from] as const : null;
      const taken = [...(notch ? [notch] : []), ...spansOf(flats.locals, i)];
      const ceiling = flats.base + m.ground;
      if (gate?.edge === i && len > 4) {
        const half = Math.min(4.2, len / 2 - 0.5);
        const c = Math.max(half + 0.3, Math.min(len - half - 0.3, gate.at));
        if (taken.every(([p, q]) => c + half < p || c - half > q)) door = [c - half, c + half];
      }
      plinth(quads, stone, 0, len, foot, 0.4, 0.05, [...taken, ...(door ? [door] : [])]);
      for (const local of flats.locals ?? []) if (local.edge === i) dressLocal(body, quads, mats, side, foot, street, ceiling, local, open.has(local));
      quads.frame(origin, along, out);
      if (door) {
        // Entrada acristalada, bajo la marquesina o el pórtico.
        const [a, b] = door;
        const step = foot(a, b);
        const top = Math.max(step.high + 2.7, Math.min(ceiling, step.high + 3.3));
        glaze(a, b, step.high + 0.08, top - 0.15, 0.05, 'hall');
        for (let x = a; x <= b + 0.01; x += (b - a) / 6) quads.box(frame, x - 0.04, x + 0.04, step.high, top - 0.1, 0.1);
        quads.box(frame, a, b, step.high + 2.2, step.high + 2.28, 0.1);
        const slab = mats.plasterTinted(look.porch.color);
        const [p, q, deep] = [Math.max(-0.2, a - 1.6), Math.min(len + 0.2, b + 1.6), look.porch.round ? 3 : 2.2];
        quads.box(slab, p, q, top, top + (look.porch.round ? 1 : 0.35), deep);
        const n = look.porch.round ? 4 : 2;
        for (let k = 0; k < n; k += 1) {
          const x = p + 0.45 + ((q - p - 0.9) * k) / (n - 1);
          const at = { x: origin.x + along.x * x + out.x * (deep - 0.4), z: origin.z + along.z * x + out.z * (deep - 0.4) };
          const y = street(at.x, at.z);
          const r = look.porch.round ? 0.24 : 0.11;
          const post = new THREE.Mesh(new THREE.CylinderGeometry(r, r, top - y + 0.3, look.porch.round ? 14 : 8), mats.solid(look.porch.round ? 0xeceae2 : look.frame, 0.7));
          post.position.set(at.x, (top + y - 0.3) / 2, at.z);
          body.add(post);
          solids.push({ poly: [[-r, -r], [r, -r], [r, r], [-r, r]].map(([dx, dz]) => ({ x: at.x + dx!, z: at.z + dz! })), top });
        }
        if (look.porch.round) quads.box(mats.surface('clayTile'), p, q, step.low - 0.5, step.high + 0.02, deep);
      }
      // Los paños entre lo que ya está puesto.
      const cuts = [...taken, ...(door ? [door] : [])].sort((p, q) => p[0] - q[0]);
      let x = 0;
      for (const [p, q] of [...cuts, [len, len] as const]) {
        const street0 = p - x > 1.6 ? foot(x, p).high : 0;
        if (p - x > 1.6) windows(look.low, x, p, Math.max(flats.base, street0), Math.min(ceiling, flats.floors === 1 ? roof : ceiling));
        x = Math.max(x, q);
      }
    }
    for (let n = Math.max(1, from); n < flats.floors; n += 1) {
      const last = n === flats.floors - 1;
      // Los muros ciegos solo se abren arriba del todo.
      if (look.high === 'blind' && !last) continue;
      windows(look.high, 0, len, floorY(n), last ? roof : floorY(n) + m.storey);
    }
    if (look.crown) quads.box(mats.solid(look.crown.color, 0.6, 0.15), -0.06, len + 0.06, roof, def.y1 + 0.35, 0.1, -0.2);
    else quads.box(wall, 0, len, def.y1, def.y1 + 0.55, 0.03, -0.22);
    quads.box(mats.solid(0x8d9093, 0.6, 0.3), -0.05, len + 0.05, def.y1 + (look.crown ? 0.35 : 0.55), def.y1 + (look.crown ? 0.41 : 0.61), 0.09, -0.26);

    if (plate?.edge === i && faculty.name) {
      const w = Math.min(faculty.wide ?? 15, len - 0.6);
      if (w > 3) {
        // Donde las ventanas llegan arriba, o el edificio es bajo, las letras van en el peto.
        const low = flats.floors === 1 || look.high === 'grid' || look.high === 'slats' || (look.high === 'ribbon' && !(look.crown && look.crown.h > 1));
        const h = low ? 0.85 : look.high === 'blind' && look.crown ? Math.min(w / 9, 1.15) : w / 9;
        const portico = door && look.porch.round;
        // Junto a una marquesina baja, a un lado, para que no lo tape.
        const wide = low ? Math.min(w, h * 10) : w;
        const beside = low && !portico && door ? (door[1] + 2.2 + wide < len ? door[1] + 2 + wide / 2 : door[0] - 2 - wide / 2) : plate.at;
        // En el pórtico, sobre las columnas; en los edificios bajos, en el peto; en Letras, bajo la ventana corrida de arriba.
        const y = portico ? Math.max(foot(...door!).high + 2.7, Math.min(flats.base + m.ground, foot(...door!).high + 3.3)) + 0.5
          : look.crown && look.crown.h > 1 ? roof + 0.95
            : low ? def.y1 + (look.crown ? -0.08 : 0.08)
              : def.y1 - (look.high === 'blind' ? (look.crown ? 1.95 : 2.5) : 0.75) - h / 2;
        hang(body, side, faculty.name, { board: null, ink: look.letters, font: 'narrow' }, Math.max(wide / 2 + 0.3, Math.min(len - wide / 2 - 0.3, portico ? (door![0] + door![1]) / 2 : beside)), y, wide, Math.min(h, look.crown && look.crown.h > 1 ? 1.5 : h), portico ? 3.02 : 0.115);
      }
    }
  });

  roofOf(quads, mats, def, look, m);
  for (const { kind, x, z, r = 2 } of faculty.tops ?? []) {
    if (!pointInPolygon(x, z, def.poly)) continue;
    const at = def.y1 + 0.04;
    const pale = mats.solid(0xf1f2f0, 0.45, 0.1);
    if (kind === 'dome') {
      // Observatorio: un casetón, el tambor y la cúpula con su ranura.
      quads.frame({ x, z }, { x: 1, z: 0 }, { x: 0, z: 1 }).box(wall, -r * 1.7, r * 1.7, at, at + 2.4, r * 1.3, -r * 1.3);
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.7, 24), pale);
      drum.position.set(x, at + 2.75, z);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), pale);
      dome.position.set(x, at + 3.1, z);
      const slit = new THREE.Mesh(new THREE.TorusGeometry(r + 0.01, 0.16, 5, 14, Math.PI / 2), mats.solid(0x5b6166, 0.5, 0.3));
      slit.position.set(x, at + 3.1, z);
      body.add(drum, dome, slit);
    } else {
      const glass = new THREE.Mesh(new THREE.ConeGeometry(r * 1.42, r * 1.25, 4).rotateY(Math.PI / 4), pale);
      glass.position.set(x, at + 0.5 + r * 0.62, z);
      const rim = new THREE.Mesh(new THREE.BoxGeometry(r * 2.1, 0.5, r * 2.1), mats.surface('concrete'));
      rim.position.set(x, at + 0.25, z);
      body.add(glass, rim);
    }
  }
  quads.build(body);
  return solids;
}

/** Filas de placas solares y algún aparato, a lo largo del lado más largo. */
function roofOf(quads: Quads, mats: Materials, def: BlockDef, look: FacultyLook, m: Measures): void {
  const front = def.poly.map((_, i) => m.frame(def.poly, i)).reduce((p, q) => (q.len > p.len ? q : p));
  const { along, out } = front;
  const c = { x: def.poly.reduce((n, p) => n + p.x, 0) / def.poly.length, z: def.poly.reduce((n, p) => n + p.z, 0) / def.poly.length };
  const reach = Math.max(...def.poly.map((p) => Math.hypot(p.x - c.x, p.z - c.z)));
  const y = def.y1 + 0.04;
  quads.frame(c, along, out);
  const slab = (material: THREE.Material, u0: number, u1: number, y0: number, y1: number, v0: number, v1: number): void => quads.box(material, u0, u1, y0, y1, v0 < 0 ? v1 : v1 - v0, v0);
  /** Si cabe una pieza de `u` a `u + w` por `v` a `v + d`, sin pisar el peto. */
  const fits = (u: number, w: number, v: number, d: number): boolean => [[u - 1, v - 1], [u + w + 1, v - 1], [u + w + 1, v + d + 1], [u - 1, v + d + 1], [u + w / 2, v + d / 2]].every(([a, b]) =>
    pointInPolygon(c.x + along.x * a! + out.x * b!, c.z + along.z * a! + out.z * b!, def.poly));
  if (look.solar && reach > 9) {
    const [cell, rail] = [mats.solid(0x26314a, 0.32, 0.35), mats.solid(0xb4b8ba, 0.5, 0.5)];
    for (let v = -reach; v < reach; v += 2.9) {
      let from: number | null = null;
      for (let u = -reach; u <= reach; u += 1.7) {
        const ok = fits(u, 1.7, v, 1.5);
        if (ok && from === null) from = u;
        if (ok || from === null) continue;
        if (u - from > 3) {
          slab(cell, from, u, y + 0.34, y + 0.4, v, v + 1.5);
          slab(rail, from, u, y, y + 0.34, v + 1.38, v + 1.45);
        }
        from = null;
      }
    }
    return;
  }
  const rnd = mulberry32(def.id * 53);
  for (let k = 0; k < Math.min(6, reach / 6); k += 1) {
    const [u, v] = [(rnd() - 0.5) * reach * 1.4, (rnd() - 0.5) * reach * 1.4];
    if (!fits(u, 2.2, v, 1.3)) continue;
    slab(mats.solid(0xc7cac9, 0.5, 0.3), u, u + 2.2, y, y + 1.1, v, v + 1.3);
  }
}

/** La cubierta, lisa y de su color. */
export const facultyRoof = (mats: Materials, look: FacultyDef['look']): THREE.Material => mats.solid(FACULTY[look].roof, 0.95);
