/** Dónde se puede hurgar en una casa ajena, y lo que sale. */
export type StashKind = 'wardrobe' | 'nightstand' | 'desk' | 'kitchen';

export interface Stash {
  kind: StashKind;
  x: number;
  z: number;
}

/** Segundos que lleva registrar un mueble. */
export const SEARCH_S = 2.6;
/** Segundos de juego hasta que la casa vuelve a tener algo: un día. */
export const REFILL_S = 720;
/** Desde dónde se alcanza un mueble. */
export const STASH_REACH = 1.45;

interface StashDef {
  prompt: string;
  /** De cada diez veces, las que no hay nada. */
  bare: number;
  cash: readonly [number, number];
  found: readonly string[];
  nothing: readonly string[];
}

export const STASHES: Record<StashKind, StashDef> = {
  wardrobe: {
    prompt: 'Registrar el armario', bare: 3, cash: [60, 220],
    found: ['Un sobre entre las mantas', 'Billetes en el bolsillo de un abrigo', 'Una caja de zapatos con ahorros'],
    nothing: ['Mantas, bolas de alcanfor y nada más.', 'Solo ropa. Y no es de tu talla.'],
  },
  nightstand: {
    prompt: 'Registrar la mesilla', bare: 4, cash: [15, 90],
    found: ['Una cartera olvidada', 'Un reloj que alguien te comprará', 'Unos pendientes en un platillo'],
    nothing: ['Gafas, pastillas y una novela a medias.', 'Un cargador sin cable.'],
  },
  desk: {
    prompt: 'Registrar el escritorio', bare: 4, cash: [30, 150],
    found: ['Dinero para el recibo de la comunidad', 'Una hucha con forma de cigüeña', 'Un bolígrafo caro y algo suelto'],
    nothing: ['Facturas. Muchas facturas.', 'Apuntes de unas oposiciones.'],
  },
  kitchen: {
    prompt: 'Mirar en la cocina', bare: 5, cash: [10, 70],
    found: ['Monedas en el bote de las galletas', 'El dinero del pan, detrás del azúcar'],
    nothing: ['En la caja de galletas solo hay hilos.', 'Garbanzos en remojo.'],
  },
};

export function rummage(kind: StashKind, rnd: () => number = Math.random): { cash: number; text: string } {
  const def = STASHES[kind];
  const one = (list: readonly string[]): string => list[Math.min(list.length - 1, Math.floor(rnd() * list.length))]!;
  if (rnd() * 10 < def.bare) return { cash: 0, text: one(def.nothing) };
  const [least, most] = def.cash;
  const cash = Math.round((least + rnd() * (most - least)) / 5) * 5;
  return { cash, text: `${one(def.found)}: ${cash} €.` };
}

/** Lo ya registrado, casa por casa, hasta que pasa un día. */
export class Rummaged {
  private readonly done = new Map<string, number>();

  has(house: number, kind: StashKind, now: number): boolean {
    const at = this.done.get(`${house}:${kind}`);
    return at !== undefined && now - at < REFILL_S;
  }

  mark(house: number, kind: StashKind, now: number): void {
    this.done.set(`${house}:${kind}`, now);
  }
}
