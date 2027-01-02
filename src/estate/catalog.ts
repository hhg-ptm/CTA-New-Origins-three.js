/**
 * Qué propiedades hay en venta aparte de los negocios, que tienen su catálogo en `src/empire`. Aquí no se sabe nada del
 * mapa: los sitios concretos los pone `src/world/zones/caceres-propiedades.ts`.
 */
export type LockupKind = 'cochera' | 'garaje' | 'nave' | 'anejo';
export type HomeKind = 'estudio' | 'piso' | 'casa' | 'villa' | 'atico' | 'patio' | 'mirador' | 'pinar' | 'cielo';

interface Type {
  name: string;
  text: string;
  price: number;
}
/** Dónde se guardan coches. En el código se llaman `lockup`: un `garage` es un taller. */
export interface LockupType extends Type {
  /** Coches que caben. */
  bays: number;
}

export const LOCKUPS: Readonly<Record<LockupKind, LockupType>> = {
  cochera: { name: 'Cochera', text: 'Dos plazas justas y una persiana. Lo que se deja dentro no lo toca nadie.', price: 3000, bays: 2 },
  garaje: { name: 'Garaje', text: 'Cuatro plazas al fondo y sitio de sobra para maniobrar.', price: 9000, bays: 4 },
  nave: { name: 'Nave para coches', text: 'Ocho plazas, cuatro a cada lado de un pasillo ancho. Para quien ya no sabe dónde meterlos.', price: 28000, bays: 8 },
  // El de una casa de lujo: va con ella y no se vende aparte.
  anejo: { name: 'Garaje de la casa', text: 'Tres plazas, dentro de la finca.', price: 0, bays: 3 },
};

export const HOMES: Readonly<Record<HomeKind, Type>> = {
  estudio: { name: 'Estudio', text: 'Una habitación encima del portal, con la cama, el sofá y la cocina a tres pasos unos de otros.', price: 12000 },
  piso: { name: 'Piso bajo', text: 'Salón, cocina, dormitorio y baño, a pie de calle y sin escaleras.', price: 28000 },
  casa: { name: 'Casa de dos plantas', text: 'Abajo se vive y arriba se duerme. Puerta propia y ningún vecino encima.', price: 65000 },
  villa: { name: 'Casa con piscina', text: 'Finca cerrada con jardín, piscina y garaje para tres coches. Las cancelas solo te abren a ti.', price: 160000 },
  atico: { name: 'Ático con terraza', text: 'Se sube en ascensor desde el portal. Salón abierto, dormitorio con vestidor y una terraza con toda la ciudad delante.', price: 240000 },
  patio: { name: 'Casa de patio', text: 'Una planta encalada con porche de teja, patio con alberca larga para nadar y garaje para tres coches.', price: 210000 },
  mirador: { name: 'Villa con vistas', text: 'Se duerme abajo y se vive arriba, con la ciudad en la cristalera. Jardín con piscina y garaje para tres coches.', price: 290000 },
  cielo: { name: 'Ático grande', text: 'Ascensor desde el portal, salón de trece metros y una terraza de veinte sobre la avenida.', price: 340000 },
  pinar: { name: 'Villa entre pinos', text: 'Piedra y madera en lo alto de la Montaña: biblioteca, bodega, chimenea, piscina y garaje para tres coches.', price: 420000 },
};

/** Una propiedad del mapa. `id` no se repite nunca y es lo que se guarda en la partida; `rate` sube o baja el precio. */
export type EstateSite = { id: string; name: string; rate: number } & ({ class: 'lockup'; kind: LockupKind } | { class: 'home'; kind: HomeKind; annex?: LockupKind });
export type LockupSite = Extract<EstateSite, { class: 'lockup' }>;
export type HomeSite = Extract<EstateSite, { class: 'home' }>;

/** Plazas de coche que trae una propiedad: las de un garaje, o las del que va con la casa. */
export const baysIn = (site: EstateSite): number => (site.class === 'lockup' ? LOCKUPS[site.kind].bays : site.annex ? LOCKUPS[site.annex].bays : 0);
export const typeOf = (site: EstateSite): Type => (site.class === 'lockup' ? LOCKUPS[site.kind] : HOMES[site.kind]);
export const priceOf = (site: EstateSite): number => Math.round((typeOf(site).price * site.rate) / 100) * 100;
