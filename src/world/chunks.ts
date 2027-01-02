import { CHUNK_M } from './chunkSize';
import { addFences, FENCES, RAILED_M } from './fences';
import { addBin, addFixtures } from './fixtures';
import * as THREE from 'three';
import { pointInPolygon, rectPolygon, segmentPolygon, type Vec2 } from '../core/geom';
import { mulberry32 } from '../core/rng';
import { addKerbs, kerbLines } from './kerbs';
import { mergeStatic, mergeStaticSteps } from '../render/merge';
import { streamsOf } from './streams';
import { bakeMetricUv, type Materials } from '../render/materials';
import { localToWorld, worldToLocal, type Building } from './building';
import { raise } from './estates/villa';
import { addYard } from './estates/yard';
import { Gate } from './gates';
import { addBusStop, busStopSolids } from './busStops';
import { addSignalPost, signalSolids, signalsOf } from './signalPosts';
import { addSetPiece, partsOf, SetPiece } from './setPieces';
import { addWorks, worksSolids } from './streetworks';
import { addLamp } from './lamps';
import { addPlatePost, addTotem, plateSolids, totemSolids } from './plates';
import { Garden } from './garden';
import { portalsOf } from './portals';
import { addSteps, addTerrace, addWall, Arcade, Block, propColliders, addBench, addGathering, gatheringSolids, type Solid } from './structures';
import { Hall, hallPolygon } from './halls';
import { inMall, type Mall } from './mall';
import { mallQuad } from './mallPlan';
import { addDealer, addGarage, dealerSolids, garageSolids } from './premises';
import { finest, type Terrain } from './terrain';
import { addStreetWear } from './streetwear';
import { buried, Deck, trackBed } from './decks';
import { addRailway, addTrain, Canopy } from './railway';
import { addCourt, addPool, addStream, courtSolids, poolLevels, poolSolids } from './leisure';
import { addMarkings } from './marking';
import { arcCentre, RING_ARCS, RingArc } from './bullring';
import { addMonument } from './monuments';
import { addCoach, coachSolid } from './depot';
import type { Rect } from './reach';
import { isRoad, type BlockDef, type NpcSpawn, type PickupSpawn, type SurfaceDef, type SurfaceKind, type TreeDef, type TreeKind, type ZoneDef } from './zone';
import { scatterGrass, Tree, weeds } from './vegetation';
import { dataTexture } from '../render/textures';

/** Lado del chunk en metros. La rejilla es fija y vale para cualquier zona. */
export { CHUNK_M };

/** Lo que puede tapar al jugador: manzanas, soportales, árboles, puentes y marquesinas. */
export type Occluder = Block | Arcade | Tree | RingArc | Hall | Deck | Canopy | Mall | Gate;

export interface WorldChunk {
  key: string;
  root: THREE.Group;
  buildings: Building[];
  occluders: Occluder[];
  solids: Solid[];
  npcs: NpcSpawn[];
  pickups: PickupSpawn[];
  /** Decorado de los rincones, que se monta y se desmonta. */
  sets: ReadonlyMap<string, SetPiece>;
  /** Siembra la hierba, que solo se ve de cerca. Null si ya la tiene. */
  grow: (() => void) | null;
}

export function chunkCoordsAt(x: number, z: number): { cx: number; cz: number } {
  return { cx: Math.floor(x / CHUNK_M), cz: Math.floor(z / CHUNK_M) };
}

export function chunkKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

/** A partir de este tamaño un edificio asoma en demasiados chunks: está siempre cargado. */
const HUGE_M = 60;

export function isHuge(poly: readonly Vec2[]): boolean {
  const xs = poly.map((p) => p.x);
  const zs = poly.map((p) => p.z);
  return Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) > HUGE_M;
}

const NONE: readonly never[] = [];

interface Lot { def: BlockDef; key: string; huge: boolean; x0: number; x1: number; z0: number; z1: number }
const lotIndex = new WeakMap<ZoneDef, Lot[]>();
const lotCells = new WeakMap<ZoneDef, Map<string, Lot[]>>();

/** Los edificios con su recuadro y su chunk ya calculados: son miles y se repasan en cada trozo. */
export function lotsOf(zone: ZoneDef): Lot[] {
  let lots = lotIndex.get(zone);
  if (!lots) {
    lots = zone.blocks.map((def) => {
      let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
      for (const p of def.poly) [x0, x1, z0, z1] = [Math.min(x0, p.x), Math.max(x1, p.x), Math.min(z0, p.z), Math.max(z1, p.z)];
      const m = middle(def.poly);
      const { cx, cz } = chunkCoordsAt(m.x, m.z);
      return { def, key: chunkKey(cx, cz), huge: isHuge(def.poly), x0, x1, z0, z1 };
    });
    lotIndex.set(zone, lots);
  }
  return lots;
}

/** Los de un chunk, en su orden. */
export function lotsIn(zone: ZoneDef, key: string): readonly Lot[] {
  let cells = lotCells.get(zone);
  if (!cells) {
    lotCells.set(zone, cells = new Map());
    for (const lot of lotsOf(zone)) {
      const cell = cells.get(lot.key);
      if (cell) cell.push(lot);
      else cells.set(lot.key, [lot]);
    }
  }
  return cells.get(key) ?? NONE;
}

/** Punto que decide en qué chunk cae una manzana. */
export function middle(poly: readonly Vec2[]): Vec2 {
  return { x: poly.reduce((n, p) => n + p.x, 0) / poly.length, z: poly.reduce((n, p) => n + p.z, 0) / poly.length };
}

const sortedLists = new WeakMap<readonly unknown[], Map<string, unknown[]>>();
/** Lo que cae en un chunk de una lista larga, en su orden: se reparte una vez y no se repasa entera en cada trozo. */
export function sorted<T>(list: readonly T[], x: (item: T) => number, z: (item: T) => number, key: string): readonly T[] {
  let cells = sortedLists.get(list) as Map<string, T[]> | undefined;
  if (!cells) {
    sortedLists.set(list, cells = new Map());
    for (const item of list) {
      const at = chunkKey(Math.floor(x(item) / CHUNK_M), Math.floor(z(item) / CHUNK_M));
      const cell = cells.get(at);
      if (cell) cell.push(item);
      else cells.set(at, [item]);
    }
  }
  return cells.get(key) ?? [];
}

/** De una vez, para el arranque y las pruebas. */
export function buildChunk(cx: number, cz: number, zone: ZoneDef, terrain: Terrain, mats: Materials): WorldChunk | null {
  const work = chunkSteps(cx, cz, zone, terrain, mats);
  for (;;) {
    const step = work.next();
    if (!step.done) continue;
    step.value?.grow?.();
    return step.value;
  }
}

/** Construye lo que la zona tiene en un chunk, o `null` si queda fuera del terreno. Cede el paso entre pieza y pieza. */
export function* chunkSteps(cx: number, cz: number, zone: ZoneDef, terrain: Terrain, mats: Materials): Generator<void, WorldChunk | null, void> {
  const { grid } = terrain;
  const x0 = Math.max(cx * CHUNK_M, grid.x0);
  const z0 = Math.max(cz * CHUNK_M, grid.z0);
  const x1 = Math.min((cx + 1) * CHUNK_M, grid.x0 + (grid.nx - 1) * grid.cell);
  const z1 = Math.min((cz + 1) * CHUNK_M, grid.z0 + (grid.nz - 1) * grid.cell);
  if (x1 <= x0 || z1 <= z0) return null;

  const key = chunkKey(cx, cz);
  /** Cada objeto pertenece al chunk donde cae su punto de referencia. */
  const mine = (p: Vec2): boolean => Math.floor(p.x / CHUNK_M) === cx && Math.floor(p.z / CHUNK_M) === cz;
  const root = new THREE.Group();
  root.name = `chunk-${key}`;
  root.add(yield* terrainMesh(x0, z0, x1, z1, zone, terrain, mats));
  yield;

  const buildings: Building[] = [];
  for (const d of [...zone.buildings, ...(zone.villas ?? [])].filter((b) => mine({ x: b.x0 + b.w / 2, z: b.z0 + b.d / 2 }))) {
    const building = raise(mats, d, true);
    buildings.push(building);
    yield;
    yield* building.stock();
    yield;
  }
  const occluders: Occluder[] = [];
  for (const { def: d } of lotsIn(zone, key).filter((l) => !l.huge)) {
    const block = new Block(mats, d, (x, z) => terrain.heightAt(x, z), true);
    yield;
    yield* block.finishing();
    occluders.push(block);
    yield;
  }
  for (const d of (zone.halls ?? []).filter(mine)) {
    occluders.push(new Hall(mats, d, (x, z) => terrain.heightAt(x, z)));
    yield;
  }
  for (const d of (zone.gates ?? []).filter(mine)) occluders.push(new Gate(mats, d));
  const { bullring } = zone;
  if (bullring) for (let i = 0; i < RING_ARCS; i += 1) {
    if (!mine(arcCentre(bullring, i))) continue;
    occluders.push(new RingArc(mats, bullring, i, terrain.heightAt(bullring.x, bullring.z)));
    yield;
  }
  for (const d of zone.arcades.filter(mine)) occluders.push(new Arcade(mats, d));
  for (const [i, d] of (zone.decks ?? []).entries()) if (!d.hollow && mine(middle(d.slabs.flatMap((s) => s.poly)))) occluders.push(new Deck(mats, d, 880000 + i, (x, z) => terrain.heightAt(x, z)));
  for (const [i, d] of (zone.canopies ?? []).entries()) if (mine(middle(d.poly))) occluders.push(new Canopy(mats, d, 881000 + i, (x, z) => terrain.heightAt(x, z)));
  const statics = new THREE.Group();
  const trees = sorted(zone.trees, (t) => t.x, (t) => t.z, key);
  for (const d of trees) {
    occluders.push(new Tree(mats, d, terrain.heightAt(d.x, d.z), statics, !isEarth(surfaceAt(zone, d.x, d.z)), (x, z) => terrain.drawnHeightAt(x, z)));
    yield;
  }
  for (const item of [...buildings, ...occluders]) root.add(item.root);

  if (zone.urban) weeds(root, mats, trees.filter((d) => !isEarth(surfaceAt(zone, d.x, d.z))), (x, z) => terrain.heightAt(x, z) + 0.05);

  const solids: Solid[] = [];
  const sets = new Map<string, SetPiece>();
  const walls = sorted(zone.walls, (w) => w.a.x, (w) => w.a.z, key);
  for (const wall of walls) {
    addWall(statics, mats, wall);
    solids.push({ poly: segmentPolygon(wall.a, wall.b, wall.thick), top: Math.max(wall.topA, wall.topB), slope: wall });
  }
  yield;
  solids.push(...addFences(statics, mats, sorted(zone.fences ?? [], (f) => f[1]! / 100, (f) => f[2]! / 100, key), (x, z) => terrain.drawnHeightAt(x, z)));
  yield;
  for (const steps of zone.steps) if (mine(steps)) addSteps(statics, mats, steps);
  for (const d of (zone.yards ?? []).filter(mine)) solids.push(...addYard(statics, mats, d, terrain.heightAt(d.x, d.z)));
  for (const plot of zone.terraces ?? []) if (mine(plot)) addTerrace(statics, mats, plot);
  const lamps = sorted(zone.lamps, (l) => l.x, (l) => l.z, key);
  const benches = sorted(zone.benches, (b) => b.x, (b) => b.z, key);
  for (const lamp of lamps) {
    const y = terrain.heightAt(lamp.x, lamp.z);
    addLamp(statics, mats, lamp, y);
    // Una papelera cada pocas farolas.
    const spin = Math.abs(Math.round(lamp.x * 7 + lamp.z * 13));
    if (spin % 4 === 0 && lamp.kind !== 'mural') addBin(statics, mats, lamp.x, lamp.z, y, spin);
  }
  solids.push(...addFixtures(statics, mats, root, sorted(zone.fixtures ?? [], (f) => f[1]!, (f) => f[2]!, key), (x, z) => terrain.drawnHeightAt(x, z)));
  for (const bench of benches) addBench(statics, mats, bench, terrain.heightAt(bench.x, bench.z));
  solids.push(...propColliders(lamps, benches, terrain));
  for (const p of sorted(zone.plates ?? [], (o) => o[0], (o) => o[1], key)) {
    const y = terrain.heightAt(p[0], p[1]);
    addPlatePost(statics, mats, p, y);
    solids.push(plateSolids(p, y));
  }
  for (const t of (zone.totems ?? []).filter(mine)) {
    const y = terrain.heightAt(t.x, t.z);
    addTotem(statics, mats, t, y);
    solids.push(totemSolids(t, y));
  }
  for (const g of zone.gatherings.filter(mine)) {
    const y = terrain.heightAt(g.x, g.z);
    addGathering(statics, mats, g, y);
    solids.push(...gatheringSolids(g, y));
  }
  for (const w of (zone.works ?? []).filter(mine)) {
    const y = terrain.heightAt(w.x, w.z);
    addWorks(statics, mats, w, y);
    solids.push(...worksSolids(w, y));
  }
  for (const c of (zone.corners ?? []).filter((d) => d.set !== undefined && mine(d))) {
    const set = new THREE.Group();
    const y = terrain.heightAt(c.x, c.z);
    const props = addSetPiece(set, mats, c, y, (x, z) => terrain.heightAt(x, z)).map((s): Solid => ({ ...s, of: c.id }));
    const parts = partsOf(set, props);
    solids.push(...props);
    bakeMetricUv(set);
    mergeStatic(set, mats.paintwork);
    // En su propio grupo: `World.warmUp` enciende y apaga los hijos directos del trozo.
    const own = new THREE.Group().add(set);
    own.name = 'set';
    root.add(own);
    sets.set(c.id, new SetPiece(set, parts));
    yield;
  }
  const signals = signalsOf(zone);
  for (const post of signals.posts.filter(mine)) {
    const y = terrain.heightAt(post.x, post.z);
    addSignalPost(statics, mats, post, y);
    solids.push(signalSolids(post, y));
  }
  for (const stop of zone.buses?.stops.filter(mine) ?? []) {
    const y = terrain.heightAt(stop.x, stop.z);
    addBusStop(statics, mats, stop, zone.buses!.lines, y);
    solids.push(...busStopSolids(stop, y));
  }
  for (const m of (zone.monuments ?? []).filter(mine)) {
    yield;
    solids.push(...addMonument(root, mats, m, terrain.heightAt(m.x, m.z), (x, z) => terrain.baseHeightAt(x, z)));
  }
  for (const c of (zone.coaches ?? []).filter(mine)) {
    yield;
    const y = terrain.heightAt(c.x, c.z);
    addCoach(root, mats, c, (x, z) => terrain.heightAt(x, z));
    solids.push(coachSolid(c, y));
  }
  for (const c of (zone.courts ?? []).filter(mine)) {
    addCourt(statics, mats, c, (x, z) => terrain.baseHeightAt(x, z));
    solids.push(...courtSolids(c, terrain.heightAt(c.x, c.z)));
    yield;
  }
  for (const p of zone.pools ?? []) {
    const at = middle(p.poly);
    if (!mine(at)) continue;
    const { y, foot } = poolLevels(p, (x, z) => terrain.drawnHeightAt(x, z));
    addPool(statics, mats, p, y, foot);
    solids.push(...poolSolids(p, y));
  }
  for (const line of streamsOf(zone).lines) addStream(root, line, (x, z) => terrain.drawnHeightAt(x, z), mine);
  if (zone.railway) {
    solids.push(...addRailway(statics, mats, zone.railway, mine, trackBed(zone.decks ?? [], (x, z) => terrain.baseHeightAt(x, z))));
    const { train } = zone.railway;
    if (train && mine({ x: (train.from[0] + train.to[0]) / 2, z: (train.from[1] + train.to[1]) / 2 })) solids.push(...addTrain(statics, mats, train, (x, z) => terrain.baseHeightAt(x, z)));
  }
  addMarkings(statics, mats, (zone.zebras ?? []).filter(mine), sorted(zone.marks ?? [], (m) => m[0], (m) => m[1], key).filter(([x, z, a]) => [-1, 0, 1].every((s) => isRoad(surfaceAt(zone, x + Math.sin(a) * s, z + Math.cos(a) * s)))), (x, z) => terrain.drawnHeightAt(x, z), signals.paint.filter(mine), (zone.buses?.stops ?? []).filter(mine), (x, z) => isRoad(surfaceAt(zone, x, z)), (zone.hatches ?? []).filter((poly) => mine(middle(poly))), sorted(zone.stripes ?? [], (s) => s[0], (s) => s[1], key));
  yield;
  if (zone.urban) {
    const base = (x: number, z: number): number => terrain.drawnHeightAt(x, z);
    const roofed = (x: number, z: number): boolean => zone.mall !== undefined && inMall(zone.mall, x, z);
    addStreetWear({
      parent: statics, mats, zone, box: { x0, z0, x1, z1 }, heightAt: base,
      onRoad: (x, z) => !roofed(x, z) && surfaceAt(zone, x, z) === 'asphalt' && !buried(zone.decks ?? [], base, x, z),
      onPavement: (x, z) => { if (roofed(x, z)) return false; const kind = surfaceAt(zone, x, z); return kind === 'paving' || kind === 'slabs' || kind === 'mosaic'; },
    });
    yield;
  }
  yield* kerbs(statics, x0, z0, x1, z1, zone, terrain, mats, mine);
  const height = (x: number, z: number): number => terrain.heightAt(x, z);
  for (const g of zone.garages.filter((d) => mine(d.bay))) {
    addGarage(statics, mats, g, height);
    solids.push(...garageSolids(g, height));
  }
  for (const d of zone.dealers.filter((o) => mine(o.desk))) {
    addDealer(statics, mats, d, height);
    solids.push(...dealerSolids(d, height));
  }
  for (const item of occluders) solids.push(...item.solids);
  yield;
  yield* plantGarden(root, statics, solids, x0, z0, x1, z1, zone, terrain, mats, mine, trees);
  bakeMetricUv(statics);
  yield;
  yield* mergeStaticSteps(statics, mats.paintwork);
  root.add(statics);
  yield;
  // Nada de esto se mueve: no hace falta rehacer sus matrices en cada fotograma.
  root.updateMatrixWorld(true);
  root.traverse((node) => { node.matrixAutoUpdate = false; });

  const chunk: WorldChunk = {
    grow: () => {
      chunk.grow = null;
      const from = root.children.length;
      addGrass(root, x0, z0, x1, z1, zone, terrain, mats);
      for (const patch of root.children.slice(from)) {
        patch.updateMatrixWorld(true);
        patch.traverse((node) => { node.matrixAutoUpdate = false; });
      }
    },
    key,
    root,
    buildings,
    occluders,
    solids,
    sets,
    npcs: zone.npcs.filter((n) => mine(n.waypoints[0]!)),
    pickups: zone.pickups.filter(mine),
  };
  return chunk;
}

/** Pavimento en un punto: gana el último polígono que lo contiene. */
export function surfaceAt(zone: ZoneDef, x: number, z: number): SurfaceKind {
  return kindAt(surfacesNear(zone, x, z), x, z);
}

/** Pavimentos que tocan cada cuadro de la zona: con cientos de calles no se pueden mirar todas en cada consulta. */
const surfaceIndex = new WeakMap<ZoneDef, { cells: Map<string, Paved[]>; ready: Map<string, readonly Paved[]> }>();
/** Lo que se mira más allá del borde de un cuadro al pintar su suelo. */
const SPILL_M = 8;
/** Un barrio entero tiene miles de lados: de estos en adelante, cada cuadro se queda con su recorte. */
const MANY_SIDES = 24;
const NOTHING: readonly Paved[] = [];

/** Un pavimento y su recuadro: casi todos se descartan sin mirar sus lados. */
type Paved = SurfaceDef & Rect;
const framed = (s: SurfaceDef): Paved => {
  let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const p of s.poly) [x0, x1, z0, z1] = [Math.min(x0, p.x), Math.max(x1, p.x), Math.min(z0, p.z), Math.max(z1, p.z)];
  return { kind: s.kind, poly: s.poly, x0, x1, z0, z1 };
};

export function surfacesNear(zone: ZoneDef, x: number, z: number): readonly Paved[] {
  let index = surfaceIndex.get(zone);
  if (!index) {
    index = { cells: new Map(), ready: new Map() };
    surfaceIndex.set(zone, index);
    for (const surface of zone.surfaces.map(framed)) {
      const { x0, x1, z0, z1 } = surface;
      for (let cx = Math.floor(x0 / CHUNK_M); cx * CHUNK_M < x1; cx += 1) for (let cz = Math.floor(z0 / CHUNK_M); cz * CHUNK_M < z1; cz += 1) {
        const key = chunkKey(cx, cz);
        const cell = index.cells.get(key);
        if (cell) cell.push(surface);
        else index.cells.set(key, [surface]);
      }
    }
  }
  const { cx, cz } = chunkCoordsAt(x, z);
  const key = chunkKey(cx, cz);
  let list = index.ready.get(key);
  if (!list) {
    const [ox, oz] = [cx * CHUNK_M, cz * CHUNK_M];
    // Los bordillos necesitan la calzada entera; de lo demás solo importa qué hay dentro.
    list = (index.cells.get(key) ?? NOTHING).flatMap((s) => {
      if (s.kind === 'asphalt' || s.poly.length < MANY_SIDES) return [s];
      const poly = clipTo(s.poly, ox - SPILL_M, oz - SPILL_M, ox + CHUNK_M + SPILL_M, oz + CHUNK_M + SPILL_M);
      return poly.length < 3 ? [] : [framed({ ...s, poly })];
    });
    index.ready.set(key, list);
  }
  return list;
}

/** Recorte de un polígono a un rectángulo. Dentro de él, lo de dentro y lo de fuera no cambian. */
export function clipTo(poly: readonly Vec2[], x0: number, z0: number, x1: number, z1: number): Vec2[] {
  let out = [...poly];
  for (const [axis, edge, sign] of [['x', x0, 1], ['x', x1, -1], ['z', z0, 1], ['z', z1, -1]] as const) {
    const kept: Vec2[] = [];
    out.forEach((b, i) => {
      const a = out[(i + out.length - 1) % out.length]!;
      const [da, db] = [(a[axis] - edge) * sign, (b[axis] - edge) * sign];
      if (da >= 0 !== db >= 0) { const t = da / (da - db); kept.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }); }
      if (db >= 0) kept.push(b);
    });
    out = kept;
  }
  return out;
}

function kindAt(surfaces: readonly Paved[], x: number, z: number): SurfaceKind {
  for (let i = surfaces.length - 1; i >= 0; i -= 1) {
    const s = surfaces[i]!;
    if (x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1 && pointInPolygon(x, z, s.poly)) return s.kind;
  }
  return 'soil';
}

/** Bordillos de las aceras y de las isletas del trozo. */
function* kerbs(parent: THREE.Object3D, x0: number, z0: number, x1: number, z1: number, zone: ZoneDef, terrain: Terrain, mats: Materials, mine: (p: Vec2) => boolean): Generator<void, void, void> {
  if (!zone.urban) return;
  const zebras = (zone.zebras ?? []).filter((z) => z.x > x0 - 20 && z.x < x1 + 20 && z.z > z0 - 20 && z.z < z1 + 20);
  const height = (x: number, z: number): number => terrain.baseHeightAt(x, z);
  // En campo abierto la carretera muere en la cuneta: solo hay bordillo donde hay acera.
  const town = (x: number, z: number): boolean => !zone.settled || zone.settled.some((s) => x > s.x0 - 40 && x < s.x1 + 40 && z > s.z0 - 40 && z < s.z1 + 40);
  const onto = (x: number, z: number): boolean => {
    const floor = surfaceAt(zone, x, z);
    return !isRoad(floor) && (floor === 'paving' || floor === 'slabs' || town(x, z)) && !buried(zone.decks ?? [], height, x, z);
  };
  for (const { kind, poly } of surfacesNear(zone, (x0 + x1) / 2, (z0 + z1) / 2)) {
    if (kind !== 'asphalt') continue;
    addKerbs(parent, mats, kerbLines(poly, { x0, x1, z0, z1 }), zebras, height, onto);
    yield;
  }
  for (const { poly, bars } of zone.islets ?? []) if (mine(middle(poly))) addKerbs(parent, mats, kerbLines([...poly, poly[0]!], null, true), [], height, () => true, bars);
}

const isEarth = (kind: SurfaceKind): boolean => kind === 'soil' || kind === 'field' || kind === 'sand';

/** Especies que siempre tienen hojas secas al pie, y de qué color. */
const LITTER: Partial<Record<TreeKind, readonly [number, number]>> = { plane: [0x7a5a2c, 0xb99148], sophora: [0xa08a3c, 0xd0ba60], plum: [0x4a1c28, 0x8a3c46], holm: [0x4c3f28, 0x7c6a42] };

/** Setos, arbustos, flores, macetas, hierbajos y lo que cuelga de las tapias. */
function* plantGarden(root: THREE.Group, statics: THREE.Object3D, solids: Solid[], x0: number, z0: number, x1: number, z1: number, zone: ZoneDef, terrain: Terrain, mats: Materials, mine: (p: Vec2) => boolean, trees: readonly TreeDef[]): Generator<void, void, void> {
  const garden = new Garden(mats, statics, (x, z) => terrain.heightAt(x, z));
  const key = chunkKey(Math.floor(x0 / CHUNK_M), Math.floor(z0 / CHUNK_M));
  for (const [i, s] of sorted(zone.shrubs ?? [], (s) => s.x, (s) => s.z, key).entries()) {
    garden.shrub(s);
    if (i % 6 === 5) yield;
  }
  yield;
  for (const h of sorted(zone.hedges ?? [], (o) => o.line[0]!.x, (o) => o.line[0]!.z, key)) {
    garden.hedge(h);
    yield;
  }
  if (zone.urban) {
    for (const wall of sorted(zone.walls, (w) => w.a.x, (w) => w.a.z, key)) if (!wall.bare) garden.overWall(wall);
    // Setos, hiedras y buganvillas que asoman por las verjas de las casas.
    for (const [code, x, z, dx, dz] of sorted(zone.fences ?? [], (f) => f[1]! / 100, (f) => f[2]! / 100, key)) {
      if (FENCES[code!] !== 'railed') continue;
      const a = { x: x! / 100, z: z! / 100 };
      const b = { x: a.x + dx! / 100, z: a.z + dz! / 100 };
      const top = (p: Vec2): number => terrain.heightAt(p.x, p.z) + RAILED_M;
      garden.overWall({ a, b, thick: 0.3, y0: 0, topA: top(a), topB: top(b) });
    }
    yield;
    for (const { poly, paved, bars } of zone.islets ?? []) {
      if (paved || !bars) continue;
      const [xs, zs] = [poly.map((p) => p.x), poly.map((p) => p.z)];
      const [u0, w0, u1, w1] = [Math.max(x0, Math.min(...xs)), Math.max(z0, Math.min(...zs)), Math.min(x1, Math.max(...xs)), Math.min(z1, Math.max(...zs))];
      if (u0 >= u1 || w0 >= w1) continue;
      // De los miles de árboles, los que pueden tocarla: se pregunta por cada mata.
      const trunks = zone.trees.filter((t) => t.x > u0 - 1 && t.x < u1 + 1 && t.z > w0 - 1 && t.z < w1 + 1);
      // Lo que cae en este trozo, sin pisar el bordillo ni los troncos.
      garden.bedding((x, z) => mine({ x, z }) && pointInPolygon(x, z, poly) && toEdge({ x, z }, poly) > 0.45 && trunks.every((t) => Math.hypot(t.x - x, t.z - z) > 0.6), u0, w0, u1, w1);
    }
    yield;
    for (const { def: d } of lotsIn(zone, key)) {
      const style = d.flats?.style;
      if (!style) continue;
      if (style !== 'rampart' && style !== 'tower' && d.id % 5 < 2) for (const portal of portalsOf(d.id)) if (!isRoad(surfaceAt(zone, portal.x, portal.z))) garden.doorPots(portal, d.id);
      d.poly.forEach((a, i) => {
        const b = d.poly[(i + 1) % d.poly.length]!;
        if ((d.flats?.seen[i] ?? -1) === 0 && (d.id + i) % 3 === 0 && Math.hypot(b.x - a.x, b.z - a.z) > 2) garden.weeds(a, b, d.id * 31 + i);
      });
    }
    yield;
    for (const t of trees) {
      const tints = LITTER[t.kind];
      if (tints) garden.litter(t.x, t.z, 2.4 * t.size, tints, t.id);
    }
    const rnd = mulberry32(Math.round(x0) * 7 + Math.round(z0) * 3 + 5);
    const spots: Vec2[] = [];
    for (let i = 0; i < 150; i += 1) {
      const p = { x: x0 + rnd() * (x1 - x0), z: z0 + rnd() * (z1 - z0) };
      if (Math.sin(p.x * 0.4) + Math.sin(p.z * 0.33 + 1) > 0.3 && surfaceAt(zone, p.x, p.z) === 'soil') spots.push(p);
    }
    garden.daisies(spots, Math.round(x0 + z0));
  }
  solids.push(...garden.solids);
  garden.finish(root);
  yield;
}

/** Metros de un punto al borde de un recinto. */
function toEdge(p: Vec2, poly: readonly Vec2[]): number {
  return Math.min(...poly.map((a, i) => {
    const b = poly[(i + 1) % poly.length]!;
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t);
  }));
}

function addGrass(root: THREE.Group, x0: number, z0: number, x1: number, z1: number, zone: ZoneDef, terrain: Terrain, mats: Materials): void {
  const blocks = lotsOf(zone).filter((l) => l.x1 > x0 - 60 && l.x0 < x1 + 60 && l.z1 > z0 - 60 && l.z0 < z1 + 60).map((l) => l.def).filter(({ poly }) => poly.some((p) => p.x > x0 - 60 && p.x < x1 + 60 && p.z > z0 - 60 && p.z < z1 + 60));
  // Solo lo que cae cerca: se pregunta por cada mata.
  const near = (x: number, z: number, reach: number): boolean => x > x0 - reach && x < x1 + reach && z > z0 - reach && z < z1 + reach;
  const steps = zone.steps.filter((s) => near(s.x, s.z, Math.hypot(s.width, s.length)));
  const buildings = [...zone.buildings, ...(zone.villas ?? [])].filter((b) => near(b.x0, b.z0, 40));
  const walls = zone.walls.filter((w) => near(w.a.x, w.a.z, 40 + Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z) + w.thick)).map((w) => segmentPolygon(w.a, w.b, w.thick + 0.7)).filter((poly) => poly.some((p) => near(p.x, p.z, 40)));
  const monuments = (zone.monuments ?? []).filter((m) => near(m.x, m.z, m.r + 1));
  const blocked = (x: number, z: number): boolean =>
    (zone.mall !== undefined && inMall(zone.mall, x, z)) ||
    blocks.some((b) => pointInPolygon(x, z, b.poly)) ||
    steps.some((s) => Math.abs(x - s.x) < s.width / 2 + 0.3 && Math.abs(z - s.z) < s.length / 2 + 0.3) ||
    buildings.some((b) => {
      const p = worldToLocal(b, x, z);
      return p.x > b.x0 - 0.35 && p.x < b.x0 + b.w + 0.35 && p.z > b.z0 - 0.35 && p.z < b.z0 + b.d + 0.35;
    });
  const wallNear = (x: number, z: number): boolean =>
    walls.some((poly) => pointInPolygon(x, z, poly));
  const heightAt = (x: number, z: number): number => terrain.baseHeightAt(x, z);
  const flooded = (x: number, z: number): boolean => (streamsOf(zone).levelAt(x, z) ?? -Infinity) > heightAt(x, z) + 0.05;
  const area = { x0, z0, x1, z1 };
  const seed = x0 * 31 + z0 * 7 + 900;
  // A rodales, y más cerrada al pie de los muros.
  const wild = (x: number, z: number): number => (wallNear(x, z) ? 0.95 : Math.sin(x * 0.7 + z * 0.31) + Math.sin(z * 0.83 - x * 0.27) > 0.2 ? 0.85 : 0.18);
  if (!zone.urban) {
    scatterGrass(root, mats, area, 3.2, seed, heightAt, ({ x, z }) => (surfaceAt(zone, x, z) !== 'soil' || blocked(x, z) ? 0 : wild(x, z)));
    return;
  }
  // Césped corto en los jardines, y pasto alto y seco en el campo.
  scatterGrass(root, mats, area, 4, seed, heightAt, ({ x, z }) => (surfaceAt(zone, x, z) !== 'soil' || blocked(x, z) || monuments.some((m) => Math.hypot(m.x - x, m.z - z) < m.r + 0.3) ? 0 : 0.92), 0xaef076, 0.3, 0.62);
  scatterGrass(root, mats, area, 2.2, seed + 1, heightAt, ({ x, z }) => (surfaceAt(zone, x, z) !== 'field' || blocked(x, z) || flooded(x, z) || buried(zone.decks ?? [], heightAt, x, z) ? 0 : wild(x, z)), 0xe6d49a, 0.95);
}

const MASK = 256;
/** Muestras por lado en cada texel del borde de un pavimento, y texels de margen que miran al chunk vecino. */
const FINE = 3;
const MARGIN = 2;
export const KINDS: readonly SurfaceKind[] = ['soil', 'slabs', 'paving', 'setts', 'sand', 'asphalt', 'mosaic', 'cobble', 'field', 'pavers'];
/** Canales de cada pavimento: R losas, G acera, B adoquín; R y B juntos, asfalto; R y G, el mosaico del paseo; G y B, el campo; los tres, adoquín gris a ras. */
const CHANNELS: Record<SurfaceKind, readonly [number, number, number]> = {
  soil: [0, 0, 0], sand: [0, 0, 0], slabs: [1, 0, 0], paving: [0, 1, 0], setts: [0, 0, 1], asphalt: [1, 0, 1], mosaic: [1, 1, 0], cobble: [0, 0, 1], field: [0, 1, 1], pavers: [1, 1, 1],
};

/** Un pavimento cortado por una línea de este a oeste: dónde la cruzan sus lados. */
interface Crossed { kind: number; x0: number; x1: number; cuts: number[] }

/** Los que toca esa línea, de arriba abajo. La cuenta es la de `pointInPolygon`, hecha una vez para toda la fila. */
export function crossed(surfaces: readonly Paved[], z: number): Crossed[] {
  const out: Crossed[] = [];
  for (let n = surfaces.length - 1; n >= 0; n -= 1) {
    const { kind, poly, x0, x1, z0, z1 } = surfaces[n]!;
    if (z < z0 || z > z1) continue;
    const cuts: number[] = [];
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
      const [a, b] = [poly[i]!, poly[j]!];
      if (a.z > z !== b.z > z) cuts.push(((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x);
    }
    out.push({ kind: KINDS.indexOf(kind), x0, x1, cuts });
  }
  return out;
}

/** Pavimento de un punto de la fila, como `kindAt`. */
export function along(row: readonly Crossed[], x: number): number {
  for (const { kind, x0, x1, cuts } of row) {
    if (x < x0 || x > x1) continue;
    let inside = false;
    for (const cut of cuts) if (x < cut) inside = !inside;
    if (inside) return kind;
  }
  return 0;
}

/** Reparto de pavimentos del chunk. En A va el bordillo, o albero si no hay pavimento. Los bordes salen suavizados. */
function* surfaceMask(ox: number, oz: number, zone: ZoneDef): Generator<void, THREE.Texture, void> {
  const near = surfacesNear(zone, ox + 1, oz + 1);
  const span = (MASK + MARGIN * 2) * FINE;
  const step = CHUNK_M / (MASK * FINE);
  /** Los pavimentos que cruza cada fila de muestras. */
  const rows: Crossed[][] = [];
  // Muestras ya hechas: 0 es que falta.
  const memo = new Uint8Array(span * span);
  const sample = (i: number, j: number): number => {
    const k = j * span + i;
    if (memo[k] !== 0) return memo[k]! - 1;
    const x = ox + (i - MARGIN * FINE + 0.5) * step;
    const z = oz + (j - MARGIN * FINE + 0.5) * step;
    const inside = x >= ox && x < ox + CHUNK_M && z >= oz && z < oz + CHUNK_M;
    const kind = inside ? along(rows[j] ??= crossed(near, z), x) : KINDS.indexOf(surfaceAt(zone, x, z));
    memo[k] = kind + 1;
    return kind;
  };
  const wide = MASK + MARGIN * 2;
  const coarse = new Uint8Array(wide * wide);
  for (let j = 0; j < wide; j += 1) {
    for (let i = 0; i < wide; i += 1) coarse[j * wide + i] = sample(i * FINE + 1, j * FINE + 1);
    if (j % 12 === 0) yield;
  }
  /** Cuántas muestras iguales hay desde cada una hacia la derecha, hasta las que abarca un punto. */
  const across = MARGIN * 2 + 1;
  const run = new Uint8Array(wide * wide);
  for (let k = run.length - 1; k >= 0; k -= 1) run[k] = k % wide < wide - 1 && coarse[k] === coarse[k + 1] ? Math.min(across, run[k + 1]! + 1) : 1;
  const kerbed = KINDS.map((kind) => (isRoad(kind) && kind !== 'pavers') || (zone.urban === true && kind === 'soil'));
  const paved = KINDS.map((kind) => kind === 'slabs' || kind === 'paving' || kind === 'mosaic' || kind === 'cobble');
  const data = new Uint8Array(MASK * MASK * 4);
  const reach = MARGIN * FINE;
  for (let j = 0; j < MASK; j += 1) {
    for (let i = 0; i < MASK; i += 1) {
      const k = (j * MASK + i) * 4;
      const own = coarse[(j + MARGIN) * wide + i + MARGIN]!;
      let mixed = false;
      for (let q = 0; q < across && !mixed; q += 1) mixed = coarse[(j + q) * wide + i] !== own || run[(j + q) * wide + i]! < across;
      if (!mixed) {
        const channels = CHANNELS[KINDS[own]!];
        for (let c = 0; c < 3; c += 1) data[k + c] = channels[c]! * 255;
        data[k + 3] = KINDS[own] === 'sand' ? 255 : 0;
        continue;
      }
      const sum = [0, 0, 0, 0];
      for (let q = 0; q < FINE; q += 1) {
        for (let p = 0; p < FINE; p += 1) {
          const u = (i + MARGIN) * FINE + p;
          const v = (j + MARGIN) * FINE + q;
          const kind = sample(u, v);
          const channels = CHANNELS[KINDS[kind]!];
          for (let c = 0; c < 3; c += 1) sum[c]! += channels[c]!;
          const edge = paved[kind] && (kerbed[sample(u - reach, v)] || kerbed[sample(u + reach, v)] || kerbed[sample(u, v - reach)] || kerbed[sample(u, v + reach)]);
          if (edge || KINDS[kind] === 'sand') sum[3]! += 1;
        }
      }
      for (let c = 0; c < 4; c += 1) data[k + c] = Math.round((sum[c]! / (FINE * FINE)) * 255);
    }
    if (j % 16 === 0) yield;
  }
  const texture = dataTexture(data, MASK, false, false);
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  return texture;
}

interface Corner extends Vec2 {
  y: number;
}

/** Lo que queda de un polígono convexo al quitarle otro, también en trozos convexos. */
export function cutOut(poly: Corner[], hole: readonly Vec2[]): Corner[][] {
  const out: Corner[][] = [];
  let rest = poly;
  const turn = Math.sign(hole.reduce((sum, a, i) => sum + a.x * hole[(i + 1) % 4]!.z - hole[(i + 1) % 4]!.x * a.z, 0));
  for (let i = 0; i < hole.length && rest.length > 2; i += 1) {
    const [a, b] = [hole[i]!, hole[(i + 1) % hole.length]!];
    const inside = (p: Vec2): number => ((b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x)) * turn;
    const half = (sign: 1 | -1): Corner[] => rest.flatMap((p, k) => {
      const q = rest[(k + 1) % rest.length]!;
      const [s, t] = [inside(p) * sign, inside(q) * sign];
      const u = s / (s - t);
      return [...(s >= 0 ? [p] : []), ...(s * t < 0 ? [{ x: p.x + (q.x - p.x) * u, y: p.y + (q.y - p.y) * u, z: p.z + (q.z - p.z) * u }] : [])];
    });
    const away = half(-1);
    if (away.length > 2) out.push(away);
    rest = half(1);
  }
  // Si no llega a tocarse, sigue de una pieza.
  return rest.length > 2 ? out : [poly];
}

function* terrainMesh(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  zone: ZoneDef,
  terrain: Terrain,
  mats: Materials,
): Generator<void, THREE.Mesh, void> {
  const { cell, patches = [] } = terrain.grid;
  const nx = Math.round((x1 - x0) / cell);
  const nz = Math.round((z1 - z0) / cell);
  const positions: number[] = [];
  const normals: number[] = [];
  const index: number[] = [];
  const normal = new THREE.Vector3();
  const vertex = (x: number, z: number, y = terrain.gridHeightAt(x, z), eps = cell): void => {
      positions.push(x, y, z);
      // Normal analítica: así no hay costuras de luz entre chunks.
      normal.set(
        terrain.gridHeightAt(x - eps, z) - terrain.gridHeightAt(x + eps, z),
        eps * 2,
        terrain.gridHeightAt(x, z - eps) - terrain.gridHeightAt(x, z + eps),
      ).normalize();
      normals.push(normal.x, normal.y, normal.z);
  };
  for (let j = 0; j <= nz; j += 1) for (let i = 0; i <= nx; i += 1) vertex(x0 + i * cell, z0 + j * cell);
  // Bajo los comercios de los bloques no hay acera: en una calle en cuesta asomaría por su suelo.
  const pits = zone.buildings.filter((b) => b.under).map((b) => [[b.x0, b.z0], [b.x0 + b.w, b.z0], [b.x0 + b.w, b.z0 + b.d], [b.x0, b.z0 + b.d]].map(([x, z]) => localToWorld(b, x!, z!)));
  // Ni bajo las pistas con su propia cota.
  pits.push(...(zone.courts ?? []).filter((c) => c.y !== undefined).map((c) => rectPolygon(c.x, c.z, c.w, c.d, c.angle)));
  // Ni en las naves, que tienen su suelo.
  pits.push(...(zone.halls ?? []).map(hallPolygon));
  const { mall } = zone;
  if (mall) pits.push(...mall.pits.map((r) => mallQuad(mall, r)));
  const wells = (zone.pools ?? []).filter((p) => p.deep).map((p) => p.poly);
  const boxed = pits.map((pit) => ({ pit, x0: Math.min(...pit.map((p) => p.x)), x1: Math.max(...pit.map((p) => p.x)), z0: Math.min(...pit.map((p) => p.z)), z1: Math.max(...pit.map((p) => p.z)) }));
  for (let j = 0; j < nz; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const a = j * (nx + 1) + i;
      const b = a + nx + 1;
      const [cx, cz] = [x0 + (i + 0.5) * cell, z0 + (j + 0.5) * cell];
      const fine = patches.length ? finest(terrain.grid, cx, cz) : terrain.grid;
      if (fine !== terrain.grid) {
        // Recuadro con más detalle: la misma celda, en una cuadrícula menuda.
        const n = Math.round(cell / fine.cell);
        const first = positions.length / 3;
        for (let v = 0; v <= n; v += 1) for (let u = 0; u <= n; u += 1) vertex(x0 + i * cell + u * fine.cell, z0 + j * cell + v * fine.cell, undefined, fine.cell);
        const well = wells.find((poly) => Math.hypot(poly[0]!.x - cx, poly[0]!.z - cz) < 40);
        for (let v = 0; v < n; v += 1) for (let u = 0; u < n; u += 1) {
          const k = first + v * (n + 1) + u;
          if (well) {
            // El vaso de la piscina: el suelo se corta justo en su borde.
            for (const corners of [[k, k + n + 1, k + 1], [k + 1, k + n + 1, k + n + 2]]) {
              const triangle = corners.map((q) => ({ x: positions[q * 3]!, y: positions[q * 3 + 1]!, z: positions[q * 3 + 2]! }));
              for (const piece of cutOut(triangle, well)) {
                const from = positions.length / 3;
                for (const p of piece) vertex(p.x, p.z, p.y, fine.cell);
                for (let q = 2; q < piece.length; q += 1) index.push(from, from + q - 1, from + q);
              }
            }
            continue;
          }
          index.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2);
        }
        continue;
      }
      const near = boxed.filter((o) => cx > o.x0 - cell && cx < o.x1 + cell && cz > o.z0 - cell && cz < o.z1 + cell).map((o) => o.pit);
      if (near.length === 0) {
        index.push(a, b, a + 1, a + 1, b, b + 1);
        continue;
      }
      for (const corners of [[a, b, a + 1], [a + 1, b, b + 1]]) {
        const triangle = corners.map((k) => ({ x: positions[k * 3]!, y: positions[k * 3 + 1]!, z: positions[k * 3 + 2]! }));
        for (const piece of near.reduce<Corner[][]>((left, pit) => left.flatMap((p) => cutOut(p, pit)), [triangle])) {
          const first = positions.length / 3;
          for (const p of piece) vertex(p.x, p.z, p.y);
          for (let k = 2; k < piece.length; k += 1) index.push(first, first + k - 1, first + k);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(index);
  const ox = Math.floor(x0 / CHUNK_M) * CHUNK_M;
  const oz = Math.floor(z0 / CHUNK_M) * CHUNK_M;
  const mesh = new THREE.Mesh(geometry, mats.terrain(yield* surfaceMask(ox, oz, zone), new THREE.Vector2(ox, oz), CHUNK_M, zone.urban));
  mesh.name = 'terrain';
  mesh.receiveShadow = true;
  return mesh;
}
