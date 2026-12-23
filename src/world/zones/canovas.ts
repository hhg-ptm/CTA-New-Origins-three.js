import { SHOP_PLAN, isShop } from '../shops';
import { localToWorld, type BuildingDef } from '../building';
import { flatTint } from '../flats';
import type { TerrainGrid } from '../terrain';
import type { BlockDef, BusNetwork, FlatsDef, GatheringDef, MonumentDef, MonumentKind, NpcSpawn, SurfaceDef, Trade, TreeDef, ZebraDef, ZoneDef } from '../zone';
import type { Vec2 } from '../../core/geom';
import type { RoadNet } from '../../core/roads';
import source from './canovas.json';

/**
 * Avenida de España y paseo de Cánovas (Cáceres), del Edificio Múltiples y la
 * avenida Clara Campoamor a la Cruz de los Caídos, a escala real.
 *
 * Los datos los genera `tools/build_canovas.mjs` a partir de OpenStreetMap
 * (© colaboradores, ODbL), Catastro (alturas y huellas) e IGN (relieve). Aquí solo
 * se colocan las cosas del juego. x va hacia el este y z hacia el sur.
 */
interface Source {
  terrain: { x0: number; z0: number; cell: number; nx: number; nz: number; heights: number[] };
  bounds: ZoneDef['bounds'];
  surfaces: SurfaceDef[];
  blocks: { id: number; floors: number; poly: Vec2[]; seen: number[]; y0: number; base: number; y1: number; notch?: FlatsDef['notch']; civic?: boolean }[];
  shops: { id: number; kind: string; name: string; x0: number; z0: number; w: number; d: number; angle: number; y: number }[];
  roads: RoadNet;
  parking: ZoneDef['parking'];
  zebras: ZebraDef[];
  signals: Vec2[];
  buses: BusNetwork;
  marks: [number, number, number][];
  trees: TreeDef[];
  benches: ZoneDef['benches'];
  lamps: Vec2[];
  landmarks: Record<MonumentKind, Vec2 & { r?: number }>;
}
const data = source as unknown as Source;

const terrain: TerrainGrid = { ...data.terrain, heights: Float32Array.from(data.terrain.heights, (cm) => cm / 100) };

const blocks: BlockDef[] = data.blocks.map(({ id, poly, y0, y1, floors, base, seen, notch, civic }) => ({
  id, poly, y0, y1, tint: civic ? 0xe4d6b8 : flatTint(id), flats: { floors, base, seen, ...(notch ? { notch } : {}), ...(civic ? { civic } : {}) },
}));

const buildings: BuildingDef[] = data.shops.map((s) => ({
  ...s, kind: s.kind as BuildingDef['kind'], floors: 1, doorSide: 'zmax', tint: 0xe6d8bd, under: true,
}));

const TRADES: Partial<Record<string, Trade>> = { clothes: 'tailor', barber: 'barber' };
const clerks: NpcSpawn[] = buildings.map((b) => {
  const at = SHOP_PLAN[isShop(b.kind) ? b.kind : 'store'].clerk;
  const trade = TRADES[b.kind ?? ''];
  return { id: b.id, role: 'clerk', speed: 0, floor: 0, ...(trade ? { trade } : {}), waypoints: [localToWorld(b, b.x0 + at.x, b.z0 + at.z)] };
});

/** Rumbo de la avenida, bajando hacia la Cruz. */
const DOWN = Math.atan2(-0.469, 0.883);
const at = data.landmarks;
const monuments: MonumentDef[] = [
  { kind: 'cruz', ...at.cruz, r: 5, angle: DOWN }, { kind: 'estatua', ...at.estatua, r: 2.9, angle: DOWN }, { kind: 'busto', ...at.busto, r: 0.9, angle: DOWN + Math.PI },
  { kind: 'jinete', ...at.jinete, r: 2.4, angle: DOWN }, { kind: 'luminosa', ...at.luminosa, r: at.luminosa.r! }, { kind: 'cisnes', ...at.cisnes, r: at.cisnes.r! },
  { kind: 'tritones', ...at.tritones, r: at.tritones.r! }, { kind: 'templete', ...at.templete, r: at.templete.r!, angle: DOWN }, { kind: 'floristeria', ...at.floristeria, r: 2.6, angle: DOWN },
];

/** Punto del paseo: `along` metros hacia la Cruz desde el templete y `side` hacia el oeste. */
const walk = (along: number, side: number): Vec2 => ({ x: at.templete.x - 0.469 * along - 0.883 * side, z: at.templete.z + 0.883 * along - 0.469 * side });
const near = (p: Vec2, angle: number): Vec2 & { angle: number } => ({ ...p, angle });
const gatherings: GatheringDef[] = [
  { kind: 'terraza', ...near(walk(9.5, 3), 0.3) }, { kind: 'terraza', ...near(walk(10, -2.5), 0.9) }, { kind: 'terraza', ...near(walk(-9.5, 3), 0.1) },
  { kind: 'partida', ...near(walk(-9.5, -3), 0.5) },
  { kind: 'musico', ...near(walk(13.5, 0.4), DOWN + Math.PI) },
  { kind: 'visita', ...near(walk(-14, 0), DOWN) },
];

const spawn = walk(12, 6);

export const CANOVAS: ZoneDef = {
  id: 'canovas',
  urban: true,
  bounds: data.bounds,
  spawn,
  car: { ...data.parking.reduce((a, b) => (Math.hypot(b.x - spawn.x, b.z - spawn.z) < Math.hypot(a.x - spawn.x, a.z - spawn.z) ? b : a)) },
  roads: data.roads,
  traffic: 9,
  parking: data.parking,
  owners: 8,
  terrain,
  steps: [],
  surfaces: data.surfaces,
  buildings,
  blocks,
  arcades: [],
  walls: [],
  lamps: data.lamps,
  benches: data.benches,
  trees: data.trees,
  npcs: [
    { id: 3, role: 'police', speed: 1.7, waypoints: [walk(-30, 0.5), walk(-16, 0.5)] },
    { id: 5, role: 'police', speed: 1.7, waypoints: [walk(100, 0.5), walk(112, 0.5)] },
    ...clerks,
  ],
  population: 34,
  views: monuments.filter((m) => m.kind !== 'jinete' && m.kind !== 'luminosa').map((m) => {
    // Se miran desde el paseo, a un par de pasos.
    const from = { x: m.x + 0.469 * (m.r + 1.6), z: m.z - 0.883 * (m.r + 1.6) };
    return { ...from, angle: Math.atan2(m.x - from.x, m.z - from.z) };
  }),
  gatherings,
  policeEntries: data.roads.nodes.filter((p) => p.x > data.bounds.x0 + 3 && p.x < data.bounds.x1 - 3 && p.z > data.bounds.z0 + 3 && p.z < data.bounds.z1 - 3),
  works: [near(walk(-30, 4.2), DOWN)],
  signals: data.signals,
  buses: data.buses,
  zebras: data.zebras,
  marks: data.marks,
  monuments,
  pickups: [],
  garages: [],
  dealers: [],
};
