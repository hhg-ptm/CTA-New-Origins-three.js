import * as THREE from 'three';
import { pointInPolygon, segmentPolygon, type Vec2 } from '../core/geom';
import { mergeStatic } from '../render/merge';
import { bakeMetricUv, type Materials } from '../render/materials';
import { Building, worldToLocal } from './building';
import { addSteps, addWall, Arcade, Block, propColliders, addBench, addGathering, addLamp, gatheringSolids, type Solid } from './structures';
import { addDealer, addGarage, dealerSolids, garageSolids } from './premises';
import type { Terrain } from './terrain';
import type { NpcSpawn, PickupSpawn, SurfaceDef, SurfaceKind, ZoneDef } from './zone';
import { scatterGrass, Tree } from './vegetation';
import { dataTexture } from '../render/textures';

/** Lado del chunk en metros. La rejilla es fija y vale para cualquier zona. */
export const CHUNK_M = 32;

export interface WorldChunk {
  key: string;
  root: THREE.Group;
  buildings: Building[];
  /** Volúmenes que pueden tapar al jugador (manzanas, soportales y árboles). */
  occluders: (Block | Arcade | Tree)[];
  solids: Solid[];
  npcs: NpcSpawn[];
  pickups: PickupSpawn[];
}

export function chunkCoordsAt(x: number, z: number): { cx: number; cz: number } {
  return { cx: Math.floor(x / CHUNK_M), cz: Math.floor(z / CHUNK_M) };
}

export function chunkKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

/** Construye lo que la zona tiene en un chunk, o `null` si queda fuera del terreno. */
export function buildChunk(cx: number, cz: number, zone: ZoneDef, terrain: Terrain, mats: Materials): WorldChunk | null {
  const { grid } = terrain;
  const x0 = Math.max(cx * CHUNK_M, grid.x0);
  const z0 = Math.max(cz * CHUNK_M, grid.z0);
  const x1 = Math.min((cx + 1) * CHUNK_M, grid.x0 + (grid.nx - 1) * grid.cell);
  const z1 = Math.min((cz + 1) * CHUNK_M, grid.z0 + (grid.nz - 1) * grid.cell);
  if (x1 <= x0 || z1 <= z0) return null;

  const key = chunkKey(cx, cz);
  /** Cada objeto pertenece al chunk donde cae su punto de referencia. */
  const mine = (p: Vec2): boolean => {
    const c = chunkCoordsAt(p.x, p.z);
    return c.cx === cx && c.cz === cz;
  };
  const root = new THREE.Group();
  root.name = `chunk-${key}`;
  root.add(terrainMesh(x0, z0, x1, z1, zone, terrain, mats));

  const buildings = zone.buildings
    .filter((d) => mine({ x: d.x0 + d.w / 2, z: d.z0 + d.d / 2 }))
    .map((d) => new Building(mats, d));
  const occluders: (Block | Arcade | Tree)[] = [
    ...zone.blocks.filter((d) => mine(d.poly[0]!)).map((d) => new Block(mats, d)),
    ...zone.arcades.filter(mine).map((d) => new Arcade(mats, d)),
    ...zone.trees.filter(mine).map((d) => new Tree(mats, d, terrain.heightAt(d.x, d.z))),
  ];
  for (const item of [...buildings, ...occluders]) root.add(item.root);

  const solids: Solid[] = [];
  const statics = new THREE.Group();
  for (const wall of zone.walls) {
    if (!mine(wall.a)) continue;
    addWall(statics, mats, wall);
    solids.push({ poly: segmentPolygon(wall.a, wall.b, wall.thick), top: Math.max(wall.topA, wall.topB) });
  }
  for (const steps of zone.steps) if (mine(steps)) addSteps(statics, mats, steps);
  const lamps = zone.lamps.filter(mine);
  const benches = zone.benches.filter(mine);
  for (const lamp of lamps) addLamp(statics, mats, lamp, terrain.heightAt(lamp.x, lamp.z));
  for (const bench of benches) addBench(statics, mats, bench, terrain.heightAt(bench.x, bench.z));
  solids.push(...propColliders(lamps, benches, terrain));
  for (const g of zone.gatherings.filter(mine)) {
    const y = terrain.heightAt(g.x, g.z);
    addGathering(statics, mats, g, y);
    solids.push(...gatheringSolids(g, y));
  }
  for (const g of zone.garages.filter((d) => mine(d.bay))) {
    const y = terrain.heightAt(g.bay.x, g.bay.z);
    addGarage(statics, mats, g, y);
    solids.push(...garageSolids(g, y));
  }
  for (const d of zone.dealers.filter((o) => mine(o.desk))) {
    const y = terrain.heightAt(d.desk.x, d.desk.z);
    addDealer(statics, mats, d, y);
    solids.push(...dealerSolids(d, y));
  }
  for (const item of occluders) solids.push(...item.solids);
  bakeMetricUv(statics);
  mergeStatic(statics, mats.paintwork);
  root.add(statics);
  addGrass(root, x0, z0, x1, z1, zone, terrain, mats);
  // Nada de esto se mueve: no hace falta rehacer sus matrices en cada fotograma.
  root.updateMatrixWorld(true);
  root.traverse((node) => { node.matrixAutoUpdate = false; });

  return {
    key,
    root,
    buildings,
    occluders,
    solids,
    npcs: zone.npcs.filter((n) => mine(n.waypoints[0]!)),
    pickups: zone.pickups.filter(mine),
  };
}

/** Pavimento en un punto: gana el último polígono que lo contiene. */
export function surfaceAt(zone: ZoneDef, x: number, z: number): SurfaceKind {
  return kindAt(zone.surfaces, x, z);
}

function kindAt(surfaces: readonly SurfaceDef[], x: number, z: number): SurfaceKind {
  for (let i = surfaces.length - 1; i >= 0; i -= 1) if (pointInPolygon(x, z, surfaces[i]!.poly)) return surfaces[i]!.kind;
  return 'soil';
}

function addGrass(root: THREE.Group, x0: number, z0: number, x1: number, z1: number, zone: ZoneDef, terrain: Terrain, mats: Materials): void {
  const blocked = (x: number, z: number): boolean =>
    zone.blocks.some((b) => pointInPolygon(x, z, b.poly)) ||
    zone.steps.some((s) => Math.abs(x - s.x) < s.width / 2 + 0.3 && Math.abs(z - s.z) < s.length / 2 + 0.3) ||
    zone.buildings.some((b) => {
      const p = worldToLocal(b, x, z);
      return p.x > b.x0 - 0.35 && p.x < b.x0 + b.w + 0.35 && p.z > b.z0 - 0.35 && p.z < b.z0 + b.d + 0.35;
    });
  const wallNear = (x: number, z: number): boolean =>
    zone.walls.some((w) => pointInPolygon(x, z, segmentPolygon(w.a, w.b, w.thick + 0.7)));
  scatterGrass(root, mats, { x0, z0, x1, z1 }, 3.2, x0 * 31 + z0 * 7 + 900, (x, z) => terrain.baseHeightAt(x, z), ({ x, z }) => {
    if (blocked(x, z)) return 0;
    if (surfaceAt(zone, x, z) !== 'soil') return 0;
    // A rodales, y más cerrada al pie de los muros.
    const patch = Math.sin(x * 0.7 + z * 0.31) + Math.sin(z * 0.83 - x * 0.27);
    return wallNear(x, z) ? 0.95 : patch > 0.2 ? 0.85 : 0.18;
  });
}

const MASK = 256;

/** Reparto de pavimentos del chunk: R losas, G acera, B adoquín, A bordillo, o albero si no hay pavimento. */
function surfaceMask(ox: number, oz: number, zone: ZoneDef): THREE.Texture {
  // Solo los pavimentos que tocan este chunk.
  const near = zone.surfaces.filter(({ poly }) => {
    const xs = poly.map((p) => p.x);
    const zs = poly.map((p) => p.z);
    return Math.min(...xs) < ox + CHUNK_M && Math.max(...xs) > ox && Math.min(...zs) < oz + CHUNK_M && Math.max(...zs) > oz;
  });
  const kinds: SurfaceKind[] = new Array(MASK * MASK);
  for (let j = 0; j < MASK; j += 1) {
    for (let i = 0; i < MASK; i += 1) {
      kinds[j * MASK + i] = kindAt(near, ox + ((i + 0.5) / MASK) * CHUNK_M, oz + ((j + 0.5) / MASK) * CHUNK_M);
    }
  }
  const data = new Uint8Array(MASK * MASK * 4);
  const at = (i: number, j: number): SurfaceKind =>
    kinds[Math.min(MASK - 1, Math.max(0, j)) * MASK + Math.min(MASK - 1, Math.max(0, i))]!;
  for (let j = 0; j < MASK; j += 1) {
    for (let i = 0; i < MASK; i += 1) {
      const kind = at(i, j);
      const k = (j * MASK + i) * 4;
      data[k] = kind === 'slabs' ? 255 : 0;
      data[k + 1] = kind === 'paving' ? 255 : 0;
      data[k + 2] = kind === 'setts' ? 255 : 0;
      const paved = kind === 'slabs' || kind === 'paving';
      const edge = paved && (at(i - 2, j) === 'setts' || at(i + 2, j) === 'setts' || at(i, j - 2) === 'setts' || at(i, j + 2) === 'setts');
      data[k + 3] = edge || kind === 'sand' ? 255 : 0;
    }
  }
  const texture = dataTexture(data, MASK, false, false);
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  return texture;
}

function terrainMesh(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  zone: ZoneDef,
  terrain: Terrain,
  mats: Materials,
): THREE.Mesh {
  const cell = terrain.grid.cell;
  const nx = Math.round((x1 - x0) / cell);
  const nz = Math.round((z1 - z0) / cell);
  const positions: number[] = [];
  const normals: number[] = [];
  const index: number[] = [];
  const normal = new THREE.Vector3();
  for (let j = 0; j <= nz; j += 1) {
    for (let i = 0; i <= nx; i += 1) {
      const x = x0 + i * cell;
      const z = z0 + j * cell;
      positions.push(x, terrain.baseHeightAt(x, z), z);
      // Normal analítica: así no hay costuras de luz entre chunks.
      normal.set(
        terrain.baseHeightAt(x - cell, z) - terrain.baseHeightAt(x + cell, z),
        cell * 2,
        terrain.baseHeightAt(x, z - cell) - terrain.baseHeightAt(x, z + cell),
      ).normalize();
      normals.push(normal.x, normal.y, normal.z);
    }
  }
  for (let j = 0; j < nz; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const a = j * (nx + 1) + i;
      const b = a + nx + 1;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(index);
  const ox = Math.floor(x0 / CHUNK_M) * CHUNK_M;
  const oz = Math.floor(z0 / CHUNK_M) * CHUNK_M;
  const mesh = new THREE.Mesh(geometry, mats.terrain(surfaceMask(ox, oz, zone), new THREE.Vector2(ox, oz), CHUNK_M));
  mesh.name = 'terrain';
  mesh.receiveShadow = true;
  return mesh;
}
