import { rotate, type Vec2 } from '../core/geom';
import type { Solid } from './structures';
import type { Plot } from './terrain';
import type { Bay, DeckDef, DeckSlab } from './zone';

/** Recuadro en los ejes del centro: `u` a lo largo de la fachada y `v` hacia dentro. De `u0, v0` a `u1, v1`. */
export type Rect = readonly [u0: number, v0: number, u1: number, v1: number];
/** Hacia dónde da: `n`, a la fachada; `s`, al fondo; `e` y `w`, a los lados. */
export type Facing = 'n' | 's' | 'e' | 'w';

export interface MallUnit {
  /** Sin nombre, es un paño ciego: almacén o cuarto de instalaciones. */
  name?: string;
  kind?: string;
  box: Rect;
  face: Facing;
  /** Fondo del comercio en el que se entra, que es un edificio aparte; detrás queda el almacén. */
  own?: number;
}

export interface MallVault { u0: number; u1: number; v: number; half: number; rose?: boolean }

/**
 * Centro comercial en dos niveles: la planta de tiendas, por la que se pasea, y el aparcamiento
 * de debajo. `x`, `z` es la esquina de la fachada principal y `angle`, su giro.
 */
export interface MallDef extends Vec2 {
  id: number;
  name: string;
  angle: number;
  /** Cotas del suelo de tiendas, del aparcamiento y del peto de la cubierta; `low` es el de la parte vieja y `front`, el de su fachada. */
  floor: number;
  cellar: number;
  top: number;
  low: number;
  front: number;
  /** Contorno, en sus ejes. */
  ring: readonly Vec2[];
  units: readonly MallUnit[];
  /** Suelo de la planta de tiendas y sótano, a recuadros. */
  floors: readonly Rect[];
  pits: readonly Rect[];
  /** Lo que ocupa el aparcamiento, y lo que dentro de él es macizo. */
  garage: readonly Rect[];
  cores: readonly Rect[];
  /** Rampa mecánica: baja hacia `u0`. */
  travelator: Rect;
  /** Rampa de coches: baja hacia dentro desde la calle, a esa cota. */
  ramp: { box: Rect; street: number };
  /** Entrada principal, en la fachada; `deep`, hasta las puertas, que tienen su centro en `door`. En `terrace`, las mesas de la hamburguesería. */
  porch: { u0: number; u1: number; deep: number; door: number; terrace: Rect };
  /** Al oeste de aquí solo queda una franja baja; y el cuerpo de la boca del aparcamiento, también bajo. */
  west: number;
  gate: Rect;
  vaults: readonly MallVault[];
  /** Desde aquí hacia el oeste es la ampliación. */
  seam: number;
  /** Sitios de descanso: recuadro con bancos y jardineras. */
  rests: readonly { box: Rect; what: 'benches' | 'kiosk' | 'play' | 'terrace' }[];
}

/** De los ejes del centro al mundo. */
export function mallPoint({ x, z, angle }: Vec2 & { angle: number }, u: number, v: number): Vec2 {
  const p = rotate(u, v, angle);
  return { x: x + p.x, z: z + p.z };
}

/** Y al revés: `x` es `u`, y `z`, `v`. */
export const mallAxes = ({ x, z, angle }: Vec2 & { angle: number }, px: number, pz: number): Vec2 => rotate(px - x, pz - z, -angle);

export const mallQuad = (def: MallDef, [u0, v0, u1, v1]: Rect): Vec2[] => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => mallPoint(def, u!, v!));

export const mallRing = (def: MallDef): Vec2[] => def.ring.map((p) => mallPoint(def, p.x, p.z));

export const within = ([u0, v0, u1, v1]: Rect, u: number, v: number, margin = 0): boolean => u > u0 - margin && u < u1 + margin && v > v0 - margin && v < v1 + margin;

/** El sótano, como explanadas a su cota: ahí el terreno de la calle no cuenta. */
export const mallPlots = (def: MallDef): Plot[] => def.pits.map(([u0, v0, u1, v1]) => ({ ...mallPoint(def, (u0 + u1) / 2, (v0 + v1) / 2), w: u1 - u0, d: v1 - v0, angle: def.angle, y: def.cellar }));

/** Un tablero se busca a menos de noventa metros de su arranque. */
const LONGEST_SLAB = 55;

/** Los pisos por los que se anda: la planta de tiendas, la rampa mecánica y la de los coches. */
export function mallDeck(def: MallDef): DeckDef {
  const slab = (box: Rect, a: Vec2, b: Vec2, ya: number, yb: number): DeckSlab => ({ poly: mallQuad(def, box), a: { ...a, y: ya }, b: { ...b, y: yb } });
  const slabs = def.floors.flatMap(([u0, v0, u1, v1]) => {
    const n = Math.ceil((u1 - u0) / LONGEST_SLAB);
    return Array.from({ length: n }, (_, i) => {
      const [a, b] = [u0 + ((u1 - u0) * i) / n, u0 + ((u1 - u0) * (i + 1)) / n];
      return slab([a, v0, b, v1], mallPoint(def, a, v0), mallPoint(def, b, v0), def.floor, def.floor);
    });
  });
  const [u0, v0, u1] = def.travelator;
  slabs.push(slab(def.travelator, mallPoint(def, u0, v0), mallPoint(def, u1, v0), def.cellar, def.floor));
  const { box, street } = def.ramp;
  slabs.push(slab(box, mallPoint(def, box[0], box[1]), mallPoint(def, box[0], box[3]), street, def.cellar));
  return { name: def.name, kind: 'road', slabs, rails: [], low: [], hollow: true };
}

/** Portales de la entrada, de la calle hacia dentro: dónde van y a qué altura, sobre el suelo de las tiendas, queda su dintel. */
export const PORTALS = [[-3, 7.5], [-0.6, 6.95], [1.9, 6.3], [4.6, 5.65], [7.6, 5]] as const;

/** Muros, macizos y barandillas. `floor` estorba en las tiendas; `cellar`, en el aparcamiento. */
export function mallSolids(def: MallDef): Solid[] {
  const upper = { over: true, y: def.floor, kind: 'road' } as const;
  const lower = { over: false, y: def.floor, kind: 'road' } as const;
  const out: Solid[] = [];
  const add = (box: Rect, top: number, deck?: Solid['deck']): void => { if (box[2] - box[0] > 0.02 && box[3] - box[1] > 0.02) out.push({ poly: mallQuad(def, box), top, ...(deck ? { deck } : {}) }); };
  const T = 0.18;
  // Muros de fuera, con los huecos de la entrada y del aparcamiento.
  def.ring.forEach((a, i) => {
    const b = def.ring[(i + 1) % def.ring.length]!;
    const [u0, u1] = [Math.min(a.x, b.x), Math.max(a.x, b.x)];
    const [v0, v1] = [Math.min(a.z, b.z), Math.max(a.z, b.z)];
    if (Math.abs(a.z) < 0.05 && Math.abs(b.z) < 0.05) {
      const holes = [[def.ramp.box[0], def.ramp.box[2]], [def.porch.u0, def.porch.u1]] as const;
      let from = u0;
      for (const [h0, h1] of [...holes].sort((p, q) => p[0] - q[0])) {
        add([from, -T, h0, T], def.top);
        from = h1;
      }
      add([from, -T, u1, T], def.top);
    } else if (u1 - u0 < 0.3 || v1 - v0 < 0.3) add([u0 - T, v0 - T, u1 + T, v1 + T], def.top);
    else out.push({ poly: [mallPoint(def, a.x, a.z), mallPoint(def, b.x, b.z), mallPoint(def, b.x + 0.2, b.z + 0.2), mallPoint(def, a.x + 0.2, a.z + 0.2)], top: def.top });
  });
  for (const { box, own, face } of def.units) add(own === undefined ? box : behind(box, face, own), def.floor + UNIT_M, upper);
  // Costado de la entrada y vidrieras de las puertas; al otro lado da el escaparate de la hamburguesería.
  const { u0, u1, deep, door, terrace } = def.porch;
  const half = DOORS_M / 2;
  // Patas de los dos portales que salen a la acera, y la jardinera de la terraza.
  for (const [v] of PORTALS.slice(0, 2)) for (const u of [u0 - 0.35, u1 + 0.35]) add([u - 0.3, v - 0.32, u + 0.3, v + 0.32], def.floor + 6);
  add([terrace[0], terrace[1] - 0.5, terrace[2], terrace[1]], def.floor + 1.1, upper);
  add([terrace[0] - 0.3, terrace[1] - 0.5, terrace[0], terrace[3]], def.floor + 1.1, upper);
  add([u0 - 0.5, 0, u0, deep + 0.2], def.floor + UNIT_M, upper);
  add([u0, deep - 0.1, door - half, deep + 0.1], def.floor + UNIT_M, upper);
  add([door + half, deep - 0.1, u1, deep + 0.1], def.floor + UNIT_M, upper);
  // Rampa mecánica: barandas a su altura, maciza por debajo, y el borde del hueco arriba.
  const [t0, w0, t1, w1] = def.travelator;
  const n = 12;
  for (let i = 0; i < n; i += 1) {
    const [a, b] = [t0 + ((t1 - t0) * i) / n, t0 + ((t1 - t0) * (i + 1)) / n];
    const y = def.cellar + ((def.floor - def.cellar) * (i + 0.5)) / n;
    for (const box of [[a, w0 - 0.1, b, w0 + 0.25], [a, w1 - 0.25, b, w1 + 0.1]] as const) add(box, y + 1.1, { over: true, y, kind: 'road' });
    add([a, w0, b, w1], y, { over: false, y, kind: 'road' });
  }
  add([t0 - 0.25, w0 - 0.2, t0, w1 + 0.2], def.floor + 1.05, upper);
  for (const r of def.rests) for (const p of restPieces(r)) add(p.box, def.floor + p.top, upper);
  // Aparcamiento: lo que no es hueco es tierra o almacén.
  for (const box of def.cores) add(box, def.floor, lower);
  for (const { u, v } of pillarsOf(def)) add([u - 0.3, v - 0.3, u + 0.3, v + 0.3], def.floor, lower);
  return out;
}

/** Alto de los locales y ancho del paso de las puertas de la calle. */
export const UNIT_M = 4.2;
export const DOORS_M = 8.4;

/** Lo que queda detrás de los primeros `deep` metros de un local. */
export function behind([u0, v0, u1, v1]: Rect, face: Facing, deep: number): Rect {
  return face === 's' ? [u0, v0, u1, v1 - deep] : face === 'n' ? [u0, v0 + deep, u1, v1] : face === 'e' ? [u0, v0, u1 - deep, v1] : [u0 + deep, v0, u1, v1];
}

/** Mesas de una terraza de ese ancho y ese fondo, desde su esquina. */
export function terraceTables(w: number, d: number): { x: number; z: number }[] {
  const [n, m] = [Math.floor(w / 2.5), Math.floor(d / 2.4)];
  return Array.from({ length: n * m }, (_, i) => ({ x: ((i % n) + 0.5) * (w / n), z: (Math.floor(i / n) + 0.5) * (d / m) }));
}

export interface Piece { box: Rect; top: number; what: 'bench' | 'planter' | 'kiosk' | 'toy' | 'table' }

/** Lo que hay en un sitio de descanso. */
export function restPieces({ box: [u0, v0, u1, v1], what }: MallDef['rests'][number]): Piece[] {
  const [u, v] = [(u0 + u1) / 2, (v0 + v1) / 2];
  if (what === 'kiosk') return [{ box: [u0, v0, u1, v1], top: 1.15, what: 'kiosk' }];
  if (what === 'terrace') return terraceTables(u1 - u0, v1 - v0).map(({ x, z }) => ({ box: [u0 + x - 0.75, v0 + z - 0.36, u0 + x + 0.75, v0 + z + 0.36], top: 0.8, what: 'table' as const }));
  if (what === 'play') return [{ box: [u - 1, v - 0.7, u + 1, v + 0.7], top: 1.6, what: 'toy' }];
  // Jardinera en el centro y un banco a cada lado.
  const long = Math.min(1.1, (u1 - u0) / 2 - 0.1);
  return [
    { box: [u - long, v - 0.45, u + long, v + 0.45], top: 0.6, what: 'planter' },
    { box: [u - long, v - 1.2, u + long, v - 0.72], top: 0.45, what: 'bench' },
    { box: [u - long, v + 0.72, u + long, v + 1.2], top: 0.45, what: 'bench' },
  ];
}

// ------------------------------------------------------------- aparcamiento

/** Centro de cada fila de plazas, desde la fachada norte, y hacia dónde queda el morro: van de dos en dos, espalda con espalda, y entre pareja y pareja hay calle. */
const ROWS = [[3, -1], [14.3, 1], [19.3, -1], [30.3, 1], [35.3, -1], [46.3, 1], [51.3, -1], [62.3, 1], [67.3, -1], [78.3, 1], [83.3, -1], [94.3, 1], [99.3, -1]] as const;
/** Eje de cada calle. */
export const LANES = [8.65, 24.8, 40.8, 56.8, 72.8, 88.8] as const;
const PITCH = 2.6;

/** ¿Cae todo dentro del aparcamiento? Sus recuadros van pegados, y una plaza puede quedar a caballo de dos. */
const freeIn = (def: MallDef, box: Rect): boolean => {
  const [u0, v0, u1, v1] = box;
  const [t0, w0, t1, w1] = def.travelator;
  // Delante de la rampa mecánica se deja un vestíbulo, y el final de la de los coches queda libre.
  const lobby: Rect = [t0 - 9, w0 - 2, t1 + 0.5, w1 + 2];
  const landing: Rect = [def.ramp.box[0] - 1, def.ramp.box[3], def.ramp.box[2] + 3, def.ramp.box[3] + 12];
  const hits = (r: Rect): boolean => u0 < r[2] && u1 > r[0] && v0 < r[3] && v1 > r[1];
  const open = (u: number, v: number): boolean => def.garage.some((r) => within(r, u, v, 0.01));
  return [u0, (u0 + u1) / 2, u1].every((u) => [v0, (v0 + v1) / 2, v1].every((v) => open(u, v))) && !def.cores.some(hits) && !hits(lobby) && !hits(landing);
};

/** Pasos que cruzan las filas, para dar la vuelta. */
const crossing = (u: number): boolean => Math.abs(((u + 26) % 52) - 26) < 3.6 && u > 10;

export interface Slot { u: number; v: number; nose: 1 | -1 }

/** De punta a punta, en los ejes del centro. */
const span = (def: MallDef): [number, number] => [Math.min(...def.garage.map((r) => r[0])), Math.max(...def.garage.map((r) => r[2]))];

export function slotsOf(def: MallDef): Slot[] {
  const [from, to] = span(def);
  return ROWS.flatMap(([v, nose]) => {
    const row: Slot[] = [];
    for (let u = from + PITCH / 2; u < to; u += PITCH) if (!crossing(u) && freeIn(def, [u - 1.25, v - 2.4, u + 1.25, v + 2.4])) row.push({ u, v, nose });
    return row;
  });
}

export const mallBays = (def: MallDef): Bay[] => slotsOf(def).map(({ u, v, nose }) => ({ ...mallPoint(def, u, v), heading: def.angle + (nose > 0 ? 0 : Math.PI) }));

/** Pilares entre las filas, cada tres plazas. */
export function pillarsOf(def: MallDef): { u: number; v: number }[] {
  const [from, to] = span(def);
  const out: { u: number; v: number }[] = [];
  for (const v of [16.8, 32.8, 48.8, 64.8, 80.8, 96.8]) for (let u = from + PITCH * 3; u < to; u += PITCH * 3) if (!crossing(u) && freeIn(def, [u - 0.4, v - 0.1, u + 0.4, v + 0.1])) out.push({ u, v });
  return out;
}
