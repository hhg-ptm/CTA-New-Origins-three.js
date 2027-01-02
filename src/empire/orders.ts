import type { GoodId } from './catalog';

/** Segundos que espera respuesta quien pide, y que espera en el sitio una vez acordado. */
export const ANSWER_S = 180;
export const MEET_S = 360;
/** Lo que gana quien pide que sea más tarde. */
export const LATER_S = 240;
/** Lo que tarda en llegar a un local quien va a recoger, y lo que espera allí. */
export const PICKUP_AFTER_S = 90;
export const PICKUP_WAIT_S = 240;
/** Lo que tarda en atenderlo un encargado. */
export const SERVE_S = 20;
/** Peticiones abiertas a la vez, entre las que esperan respuesta y las acordadas. */
export const OPEN_MOST = 4;
/** Lo que pasa como poco entre un mensaje y el siguiente. */
export const ASK_GAP_S = 75;

/**
 * Un trato con alguien. `street`, en la calle; `pickup`, viene al local; `supply`, es el mayorista quien vende.
 * `asked`, espera respuesta; `set`, acordado.
 */
export interface Order {
  id: number;
  who: number;
  kind: 'street' | 'pickup' | 'supply';
  state: 'asked' | 'set';
  good: GoodId;
  qty: number;
  /** Euros por unidad. */
  price: number;
  /** Sitio de la calle, o local al que va. */
  place: string;
  /** Segundos hasta que esté allí, y los que quedan para que se acabe. */
  due: number;
  left: number;
  /** De lo pedido, lo que ya está apartado en el local. */
  held: number;
  /** Ya se le ha dado la oportunidad de retrasarlo. */
  late: boolean;
}

export const totalOf = (o: Pick<Order, 'qty' | 'price'>): number => o.qty * o.price;
/** ¿Está ya en el sitio? */
export const waiting = (o: Order): boolean => o.state === 'set' && o.due <= 0;
