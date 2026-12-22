import * as THREE from 'three';
import { pointInPolygon, segmentPolygon, type Vec2 } from '../core/geom';
import { mergeStatic } from '../render/merge';
import type { Materials } from '../render/materials';
import { Building } from './building';
import { addSteps, addWall, Arcade, Block, propColliders, addBench, addLamp, type Solid } from './structures';
import type { Terrain } from './terrain';
import type { NpcSpawn, PickupSpawn, ZoneDef } from './zone';

/** Lado del chunk en metros. La rejilla es fija y vale para cualquier zona. */
export const CHUNK_M = 32;

export interface WorldChunk {
  key: string;
  root: THREE.Group;
  buildings: Building[];
  /** Volúmenes macizos que pueden tapar al jugador (manzanas y soportales). */
  occluders: (Block | Arcade)[];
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
  const occluders: (Block | Arcade)[] = [
    ...zone.blocks.filter((d) => mine(d.poly[0]!)).map((d) => new Block(mats, d)),
    ...zone.arcades.filter(mine).map((d) => new Arcade(mats, d)),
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
  for (const item of occluders) solids.push(...item.solids);
  mergeStatic(statics);
  root.add(statics);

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
  const colors: number[] = [];
  const index: number[] = [];
  const color = new THREE.Color();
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
      let tone = 0x8b8f78;
      for (const s of zone.surfaces) if (pointInPolygon(x, z, s.poly)) tone = s.color;
      color.set(tone);
      colors.push(color.r, color.g, color.b);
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
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, mats.terrain);
  mesh.name = 'terrain';
  mesh.receiveShadow = true;
  return mesh;
}
