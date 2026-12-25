import * as THREE from 'three';
import { localBoard, paintBoard, type BoardLook } from '../render/localSigns';
import type { Materials } from '../render/materials';
import type { WindowKind } from '../render/windows';
import type { Vec2 } from '../core/geom';
import type { Quads } from './quads';
import type { Footing, Ground } from './slope';
import { TRADES } from './trades';
import type { LocalDef } from './zone';

/** Aspecto de un negocio: rótulo, letras, y si lleva toldo. */
export interface LocalLook {
  board: number;
  ink: string;
  font: 'heavy' | 'narrow' | 'serif' | 'hand';
  awning?: number;
  /** Oscuro por fuera, como los bares de copas. */
  dim?: boolean;
  /** Con un filo del color de las letras arriba y abajo. */
  rim?: boolean;
  kind?: string;
}

const LOOKS: Record<string, LocalLook> = {
  burger: { board: 0xa8281e, ink: '#ffd27a', font: 'heavy', awning: 0xa8281e },
  pizza: { board: 0x1f5d3a, ink: '#fff4dc', font: 'heavy' },
  kebab: { board: 0x8c2f1c, ink: '#ffe2a0', font: 'heavy' },
  sandwich: { board: 0x3a2a1c, ink: '#f0b84a', font: 'heavy' },
  restaurant: { board: 0x3b2620, ink: '#e9d7ae', font: 'serif', awning: 0x6e2a24 },
  tavern: { board: 0x5a3420, ink: '#f3e3bd', font: 'hand' },
  pub: { board: 0x1b1d24, ink: '#e2a94e', font: 'narrow', dim: true },
  cafe: { board: 0x4a3324, ink: '#f4e6cc', font: 'hand', awning: 0xc9a56a },
  icecream: { board: 0xd98a9a, ink: '#ffffff', font: 'hand', awning: 0xf0d9dc },
  bank: { board: 0x1f3f6b, ink: '#ffffff', font: 'narrow' },
  pharmacy: { board: 0xf2f2ec, ink: '#1f8a4a', font: 'narrow' },
  super: { board: 0xb8322a, ink: '#ffffff', font: 'heavy' },
  store: { board: 0x4f5b52, ink: '#f4efe2', font: 'narrow' },
  bakery: { board: 0x7a4a26, ink: '#ffeccb', font: 'serif', awning: 0xd9b98a },
  pastry: { board: 0x9a4a62, ink: '#fff0e6', font: 'hand', awning: 0xe8c4cc },
  books: { board: 0x24443c, ink: '#f0e6cf', font: 'serif' },
  hotel: { board: 0x27303e, ink: '#e6cf98', font: 'serif' },
  clothes: { board: 0x2a2a2e, ink: '#f5f1ea', font: 'narrow' },
  shoes: { board: 0x7a2f22, ink: '#ffe9d2', font: 'heavy' },
  hairdresser: { board: 0x5b4a6e, ink: '#f7efff', font: 'narrow' },
  optician: { board: 0x1f5f8a, ink: '#ffffff', font: 'narrow' },
  jewelry: { board: 0x1f2a2a, ink: '#e0c078', font: 'serif' },
  florist: { board: 0x3f6b3a, ink: '#fff6e0', font: 'hand', awning: 0x7a9a5a },
  greengrocer: { board: 0x3f7a34, ink: '#fff6d8', font: 'heavy', awning: 0x5a8a4a },
  hardware: { board: 0x27456b, ink: '#ffd25a', font: 'heavy' },
  bike: { board: 0x2c5a4a, ink: '#f2f2e6', font: 'narrow' },
  laundry: { board: 0xeef2f4, ink: '#2a5a9a', font: 'narrow' },
  dentist: { board: 0xe6eef0, ink: '#1f6f8a', font: 'narrow' },
  clinic: { board: 0xeef0ea, ink: '#2a6a52', font: 'narrow' },
  tobacco: { board: 0x6b2f1c, ink: '#f2c64a', font: 'heavy' },
  phone: { board: 0xc02a35, ink: '#ffffff', font: 'heavy' },
  butcher: { board: 0x8a2626, ink: '#ffffff', font: 'heavy' },
  deli: { board: 0x5e2420, ink: '#f0d9a8', font: 'serif' },
  fish: { board: 0x1f5a7a, ink: '#eaf6fa', font: 'heavy' },
  wine: { board: 0x4a1f2c, ink: '#f0d9b0', font: 'serif' },
  post: { board: 0xe0b021, ink: '#23355a', font: 'heavy' },
  cinema: { board: 0x2a1a34, ink: '#ffd070', font: 'heavy' },
  office: { board: 0x55606a, ink: '#ffffff', font: 'narrow' },
};
/** Negocios que por dentro son un bar, y los que son una oficina. */
const DRINKS: ReadonlySet<string> = new Set(['pub', 'tavern', 'restaurant', 'cafe', 'kebab', 'pizza', 'burger', 'sandwich', 'wine']);
const DESKS: ReadonlySet<string> = new Set(['bank', 'office', 'dentist', 'clinic', 'post']);
const WEAR: ReadonlySet<string> = new Set(['clothes', 'shoes', 'laundry']);
const FOOD: ReadonlySet<string> = new Set(['greengrocer', 'florist', 'fish', 'butcher', 'bakery', 'pastry', 'super']);
export const insideOf = (kind: string): WindowKind => (DRINKS.has(kind) ? 'pub' : DESKS.has(kind) ? 'office' : WEAR.has(kind) ? 'clothes' : FOOD.has(kind) ? 'market' : 'shop');
type Side = { origin: Vec2; along: Vec2; out: Vec2 };

const PLAIN: LocalLook = { board: 0x2f5a46, ink: '#fff4e0', font: 'narrow' };

export const lookOf = (kind: string): LocalLook => LOOKS[kind] ?? PLAIN;

/** Los que en todas partes llevan los mismos colores: se conocen de lejos. */
const UNIFORM: ReadonlySet<string> = new Set(['pharmacy', 'tobacco', 'post', 'burger', 'bank', 'lottery']);
const WARM: ReadonlySet<string> = new Set(['restaurant', 'tavern', 'cafe', 'bakery', 'deli', 'wine', 'pastry', 'florist', 'hotel']);
const shift = new THREE.Color();
const looks = new Map<string, LocalLook>();

/**
 * Aspecto de un local concreto. En una calle de verdad no hay dos rótulos iguales: unos llevan la chapa del color del
 * gremio, otros la llevan clara con la letra de color, gris antracita o de madera. Siempre el mismo para el mismo nombre.
 */
export function lookFor(kind: string, name: string): LocalLook {
  const key = `${kind}|${name}`;
  const known = looks.get(key);
  if (known) return known;
  const base = lookOf(kind);
  const pick = [...name].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 11);
  const way = pick % 10;
  let look: LocalLook = { ...base, kind };
  if (!UNIFORM.has(kind) && !base.dim) {
    const pale = shift.set(base.board).getHSL({ h: 0, s: 0, l: 0 }).l > 0.6;
    if (way < 4) look = { ...look, board: shift.set(base.board).offsetHSL((((pick >> 5) % 9) - 4) * 0.012, 0, (((pick >> 9) % 7) - 3) * 0.012).getHex(), rim: way === 1 };
    else if (way < 7 && !pale) look = { ...look, board: way === 4 ? 0xf0ece1 : way === 5 ? 0xe3ddcf : 0xf6f5f1, ink: `#${shift.set(base.board).getHexString()}`, rim: way === 5 };
    else if (way === 7) look = { ...look, board: 0x2b2e31, ink: '#f1eee6' };
    else if (way === 8) look = WARM.has(kind) ? { ...look, board: 0x6a4a31, ink: '#f7ead0' } : { ...look, board: 0x3a4045, ink: '#ffffff', rim: true };
  }
  looks.set(key, look);
  return look;
}

/** Pinta todos los rótulos al cargar, para no dar un tirón al llegar a cada calle. */
export function prepareBoards(locals: readonly LocalDef[]): void {
  if (typeof document === 'undefined') return;
  for (const { kind, name } of [...locals, ...TRADES]) paintBoard(name, lookFor(kind, name));
}

/** Locales de un lado de la manzana, como tramos ocupados de su fachada. */
export const spansOf = (locals: readonly LocalDef[] | undefined, edge: number): [number, number][] => (locals ?? []).filter((l) => l.edge === edge).map((l) => [l.a, l.b]);

/** ¿Cae un hueco del primer piso encima de un local? Ahí no va balcón, que taparía el rótulo. */
export const overLocal = (locals: readonly LocalDef[] | undefined, edge: number, c: number, half: number): boolean => (locals ?? []).some((l) => l.edge === edge && c + half > l.a && c - half < l.b);

/** En un soportal el rótulo se repite sobre los arcos: el del fondo no se ve desde la calle. */
export function arcadeBoard(body: THREE.Object3D, quads: Quads, mats: Materials, side: Side, top: number, { a, b, kind, name }: LocalDef): void {
  const look = lookFor(kind, name);
  const c = (a + b) / 2;
  const half = Math.min(1.8, (b - a) / 2);
  quads.frame(side.origin, side.along, side.out);
  quads.box(mats.solid(look.board, 0.55), c - half - 0.04, c + half + 0.04, top - 0.44, top + 0.04, 0.12);
  hang(body, side, name, look, c, top - 0.2, half * 2, 0.48, 0.125, half * 2 + 0.08);
}

/** Luz del escaparate en la acera. */
export function shine(quads: Quads, mats: Materials, { origin, along, out }: Side, ground: Ground, x0: number, x1: number, kind: WindowKind, seed: number): void {
  quads.frame(origin, along, out).spill(mats.spill, x0 - 0.25, x1 + 0.25, 2.7, (x, z) => ground(x, z) + 0.05, kind, seed);
}

/** Cuelga un rótulo con su nombre; `x` e `y`, su centro. */
export function hang(body: THREE.Object3D, { origin, along, out }: Side, name: string, look: BoardLook, x: number, y: number, w: number, h: number, z: number, full = w): void {
  const sign = localBoard(name, look, w, h, full);
  if (!sign) return;
  sign.position.set(origin.x + along.x * x + out.x * z, y, origin.z + along.z * x + out.z * z);
  sign.rotation.y = Math.atan2(out.x, out.z);
  body.add(sign);
}

/** Centro de la puerta de un local, a lo largo de su lado. */
export const doorAlong = ({ a, b }: LocalDef): number => (b - a > 6.5 ? (a + b) / 2 : a + 0.95);

/** Medidas de la fachada de un local; `ceiling`, el techo de la planta baja. */
export function measure(foot: Footing, ceiling: number, local: LocalDef): { doorAt: number; low: number; high: number; entry: ReturnType<Footing>; top: number; tall: number } {
  const { a, b } = local;
  const doorAt = doorAlong(local);
  const { low, high } = foot(a, b);
  // El rótulo va a nivel; con la calle en cuesta manda la parte alta.
  const top = Math.max(high + 2, Math.min(high + 2.65, ceiling - 0.75));
  return { doorAt, low, high, entry: foot(doorAt - 0.6, doorAt + 0.6), top, tall: Math.min(0.72, Math.max(0.5, ceiling + 0.05 - top)) };
}

/** Fachada de un local: escaparate, puerta, rótulo con su nombre y, según el negocio, toldo o banderola. */
export function dressLocal(body: THREE.Object3D, quads: Quads, mats: Materials, side: Side, foot: Footing, ground: Ground, ceiling: number, local: LocalDef, open = false): void {
  const { a, b, kind, name } = local;
  const look = lookFor(kind, name);
  const wide = b - a;
  const { doorAt, low, entry, top, tall } = measure(foot, ceiling, local);
  const sill = entry.high;
  const board = mats.solid(look.board, 0.55);
  const frame = mats.solid(look.dim ? 0x15161a : 0x2c2f33, 0.45, 0.35);
  const inside = insideOf(kind);
  const seedOf = (n: number): number => ((a + side.origin.x) * 0.1373 + n * 0.391 + 97) % 1;
  /** Con el interior de verdad, una luna; si no, el dibujado. */
  const glaze = (x0: number, x1: number, y0: number, y1: number, z: number, n: number): void => {
    if (open) quads.pane(mats.pane, x0, x1, y0, y1, z);
    else quads.window(mats.window, x0, x1, y0, y1, z, inside, seedOf(n));
  };
  quads.frame(side.origin, side.along, side.out);
  for (const x of [a, b - 0.2]) quads.box(board, x, x + 0.2, low - 0.4, top, 0.12);
  // Lunas a los lados de la puerta, sobre un murete.
  for (const [x0, x1] of [[a + 0.2, doorAt - 0.6], [doorAt + 0.6, b - 0.2]] as const) {
    if (x1 - x0 < 0.3) {
      if (x1 > x0) quads.box(board, x0, x1, low - 0.4, top, 0.1);
      continue;
    }
    const under = foot(x0, x1);
    quads.box(board, x0, x1, under.low - 0.4, under.high + 0.42, 0.1);
    glaze(x0, x1, under.high + 0.42, top, 0.055, x0 < doorAt ? 0 : 1);
    if (!look.dim) shine(quads, mats, side, ground, x0, x1, inside, open ? 0 : seedOf(x0 < doorAt ? 0 : 1));
    const n = Math.max(1, Math.round((x1 - x0) / 1.7));
    for (let k = 0; k <= n; k += 1) {
      const x = x0 + ((x1 - x0) * k) / n;
      quads.box(frame, Math.max(x0, x - 0.035), Math.min(x1, x + 0.035), under.high + 0.42, top, 0.09);
    }
    if (!open) quads.box(frame, x0, x1, top - 0.54, top - 0.48, 0.09);
  }
  if (open) {
    for (const s of [-1, 1]) quads.box(frame, doorAt + s * 0.54 - 0.06, doorAt + s * 0.54 + 0.06, sill + 0.02, top, 0.05);
    quads.box(frame, doorAt - 0.6, doorAt + 0.6, Math.min(top - 0.1, sill + 2.1), top, 0.05);
  } else quads.box(frame, doorAt - 0.6, doorAt + 0.6, sill + 0.02, top, 0.05);
  // Con interior a la vista la hoja se abre: la pone `ShopLife`.
  if (!open) glaze(doorAt - 0.48, doorAt + 0.48, sill + 0.22, Math.min(top - 0.1, sill + 2.1), 0.065, 2);
  quads.box(board, doorAt - 0.6, doorAt + 0.6, entry.low - 0.4, sill + 0.05, 0.22);
  if (!open) quads.box(mats.solid(0xc9c4b8, 0.35, 0.6), doorAt + 0.34, doorAt + 0.38, sill + 0.8, sill + 1.35, 0.12);
  quads.box(board, a - 0.06, b + 0.06, top, top + tall, 0.2);
  // Con interior a la vista el toldo va recogido: desde arriba taparía media luna.
  if (look.awning !== undefined) quads.box(mats.cloth(look.awning), a + 0.1, b - 0.1, top - (open ? 0.1 : 0.16), top - 0.02, open ? 0.38 : 0.95);
  hang(body, side, name, look, (a + b) / 2, top + tall / 2, Math.min(wide - 0.1, tall * 8), tall, 0.205, wide + 0.12);
  emblem(quads, mats, kind, b - 0.35, top + tall + 0.1);
}

/** Banderola: la cruz verde de las farmacias y la hamburguesa. */
function emblem(quads: Quads, mats: Materials, kind: string, x: number, y: number): void {
  const iron = mats.solid(0x25272a, 0.55, 0.6);
  if (kind === 'pharmacy') {
    const green = mats.solid(0x27a35a, 0.4);
    quads.box(iron, x - 0.02, x + 0.02, y + 0.43, y + 0.47, 0.35);
    quads.box(green, x - 0.05, x + 0.05, y + 0.3, y + 0.6, 0.9, 0.3);
    quads.box(green, x - 0.05, x + 0.05, y, y + 0.9, 0.3, 0.6);
  } else if (kind === 'burger') {
    // Pan, lechuga, carne y pan, de perfil a la calle.
    quads.box(iron, x - 0.02, x + 0.02, y + 0.4, y + 0.44, 0.3);
    for (const [color, y0, y1, from, deep] of [[0xd08a3a, 0, 0.18, 0.3, 0.9], [0x5a2c18, 0.18, 0.36, 0.27, 0.96], [0x5f9a3a, 0.36, 0.44, 0.24, 1.02], [0xd99546, 0.44, 0.66, 0.3, 0.9], [0xd99546, 0.66, 0.78, 0.42, 0.66]] as const) quads.box(mats.solid(color, 0.6), x - 0.14, x + 0.14, y + y0, y + y1, deep, from);
  }
}
