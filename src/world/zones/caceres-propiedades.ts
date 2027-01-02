import type { EstateSite, HomeKind, HomeSite, LockupKind, LockupSite } from '../../estate/catalog';
import { LUXURY } from '../../estate/luxury';
import type { Vec2 } from '../../core/geom';
import type { BuildingDef } from '../building';
import { LOCKUP_SIZES } from '../lockups';
import { takeOut, type Host } from '../premises/carve';
import type { HallDef } from '../zone';
import { LUXURY_HOUSES } from './caceres-lujo';

/**
 * Garajes que se pueden comprar. Como los locales de `caceres-locales.ts`: se recortan al cargar de un edificio sin
 * viviendas según el Catastro (`parcel`, consultada el 2-1-2027). `near` es el centro de la fachada.
 */
interface Lockup {
  hall: number;
  id: string;
  kind: LockupKind;
  name: string;
  board: string;
  rate: number;
  parcel: string;
  near: Vec2;
  look: HallDef['look'];
}
const LOCKUPS: readonly Lockup[] = [
  {
    hall: 40, id: 'cochera-marquino', kind: 'cochera', name: 'Cochera de San Marquino', board: 'COCHERAS SAN MARQUINO', rate: 1, parcel: '6728405QD2762H', near: { x: 1005.34, z: -376.81 },
    look: { clad: 'plaster', wall: 0xe6dcc8, trim: 0x4a6a4e, frame: 0x34443a, roof: 0x9a6248, gate: 0x4a6a4e, board: 0x34443a, ink: '#f2e8cf', font: 'hand' },
  },
  {
    hall: 41, id: 'garaje-estacion', kind: 'garaje', name: 'Garaje La Estación', board: 'GARAJE LA ESTACIÓN', rate: 1, parcel: '5313806QD2751C', near: { x: -358.51, z: 1160.37 },
    look: { clad: 'metal', wall: 0xcfd2cd, trim: 0x2c4f74, frame: 0x2a3036, roof: 0x7d8488, gate: 0x2c4f74, board: 0x1d3550, ink: '#ffffff', font: 'narrow' },
  },
  {
    hall: 42, id: 'nave-tunez', kind: 'nave', name: 'Nave de la calle Túnez', board: 'NAVE TÚNEZ', rate: 1, parcel: '5313806QD2751C', near: { x: -339.08, z: 1115.45 },
    look: { clad: 'metal', wall: 0xb4babb, trim: 0x8a2f2a, frame: 0x2b2e31, roof: 0x6b7276, gate: 0xd6d9d6, board: 0x2b2e31, ink: '#f0c46a', font: 'heavy' },
  },
];

/** Casas que se pueden comprar: salen de las que ya hay en el mapa, por su número. Cada una lleva su propio acabado. */
interface Home {
  house: number;
  id: string;
  kind: HomeKind;
  name: string;
  rate: number;
  finish: NonNullable<BuildingDef['finish']>;
}
const HOMES: readonly Home[] = [
  { house: 402, id: 'estudio-gomez-becerra', kind: 'estudio', name: 'Estudio en Gómez Becerra', rate: 1.1, finish: { wood: 0x7c593c, sofa: 0x3f6b72, bed: 0x456078, rug: 0x8a6a4a, accent: 0xb8694f, kitchen: 0 } },
  { house: 438, id: 'estudio-caupolican', kind: 'estudio', name: 'Estudio en Caupolicán', rate: 0.9, finish: { wood: 0x593d28, sofa: 0x8a4a3a, bed: 0x6b6047, rug: 0x56636b, accent: 0x7a8f5a, kitchen: 1 } },
  { house: 304, id: 'piso-camino-llano', kind: 'piso', name: 'Bajo en Camino Llano', rate: 1.1, finish: { wood: 0x6e4b30, sofa: 0x4f6152, bed: 0x734b4b, rug: 0x7c6352, accent: 0x5f8f96, kitchen: 2 } },
  { house: 340, id: 'piso-ruta-plata', kind: 'piso', name: 'Bajo en la Ruta de la Plata', rate: 0.9, finish: { wood: 0x7c593c, sofa: 0x5d5368, bed: 0x456078, rug: 0x6d5259, accent: 0x5a6f9a, kitchen: 3 } },
  { house: 308, id: 'casa-mira-al-rio', kind: 'casa', name: 'Casa en Mira al Río', rate: 1.1, finish: { wood: 0x593d28, sofa: 0x6b4e43, bed: 0x4d6b57, rug: 0x7a3f34, accent: 0xb8694f, kitchen: 1 } },
  { house: 330, id: 'casa-higuerilla', kind: 'casa', name: 'Casa en La Higuerilla', rate: 1, finish: { wood: 0x7c593c, sofa: 0x4c5d6b, bed: 0x456078, rug: 0x6a6354, accent: 0x5f8f96, kitchen: 0 } },
];

export const ESTATE: readonly EstateSite[] = [
  ...LOCKUPS.map(({ id, kind, name, rate }): LockupSite => ({ id, class: 'lockup', kind, name, rate })),
  ...HOMES.map(({ id, kind, name, rate }): HomeSite => ({ id, class: 'home', kind, name, rate })),
];
/** Número de casa de cada vivienda en venta. */
export const HOUSES: ReadonlyMap<string, number> = new Map(HOMES.map((h) => [h.id, h.house]));

/** Todo lo que se vende, también las casas de lujo, que van en su lista: no son viviendas ni garajes de la ciudad. */
export const PROPERTIES: readonly EstateSite[] = [...ESTATE, ...LUXURY.map((home): HomeSite => ({ ...home, class: 'home', rate: 1 }))];
export const ADDRESSES: ReadonlyMap<string, number> = new Map([...HOUSES, ...LUXURY_HOUSES]);

/** Cómo va por dentro una casa en venta; las demás salen al azar. */
export function homeLook(house: number): Pick<BuildingDef, 'finish' | 'studio'> {
  const home = HOMES.find((h) => h.house === house);
  return home ? { finish: home.finish, ...(home.kind === 'estudio' ? { studio: true } : {}) } : {};
}

/** Recorta los garajes de los edificios de `plots` y devuelve sus naves. `level` da la cota de la calle. */
export function carveLockups(plots: Host[], level: (x: number, z: number) => number): HallDef[] {
  return LOCKUPS.map(({ hall, near, kind, id, board, look }) => {
    const { w, d, h, gate } = LOCKUP_SIZES[kind];
    const cut = takeOut(plots, near, w, d, board);
    const y = level(cut.x + Math.sin(cut.angle) * 0.8, cut.z + Math.cos(cut.angle) * 0.8);
    return { id: hall, kind: 'lockup', lockup: { id, kind }, name: board, x: cut.x, z: cut.z, angle: cut.angle, y, w, d, h, gate, look };
  });
}
