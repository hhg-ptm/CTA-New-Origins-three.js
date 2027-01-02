import { circleHitsPolygon, rotate, type Vec2 } from '../core/geom';
import { pieceOf } from './catalog';
import type { Placed, Shell } from './decor';
import { roomAt } from './plan';

/** Cómo se usa con el cuerpo: sentarse viendo la tele, sentarse sin más, tumbarse o lavarse, en la ducha o en la bañera. */
export type RestUse = 'sofa' | 'seat' | 'bed' | 'shower';

/** Pantalla de un televisor: centro, medidas y hacia dónde mira. */
export interface Screen extends Vec2 {
  y: number;
  face: number;
  w: number;
  h: number;
}

/** Un sitio de un mueble, en el plano de la casa. Los rumbos van en radianes; 0 es +Z. */
export interface Rest {
  use: RestUse;
  item: Placed;
  /** Donde se pone de pie. */
  stand: Vec2;
  at: Vec2 & { y: number };
  face: number;
  /** Lo que se ve desde ahí. */
  screen: Screen | null;
  /** Medidas de la cabina, si es una ducha. */
  cabin: { w: number; d: number; h: number } | null;
  /** El agua, si es una bañera: a lo largo (`d`), a lo ancho y desde el fondo. Con `w` a 0, el mueble ya la trae. */
  tub: { w: number; d: number; h: number } | null;
  /** Cabe alguien de pie ahí. Solo hace falta en las camas: a una silla se llega aunque tenga la mesa delante. */
  clear: boolean;
}

/** Altura del asiento y a qué lado del centro hay sitio: donde hay cojines sueltos no se sienta nadie. */
export const SEATS: Readonly<Record<string, { y: number; places: readonly number[] }>> = {
  'sofa-dos': { y: 0.46, places: [0] }, 'sofa-tres': { y: 0.46, places: [0] }, 'sofa-chester': { y: 0.46, places: [-0.6, 0, 0.6] }, 'sofa-modular': { y: 0.42, places: [-0.3, 0.3] },
  butaca: { y: 0.48, places: [0] }, 'butaca-lectura': { y: 0.48, places: [0] }, 'butaca-club': { y: 0.48, places: [0] },
  silla: { y: 0.47, places: [0] }, 'silla-acolchada': { y: 0.5, places: [0] }, taburete: { y: 0.76, places: [0] }, banco: { y: 0.46, places: [-0.27, 0.27] }, tumbona: { y: 0.41, places: [0] },
};
/** Altura de la colcha. */
export const BEDS: Readonly<Record<string, number>> = { 'cama-sola': 0.59, 'cama-doble': 0.59, 'cama-clasica': 0.59, 'cama-suite': 0.65 };
const SCREENS: Readonly<Record<string, { y: number; w: number; h: number }>> = { tele: { y: 0.82, w: 1.01, h: 0.57 }, 'tele-grande': { y: 0.9, w: 1.65, h: 0.93 } };
/** Cota del suelo de la ducha. */
const TRAYS: Readonly<Record<string, number>> = { ducha: 0.06 };
/** Cota del fondo de la bañera y su agua. En ellas se está tumbado, con los pies hacia el grifo. */
const TUBS: Readonly<Record<string, { y: number; water: NonNullable<Rest['tub']> }>> = {
  banera: { y: 0.16, water: { w: 0.57, d: 1.41, h: 0.29 } }, 'banera-exenta': { y: 0.13, water: { w: 0, d: 1.4, h: 0.335 } },
};

const BODY_M = 0.24;
/** De la cabecera a la cadera de quien está tumbado, y de ella al borde de la cama. */
const PILLOW_M = 1.05;
const EDGE_M = 0.42;
const CABIN_H = 2.05;
const rad = (deg: number): number => (deg * Math.PI) / 180;

/** Todos los sitios de una casa amueblada así. */
export function restsOf(shell: Shell, items: readonly Placed[]): Rest[] {
  const all = [...shell.fixed, ...items];
  const room = (p: Vec2): unknown => roomAt(shell.plan, p.x, p.z);
  const solids = shell.solids(items);
  const free = (p: Vec2): boolean => !shell.stops.some((s) => circleHitsPolygon(p.x, p.z, BODY_M, s)) && !solids.some((s) => circleHitsPolygon(p.x, p.z, BODY_M, s.poly));
  const spot = (item: Placed, x: number, z: number): Vec2 => {
    const p = rotate(x, z, rad(item.turn));
    return { x: item.x + p.x, z: item.z + p.z };
  };
  const screens = all.filter((o) => SCREENS[o.piece]).map((o) => ({ ...SCREENS[o.piece]!, ...spot(o, 0, -0.022), face: rad(o.turn), room: room(o) }));
  /** El hueco más a mano de un punto, sin salir de la habitación: en un baño apretado se entra de lado. */
  const nearest = (p: Vec2, home: unknown): Vec2 => {
    for (let r = 0; r <= 2; r += 0.1) for (let k = 0; k < (r === 0 ? 1 : 16); k += 1) {
      const q = { x: p.x + Math.sin(k * 0.3927) * r, z: p.z + Math.cos(k * 0.3927) * r };
      if (room(q) === home && free(q)) return q;
    }
    return p;
  };
  const out: Rest[] = [];
  const add = (use: RestUse, item: Placed, at: Vec2 & { y: number }, stand: Vec2, more: Partial<Rest> = {}): void => {
    // Con un muro en medio no es de esta habitación.
    if (room(stand) === room(item)) out.push({ use, item, at, stand, face: rad(item.turn), screen: null, cabin: null, tub: null, clear: free(stand), ...more });
  };
  for (const item of all) {
    const { w, d } = pieceOf(item.piece)!;
    const seat = SEATS[item.piece];
    const bed = BEDS[item.piece];
    const tray = TRAYS[item.piece];
    const tub = TUBS[item.piece];
    if (seat) {
      // Los pies, por delante del mueble.
      const z = Math.max(-0.05, d / 2 - 0.44);
      for (const x of seat.places) {
        const at = spot(item, x, z);
        const screen = screens.find((s) => s.room === room(item)) ?? null;
        add(screen ? 'sofa' : 'seat', item, { ...at, y: seat.y }, spot(item, x, z + 0.63), { screen });
      }
    } else if (bed !== undefined) {
      const aside = Math.max(0, w / 2 - EDGE_M);
      for (const side of [1, -1]) add('bed', item, { ...spot(item, side * aside, PILLOW_M - d / 2), y: bed }, spot(item, side * (w / 2 + BODY_M + 0.06), PILLOW_M - d / 2));
    } else if (tray !== undefined) add('shower', item, { ...spot(item, 0, 0), y: tray }, nearest(spot(item, 0, d / 2 + BODY_M + 0.1), room(item)), { cabin: { w, d, h: CABIN_H } });
    else if (tub) add('shower', item, { ...spot(item, 0, 0), y: tub.y }, nearest(spot(item, 0, d / 2 + BODY_M + 0.1), room(item)), { tub: tub.water, face: rad(item.turn) - Math.PI / 2 });
  }
  return out;
}

const REACH_M = 1;

/** El sitio que tiene a mano quien está ahí, y a cuánto. */
export function restNear(rests: readonly Rest[], shell: Shell, { x, z }: Vec2): { rest: Rest; far: number } | null {
  let best: { rest: Rest; far: number } | null = null;
  for (const rest of rests) {
    const far = Math.hypot(rest.stand.x - x, rest.stand.z - z);
    if (far > REACH_M || (best && far >= best.far)) continue;
    // Por detrás del respaldo no se sienta nadie.
    const ahead = (x - rest.at.x) * Math.sin(rest.face) + (z - rest.at.z) * Math.cos(rest.face);
    if (((rest.use === 'sofa' || rest.use === 'seat') && ahead < -0.25) || roomAt(shell.plan, x, z) !== roomAt(shell.plan, rest.item.x, rest.item.z)) continue;
    best = { rest, far };
  }
  return best;
}
