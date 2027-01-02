import type { Vec2 } from '../../core/geom';
import type { BuildingDef } from '../building';
import { MODERN } from '../estates/modern';
import { gateAt, ground, levelled, outline, ringWall, toMap, within, type Estate } from '../estates/plot';
import type { VillaPlan } from '../estates/plan';
import type { YardDef, YardKind } from '../estates/yard';
import type { GateDef } from '../gates';
import { LOCKUP_SIZES } from '../lockups';
import type { TerrainGrid, TerrainPatch } from '../terrain';
import type { HallDef, HedgeDef, LampDef, PoolDef, ShrubDef, ShrubKind, SurfaceDef, TreeDef, TreeKind, WallDef } from '../zone';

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
];

const ESTATES = COMPOUNDS.map((c) => c.estate);
/** Dentro de una finca no queda nada de lo que hubiera en el solar. */
export const inEstate = (x: number, z: number, margin = 0): boolean => within(ESTATES, x, z, margin);

/** El terreno de cada finca sobre el de la ciudad. */
export const estatePatches = (grid: TerrainGrid): TerrainPatch[] => ESTATES.map((e) => levelled(grid, e));

const spot = (e: Estate, x: number, z: number): Vec2 => toMap(e, x, z);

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
export const LUXURY_HOUSES: readonly (readonly [string, number])[] = COMPOUNDS.map((c) => [c.estate.site, c.house]);
