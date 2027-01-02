import { placeName, PREMISES, priceOf as premisesPrice } from '../empire/catalog';
import type { Empire } from '../empire/empire';
import { priceOf, typeOf } from './catalog';
import type { Estate } from './estate';
import type { Flats } from '../flats/flats';
import { LISTINGS, TIERS } from '../flats/listings';

/** Una propiedad vista desde fuera, sea de la clase que sea. */
export interface Holding {
  /** Único entre todas las clases. */
  id: string;
  class: 'lockup' | 'home' | 'premises' | 'flat';
  kind: string;
  /** Cómo se llama esa clase de propiedad: «Cochera», «Cultivo». */
  type: string;
  name: string;
  price: number;
  /** Nadie, si está en venta. */
  owner: 'player' | null;
  state: 'sale' | 'owned';
}

/**
 * Registro común de propiedades. Es solo una vista: cada clase sigue mandando en lo suyo (`Estate` en garajes y casas,
 * `Empire` en negocios, `Flats` en pisos), así que aquí no hay nada que guardar ni que pueda descuadrarse.
 */
export function holdings(estate: Estate, empire: Pick<Empire, 'sites' | 'of'>, flats?: Pick<Flats, 'has'>): Holding[] {
  const deal = (mine: boolean): Pick<Holding, 'owner' | 'state'> => (mine ? { owner: 'player', state: 'owned' } : { owner: null, state: 'sale' });
  return [
    ...estate.sites.map((s): Holding => ({ id: s.id, class: s.class, kind: s.kind, type: typeOf(s).name, name: s.name, price: priceOf(s), ...deal(estate.owns(s.id)) })),
    ...empire.sites.map((s): Holding => ({ id: s.id, class: 'premises', kind: s.kind, type: PREMISES[s.kind].name, name: placeName(s), price: premisesPrice(s), ...deal(empire.of(s.id) !== undefined) })),
    ...(flats ? LISTINGS : []).map((l): Holding => ({ id: l.id, class: 'flat', kind: l.tier, type: `Piso · ${TIERS[l.tier].toLowerCase()}`, name: l.name, price: l.price, ...deal(flats!.has(l.id)) })),
  ];
}
