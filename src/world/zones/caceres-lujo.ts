import { FLOOR_M } from '../../config';
import { rectPolygon, type Vec2 } from '../../core/geom';
import type { BuildingDef } from '../building';
import { COURTYARD } from '../estates/courtyard';
import { MODERN } from '../estates/modern';
import { OVERLOOK } from '../estates/overlook';
import { penthouse } from '../estates/penthouse';
import { PINES } from '../estates/pines';
import { skyhome } from '../estates/skyhome';
import { gateAt, ground, levelled, outline, ringWall, toMap, within, type Estate } from '../estates/plot';
import type { VillaPlan } from '../estates/plan';
import type { YardDef, YardKind } from '../estates/yard';
import type { GateDef } from '../gates';
import { LOCKUP_SIZES } from '../lockups';
import type { TerrainGrid, TerrainPatch } from '../terrain';
import type { BlockDef, HallDef, HedgeDef, LampDef, PoolDef, ShrubDef, ShrubKind, SurfaceDef, TreeDef, TreeKind, WallDef } from '../zone';

/**
 * Casas de lujo de Cáceres. Son inventadas y están en solares vacíos del mapa: ninguna copia la vivienda de nadie. Cada
 * finca trae su terreno allanado, su tapia con cancelas, la casa, el garaje, la piscina y el jardín.
 */
interface Compound {
  estate: Estate;
  house: number;
  plan: VillaPlan;
  /** Centro de la casa en la finca; la fachada da a la calle. */
  at: Vec2;
  tint: number;
  /** Centro de la fachada del garaje. */
  garage: Vec2 & { hall: number; look: HallDef['look'] };
  gates: readonly (Omit<GateDef, 'x' | 'z' | 'angle' | 'y' | 'site'> & { at: number })[];
  pool: readonly [x0: number, z0: number, x1: number, z1: number];
  floors: readonly (readonly [SurfaceDef['kind'], number, number, number, number])[];
  trees: readonly (readonly [TreeKind, number, number, number])[];
  shrubs: readonly (readonly [ShrubKind, number, number, number])[];
  hedges: readonly (readonly [number, number, number, number, number])[];
  lamps: readonly (readonly [number, number])[];
  yard: readonly (readonly [YardKind, number, number, number])[];
}

const QUARTER = Math.PI / 2;

const COMPOUNDS: readonly Compound[] = [
  {
    // Solar sin edificar junto a la calle Valeriano Gutiérrez Macías.
    estate: { site: 'villa-mejostilla', x: 424.5, z: -2459, angle: QUARTER, w: 34, d: 34, y: -78.5 },
    house: 501, plan: MODERN, at: { x: 4.5, z: 6.5 }, tint: 0xf0ede6,
    garage: { x: -9.9, z: 12, hall: 51, look: { clad: 'plaster', wall: 0xf0ede6, trim: 0x8b8579, frame: 0x24282b, roof: 0xb9b5ab, gate: 0x3a4044, board: 0x24282b, ink: '#f4f1e6', font: 'narrow' } },
    gates: [
      { id: 501, kind: 'car', w: 5, h: 1.95, side: -1, tint: 0x3a4044, at: -9.9 },
      { id: 502, kind: 'foot', w: 1.3, h: 2.05, side: 1, tint: 0x3a4044, plate: 'VILLA NORTE', at: 2.7 },
    ],
    pool: [-1, -11, 9, -6],
    floors: [
      ['slabs', -14.8, 3, -5, 17.4], ['slabs', 1.7, 11, 3.7, 17.4], ['slabs', -5, 12.6, 1.7, 14.1],
      ['slabs', -3.1, -1.4, 12.1, 2.1], ['slabs', -2.6, -12.6, 10.6, -4.4], ['slabs', 3, -4.5, 5, -1.3], ['slabs', -5, 1.9, -2.5, 3.1],
    ],
    trees: [
      ['olive', -11, -3, 1.5], ['cypress', -16, -15.6, 1], ['cypress', -13.4, -15.8, 1.1], ['cypress', -10.8, -15.7, 0.95], ['cypress', -8.2, -15.8, 1.05],
      ['palm', 13.9, -13.2, 1.05], ['palm', 13.6, -5.5, 0.9], ['plum', -7.4, -9.4, 1], ['olive', 14.3, 14.2, 1.1], ['orange', -3.4, 15.4, 0.9], ['orange', 7, 14.8, 0.9],
    ],
    shrubs: [
      ['lavender', -3.9, 0.5, 1], ['lavender', -3.9, -0.5, 1], ['lavender', 12.9, 1, 1], ['lavender', 12.9, 0, 1], ['lavender', 12.9, -1, 1],
      ['ball', 0.9, 12, 0.9], ['ball', 4.5, 12, 0.9], ['roses', 5.6, 12.2, 1], ['roses', 9.2, 12.2, 1], ['bush', -15.6, 0.5, 1.1], ['bush', -15.5, -6.2, 1.2], ['oleander', 15.5, 6, 1.1], ['oleander', 15.6, 9, 1.1],
      ['flowers', -9.2, -4.6, 1], ['flowers', -12.6, -4.4, 1],
    ],
    hedges: [[1.5, -5.6, -16.2, 15.9, -16.2], [1.5, 16.1, -15.6, 16.1, 4.4], [1.2, -16.1, -13.8, -16.1, 2.2], [0.5, 5, 16, 15.6, 16]],
    lamps: [[-3.9, 11.4], [11.6, -3.4]],
    yard: [
      ['lounger', 0.6, -4.3, Math.PI], ['lounger', 1.8, -4.3, Math.PI], ['parasol', 2.7, -4.5, 0], ['lounger', 6.6, -4.3, Math.PI], ['lounger', 7.8, -4.3, Math.PI],
      ['table', 9.2, 0.3, 0], ['sofa', -0.9, 0.75, 0], ['grill', 12.9, 3.2, -QUARTER], ['planter', -2.4, -0.9, 0], ['planter', 11.7, 1.4, 0],
      ['shower', -2.1, -8.5, QUARTER], ['firepit', -6.6, -4.2, 0], ['light', 1.5, 13, 0], ['light', 3.9, 15.4, 0], ['light', -4.6, 14.4, 0], ['light', 2.8, -3.2, 0], ['light', 5.2, -3.2, 0], ['light', -2.9, -12.9, 0], ['light', 10.9, -12.9, 0], ['light', -9.2, 1.6, 0],
    ],
  },
  {
    // Solar llano junto a la calle José de Espronceda. El patio, con la alberca, queda a resguardo de la calle.
    estate: { site: 'patio-mejostilla', x: 925, z: -2515, angle: (QUARTER * 5) / 3, w: 38, d: 32, y: -96.4 },
    house: 503, plan: COURTYARD, at: { x: 3.2, z: 5.5 }, tint: 0xf4f0e6,
    garage: { x: -13, z: 11, hall: 52, look: { clad: 'plaster', wall: 0xf4f0e6, trim: 0xb9895e, frame: 0x5a3b26, roof: 0xb5603c, gate: 0x6e4526, board: 0x5a3b26, ink: '#f4f1e6', font: 'narrow' } },
    gates: [
      { id: 503, kind: 'car', w: 5, h: 1.95, side: -1, tint: 0x6e4526, at: -13 },
      { id: 504, kind: 'foot', w: 1.3, h: 2.05, side: 1, tint: 0x6e4526, plate: 'CASA DEL PATIO', at: 1.8 },
    ],
    pool: [-3, -12.2, 9, -8.2],
    floors: [
      ['paving', -17.9, 1.8, -8.1, 16.4], ['paving', 0.8, 10, 2.8, 16.4], ['paving', -8.1, 11.6, 0.8, 13.1],
      ['paving', -6.6, -2.8, 13, 1.1], ['paving', -4.8, -13.9, 10.8, -6.4], ['paving', 2, -6.5, 4, -2.7], ['paving', -8.1, 0, -6.4, 2.4],
    ],
    trees: [
      ['orange', -3.5, -4.6, 1], ['orange', 0.2, -4.6, 1], ['orange', 6.2, -4.6, 1], ['orange', 9.8, -4.6, 1], ['olive', -12.5, -4, 1.5], ['cypress', -17, -13.6, 1.05],
      ['cypress', 16.8, -13.6, 1.1], ['palm', 14.6, -9.5, 1], ['olive', 15.6, 8.5, 1.2], ['orange', -3, 14.6, 0.9], ['orange', 7.4, 14.2, 0.9],
    ],
    shrubs: [
      ['lavender', 13.6, 2, 1], ['lavender', 13.6, 3.2, 1], ['lavender', 13.6, 4.4, 1], ['oleander', -16.6, -7, 1.2], ['oleander', -16.8, -10, 1.2], ['roses', 4.6, 11, 1], ['roses', 9, 11, 1],
      ['flowers', -1.6, -4.7, 1], ['flowers', 8, -4.7, 1], ['bush', 16.8, -3, 1.1], ['flowers', -9.5, -3, 1], ['roses', -3.6, 11, 0.9],
    ],
    hedges: [[1.4, -14, -15.2, 15, -15.2], [1.4, 18.1, -12, 18.1, 7], [0.5, 4.4, 15.1, 17.6, 15.1]],
    lamps: [[-6.9, 14.4], [12.4, -3.6]],
    yard: [
      ['lounger', -2.4, -6.6, Math.PI], ['lounger', -1.2, -6.6, Math.PI], ['parasol', -0.3, -6.9, 0], ['lounger', 7, -6.6, Math.PI], ['lounger', 8.2, -6.6, Math.PI],
      ['table', 9.2, -0.7, 0], ['sofa', 3.4, 0.2, 0], ['sofa', -4.3, 0.2, 0], ['grill', 14.2, -1, -QUARTER], ['planter', -6, -2, 0], ['planter', 12.4, 0.4, 0],
      ['shower', -4.3, -10, QUARTER], ['firepit', -10.4, -6.5, 0], ['light', 0.5, 13.6, 0], ['light', 3.1, 15.3, 0], ['light', 1.7, -5.6, 0], ['light', 4.3, -3.6, 0], ['light', -5.1, -13.6, 0], ['light', 11.1, -13.6, 0],
    ],
  },
  {
    // Loma al pie de la carretera de la Montaña, vuelta hacia la ciudad.
    estate: { site: 'villa-loma', x: 1367, z: 72, angle: (QUARTER * 4) / 3, w: 36, d: 33, y: 19.2 },
    house: 504, plan: OVERLOOK, at: { x: 3.8, z: 6.2 }, tint: 0xe9e2d4,
    garage: { x: -12.3, z: 11.5, hall: 53, look: { clad: 'plaster', wall: 0xe9e2d4, trim: 0x9a5f3c, frame: 0x2b2724, roof: 0xb9b5ab, gate: 0x6b432b, board: 0x2b2724, ink: '#f4f1e6', font: 'narrow' } },
    gates: [
      { id: 505, kind: 'car', w: 5, h: 1.95, side: -1, tint: 0x2b2724, at: -12.3 },
      { id: 506, kind: 'foot', w: 1.3, h: 2.05, side: 1, tint: 0x2b2724, plate: 'VILLA MIRADOR', at: -1.2 },
    ],
    pool: [1, -12, 11, -7.5],
    floors: [
      // El camino sigue fuera de la finca hasta la carretera.
      ['slabs', -17.2, 2.3, -7.4, 16.9], ['slabs', -14.8, 16.9, -9.8, 32.5], ['slabs', -2.2, 10.9, -0.2, 18.6], ['slabs', -9.8, 17.2, -2.2, 18.6],
      ['slabs', -7.4, 12.4, -2.2, 13.9], ['slabs', -4.6, -2.4, 12.2, 1.6], ['slabs', -0.8, -13.7, 12.8, -5.6], ['slabs', 4, -5.7, 6, -2.3],
    ],
    trees: [
      ['holm', -12.6, -4.5, 1.3], ['olive', -6.6, -6.4, 1.3], ['olive', -14.6, -11.5, 1.1], ['cypress', 16.4, 13.6, 1.1], ['cypress', 16.4, 10.8, 1], ['cypress', 16.4, 8, 1.05], ['plum', 8.4, 14, 1], ['olive', 3.4, 14.2, 0.9],
    ],
    shrubs: [
      ['broom', -16.4, -6, 1.1], ['broom', -10, -13.6, 1.1], ['lavender', -3.4, -4, 1], ['lavender', -2.2, -4, 1], ['lavender', 8, -4, 1], ['lavender', 9.2, -4, 1], ['ball', -3.2, 11.6, 0.9], ['ball', 0.8, 11.8, 0.9],
      ['rock', -4, -12.6, 1], ['rock', 15.6, -9, 1.1], ['bush', 15.4, -1, 1.1], ['flowers', 2.2, 12, 1], ['flowers', 6, 12, 1],
    ],
    hedges: [[1.1, 17.1, -14, 17.1, 5], [0.5, 1.2, 15.6, 15.4, 15.6]],
    lamps: [[-5.4, 15.4], [13.6, -4]],
    yard: [
      ['lounger', 2.4, -5.9, Math.PI], ['lounger', 3.6, -5.9, Math.PI], ['lounger', 8.4, -5.9, Math.PI], ['lounger', 9.6, -5.9, Math.PI], ['parasol', 7.4, -6.1, 0],
      ['table', 9.6, 0, 0], ['sofa', 3.2, 0.7, 0], ['grill', 12.9, 2.4, -QUARTER], ['planter', -4, 0.4, 0], ['planter', 5.6, 0.9, 0], ['shower', -0.3, -9.4, QUARTER], ['firepit', 3.2, -1.5, 0],
      ['light', -2.5, 14.6, 0], ['light', 0.1, 16, 0], ['light', 3.7, -3.6, 0], ['light', 6.3, -4.6, 0], ['light', -1.1, -13.4, 0], ['light', 13.1, -13.4, 0], ['light', -7.1, 15.2, 0],
    ],
  },
  {
    // Ladera más arriba, entre encinas y olivos, a los que aquí se suman los pinos.
    estate: { site: 'villa-pinar', x: 2440, z: 215, angle: QUARTER, w: 36, d: 35, y: 10.6 },
    house: 505, plan: PINES, at: { x: -4, z: 6.6 }, tint: 0xa79b86,
    garage: { x: 12.3, z: 12.5, hall: 54, look: { clad: 'plaster', wall: 0xa79b86, trim: 0x54392a, frame: 0x1f1c1a, roof: 0x54392a, gate: 0x54392a, board: 0x1f1c1a, ink: '#f4f1e6', font: 'narrow' } },
    gates: [
      { id: 507, kind: 'car', w: 5, h: 1.95, side: 1, tint: 0x3b2a20, at: 12.3 },
      { id: 508, kind: 'foot', w: 1.3, h: 2.05, side: 1, tint: 0x3b2a20, plate: 'VILLA DEL PINAR', at: 2.3 },
    ],
    pool: [-10, -12.6, -2, -7.8],
    floors: [
      ['setts', 7.4, 3.3, 17.2, 17.9], ['slabs', 1.3, 11.3, 3.3, 17.9], ['slabs', 3.3, 12.9, 7.4, 14.4],
      ['slabs', -12.4, -1.8, -2, 1.9], ['slabs', -11.8, -14.3, -0.2, -6], ['slabs', -7, -6.1, -5, -1.7], ['slabs', -2, 0.2, 7.4, 1.9], ['slabs', 5.9, 1.9, 7.4, 4],
    ],
    trees: [
      ['pine', 6, -9, 1.2], ['pine', 11.5, -12.5, 1.35], ['pine', 14.6, -4.6, 1.15], ['pine', 9.5, -4, 1], ['pine', -15.4, -15, 1.2], ['pine', -15.6, 3, 1.25], ['pine', -15.2, 13.6, 1.1], ['pine', 3.4, -15, 1.1],
      ['holm', -8.4, 15, 1], ['plum', -3, 14.8, 0.9],
    ],
    shrubs: [
      ['rock', 4, -5, 1.2], ['rock', 8.4, -14.6, 1.1], ['rock', -14.4, -4.4, 1], ['broom', 13.4, -8.6, 1.1], ['broom', -15.4, -9, 1.1], ['lavender', -3.8, -4, 1], ['lavender', -8.4, -4, 1], ['lavender', -9.6, -4, 1],
      ['bush', -14.6, 8, 1.2], ['bush', 16, 0.6, 1.1], ['ball', 0.4, 12.2, 0.9], ['ball', 4.3, 12, 0.8], ['roses', -6, 12.4, 1], ['roses', -9, 12.4, 1],
    ],
    hedges: [[1.3, -13, -16.6, 1.6, -16.6], [0.6, -14, 16.6, 0.6, 16.6]],
    lamps: [[5.2, 16], [0.6, -4]],
    yard: [
      ['lounger', -9.2, -6.3, Math.PI], ['lounger', -8, -6.3, Math.PI], ['lounger', -3.8, -6.3, Math.PI], ['lounger', -2.6, -6.3, Math.PI], ['parasol', -4.7, -6.5, 0],
      ['table', -9.6, -0.1, 0], ['sofa', -3.4, 1, 0], ['grill', 4.8, 1.15, 0], ['planter', -11.9, 1.3, 0], ['planter', -1.6, -1.2, 0], ['shower', -11.3, -10.2, QUARTER], ['firepit', 1.8, -2.6, 0],
      ['light', 1, 14, 0], ['light', 3.6, 16.6, 0], ['light', -7.3, -3.4, 0], ['light', -4.7, -2.4, 0], ['light', -12.1, -14, 0], ['light', 0.1, -14, 0], ['light', 7.1, 15, 0],
    ],
  },
];

const ESTATES = COMPOUNDS.map((c) => c.estate);
/** Dentro de una finca no queda nada de lo que hubiera en el solar. */
export const inEstate = (x: number, z: number, margin = 0): boolean => within(ESTATES, x, z, margin);

/** El terreno de cada finca sobre el de la ciudad. */
export const estatePatches = (grid: TerrainGrid): TerrainPatch[] => ESTATES.map((e) => levelled(grid, e));

const spot = (e: Estate, x: number, z: number): Vec2 => toMap(e, x, z);

/**
 * Áticos: van en la azotea de un bloque y se sube en el ascensor de un portal que ya existe. `a` y `b` son las puntas
 * del lado de la azotea al que da la terraza, con el resto del bloque a la derecha de quien va de `a` a `b`.
 */
interface Loft {
  site: string;
  house: number;
  portal: number;
  block: number;
  street: number;
  /** Lo que marca el ascensor arriba. */
  storey: number;
  roof: number;
  a: Vec2;
  b: Vec2;
  plan: (level: number) => VillaPlan;
}
const LOFTS: readonly Loft[] = [
  // Santa Teresa de Jesús: trece plantas, con la terraza hacia el casco viejo.
  { site: 'atico-santa-teresa', house: 502, portal: 408, block: 1410, street: -11.58, storey: 13, roof: 31.39, a: { x: -95.73, z: -412.64 }, b: { x: -102.97, z: -398.82 }, plan: penthouse },
  // Avenida de España: doce plantas, al lado del portal. La terraza mira al este, por encima de la avenida.
  { site: 'atico-espana', house: 506, portal: 409, block: 1251, street: -2.62, storey: 12, roof: 35.71, a: { x: 86.53, z: -54.46 }, b: { x: 76.78, z: -35.85 }, plan: skyhome },
];
/** Lo que se aparta del borde de la azotea, y lo que sube el suelo sobre ella. */
const INSET_M = 0.35;
const CURB_M = 0.3;

const LOFT_BUILDINGS: readonly BuildingDef[] = LOFTS.map(({ house, street, roof, a, b, plan }) => {
  const floor = roof + CURB_M;
  const level = Math.floor((floor - street) / FLOOR_M);
  const villa = plan(level);
  const long = Math.hypot(b.x - a.x, b.z - a.z);
  const u = { x: (b.x - a.x) / long, z: (b.z - a.z) / long };
  // Hacia dentro del bloque.
  const inward = { x: u.z * -1, z: u.x };
  const deep = INSET_M + villa.d / 2;
  const c = { x: (a.x + b.x) / 2 + inward.x * deep, z: (a.z + b.z) / 2 + inward.z * deep };
  return {
    id: house, kind: 'house', x0: c.x - villa.w / 2, z0: c.z - villa.d / 2, w: villa.w, d: villa.d, floors: villa.floors, doorSide: 'zmax', tint: 0xf0ede6,
    angle: Math.atan2(inward.x, inward.z), y: floor - 0.04 - level * FLOOR_M, villa,
  };
});
/** Lo que ocupa cada ático en la azotea de su bloque. */
export const LOFT_ROOFS: ReadonlyMap<number, readonly Vec2[]> = new Map(LOFTS.map(({ block }, i) => {
  const d = LOFT_BUILDINGS[i]!;
  return [block, rectPolygon(d.x0 + d.w / 2, d.z0 + d.d / 2, d.w, d.d, d.angle ?? 0)];
}));
/** Portal y ático de cada uno. */
export const LUXURY_LIFTS: ReadonlyMap<number, { loft: number; storey: number }> = new Map(LOFTS.map((l) => [l.portal, { loft: l.house, storey: l.storey }]));
/** Los áticos ya en su bloque. */
export const loftsOn = (blocks: readonly BlockDef[]): BuildingDef[] => LOFT_BUILDINGS.map((d, i) => {
  const { poly, y1 } = blocks.find((b) => b.id === LOFTS[i]!.block)!;
  return { ...d, host: { poly, y1 } };
});

export const LUXURY_BUILDINGS: readonly BuildingDef[] = COMPOUNDS.map(({ estate, house, plan, at, tint }) => {
  const c = spot(estate, at.x, at.z);
  return { id: house, kind: 'house', x0: c.x - plan.w / 2, z0: c.z - plan.d / 2, w: plan.w, d: plan.d, floors: plan.floors, doorSide: 'zmax', tint, angle: estate.angle, y: estate.y + 0.1, villa: plan };
});

export const LUXURY_HALLS: readonly HallDef[] = COMPOUNDS.map(({ estate, garage }) => {
  const { w, d, h, gate } = LOCKUP_SIZES.anejo;
  return { id: garage.hall, kind: 'lockup', annex: { id: estate.site, kind: 'anejo' }, name: 'Garaje', ...spot(estate, garage.x, garage.z), angle: estate.angle, y: estate.y, w, d, h, gate, look: garage.look };
});

export const LUXURY_GATES: readonly GateDef[] = COMPOUNDS.flatMap(({ estate, gates }) => gates.map(({ at, ...gate }) => gateAt(estate, at, gate)));
export const LUXURY_WALLS: readonly WallDef[] = COMPOUNDS.flatMap(({ estate, gates }) => ringWall(estate, gates.map((g) => ({ x: g.at, w: g.w }))));
export const LUXURY_POOLS: readonly PoolDef[] = COMPOUNDS.map(({ estate, house, pool: [x0, z0, x1, z1] }) => ({ kind: 'piscina', deep: true, house, poly: ground(estate, 'slabs', x0, z0, x1, z1).poly }));
export const LUXURY_SURFACES: readonly SurfaceDef[] = COMPOUNDS.flatMap(({ estate, floors }) => [{ kind: 'soil' as const, poly: outline(estate) }, ...floors.map(([kind, ...at]) => ground(estate, kind, ...at))]);
export const LUXURY_TREES: readonly TreeDef[] = COMPOUNDS.flatMap(({ estate, trees }, n) => trees.map(([kind, x, z, size], i) => ({ id: 990000 + n * 100 + i, kind, ...spot(estate, x, z), size })));
export const LUXURY_SHRUBS: readonly ShrubDef[] = COMPOUNDS.flatMap(({ estate, shrubs }) => shrubs.map(([kind, x, z, size]) => ({ kind, ...spot(estate, x, z), size })));
export const LUXURY_HEDGES: readonly HedgeDef[] = COMPOUNDS.flatMap(({ estate, hedges }) => hedges.map(([h, ax, az, bx, bz]) => ({ h, line: [spot(estate, ax, az), spot(estate, bx, bz)] })));
export const LUXURY_LAMPS: readonly LampDef[] = COMPOUNDS.flatMap(({ estate, lamps }) => lamps.map(([x, z]) => ({ kind: 'globo' as const, ...spot(estate, x, z) })));
export const LUXURY_YARDS: readonly YardDef[] = COMPOUNDS.flatMap(({ estate, yard }) => yard.map(([kind, x, z, angle]) => ({ kind, ...spot(estate, x, z), angle: estate.angle + angle })));

export const LUXURY_PLOTS: readonly { poly: readonly Vec2[]; door: Vec2 }[] = COMPOUNDS.map(({ estate, gates }) => ({ poly: outline(estate), door: spot(estate, gates.find((g) => g.kind === 'foot')!.at, estate.d / 2 + 1.8) }));

/** Número de casa de cada una. */
export const LUXURY_HOUSES: readonly (readonly [string, number])[] = [...COMPOUNDS.map((c) => [c.estate.site, c.house] as const), ...LOFTS.map((l) => [l.site, l.portal] as const)];
/** Donde se vive cuando no es esa misma casa: el ático al que lleva el portal. */
export const LUXURY_UPSTAIRS: ReadonlyMap<string, number> = new Map(LOFTS.map((l) => [l.site, l.house]));
