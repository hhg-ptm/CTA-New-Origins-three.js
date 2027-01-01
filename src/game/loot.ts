import { mulberry32 } from '../core/rng';

/** Dónde se puede hurgar en una casa ajena, y lo que sale. */
export type StashKind = 'wardrobe' | 'nightstand' | 'desk' | 'kitchen';

export interface Stash {
  kind: StashKind;
  floor: number;
  x: number;
  z: number;
}

/** Segundos que lleva registrar un mueble. */
export const SEARCH_S = 2.6;
/** Segundos de juego hasta que la casa vuelve a tener algo: un día. */
export const REFILL_S = 720;
/** Desde dónde se alcanza un mueble. */
export const STASH_REACH = 1.45;

export interface Valuable {
  name: string;
  /** Lo que vale; quien lo compra sin preguntar paga menos. */
  value: number;
}

interface StashDef {
  prompt: string;
  /** De cada diez veces, las que no hay nada. */
  bare: number;
  cash: readonly [number, number];
  found: readonly string[];
  /** Objetos que hay que vender para sacarles algo. */
  goods: readonly Valuable[];
  nothing: readonly string[];
}

export const STASHES: Record<StashKind, StashDef> = {
  wardrobe: {
    prompt: 'Registrar el armario', bare: 3, cash: [60, 220],
    found: ['Un sobre entre las mantas', 'Billetes en el bolsillo de un abrigo', 'Una caja de zapatos con ahorros'],
    goods: [{ name: 'Joyero de la abuela', value: 420 }, { name: 'Abrigo de paño bueno', value: 130 }, { name: 'Cámara de fotos antigua', value: 180 }],
    nothing: ['Mantas, bolas de alcanfor y nada más.', 'Solo ropa. Y no es de tu talla.'],
  },
  nightstand: {
    prompt: 'Registrar la mesilla', bare: 4, cash: [15, 90],
    found: ['Una cartera olvidada', 'Un billete marcando la página de una novela'],
    goods: [{ name: 'Reloj de oro', value: 340 }, { name: 'Pendientes de perlas', value: 190 }, { name: 'Anillo de pedida', value: 380 }],
    nothing: ['Gafas, pastillas y una novela a medias.', 'Un cargador sin cable.'],
  },
  desk: {
    prompt: 'Registrar el escritorio', bare: 4, cash: [30, 150],
    found: ['Dinero para el recibo de la comunidad', 'Una hucha con forma de cigüeña', 'Unos billetes doblados en una agenda'],
    goods: [{ name: 'Ordenador portátil', value: 290 }, { name: 'Colección de monedas', value: 240 }, { name: 'Pluma estilográfica', value: 95 }],
    nothing: ['Facturas. Muchas facturas.', 'Apuntes de unas oposiciones.'],
  },
  kitchen: {
    prompt: 'Mirar en la cocina', bare: 5, cash: [10, 70],
    found: ['Monedas en el bote de las galletas', 'El dinero del pan, detrás del azúcar'],
    goods: [{ name: 'Cubertería de plata', value: 220 }, { name: 'Jamón de bellota sin empezar', value: 160 }],
    nothing: ['En la caja de galletas solo hay hilos.', 'Garbanzos en remojo.'],
  },
};

export function rummage(kind: StashKind, rnd: () => number = Math.random): { cash: number; text: string; item?: Valuable } {
  const def = STASHES[kind];
  const one = <T>(list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(rnd() * list.length))]!;
  if (rnd() * 10 < def.bare) return { cash: 0, text: one(def.nothing) };
  if (rnd() * 10 < GOODS) {
    const item = one(def.goods);
    return { cash: 0, text: `${item.name}. Habrá que buscarle comprador.`, item };
  }
  const [least, most] = def.cash;
  const cash = Math.round((least + rnd() * (most - least)) / 5) * 5;
  return { cash, text: `${one(def.found)}: ${cash} €.` };
}

/** De cada diez veces que hay algo, las que es un objeto y no dinero. */
const GOODS = 4;
/** Parte de su valor que paga quien compra sin preguntar. */
export const FENCE_CUT = 0.6;

/** Objetos robados que lleva encima hasta que los venda. */
export class Swag {
  items: Valuable[] = [];
  /** Parte del valor que le pagan; cambia según se lleve con quien compra. */
  cut = FENCE_CUT;

  add(item: Valuable): void {
    this.items = [...this.items, item];
  }

  /** Lo que dan por todo. */
  get offer(): number {
    return this.items.reduce((n, i) => n + Math.round((i.value * this.cut) / 5) * 5, 0);
  }

  /** Se queda sin nada; devuelve lo que llevaba. */
  empty(): readonly Valuable[] {
    const had = this.items;
    this.items = [];
    return had;
  }
}

/** ¿Hay alguien en casa? Depende de la casa, del día y de la franja del día; de noche, casi siempre. */
export function someoneHome(house: number, day: number, hour: number): boolean {
  const roll = mulberry32(house * 7919 + day * 613 + Math.floor(hour / 4) * 31 + 5)();
  return roll < (hour >= 22 || hour < 8 ? 0.8 : hour >= 14 && hour < 16 ? 0.7 : 0.4);
}

/** Lo ya registrado, casa por casa, hasta que pasa un día. */
export class Rummaged {
  private readonly done = new Map<string, number>();

  has(house: number, kind: StashKind, now: number): boolean {
    const at = this.done.get(`${house}:${kind}`);
    return at !== undefined && now - at < REFILL_S;
  }

  /** Cuánto hace de cada uno, para la partida guardada. */
  save(now: number): Record<string, number> {
    return Object.fromEntries([...this.done].map(([key, at]) => [key, Math.round(now - at)] as const).filter(([, ago]) => ago < REFILL_S));
  }

  load(ago: Readonly<Record<string, number>>, now: number): void {
    for (const [key, s] of Object.entries(ago)) this.done.set(key, now - s);
  }

  mark(house: number, kind: StashKind, now: number): void {
    this.done.set(`${house}:${kind}`, now);
  }
}
