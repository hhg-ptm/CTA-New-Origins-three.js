import type { ItemDef } from '../game/inventory';

/**
 * Qué se puede montar y qué sale de ahí. La producción es un juego de números: material, tiempo y unidades.
 * El Ámbar es inventado y no se parece a nada real.
 */
export type GoodId = 'hierba' | 'selecta' | 'ambar';

export interface Good extends ItemDef {
  id: GoodId;
  category: 'goods';
  /** Color de su envoltorio, el mismo en la pantalla y en la estantería. */
  tint: number;
  text: string;
}

export const GOODS: readonly Good[] = [
  { id: 'hierba', name: 'Hierba', baseValue: 25, stackable: true, category: 'goods', tint: 0x5f8a45, text: 'Bolsas del cultivo, tal como salen.' },
  { id: 'selecta', name: 'Hierba selecta', baseValue: 50, stackable: true, category: 'goods', tint: 0xb08a3a, text: 'La misma, escogida y bien envasada. Vale el doble.' },
  { id: 'ambar', name: 'Ámbar', baseValue: 65, stackable: true, category: 'goods', tint: 0xe0862a, text: 'Ampollas del laboratorio. Nadie sabe quién le puso el nombre.' },
];
const BY_ID = new Map<string, Good>(GOODS.map((g) => [g.id, g]));
export const goodById = (id: string): Good | undefined => BY_ID.get(id);

export type PremisesKind = 'trastero' | 'cultivo' | 'procesado' | 'laboratorio' | 'centro';

export interface Recipe {
  out: GoodId;
  /** Unidades de cada lote, y segundos jugados que tarda. */
  batch: number;
  seconds: number;
  /** Mercancía de otro negocio que gasta cada lote: una por cada una que sale. */
  from?: GoodId;
}

export interface PremisesType {
  name: string;
  text: string;
  price: number;
  /** Gasto fijo por jornada. */
  upkeep: number;
  /** Unidades de mercancía que caben, y de material. */
  room: number;
  feedRoom: number;
  /** Nombre y precio de una unidad de material: se gasta una por unidad producida. */
  feed: { name: string; price: number } | null;
  recipe: Recipe | null;
  /** Hay que tener antes uno de estos. */
  after: PremisesKind | null;
}

export const PREMISES: Readonly<Record<PremisesKind, PremisesType>> = {
  trastero: { name: 'Trastero', text: 'Cuatro paredes, dos estanterías y una persiana. Para dejar de guardarlo todo en el maletero.', price: 4500, upkeep: 20, room: 40, feedRoom: 0, feed: null, recipe: null, after: null },
  cultivo: { name: 'Cultivo', text: 'Seis bancadas bajo lámparas. Da hierba mientras no falte material.', price: 12000, upkeep: 60, room: 80, feedRoom: 48, feed: { name: 'Sustrato y abono', price: 4 }, recipe: { out: 'hierba', batch: 6, seconds: 360 }, after: 'trastero' },
  procesado: { name: 'Taller de procesado', text: 'Mesas, prensa y envasadora. Convierte la hierba que traigas en hierba selecta.', price: 30000, upkeep: 120, room: 150, feedRoom: 60, feed: { name: 'Material de envasado', price: 4 }, recipe: { out: 'selecta', batch: 5, seconds: 240, from: 'hierba' }, after: 'cultivo' },
  laboratorio: { name: 'Laboratorio de Ámbar', text: 'Depósitos, vitrinas y mucha ventilación. Es lo que más da y lo que más llama la atención.', price: 70000, upkeep: 300, room: 120, feedRoom: 64, feed: { name: 'Reactivo ámbar', price: 11 }, recipe: { out: 'ambar', batch: 8, seconds: 360 }, after: 'procesado' },
  centro: { name: 'Centro de distribución', text: 'No produce nada: aquí se junta lo de todos los demás. Seiscientas unidades y sitio para maniobrar.', price: 140000, upkeep: 500, room: 600, feedRoom: 0, feed: null, recipe: null, after: 'laboratorio' },
};

/** Un local del mapa. `rate` sube o baja el precio según dónde esté. */
export interface Site {
  id: string;
  kind: PremisesKind;
  name: string;
  rate: number;
}

export const priceOf = ({ kind, rate }: Pick<Site, 'kind' | 'rate'>): number => Math.round((PREMISES[kind].price * rate) / 100) * 100;

/** El rótulo de un local escrito como se dice: «Viveros El Calerizo», no todo en mayúsculas. */
export const placeName = ({ name }: Pick<Site, 'name'>): string =>
  name.toLowerCase().replace(/(^|\s)(\p{L})(\p{L}*)/gu, (word, gap: string, first: string, rest: string) => (gap && ['al', 'de', 'del', 'por', 'y'].includes(first + rest) ? word : gap + first.toUpperCase() + rest));
