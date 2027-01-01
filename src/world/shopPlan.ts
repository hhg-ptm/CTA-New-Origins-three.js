import type { ShopLook, ShopPlan } from './shops';

/**
 * Planta propia de un comercio. Los muebles se escriben por paredes y aquí se
 * convierten en sitios; `shopfit.ts` los construye.
 */
export type Wall = 'n' | 's' | 'e' | 'w';

/** Fachada a la calle. */
export interface ShopFront {
  joinery: number;
  /** Lunas partidas en grande, en cuadrados, en tiras altas o enterizas. */
  glass: 'wide' | 'small' | 'tall' | 'plate';
  /** Alto del murete bajo la luna. */
  sill: number;
  clad: { kind: 'plain' | 'timber' | 'tiles' | 'stone' | 'brick'; color: number; second?: number };
  awning?: { kind: 'stripes' | 'plain' | 'round'; over: 'all' | 'windows'; colors: readonly number[] };
  /** Tablero con moldura, faja a todo lo ancho o tabla colgada de forja. */
  sign: { form: 'frame' | 'band' | 'iron'; board: number; trim: number; ink: string; font: 'heavy' | 'narrow' | 'serif' | 'hand' };
  extras?: readonly ('lanterns' | 'pots' | 'planters' | 'barrels' | 'menu')[];
  blade?: boolean;
}

export interface TableStyle {
  top: number;
  chair: number;
  /** Mantel hasta media pata. */
  cloth?: boolean;
  food: 'burger' | 'plate' | 'coffee' | 'pint';
}

export interface ShopFit {
  /** Borde izquierdo de la puerta. */
  door: number;
  /** Mostrador: pared que tiene detrás, centro a lo largo de ella, separación y largo. */
  counter: { wall: Wall; at: number; off: number; w: number };
  walls: Partial<Record<Wall, readonly (string | number)[]>>;
  floor: readonly (readonly [piece: string, x: number, z: number, faces: Wall])[];
  table?: TableStyle;
  /** Lo que hay tras la luna. */
  show: 'country' | 'grocery' | 'fashion' | 'wine' | 'plants' | 'none';
  /** Tono de la madera y del color de la casa: tiñen todo el mobiliario. */
  wood: number;
  tone: number;
  /** Frente del mostrador. */
  clad: 'plain' | 'panels' | 'slats' | 'tiles' | 'stone';
  hams?: boolean;
  /** Cilindro de barbero. */
  pole?: boolean;
  look: ShopLook;
  front: ShopFront;
  /** Saludo de quien atiende. */
  greet: string;
  /** Es una discoteca: ni lunas ni puerta abierta, y solo de noche. */
  club?: ClubPlan;
}

export interface ClubPlan {
  /** Horas de apertura; las de la madrugada siguen contando: las 6 son las 30. */
  hours: readonly [number, number];
  /** Pista: centro y medidas, en metros desde la esquina del fondo. */
  floor: { x: number; z: number; w: number; d: number };
  /** Colores de los focos y del neón. */
  lights: readonly number[];
  /** Bola de espejos sobre la pista. */
  ball?: boolean;
}

/** Fondo y largo de cada mueble; `hung`, colgado de una pared de los lados. */
export const PIECES: Record<string, { deep: number; long: number; hung?: boolean; flat?: boolean }> = {
  estantes: { deep: 0.36, long: 1.8 }, góndola: { deep: 0.66, long: 1.9 }, arcón: { deep: 0.62, long: 1.7 }, nevera: { deep: 0.56, long: 1.1 }, quesos: { deep: 0.62, long: 1.2 }, fruta: { deep: 0.72, long: 2 },
  sacos: { deep: 0.5, long: 0.9 }, pan: { deep: 0.46, long: 1.4 }, cestas: { deep: 0.5, long: 0.5 }, jamones: { deep: 0.4, long: 2 },
  taburete: { deep: 0.34, long: 0.34 }, velador: { deep: 0.66, long: 1.42 }, mesa: { deep: 0.76, long: 1.68 }, 'mesa larga': { deep: 1.44, long: 2.2 }, reservado: { deep: 0.95, long: 1.75 },
  barril: { deep: 0.56, long: 0.56 }, botellero: { deep: 0.3, long: 3 }, vinos: { deep: 0.34, long: 1.6 }, chimenea: { deep: 0.5, long: 1.5 }, cocina: { deep: 0.62, long: 2 }, tragaperras: { deep: 0.46, long: 0.6 },
  tele: { deep: 0.05, long: 0.8, hung: true }, toro: { deep: 0.05, long: 0.7, hung: true }, cartel: { deep: 0.05, long: 0.62, hung: true }, cuadros: { deep: 0.05, long: 0.9, hung: true }, cuerna: { deep: 0.05, long: 0.6, hung: true }, espejo: { deep: 0.05, long: 0.8, hung: true },
  'espejo doble': { deep: 0.12, long: 1.6 }, zapatos: { deep: 0.34, long: 1.6 }, probador: { deep: 0.98, long: 1 }, perchero: { deep: 0.5, long: 1.8 }, redondo: { deep: 0.96, long: 0.96 }, 'mesa ropa': { deep: 0.82, long: 1.12 }, doblado: { deep: 0.38, long: 2 },
  podio: { deep: 1, long: 1.7 }, sofá: { deep: 0.76, long: 1.6 }, puf: { deep: 0.5, long: 0.5 }, maniquí: { deep: 0.42, long: 0.5 }, alfombra: { deep: 1.5, long: 2, flat: true },
  lavabo: { deep: 1.5, long: 0.68 }, tocador: { deep: 0.42, long: 1.25 }, sillón: { deep: 0.86, long: 0.72 }, isla: { deep: 0.5, long: 1.4 }, secador: { deep: 0.72, long: 0.68 }, espera: { deep: 0.44, long: 1.7 }, revistas: { deep: 0.4, long: 0.66 }, productos: { deep: 0.34, long: 1 },
  armero: { deep: 0.42, long: 2.6 }, munición: { deep: 0.36, long: 1.6 }, vitrina: { deep: 0.7, long: 1.5 }, caza: { deep: 0.5, long: 1.2 }, banco: { deep: 0.64, long: 1.6 }, caja: { deep: 0.55, long: 0.55 }, cajón: { deep: 0.5, long: 0.7 }, cañas: { deep: 0.4, long: 1.4 }, dianas: { deep: 0.2, long: 2.4 },
  cabina: { deep: 0.8, long: 2 }, altavoz: { deep: 0.6, long: 0.6 },
  planta: { deep: 0.42, long: 0.42 }, percha: { deep: 0.4, long: 0.4 },
};

/** Un mueble ya colocado: centro, hacia dónde mira y largo. */
export interface Spot {
  piece: string;
  x: number;
  z: number;
  faces: Wall;
  long: number;
}

/** Rumbo de un mueble que mira hacia esa pared. */
export const HEADING: Record<Wall, number> = { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 };
const OPPOSITE: Record<Wall, Wall> = { n: 's', s: 'n', e: 'w', w: 'e' };
/** Del eje del muro a donde empiezan los muebles. */
const INSET = 0.15;
/** Franja de los escaparates, que las paredes de los lados dejan libre. */
const WINDOW_DEEP = 0.8;

const parse = (entry: string): { piece: string; long: number } => {
  const [piece, long] = entry.split(':');
  return { piece: piece!, long: long ? Number(long) : PIECES[piece!]!.long };
};

/** Punto a `off` metros de una pared y `at` metros a lo largo de ella. */
const from = (wall: Wall, at: number, off: number, w: number, d: number): { x: number; z: number } =>
  wall === 'n' ? { x: at, z: off } : wall === 's' ? { x: at, z: d - off } : wall === 'w' ? { x: off, z: at } : { x: w - off, z: at };

/** Muebles de un comercio de `w` por `d` metros, en metros desde su esquina. */
export function spotsOf(fit: ShopFit, w: number, d: number): Spot[] {
  const spots: Spot[] = fit.floor.map(([entry, x, z, faces]) => ({ ...parse(entry), x, z, faces }));
  const depth = (entry: string | number | undefined): number => (typeof entry === 'string' ? PIECES[parse(entry).piece]!.deep : 0);
  for (const wall of ['n', 'w', 'e'] as const) {
    const run = fit.walls[wall];
    if (!run) continue;
    const north = fit.walls.n;
    // Las paredes de los lados empiezan donde acaba lo que haya en el rincón.
    const corner = wall === 'n' ? 0 : depth(wall === 'w' ? north?.[0] : north?.[north.length - 1]);
    const start = corner > 0 ? INSET + corner + 0.12 : INSET + 0.07;
    const end = wall === 'n' ? w - INSET - 0.07 : d - WINDOW_DEEP;
    const items = run.map((entry) => (typeof entry === 'number' ? entry : { ...parse(entry) }));
    const used = items.reduce<number>((sum, item) => sum + (typeof item === 'number' ? item : item.long), 0);
    const real = items.filter((item) => typeof item !== 'number').length;
    const gap = Math.max(0.09, real > 1 ? (end - start - used) / (real - 1) : 0);
    let at = start;
    for (const item of items) {
      if (typeof item === 'number') {
        at += item;
        continue;
      }
      const { deep } = PIECES[item.piece]!;
      spots.push({ ...item, faces: OPPOSITE[wall], ...from(wall, at + item.long / 2, INSET + deep / 2, w, d) });
      at += item.long + gap;
    }
  }
  return spots;
}

/** Puerta, mostrador y dónde se ponen quien atiende y quien compra. */
export function planOfFit(fit: ShopFit, w: number, d: number): ShopPlan {
  const { wall, at, off, w: long } = fit.counter;
  return {
    door: fit.door,
    counter: { ...from(wall, at, off, w, d), w: long, turn: HEADING[OPPOSITE[wall]] },
    clerk: from(wall, at, off - 0.71, w, d),
    client: from(wall, at, off + 0.88, w, d),
    stair: { wall: 'north', climb: 'east', from: 1 }, wall: null, side: { west: false, east: false }, upper: [0.24, 0.72],
  };
}
