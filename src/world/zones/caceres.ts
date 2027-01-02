import { FLOOR_M } from '../../config';
import { WARDS, withLanes } from './caceres-hospitales';
import type { FenceDef } from '../fences';
import type { FixtureDef } from '../fixtures';
import { planOf } from '../shops';
import { FACULTY } from '../faculties';
import { beforeDoor, facultyOf, TOTEMS } from './caceres-campus';
import { coatOf } from './caceres-madrila';
import { isOldJuan, JUAN_BLOCKS } from './caceres-sanjuan';
import { inStation, isOldStation, STATION_BLOCKS, STATION_FENCES } from './caceres-policia';
import { TIENDAS } from './caceres-tiendas';
import { premisesOf } from './caceres-campas';
import { carveLocals } from './caceres-locales';
import { carveLockups, homeLook } from './caceres-propiedades';
import { estatePatches, inEstate, LUXURY_BUILDINGS, LUXURY_GATES, LUXURY_HALLS, LUXURY_HEDGES, LUXURY_LAMPS, LUXURY_LIFTS, LUXURY_PLOTS, LUXURY_POOLS, LUXURY_SHRUBS, LUXURY_SURFACES, LUXURY_TREES, LUXURY_WALLS, LUXURY_YARDS, LOFT_ROOFS, loftsOn } from './caceres-lujo';
import { clubCorners } from './caceres-discotecas';
import { cornersOf } from './caceres-rincones';
import { localToWorld, type BuildingDef } from '../building';
import { FACADES, flatTint } from '../flats';
import { oldTint, pitched } from '../oldtown';
import { SHRUBS } from '../garden';
import { TREE_KINDS } from '../flora';
import { oldWall, onSummit, SUMMIT_GROUND, SUMMIT_ROCKS, SUMMIT_TREES, summitPatch, underWall, summitWalls } from './caceres-cumbre';
import { Terrain, type TerrainGrid } from '../terrain';
import { buried } from '../decks';
import { readRelief } from '../relief';
import { around } from '../../core/around';
import { inMall } from '../mall';
import { mallAxes, mallPoint } from '../mallPlan';
import { RUTA, RUTA_BUILDINGS, RUTA_DECK, RUTA_VISITORS } from './caceres-ruta';
import type { BlockDef, FacultyDef, BusNetwork, Crown, FlatsDef, GatheringDef, LampDef, LocalDef, MonumentDef, MonumentKind, NpcSpawn, OldStyle, SurfaceDef, Trade, TreeDef, ZebraDef, ZoneDef } from '../zone';
import { pointInPolygon, segmentPolygon, type Vec2 } from '../../core/geom';
import type { RoadNet } from '../../core/roads';
import source from './caceres.json';
import chart from './caceres-mapa.json';
import comarca from './caceres-comarca.json';
import { inReach } from '../reach';
import { CHURCH, OUTWARD, companyStairs, spot } from './caceres-compania';

/**
 * Cáceres a escala real, por partes. Hechas: la avenida de España y el paseo de
 * Cánovas, y el centro histórico de extramuros, de San Antón y San Juan a la Plaza
 * Mayor y la muralla de poniente; intramuros; y el norte, de Las Delicias y la plaza
 * de toros a Margallo y San Blas; y el oeste, de La Madrila y Virgen de Guadalupe al
 * parque del Príncipe y la Ronda Norte; y el sur, de Antonio Hurtado y el Rodeo a la
 * estación y la avenida de la Hispanidad; y el este, de San Marquino y Fuente Concejo
 * a la Huerta del Conde y el Espíritu Santo, con la Ribera del Marco de sur a norte;
 * y el sur profundo, de la estación de autobuses y Nuevo Cáceres a Maltravieso; y el
 * norte alto, de Aguas Vivas y el cementerio a Montesol; y el oeste de la Ronda, de
 * Cabezarrubia y La Sierrilla a Los Castellanos, El Vivero y El Junquillo; y tres brazos
 * que salen de la ciudad: Las Capellanías; Gredos, Mejostilla, Cáceres el Viejo y Vegas
 * del Mocho; y Aldea Moret con Casa Plata; y la Montaña, con su carretera, el santuario
 * y el mirador. Entre brazo y brazo, el campo: la sierra, la autovía, el Guadiloba y las dehesas.
 *
 * Los datos los genera `tools/build_ciudad.mjs` a partir de OpenStreetMap
 * (© colaboradores, ODbL), Catastro (alturas y huellas) e IGN (relieve). Aquí solo
 * se colocan las cosas del juego. x va hacia el este y z hacia el sur.
 */
interface Source {
  terrain: { x0: number; z0: number; cell: number; nx: number; nz: number; relief: string };
  bounds: ZoneDef['bounds'];
  reach: NonNullable<ZoneDef['reach']>;
  settled: NonNullable<ZoneDef['settled']>;
  surfaces: { kind: SurfaceDef['kind']; poly: number[] }[];
  islets: { poly: number[]; paved?: boolean; bars?: boolean }[];
  hatches: number[][];
  stripes: [number, number, number, number][];
  courts: NonNullable<ZoneDef['courts']>;
  pools: { kind: NonNullable<ZoneDef['pools']>[number]['kind']; poly: number[] }[];
  blocks: { id: number; floors: number; poly: number[]; clay?: 1 | 2 | 3; top?: number; seen: number[]; y0: number; base: number; y1: number; notch?: FlatsDef['notch']; civic?: boolean; plain?: FlatsDef['plain']; style?: OldStyle; trade?: boolean; fronts?: number[]; paint?: number; feet?: number[]; crown?: Crown; locals?: LocalDef[]; faculty?: FacultyDef }[];
  shops: { id: number; kind: string; name: string; x0: number; z0: number; w: number; d: number; angle: number; y: number }[];
  /** Pisos bajos en los que se puede entrar. */
  homes?: { id: number; portal?: boolean; x0: number; z0: number; w: number; d: number; angle: number; y: number }[];
  halls: (Vec2 & { angle: number; y: number })[];
  steps: ZoneDef['steps'];
  walls: ZoneDef['walls'];
  fences?: FenceDef[];
  fixtures?: FixtureDef[];
  roads: RoadNet;
  parking: ZoneDef['parking'];
  zebras: ZebraDef[];
  signals: Vec2[];
  buses: BusNetwork;
  marks: [number, number, number][];
  plates: [number, number, string, number, string, number][];
  trees: [kind: number, x: number, z: number, size: number][];
  benches: ZoneDef['benches'];
  /** Clase, según el orden de `SHRUBS`, x, z y tamaño. */
  shrubs: [number, number, number, number][];
  /** Alto y, a pares, los puntos de la línea. */
  hedges: number[][];
  lamps: LampDef[];
  landmarks: Record<MonumentKind | 'prensa', Vec2 & { r?: number }>;
  bullring: NonNullable<ZoneDef['bullring']>;
  streams: NonNullable<ZoneDef['streams']>;
  decks: NonNullable<ZoneDef['decks']>;
  tracks: NonNullable<ZoneDef['railway']>['tracks'];
  platforms: Vec2[][];
  train: NonNullable<NonNullable<ZoneDef['railway']>['train']>;
  canopies: NonNullable<ZoneDef['canopies']>;
}
const data = source as unknown as Source;

/**
 * Cada cota viene como diferencia con lo que harían pensar sus vecinas, en centímetros y en una letra (la «P» es
 * cero); las que no caben en una letra, entre `~` y `;`.
 */
const heightsOf = ({ nx, nz, relief }: Source['terrain']): Float32Array => {
  const cm = readRelief(relief, nx, nz);
  const heights = new Float32Array(cm.length);
  for (let k = 0; k < cm.length; k += 1) heights[k] = cm[k]! / 100;
  return heights;
};
const { relief: _relief, ...grid } = data.terrain;
const plain: TerrainGrid = { ...grid, heights: heightsOf(data.terrain) };
const terrain: TerrainGrid = { ...plain, patches: [summitPatch(plain), ...estatePatches(plain)] };
const relief = new Terrain(terrain);
const slabs = around(data.decks.flatMap((d) => d.slabs.map((s) => ({ ...s.a, r: 128 }))), 0);
const underDeck = (x: number, z: number): boolean => slabs({ x, z }, 0) && buried(data.decks, (u, v) => relief.baseHeightAt(u, v), x, z);

/** Recinto escrito a saltos de un vértice al siguiente, en centímetros. */
function walked(hops: readonly number[]): Vec2[] {
  const out: Vec2[] = [];
  let [x, z] = [0, 0];
  for (let i = 0; i < hops.length; i += 2) {
    x += hops[i]!;
    z += hops[i + 1]!;
    out.push({ x: x / 100, z: z / 100 });
  }
  return out;
}
/** El centro comercial se levanta aparte, con su interior: sobra la nave que trae el Catastro. */
const isMall = (poly: readonly Vec2[]): boolean => poly.length > 30 && inMall(RUTA, poly.reduce((s, p) => s + p.x, 0) / poly.length, poly.reduce((s, p) => s + p.z, 0) / poly.length);
type Lot = Omit<Source['blocks'][number], 'poly'> & { poly: Vec2[]; faculty?: FlatsDef['faculty'] };
const plots: Lot[] = [...data.blocks.map((b) => ({ ...b, poly: walked(b.poly) })).filter((b) => !isOldStation(b.poly) && !isOldJuan(b)), ...STATION_BLOCKS, ...JUAN_BLOCKS];

const locals = [...carveLocals(plots, (x, z) => relief.heightAt(x, z)), ...carveLockups(plots, (x, z) => relief.heightAt(x, z))];

/** Paseo de Cánovas, de la Cruz de los Caídos a la plaza de Múltiples. */
const inPark = (p: Vec2): boolean => p.x < 215 && p.x > -170 && p.z < 60 && p.z > -250;

/** Las casas de la Plaza Mayor están encaladas; alguna suelta tira a crema. */
const whitewashed = (id: number, p: Vec2): boolean => p.x > 478 && p.x < 612 && p.z > -632 && p.z < -470 && id % 8 !== 0;

// La fachada de San Francisco Javier es recta: los resaltos de las columnas los pone la portada. La nave queda por debajo de su frontón.
for (const b of plots) if (b.id === CHURCH) {
  const front = b.poly.findIndex((p) => Math.hypot(p.x - 640.65, p.z + 389.91) < 0.1);
  const back = b.poly.findIndex((p) => Math.hypot(p.x - 658.04, p.z + 380.57) < 0.1);
  if (front < 0 || back < front) throw new Error('La planta de San Francisco Javier ha cambiado.');
  const keep = <T>(list: readonly T[]): T[] => list.filter((_, i) => i <= front || i >= back);
  Object.assign(b, { poly: keep(b.poly), seen: keep(b.seen), ...(b.feet ? { feet: keep(b.feet) } : {}), crown: 'jesuit', y1: b.y1 - 6 });
}
/** La ermita de los Santos Mártires, en el Paseo Alto: el hastial da a la explanada de las letras. */
for (const b of plots) if (b.style === 'chapel' && b.poly.some((p) => Math.hypot(p.x - 51.16, p.z + 1398.38) < 0.5)) Object.assign(b, { crown: 'martyrs', y1: b.y1 - 1.8 });
const compania = companyStairs(relief, data.steps);

const blocks: BlockDef[] = plots.filter(({ poly }) => !isMall(poly)).map(({ id, poly, y0, y1, floors, base, seen, notch, civic, plain, style, trade, fronts = [], paint, feet, crown, locals, clay, top, faculty = facultyOf(poly) }) => ({
  id, poly, y0, y1, tint: coatOf(poly)?.wall ?? (crown === 'martyrs' ? 0xf6f3ea : faculty ? FACULTY[faculty.look].wall : paint !== undefined && (!style || style === 'old' || style === 'manor') ? FACADES[paint]! : civic && floors > 4 ? 0xe4d6b8 : style ? oldTint(id, style === 'old' && whitewashed(id, poly[0]!) ? 'white' : style) : flatTint(id)), flats: { floors, base, seen, ...(coatOf(poly) ? { coat: coatOf(poly)! } : {}), ...(notch ? { notch } : {}), ...(civic ? { civic } : {}), ...(plain ? { plain } : {}), ...(style ? { style } : {}), ...(style === 'manor' && paint !== undefined ? { limed: true } : {}), ...(trade ? { trade } : {}), fronts, ...(feet ? { feet } : {}), ...(crown ? { crown } : {}), ...(clay && !faculty ? { clay } : {}), ...(top !== undefined && !faculty ? { top } : {}), ...(faculty ? { faculty } : {}), ...(locals ? { locals } : {}) },
}));

// Los tejados más bajos en los que se apoya cada casa vieja: sus ventanas empiezan por encima.
{
  const LOT = 24;
  const lots = new Map<string, BlockDef[]>();
  for (const b of blocks) if (b.flats && pitched(b.flats)) for (const key of new Set(b.poly.map((p) => `${Math.floor(p.x / LOT)},${Math.floor(p.z / LOT)}`))) lots.set(key, [...(lots.get(key) ?? []), b]);
  for (const b of blocks) {
    const { flats } = b;
    if (!flats?.style || !flats.seen.some((s) => s > 0)) continue;
    const beside = new Set<BlockDef>();
    b.poly.forEach((p, i) => {
      if (flats.seen[i]! <= 0) return;
      const q = b.poly[(i + 1) % b.poly.length]!;
      const [i0, i1, j0, j1] = [Math.floor(Math.min(p.x, q.x) / LOT) - 1, Math.floor(Math.max(p.x, q.x) / LOT) + 1, Math.floor(Math.min(p.z, q.z) / LOT) - 1, Math.floor(Math.max(p.z, q.z) / LOT) + 1];
      for (let u = i0; u <= i1; u += 1) for (let v = j0; v <= j1; v += 1) for (const o of lots.get(`${u},${v}`) ?? []) {
        if (o === b || o.y1 >= b.y1 || beside.has(o)) continue;
        if ([0.1, 0.3, 0.5, 0.7, 0.9].some((t) => [0.4, -0.4].some((s) => {
          const len = Math.hypot(q.x - p.x, q.z - p.z) || 1;
          return pointInPolygon(p.x + (q.x - p.x) * t + ((q.z - p.z) / len) * s, p.z + (q.z - p.z) * t - ((q.x - p.x) / len) * s, o.poly);
        }))) beside.add(o);
      }
    });
    if (beside.size > 0) flats.beside = [...beside].map(({ poly, y1 }) => ({ poly, y1 }));
  }
}

// Donde va un ático no hay antenas ni tendederos.
for (const b of blocks) if (b.flats && LOFT_ROOFS.has(b.id)) b.flats.loft = LOFT_ROOFS.get(b.id)!;
/** El bloque en el que está un piso bajo, para pintarlo del mismo color. */
const hosts = blocks.filter((b) => b.flats?.notch && !b.flats.notch.arcade);
const hostOf = (h: { x0: number; z0: number; w: number; d: number }): BlockDef | undefined => hosts.find((b) => pointInPolygon(h.x0 + h.w / 2, h.z0 + h.d / 2, b.poly));
/** En las casas de dos alturas la vivienda es la casa entera; en los bloques, solo el piso bajo. */
const homes: BuildingDef[] = (data.homes ?? []).map((h) => {
  const host = hostOf(h);
  const whole = host?.flats?.floors === 2 && host.y1 - h.y > FLOOR_M * 2 + 0.4;
  return { ...h, kind: 'house', floors: whole || h.portal ? 2 : 1, doorSide: 'zmax', tint: host?.tint ?? 0xe6d8bd, under: true, ...homeLook(h.id), ...(LUXURY_LIFTS.has(h.id) ? { lift: LUXURY_LIFTS.get(h.id)!.loft } : {}) };
});
const shops: BuildingDef[] = data.shops.map((s) => ({
  ...s, kind: s.kind as BuildingDef['kind'], floors: 1, doorSide: 'zmax', tint: 0xe6d8bd, under: true, fit: TIENDAS.find((t) => t.name === s.name)!,
}));

const TRADES: Partial<Record<string, Trade>> = { clothes: 'tailor', barber: 'barber' };
const buildings = [...shops, ...homes];
const clerks: NpcSpawn[] = [...shops, ...RUTA_BUILDINGS].map((b) => {
  const at = planOf(b).clerk;
  const trade = TRADES[b.kind ?? ''];
  return { id: b.id, role: 'clerk', speed: 0, floor: 0, ...(trade ? { trade } : {}), uniform: b.fit!.tone, waypoints: [localToWorld(b, b.x0 + at.x, b.z0 + at.z)] };
});

const premises = premisesOf(data.halls, data.parking);

/** Rumbo de la avenida, bajando hacia la Cruz. */
const DOWN = Math.atan2(-0.469, 0.883);
const at = data.landmarks;

/** Estatuas de los barrios, con el nombre que llevan en el mapa. Lo que hubiera plantado en su sitio se quita. */
const STATUES_AROUND: readonly (MonumentDef & { name?: string; clear?: number })[] = [
  { kind: 'alfonso', x: -679.4, z: 340, r: 10.6, angle: 2.03, name: 'Monumento a Alfonso IX' },
  { kind: 'indio', x: 61.2, z: 1047, r: 2.9, clear: 5, angle: Math.PI, name: 'Nezahualcóyotl' },
  { kind: 'minero', x: -745, z: 1994.1, r: 1.3, angle: -0.56, name: 'Monumento al Minero' },
  { kind: 'enfermera', x: -88.7, z: 449.6, r: 1.3, angle: 3.01, name: 'Monumento a la Enfermera' },
  { kind: 'redoble', x: 421.7, z: -585.5, r: 1.5, angle: 0.75, name: 'El Redoble' },
  { kind: 'brocense', x: 906.3, z: 355.4, r: 3, angle: -1.386, name: 'El Brocense' },
  { kind: 'danza', x: -214.6, z: 1024, r: 3.4, angle: 0, name: 'La Danza' },
  { kind: 'manos', x: 815, z: 1421, r: 12.5, name: 'Manos de Maltravieso' },
  { kind: 'santaclara', x: 548.8, z: -178.4, r: 3.6, angle: -0.37, name: 'Cruz de Santa Clara' },
  { kind: 'crucero', x: 912.5, z: 1038.5, r: 2.3, angle: -0.39, name: 'Crucero del Espíritu Santo' },
  { kind: 'crucero', x: 692.3, z: -1048.5, r: 2.3, angle: 0.15 },
  { kind: 'genio', x: 1572.4, z: -2244.2, r: 1.1, angle: 0.71, name: 'Diosa Ceres' },
  { kind: 'embarazada', x: 1286.8, z: 1722, r: 1, angle: -1.01, name: 'Mujer embarazada' },
  { kind: 'busto', x: 378.3, z: 912.3, r: 0.9, angle: 2.2 },
  { kind: 'bustoreja', x: -98.9, z: 1076.6, r: 2, angle: -1.35 },
  { kind: 'memorial', x: 578.8, z: -1339.7, r: 5, angle: -0.3, name: 'Memorial del cementerio' },
  { kind: 'barba', x: -1434.8, z: -846.4, r: 2.6, clear: 4, angle: 0.12, name: 'Fuente Barba' },
  { kind: 'martires', x: 55.66, z: -1405.42, r: 1.2, angle: 1.02 },
  { kind: 'verdes', x: 92.5, z: -1381.3, r: 5.2, clear: 6.5, angle: 0.29, name: 'Letras del Paseo Alto' },
  // De aquí abajo se sabe la calle o el parque, pero no el punto exacto.
  { kind: 'lavandera', x: -61.3, z: -1082.8, r: 0.9, angle: 2.96, name: 'La Lavandera' },
  { kind: 'azafata', x: -783, z: 206, r: 0.9, angle: 2.81, name: 'La Azafata' },
  { kind: 'ninfas', x: 494, z: 507, r: 2.9, angle: 0.63, name: 'Las Ninfas' },
  { kind: 'pensador', x: -81.5, z: 54, r: 0.8, angle: 0.39, name: 'El Pensador' },
  { kind: 'titeres', x: -30, z: 20, r: 1.4, angle: 2.52, name: 'Los Títeres' },
  { kind: 'bustoreja', x: 602.7, z: 1153.5, r: 2, angle: -2.54 },
  { kind: 'emblema', x: 2030.5, z: -999, r: 2.6, angle: -1.12, name: 'Emblema del Patrimonio' },
  { kind: 'rulos', x: -430, z: -330, r: 0.8, angle: 1.6 }, { kind: 'torsoverde', x: -440, z: -338, r: 0.8, angle: 1.51 }, { kind: 'arbolciguenas', x: -417.3, z: -317.3, r: 2.2, angle: 1.62 },
];
/** Copas que taparían la figura a la altura de la cabeza. */
const IN_SIGHT: readonly Vec2[] = [at.estatua, at.busto, { x: 647, z: -475.6 }];
const nearStatue = around(STATUES_AROUND.map((o) => ({ x: o.x, z: o.z, r: o.clear ?? o.r })), 1);
const underStatue = (p: Vec2, room = 0.5): boolean => nearStatue(p, room);

const monuments: MonumentDef[] = [
  ...STATUES_AROUND,
  { kind: 'cruz', ...at.cruz, r: 5, angle: DOWN }, { kind: 'estatua', ...at.estatua, r: 2.9, angle: DOWN }, { kind: 'chaves', ...at.busto, r: 2.4, angle: DOWN + Math.PI },
  { kind: 'jinete', ...at.jinete, r: 2.4, angle: DOWN }, { kind: 'luminosa', ...at.luminosa, r: at.luminosa.r! }, { kind: 'cisnes', ...at.cisnes, r: at.cisnes.r! },
  { kind: 'tritones', ...at.tritones, r: at.tritones.r! }, { kind: 'templete', ...at.templete, r: at.templete.r!, angle: DOWN }, { kind: 'quiosco', ...at.quiosco, r: 1.8, angle: DOWN + Math.PI / 2 }, { kind: 'quiosco', ...at.prensa, r: 1.8, angle: DOWN + Math.PI / 2 }, { kind: 'floristeria', ...at.floristeria, r: 2.6, angle: DOWN },
  // El arco va oblicuo a la muralla; se mira desde la escalinata, que sube del noroeste.
  { kind: 'arco', x: 590.8, z: -526.4, r: 3.4, angle: 1.02 + Math.PI },
  { kind: 'letras', x: 516.7, z: -517.5, r: 5.5, angle: 0.8 },
  { kind: 'genio', x: 557.2, z: -480.2, r: 1, angle: -2.13 },
  { kind: 'leoncia', x: 355.5, z: -368, r: 0.7, angle: 1.1 },
  { kind: 'nazareno', x: 351.5, z: -356.5, r: 0.9, angle: -2.4 },
  { kind: 'pilar', x: 548.4, z: -467.8, r: 1.6, angle: -2.13 },
  { kind: 'cristo', x: 755.7, z: -374.3, r: 4.5, angle: 0.445 },
  { kind: 'alcantara', x: 647, z: -475.6, r: 0.8, angle: 0.4 },
  { kind: 'compania', ...spot(0, 0), r: 10, angle: OUTWARD },
  { kind: 'sanjorge', ...spot(0, 12.62), r: 1.2, angle: OUTWARD + Math.PI / 2 },
  // La Montaña: el Sagrado Corazón mira a la ciudad, y las letras azules van delante de la portada.
  { kind: 'busto', x: 2206.5, z: 705.8, r: 0.9, angle: -1.9 },
  { kind: 'sagrado', x: 2300.7, z: 800.3, r: 2.6, angle: -1.88 },
  { kind: 'humilladero', x: 2274.6, z: 771.6, r: 3.4, angle: 0.04 },
  { kind: 'portada', x: 2274.85, z: 806.6, r: 1, angle: -2.689 },
  // La escultura blanca de la explanada del Palacio de Congresos.
  { kind: 'danza', x: -219.5, z: 1026.5, r: 2.2, angle: 0.3 },
  // La entrada de las cocheras: garita, marquesina de hormigón y la tapia pintada.
  { kind: 'cochera', x: -240.2, z: 1061.6, r: 9, angle: Math.PI },
  { kind: 'poniente', x: 2274.85, z: 827.95, r: 1, angle: -0.741 },
  { kind: 'azules', x: 2273.1, z: 801.6, r: 3.6, angle: -2.689 },
];

/** Punto del paseo: `along` metros hacia la Cruz desde el templete y `side` hacia el oeste. */
const walk = (along: number, side: number): Vec2 => ({ x: at.templete.x - 0.469 * along - 0.883 * side, z: at.templete.z + 0.883 * along - 0.469 * side });
const near = (p: Vec2, angle: number): Vec2 & { angle: number } => ({ ...p, angle });
const gatherings: GatheringDef[] = [
  { kind: 'terraza', ...near(walk(9.5, 3), 0.3) }, { kind: 'terraza', ...near(walk(10, -2.5), 0.9) }, { kind: 'terraza', ...near(walk(-9.5, 3), 0.1) },
  { kind: 'partida', ...near(walk(-9.5, -3), 0.5) },
  { kind: 'musico', ...near(walk(13.5, 0.4), DOWN + Math.PI) },
  { kind: 'visita', ...near(walk(-14, 0), DOWN) },
  // Plaza Mayor: terrazas ante los soportales, y grupos al pie de la torre.
  ...([
    [528, -534, 0.6], [531.5, -537.5, 1.2], [538, -545, 1], [541.5, -548.5, 0.4], [548.5, -556.5, 0.7], [552, -560, 1.3], [560, -569, 0.9], [563.5, -572.5, 0.2], [570, -580, 0.6], [573.5, -583.5, 1.1],
  ] as const).map(([x, z, angle]) => ({ kind: 'terraza' as const, x, z, angle })),
  { kind: 'visita', x: 573, z: -534, angle: 2 }, { kind: 'musico', x: 556, z: -512, angle: 2.4 },
  { kind: 'terraza', x: 419, z: -394, angle: 0.4 }, { kind: 'terraza', x: 430.5, z: -391.5, angle: 1.2 },
  { kind: 'partida', x: 418, z: -590, angle: 0.5 },
  // La Montaña: los que vienen a ver el santuario y el que toca al caer la tarde.
  { kind: 'visita', x: 2281.5, z: 786, angle: 0.5 }, { kind: 'musico', x: 2289.5, z: 779, angle: -1.9 },
  // Intramuros: visitas guiadas ante la concatedral y las Veletas, y música en San Jorge.
  { kind: 'visita', x: 633, z: -484, angle: 1.2 }, { kind: 'visita', x: 644, z: -297, angle: 0.4 }, { kind: 'musico', x: 666, z: -411, angle: -1 },
  // Norte: la gente que mira la plaza de toros, y las tertulias de las plazas de barrio.
  { kind: 'visita', x: 133, z: -1126, angle: 1.25 }, { kind: 'terraza', x: 25, z: -1139, angle: 0.4 }, { kind: 'partida', x: 28, z: -1172, angle: 1 },
  { kind: 'partida', x: 463, z: -1001, angle: 0.8 }, { kind: 'terraza', x: 448, z: -1061, angle: 0.6 },
  { kind: 'terraza', x: 633, z: -819, angle: 0.5 }, { kind: 'terraza', x: 639, z: -825, angle: 1.3 },
  // San Blas: las mesas de los bares, a un lado y otro de la calzada.
  { kind: 'terraza', x: 708, z: -999, angle: 0.3 }, { kind: 'terraza', x: 708.5, z: -970, angle: 1 }, { kind: 'terraza', x: 708, z: -963.5, angle: 0.5 }, { kind: 'terraza', x: 721, z: -1009, angle: 0.8 },
  { kind: 'partida', x: 671, z: -1068, angle: 0.8 }, { kind: 'musico', x: 677, z: -1087, angle: 0.4 },
  // Oeste: la terraza del parque, La Madrila y las plazas de Virgen de Guadalupe.
  { kind: 'terraza', x: -383, z: -452, angle: 0.4 }, { kind: 'terraza', x: -387, z: -445, angle: 1.1 }, { kind: 'musico', x: -262, z: -263, angle: 0.9 },
  { kind: 'partida', x: -620, z: 199, angle: 0.5 }, { kind: 'terraza', x: -438, z: 204, angle: 0.7 }, { kind: 'musico', x: -470, z: 33, angle: -0.6 },
  // Sur: los paseos de Antonio Hurtado y Alemania, el Rodeo, la estación y la ciudad deportiva.
  { kind: 'partida', x: -447, z: 741, angle: 0.4 }, { kind: 'terraza', x: -334, z: 597, angle: 0.8 }, { kind: 'musico', x: -622, z: 976, angle: 0.3 },
  { kind: 'petanca', x: -3, z: 1012, angle: 0 }, { kind: 'clase', x: 528, z: 716, angle: 1 }, { kind: 'terraza', x: 635, z: 607, angle: 0.5 }, { kind: 'visita', x: -190, z: 954, angle: 0.6 },
  // Este: la plaza de arena del Espíritu Santo, el mirador, la Huerta del Conde y el complejo San Francisco.
  { kind: 'petanca', x: 905, z: 949, angle: 0.2 }, { kind: 'partida', x: 921, z: 912, angle: 0.7 }, { kind: 'terraza', x: 958, z: 640, angle: 0.4 },
  { kind: 'visita', x: 1018, z: -262, angle: 0.6 }, { kind: 'visita', x: 833, z: 301, angle: 1.2 },
  // Sur profundo: el paseo y los bulevares de Nuevo Cáceres, Las Trescientas y los parques de Maltravieso.
  { kind: 'petanca', x: -9.5, z: 1310.5, angle: 0.3 }, { kind: 'terraza', x: -238.5, z: 1389, angle: 0.4 }, { kind: 'terraza', x: -99, z: 1439.5, angle: 1.1 },
  { kind: 'partida', x: 241.5, z: 1302.5, angle: 0.7 }, { kind: 'clase', x: 440, z: 1318, angle: 0.5 }, { kind: 'musico', x: 717, z: 1605, angle: 0.2 },
  // Norte alto: las plazas de Montesol y Aguas Vivas.
  { kind: 'terraza', x: 560, z: -1933.5, angle: 0.5 }, { kind: 'partida', x: 7.5, z: -1866.5, angle: 0.8 },
  // Oeste de la Ronda: el bulevar de Las Madres, Los Castellanos, el parque del Doctor Gil Llanos, Los Arenales y El Junquillo.
  { kind: 'terraza', x: -1090, z: -288.5, angle: 0.4 }, { kind: 'musico', x: -1200, z: -330, angle: 0.9 }, { kind: 'partida', x: -1360.5, z: -63, angle: 0.5 }, { kind: 'terraza', x: -1026.5, z: 197, angle: 1.1 },
  { kind: 'petanca', x: -1470, z: 120, angle: 0.3 }, { kind: 'clase', x: -1720, z: -60, angle: 0.4 }, { kind: 'petanca', x: -2010, z: 20, angle: 0.8 }, { kind: 'partida', x: -2033, z: 632, angle: 0.5 },
  // Aldea Moret y Casa Plata.
  { kind: 'partida', x: -900.5, z: 2099.5, angle: 0.6 }, { kind: 'terraza', x: -960, z: 2330, angle: 0.3 }, { kind: 'musico', x: -940.5, z: 2333, angle: 1.4 }, { kind: 'clase', x: 480, z: 2124.5, angle: 0.4 },
  // Gredos, Mejostilla, Cáceres el Viejo y Vegas del Mocho.
  { kind: 'terraza', x: 637, z: -2700, angle: 0.5 }, { kind: 'petanca', x: 1696, z: -2812, angle: 0.2 }, { kind: 'terraza', x: 1554.5, z: -2203, angle: 0.9 }, { kind: 'partida', x: 1298.5, z: -1433.5, angle: 0.7 },
  // El campus, la Universidad Laboral y el parque del polígono Mejostilla.
  { kind: 'clase', x: 3078, z: -1330, angle: 0.4 }, { kind: 'musico', x: 3302, z: -1134, angle: 0.8 }, { kind: 'terraza', x: 3300, z: -1120, angle: 0.3 }, { kind: 'partida', x: 2150, z: -1110, angle: 0.5 }, { kind: 'petanca', x: 845, z: -3413, angle: 0.2 },
];

/** Piezas que no vienen en OpenStreetMap con nombre de sitio. */
const MONUMENTS_ON_MAP: readonly (readonly [string, Vec2])[] = [
  ['Cruz de los Caídos', at.cruz], ['Fuente Luminosa', at.luminosa], ['Templete de la música', at.templete], ['Floristería del paseo', at.floristeria], ['Quiosco El Triciclo', at.quiosco], ['Prensa y Revistas', at.prensa],
  ['Estatua de Hernán Cortés', at.jinete], ['Letras de Cáceres', { x: 516.7, z: -517.5 }],
  ...STATUES_AROUND.flatMap(({ name, x, z }) => (name ? [[name, { x, z }] as const] : [])),
  ['Plaza de Toros', data.bullring],
  ['Cueva de Maltravieso', { x: 676, z: 1376 }],
  ['Santuario de la Montaña', { x: 2286, z: 822 }], ['Sagrado Corazón', { x: 2300.7, z: 800.3 }], ['Mirador de la Montaña', { x: 2262.5, z: 781 }],
  ['Cocheras de autobuses', { x: -224, z: 1096 }],
  ['Centro comercial Ruta de la Plata', { x: -921, z: 258 }],
  ['Minas de Aldea Moret', { x: -1291.5, z: 2350 }],
];

/** Autobuses que duermen en las cocheras: en las plazas del fondo, donde se ven en la foto aérea, y dos en las de levante. */
const COACHES: NonNullable<ZoneDef['coaches']> = [
  ...[0, 1, 2, 3, 13, 14, 15, 16, 17].map((i) => ({ x: -253.55 + 3.5 * (i + 0.5), z: 1134.6 - 0.58 * (i + 0.5), heading: -3.064 })),
  { x: -202, z: 1078.6, heading: 1.62 }, { x: -198.6, z: 1092.6, heading: 1.62 },
];

/** La alambrada de los solares: delante de una finca cortaría el paso a las cancelas. */
const WIRE = 14;
const corners = [...cornersOf(walk), ...clubCorners(shops)];

/** Sitio de un monumento, de un corro de gente o de un rincón: ahí no se planta nada. */
const taken = [...monuments, ...gatherings.map((g) => ({ ...g, r: 2.6 })), ...corners.map((c) => ({ ...c, r: 4 }))];
const inTheWay = around(taken, 1);
const atCorner = around(corners.map(({ x, z }) => ({ x, z, r: 2.4 })), 0);

/** Por donde pasa una marcha no hay farola, banco, juego ni tronco en medio. */
const marches = corners.flatMap(({ path }) => (path ?? []).map((a, i, all) => [a, all[(i + 1) % all.length]!] as const));
const lanes = marches.map(([a, b]) => ({ poly: segmentPolygon(a, b, 2.4), x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, r: Math.hypot(b.x - a.x, b.z - a.z) / 2 + 2.4 }));
const nearMarch = around(lanes, 0);
const onMarch = (p: Vec2): boolean => nearMarch(p, 0) && lanes.some(({ poly }) => pointInPolygon(p.x, p.z, poly));

/** El ramal que sube al aparcamiento del centro comercial viene con un solo carril y doce metros al este de donde está la boca: se lleva a ella y se ensancha hasta lo que mide. */
const mouth = (p: Vec2): Vec2 => {
  if (Math.abs(p.x - RUTA.x) > 40 || Math.abs(p.z - RUTA.z) > 40) return p;
  const { x: u, z: v } = mallAxes(RUTA, p.x, p.z);
  // El bordillo que quedaba entre la esquina y la boca vieja se recoge en su canto.
  if (u > -0.6 && u < 10 && v > -6.2 && v < -5) return mallPoint(RUTA, -0.6, v);
  if (u < 10 || u > 21 || v < -6.2 || v > 0.2) return p;
  return mallPoint(RUTA, u < 17 ? Math.max(u - 14.5, -0.6) : u - 9.9, v > -2.2 ? v + 0.9 : v);
};

/** Delante de la boca del aparcamiento, del pórtico y de las puertas de servicio del centro comercial no hay árboles ni matas. */
const beforeMall = (p: Vec2): boolean => { const { x: u, z: v } = mallAxes(RUTA, p.x, p.z); return (v > -6.4 && v < 1 && ((u > -1 && u < 10) || (u > 184 && u < 210.5))) || (v > 6 && v < 32 && u > 233 && u < 241); };

/** Se empieza en la Plaza Mayor, frente a la torre de Bujaco. */
const spawn = { x: 566, z: -529 };

/** Punta del andén principal: hasta ahí llega el regional, que entra por el norte. */
const PLATFORM_END = { x: -650.35, z: 1038.35 };
const LONGEST_RUN = 2800;
/** De las vías que entran por el norte, la que pasa por la punta del andén, cortada ahí. */
function platformTrack(tracks: readonly (readonly number[])[]): number[] {
  const cut = tracks.filter((line) => line[1]! < 800).flatMap((line) => {
    for (let i = 2; i < line.length; i += 2) {
      const [ax, az, bx, bz] = [line[i - 2]!, line[i - 1]!, line[i]!, line[i + 1]!];
      if (bz >= PLATFORM_END.z - 0.01) {
        const x = ax + ((bx - ax) * (PLATFORM_END.z - az)) / (bz - az);
        return [{ off: Math.abs(x - PLATFORM_END.x), line: [...line.slice(0, i), x, PLATFORM_END.z] }];
      }
    }
    return [];
  });
  let { line } = cut.sort((a, b) => a.off - b.off)[0]!;
  // Los puentes parten la vía en tramos: se siguen hacia atrás hasta la orilla del mapa.
  for (let back: readonly number[] | undefined; (back = tracks.find((t) => Math.hypot(t.at(-2)! - line[0]!, t.at(-1)! - line[1]!) < 0.2)); ) line = [...back.slice(0, -2), ...line];
  // Basta con que salga de donde no se le ve venir: con la vía entera tardaría minutos en llegar.
  let run = 0;
  for (let i = line.length - 2; i >= 2; i -= 2) {
    const [ax, az, bx, bz] = [line[i - 2]!, line[i - 1]!, line[i]!, line[i + 1]!];
    const step = Math.hypot(bx - ax, bz - az);
    run += step;
    if (run > LONGEST_RUN) {
      const t = (run - LONGEST_RUN) / step;
      return [ax + (bx - ax) * t, az + (bz - az) * t, ...line.slice(i)];
    }
  }
  return line;
}

export const CACERES: ZoneDef = {
  id: 'caceres',
  urban: true,
  bounds: data.bounds,
  reach: data.reach,
  settled: data.settled,
  spawn,
  car: { ...data.parking.reduce((a, b) => (Math.hypot(b.x - spawn.x, b.z - spawn.z) < Math.hypot(a.x - spawn.x, a.z - spawn.z) ? b : a)) },
  roads: withLanes(data.roads),
  wards: WARDS,
  traffic: 24,
  // Las plazas de las ambulancias no las ocupa nadie más.
  parking: data.parking.filter((b) => !WARDS.some((w) => w.bays.some((o) => Math.hypot(o.x - b.x, o.z - b.z) < 4))),
  owners: 40,
  terrain,
  steps: compania.steps,
  terraces: compania.terraces,
  surfaces: (() => {
    const all = data.surfaces.map(({ kind, poly }): SurfaceDef => ({ kind, poly: kind === 'asphalt' ? walked(poly).map(mouth) : walked(poly) }));
    const first = all.findIndex((s) => s.kind === 'asphalt');
    return [...all.slice(0, first), ...SUMMIT_GROUND, ...all.slice(first), ...LUXURY_SURFACES];
  })(),
  islets: data.islets.map((s) => ({ ...s, poly: walked(s.poly) })),
  hatches: data.hatches.map(walked),
  stripes: data.stripes,
  courts: data.courts,
  pools: [...data.pools.map(({ kind, poly }) => ({ kind, poly: walked(poly) })), ...LUXURY_POOLS],
  streams: data.streams ?? [],
  decks: [...data.decks, RUTA_DECK],
  railway: {
    tracks: data.tracks, platforms: data.platforms, train: data.train,
    // La vía que pasa pegada al andén principal.
    service: platformTrack(data.tracks.map((t) => t.line)),
  },
  canopies: data.canopies,
  buildings: [...buildings, ...RUTA_BUILDINGS],
  villas: [...LUXURY_BUILDINGS, ...loftsOn(blocks)],
  mall: RUTA,
  blocks,
  arcades: [],
  // Las tapias del carril bici se meten bajo los puentes: donde el tablero toca tierra, sobran.
  walls: [...summitWalls(plain), ...data.walls.filter((w) => !oldWall(w) && ![0, 0.5, 1].some((t) => underDeck(w.a.x + (w.b.x - w.a.x) * t, w.a.z + (w.b.z - w.a.z) * t))), ...compania.walls, ...LUXURY_WALLS],
  gates: LUXURY_GATES,
  estates: LUXURY_PLOTS,
  yards: LUXURY_YARDS,
  fences: [...(data.fences ?? []).filter(([code, x = 0, z = 0, dx = 0, dz = 0]) => ![0, 0.25, 0.5, 0.75, 1].some((t) => inEstate((x + dx * t) / 100, (z + dz * t) / 100, code === WIRE ? 4 : 0.6))), ...STATION_FENCES],
  fixtures: (data.fixtures ?? []).filter(([, x = 0, z = 0]) => !onMarch({ x, z })),
  lamps: [...data.lamps.filter((l) => !onMarch(l) && !underStatue(l) && !inEstate(l.x, l.z)), ...LUXURY_LAMPS],
  benches: data.benches.filter((b) => !onMarch(b) && !underStatue(b, 1) && !inEstate(b.x, b.z, 0.5)).map((b) => (inPark(b) ? { ...b, iron: true } : b)),
  trees: data.trees.map(([kind, x, z, size], i): TreeDef => ({ id: 100000 + i, kind: TREE_KINDS[kind]!, x, z, size })).filter((t) => !onMarch(t) && !beforeDoor(t) && !inStation(t) && !atCorner(t, 0) && !underStatue(t, 1) && !beforeMall(t) && !IN_SIGHT.some((o) => Math.hypot(o.x - t.x, o.z - t.z) < 5) && !onSummit(t) && !underWall(t) && !inEstate(t.x, t.z, 0.5)).concat(SUMMIT_TREES, LUXURY_TREES),
  shrubs: data.shrubs.filter(([, x, z]) => !beforeMall({ x, z }) && !inTheWay({ x, z }, 0.6) && !underDeck(x, z) && !onSummit({ x, z }) && !inEstate(x, z, 0.8)).map(([kind, x, z, size]) => ({ kind: SHRUBS[kind]!, x, z, size })).concat(SUMMIT_ROCKS, LUXURY_SHRUBS),
  hedges: [...LUXURY_HEDGES, ...data.hedges.map(([h, ...at]) => ({ h: h!, line: at.flatMap((x, i) => (i % 2 ? [] : [{ x, z: at[i + 1]! }])) })).filter(({ line }) => !line.some((p, i) => inTheWay(p, 0.8) || (i > 0 && inTheWay({ x: (p.x + line[i - 1]!.x) / 2, z: (p.z + line[i - 1]!.z) / 2 }, 0.8)) || inEstate(p.x, p.z)))],
  npcs: [
    { id: 3, role: 'police', speed: 1.7, waypoints: [walk(-30, 0.5), walk(-16, 0.5)] },
    { id: 5, role: 'police', speed: 1.7, waypoints: [walk(100, 0.5), walk(112, 0.5)] },
    { id: 7, role: 'police', speed: 1.7, waypoints: [{ x: 545, z: -512 }, { x: 574, z: -534 }] },
    { id: 9, role: 'police', speed: 1.7, waypoints: [{ x: 402, z: -374 }, { x: 414, z: -386 }] },
    { id: 1, role: 'police', speed: 1.7, waypoints: [{ x: 636, z: -478 }, { x: 641, z: -470 }] },
    { id: 2, role: 'police', speed: 1.7, waypoints: [{ x: 142, z: -1135 }, { x: 148, z: -1144 }] },
    { id: 4, role: 'police', speed: 1.7, waypoints: [{ x: 665, z: -1080 }, { x: 665, z: -1089 }] },
    { id: 6, role: 'police', speed: 1.7, waypoints: [{ x: -247, z: -212 }, { x: -233, z: -222 }] },
    { id: 8, role: 'police', speed: 1.7, waypoints: [{ x: -420, z: 213 }, { x: -408, z: 221 }] },
    { id: 91, role: 'police', speed: 1.7, waypoints: [{ x: -616, z: 968 }, { x: -634, z: 984 }] },
    { id: 92, role: 'police', speed: 1.7, waypoints: [{ x: 808, z: 482 }, { x: 803, z: 484 }] },
    { id: 93, role: 'police', speed: 1.7, waypoints: [{ x: -203, z: 954 }, { x: -199, z: 957 }] },
    { id: 94, role: 'police', speed: 1.7, waypoints: [{ x: 945.5, z: 757 }, { x: 945.5, z: 763 }] },
    { id: 95, role: 'police', speed: 1.7, waypoints: [{ x: 962, z: -437 }, { x: 966, z: -446 }] },
    // En la puerta de la comisaría y en el paseo de Maltravieso.
    { id: 96, role: 'police', speed: 1.7, waypoints: [{ x: 66.2, z: 1610.5 }, { x: 75.5, z: 1608.4 }] },
    { id: 97, role: 'police', speed: 1.7, waypoints: [{ x: 702, z: 1603.5 }, { x: 707, z: 1602.5 }] },
    // Montesol, el bulevar de Las Madres, la Ruta de la Plata y El Junquillo.
    { id: 98, role: 'police', speed: 1.7, waypoints: [{ x: 560, z: -1978.5 }, { x: 565, z: -1978.5 }] },
    { id: 99, role: 'police', speed: 1.7, waypoints: [{ x: -1174.5, z: -316.5 }, { x: -1179, z: -318.5 }] },
    { id: 90, role: 'police', speed: 1.7, waypoints: [{ x: -1008.5, z: 167 }, { x: -1010, z: 170 }] },
    { id: 89, role: 'police', speed: 1.7, waypoints: [{ x: -2036, z: 669 }, { x: -2034, z: 665 }] },
    // Las Capellanías, Aldea Moret, Casa Plata, Gredos y Vegas del Mocho.
    { id: 82, role: 'police', speed: 1.7, waypoints: [{ x: -3421.5, z: -1700 }, { x: -3417, z: -1704 }] },
    { id: 83, role: 'police', speed: 1.7, waypoints: [{ x: -903.5, z: 2120.5 }, { x: -903.5, z: 2126 }] },
    { id: 84, role: 'police', speed: 1.7, waypoints: [{ x: 525, z: 2075 }, { x: 527, z: 2070 }] },
    { id: 85, role: 'police', speed: 1.7, waypoints: [{ x: 583, z: -2703 }, { x: 583, z: -2698 }] },
    { id: 86, role: 'police', speed: 1.7, waypoints: [{ x: 1286.5, z: -1435 }, { x: 1291, z: -1434 }] },
    ...clerks, ...premises.clerks, ...RUTA_VISITORS,
  ],
  coaches: COACHES,
  population: 44,
  views: monuments.filter((m) => m.kind !== 'jinete' && m.kind !== 'luminosa').map((m) => {
    // Se miran desde el paseo, a un par de pasos.
    const from = { x: m.x + 0.469 * (m.r + 1.6), z: m.z - 0.883 * (m.r + 1.6) };
    return { ...from, angle: Math.atan2(m.x - from.x, m.z - from.z) };
  }),
  gatherings,
  policeEntries: data.roads.nodes.filter((p) => inReach(data, p.x, p.z, 3)),
  works: [near(walk(-30, 4.2), DOWN)],
  corners,
  signals: data.signals,
  buses: data.buses,
  // El de la boca del aparcamiento del centro comercial no viene en los datos.
  zebras: [...data.zebras, { ...mallPoint(RUTA, 4.4, -2.1), angle: RUTA.angle, left: 4, right: 4 }],
  marks: data.marks,
  plates: data.plates,
  totems: TOTEMS,
  monuments,
  bullring: data.bullring,
  chart: { ...chart, around: comarca, sights: [...chart.sights, ...MONUMENTS_ON_MAP.map(([name, p]) => ({ name, kind: 'sight', x: p.x, z: p.z }))] },
  pickups: [],
  halls: [...premises.halls, ...locals, ...LUXURY_HALLS],
  garages: premises.garages,
  dealers: premises.dealers,
};
