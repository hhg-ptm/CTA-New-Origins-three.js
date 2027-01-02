import { planOfFit, type ShopFit } from './shopPlan';

/** Locales con mostrador. Cada uno con su planta, su género y sus acabados. */
export type ShopKind = 'gunshop' | 'store' | 'bar' | 'clothes' | 'barber';

const KINDS: readonly string[] = ['gunshop', 'store', 'bar', 'clothes', 'barber'] satisfies ShopKind[];

export const isShop = (kind: string | undefined): kind is ShopKind => kind !== undefined && KINDS.includes(kind);

/** Pared en la que se apoya la escalera y hacia dónde sube. */
export interface StairPlan {
  wall: 'north' | 'west' | 'east';
  climb: 'east' | 'west' | 'north';
  /** Metros desde la esquina noroeste hasta donde empieza la caja, a lo largo de la pared. */
  from: number;
}

/**
 * Planta de un local, en metros desde la esquina (x0, z0) de su edificio, para
 * que pueda estar en cualquier sitio y con cualquier giro. Cada negocio tiene la suya.
 */
export interface ShopPlan {
  /** Borde oeste del hueco de la puerta. */
  door: number;
  /** Mostrador: centro, largo y giro. Sin giro, el cliente queda en +Z. */
  counter: { x: number; z: number; w: number; turn: number };
  /** Dónde espera el dependiente y dónde se le atiende al cliente. */
  clerk: { x: number; z: number };
  client: { x: number; z: number };
  stair: StairPlan;
  /** Tabique que esconde la escalera. */
  wall: { axis: 'x' | 'z'; at: number; from: number; to: number } | null;
  /** Ventana alta en cada costado de la planta baja. */
  side: { west: boolean; east: boolean };
  /** Centro de las dos ventanas de la planta alta, en fracción de la fachada. */
  upper: readonly [number, number];
}

export const COUNTER_DEPTH = 0.6;
const QUARTER = Math.PI / 2;

export const SHOP_PLAN: Record<ShopKind, ShopPlan> = {
  // Vitrina a lo largo del muro este, con el armero detrás.
  gunshop: {
    door: 1, counter: { x: 4.05, z: 3.4, w: 2.6, turn: -QUARTER }, clerk: { x: 4.85, z: 3.4 }, client: { x: 3.3, z: 3.4 },
    stair: { wall: 'north', climb: 'east', from: 1 }, wall: { axis: 'x', at: 1.27, from: 1.05, to: 5.5 },
    side: { west: false, east: false }, upper: [0.24, 0.72],
  },
  // Autoservicio: pasillos al fondo y la caja junto al escaparate.
  store: {
    door: 3.8, counter: { x: 1.7, z: 4.6, w: 2.6, turn: Math.PI }, clerk: { x: 1.7, z: 5.33 }, client: { x: 1.9, z: 3.85 },
    stair: { wall: 'west', climb: 'north', from: 0.9 }, wall: { axis: 'z', at: 1.27, from: 0, to: 3.45 },
    side: { west: false, east: true }, upper: [0.19, 0.7],
  },
  // Barra larga pegada al muro oeste y mesas al otro lado.
  bar: {
    door: 2.7, counter: { x: 1.55, z: 3.2, w: 3.6, turn: QUARTER }, clerk: { x: 0.87, z: 3.2 }, client: { x: 2.6, z: 3.05 },
    stair: { wall: 'north', climb: 'west', from: 2.9 }, wall: { axis: 'x', at: 1.27, from: 2.85, to: 5.45 },
    side: { west: false, east: true }, upper: [0.24, 0.72],
  },
  // Puerta en el centro, mostrador al fondo y escalera vista a la planta de arriba.
  clothes: {
    door: 2.9, counter: { x: 3.4, z: 1.75, w: 2.4, turn: 0 }, clerk: { x: 3.4, z: 1.02 }, client: { x: 3.4, z: 2.5 },
    stair: { wall: 'east', climb: 'north', from: 1.3 }, wall: null,
    side: { west: true, east: false }, upper: [0.25, 0.85],
  },
  // Sillones en fila contra el muro oeste y recepción junto a la puerta.
  barber: {
    door: 4.2, counter: { x: 4.5, z: 2.55, w: 2, turn: 0 }, clerk: { x: 4.4, z: 1.85 }, client: { x: 4.5, z: 3.3 },
    stair: { wall: 'north', climb: 'west', from: 2.8 }, wall: { axis: 'x', at: 1.27, from: 2.75, to: 5.35 },
    side: { west: false, east: true }, upper: [0.24, 0.72],
  },
};

/** El jugador puede comprar si está a esta distancia de donde se atiende. */
export const SHOP_REACH = 1.9;
export const DOOR_WIDTH = 1.2;

/** Lo que hace falta saber de un edificio para conocer su planta. */
interface Premises {
  kind?: string;
  w: number;
  d: number;
  fit?: ShopFit;
  villa?: { door: number };
}

/** Planta de un comercio: la suya propia o la corriente de su negocio. */
export const planOf = (def: Premises): ShopPlan => (def.fit ? planOfFit(def.fit, def.w, def.d) : SHOP_PLAN[isShop(def.kind) ? def.kind : 'store']);

/** Acabados de un comercio por dentro; `null` en una vivienda. */
export const lookOf = (def: Premises): ShopLook | null => (isShop(def.kind) ? def.fit?.look ?? SHOP_LOOK[def.kind] : null);

/** Borde oeste de la puerta de calle. */
export const doorOf = (def: Premises): number => def.villa?.door ?? (isShop(def.kind) ? def.fit?.door ?? SHOP_PLAN[def.kind].door : 1);

/** Lunas del escaparate: a cada lado de la puerta, donde quepan. Una discoteca no tiene. */
export function shopWindows(def: Premises): { a: number; b: number }[] {
  if (def.fit?.club) return [];
  const door = doorOf(def);
  return [{ a: 0.5, b: door - 0.55 }, { a: door + DOOR_WIDTH + 0.55, b: def.w - 0.5 }].filter(({ a, b }) => b - a > 0.8);
}

/** Radio para recoger un arma del suelo. */
export const PICKUP_RADIUS = 1.4;

/** Acabados de un local por dentro. */
export interface ShopLook {
  wall: number;
  /** Zócalo hasta media altura, con su cenefa. */
  dado?: number;
  trim: number;
  gloss: number;
  /** `tiles`: damero de dos tonos y, si hay un tercero, rombos en los cruces. */
  floor: { kind: 'tiles' | 'boards'; size: number; tones: readonly number[] };
}

export const SHOP_LOOK: Record<ShopKind, ShopLook> = {
  gunshop: { wall: 0x6f7a5c, dado: 0x4a3020, trim: 0x2f1e14, gloss: 0.6, floor: { kind: 'boards', size: 0.22, tones: [0x6b4a30, 0x5c3f29, 0x745236] } },
  store: { wall: 0xe9d9ab, dado: 0x5d7f63, trim: 0xe9e0c8, gloss: 0.4, floor: { kind: 'tiles', size: 0.42, tones: [0xd8c9a4, 0xa8907a] } },
  bar: { wall: 0xe4c88f, dado: 0x7c2f28, trim: 0xe6d3a0, gloss: 0.35, floor: { kind: 'tiles', size: 0.45, tones: [0xd9ccb0, 0xc4b48f, 0x3f5e57] } },
  clothes: { wall: 0xe9e1d6, trim: 0x5a3f6b, gloss: 0.6, floor: { kind: 'boards', size: 0.26, tones: [0xc39d6c, 0xb58d5e, 0xcba877] } },
  barber: { wall: 0xbfd3d6, dado: 0xf0eee6, trim: 0x2b4f8c, gloss: 0.25, floor: { kind: 'tiles', size: 0.4, tones: [0xe8e4da, 0x2c3034] } },
};
