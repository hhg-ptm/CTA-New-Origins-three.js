import * as THREE from 'three';
import type { Building, BuildingDef } from './building';
import type { Materials } from '../render/materials';
import type { CollisionWorld } from '../player/player';
import { FLOOR_M } from '../config';
import { GUNSHOP_INTERACT } from './gunshop';
import {
  buildChunk,
  chunkCoordsAt,
  chunkKey,
  CHUNK_D,
  CHUNK_ORIGIN_X,
  CHUNK_ORIGIN_Z,
  CHUNK_W,
  type ChunkNpcSpawn,
  type ChunkPickupSpawn,
  type WorldChunk,
} from './chunks';

/**
 * Barrio inicial en el chunk (0, 0): una hilera jugable mirando a la cámara y
 * otra de fondo. Los chunks vecinos se generan de forma procedural y determinista.
 */
const FRONT: BuildingDef[] = [
  { id: 1, x0: -15.5, z0: -11.5, w: 5.5, d: 6.5, floors: 2, doorSide: 'zmax', tint: 0xe2c6a6 },
  { id: 2, x0: -9.5, z0: -11.5, w: 6, d: 6.5, floors: 3, doorSide: 'zmax', tint: 0xd9d3c6 },
  { id: 3, x0: -3, z0: -11.5, w: 6, d: 6.5, floors: 2, doorSide: 'zmax', tint: 0xcdd3cc },
  {
    id: 4,
    x0: 3.5,
    z0: -11.5,
    w: 5.5,
    d: 6.5,
    floors: 2,
    doorSide: 'zmax',
    tint: 0xd3bfa4,
    kind: 'gunshop',
    name: 'ARMERÍA',
  },
  { id: 5, x0: 9.5, z0: -11.5, w: 6, d: 6.5, floors: 3, doorSide: 'zmax', tint: 0xd8c9a6 },
];

const BACK: BuildingDef[] = [
  { id: 11, x0: -15, z0: -22, w: 8, d: 7, floors: 3, doorSide: 'zmax', tint: 0xc9c6bd },
  { id: 12, x0: -5.5, z0: -22, w: 9, d: 7, floors: 3, doorSide: 'zmax', tint: 0xd2cabb },
  { id: 13, x0: 4.5, z0: -22, w: 8, d: 7, floors: 3, doorSide: 'zmax', tint: 0xc6cbc4 },
  { id: 14, x0: 13, z0: -22, w: 7, d: 7, floors: 2, doorSide: 'zmax', tint: 0xd6c8b4 },
];

export const SPAWN = { x: 0.4, z: -2.6 } as const;

/** Alturas del cuerpo que se usan para decidir si una casa tapa al jugador. */
const BODY_SAMPLES = [0.08, 0.5, 0.95, 1.4, 1.78] as const;

/** Escenario de pruebas acotado: por ahora solo se juega el chunk inicial. */
const ACTIVE_RADIUS = 0;

export class World implements CollisionWorld {
  readonly root = new THREE.Group();
  buildings: Building[] = [];
  npcSpawns: ChunkNpcSpawn[] = [];
  weaponPickups: ChunkPickupSpawn[] = [];
  /** Ids de edificios atenuados para no tapar al jugador. */
  ghostIds: number[] = [];

  private readonly mats: Materials;
  private readonly sample = new THREE.Vector3();
  private readonly chunks = new Map<string, WorldChunk>();
  private readonly windPivots: { node: THREE.Group; phase: number }[] = [];
  private activeCenterKey = '';

  constructor(mats: Materials) {
    this.mats = mats;
    this.root.name = 'world';
    this.updateChunks(SPAWN.x, SPAWN.z);
  }

  // ------------------------------------------------------------------ chunks

  /**
   * Activa la rejilla 3×3 de chunks alrededor de (x, z) y oculta los lejanos.
   * Devuelve true si cambió el chunk central.
   */
  updateChunks(x: number, z: number): boolean {
    const { cx, cz } = chunkCoordsAt(x, z);
    const centerKey = chunkKey(cx, cz);
    if (centerKey === this.activeCenterKey) return false;
    this.activeCenterKey = centerKey;

    const activeKeys = new Set<string>();
    const nextBuildings: Building[] = [];
    const nextNpcSpawns: ChunkNpcSpawn[] = [];
    const nextPickups: ChunkPickupSpawn[] = [];

    for (let dz = -ACTIVE_RADIUS; dz <= ACTIVE_RADIUS; dz += 1) {
      for (let dx = -ACTIVE_RADIUS; dx <= ACTIVE_RADIUS; dx += 1) {
        const nx = cx + dx;
        const nz = cz + dz;
        const key = chunkKey(nx, nz);
        activeKeys.add(key);

        let chunk = this.chunks.get(key);
        if (!chunk) {
          chunk = buildChunk(nx, nz, this.mats, { front: FRONT, back: BACK });
          this.chunks.set(key, chunk);
          this.root.add(chunk.root);
          chunk.root.traverse((node) => {
            if (node instanceof THREE.Group && node.name === 'wind-crown') {
              this.windPivots.push({ node, phase: Number(node.userData.windPhase) || 0 });
            }
          });
        }
        chunk.root.visible = true;
        nextBuildings.push(...chunk.buildings);
        nextNpcSpawns.push(...chunk.npcs);
        nextPickups.push(...chunk.pickups);
      }
    }

    for (const [key, chunk] of this.chunks) {
      if (!activeKeys.has(key)) chunk.root.visible = false;
    }

    this.buildings = nextBuildings;
    this.npcSpawns = nextNpcSpawns;
    this.weaponPickups = nextPickups;
    return true;
  }

  /** La armería del barrio (edificio 4), o `null` si el chunk activo no la tiene. */
  get gunShop(): Building | null {
    return this.buildings.find((b) => b.def.kind === 'gunshop') ?? null;
  }

  /** True si el jugador está dentro de la armería y frente al mostrador. */
  isAtGunShopCounter(x: number, z: number, floor: number): boolean {
    if (floor !== 0) return false;
    const shop = this.gunShop;
    if (!shop || !shop.contains(x, z)) return false;
    return Math.hypot(x - GUNSHOP_INTERACT.x, z - GUNSHOP_INTERACT.z) <= GUNSHOP_INTERACT.radius;
  }

  activeChunkCount(): number {
    let count = 0;
    for (const chunk of this.chunks.values()) if (chunk.root.visible) count += 1;
    return count;
  }

  /** Balanceo ligero de copas: las raíces siguen quietas y cada árbol lleva
   * una fase estable para evitar que todo el arbolado se mueva al unísono. */
  updateWind(timeSeconds: number): void {
    for (const { node, phase } of this.windPivots) {
      if (!node.visible) continue;
      node.rotation.z = Math.sin(timeSeconds * 0.72 + phase) * 0.035;
      node.rotation.x = Math.sin(timeSeconds * 0.48 + phase * 1.7) * 0.018;
    }
  }

  // ---------------------------------------------------------------- consulta

  contains(x: number, z: number): boolean {
    return this.buildingAt(x, z) !== null;
  }

  buildingAt(x: number, z: number): Building | null {
    for (const b of this.buildings) if (b.contains(x, z)) return b;
    return null;
  }

  /** Plantas del edificio en esa celda (1 fuera de cualquier edificio). */
  maxFloorAt(x: number, z: number): number {
    const b = this.buildingAt(x, z);
    return b ? b.def.floors : 1;
  }

  collide(x: number, z: number, radius: number, floor: number): boolean {
    const minX = CHUNK_ORIGIN_X;
    const maxX = minX + CHUNK_W;
    const minZ = CHUNK_ORIGIN_Z;
    const maxZ = minZ + CHUNK_D;
    if (x - radius < minX || x + radius > maxX || z - radius < minZ || z + radius > maxZ) return true;
    for (const b of this.buildings) if (b.collide(x, z, radius, floor)) return true;
    return false;
  }

  stairHeightAt(x: number, z: number, y: number): number | null {
    const b = this.buildingAt(x, z);
    return b ? b.stairHeightAt(x, z, y) : null;
  }

  occluded(eye: THREE.Vector3, dir: THREE.Vector3): boolean {
    for (const b of this.buildings) if (b.occluded(eye, dir)) return true;
    return false;
  }

  showSolid(): void {
    this.ghostIds = [];
    for (const b of this.buildings) b.showSolid();
  }

  updateCutaway(
    px: number,
    pz: number,
    floor: number,
    eye: THREE.Vector3,
    dir: THREE.Vector3,
  ): number {
    const own = this.buildingAt(px, pz);
    const ghosts = new Set<Building>();
    // Estilo Project Zomboid: tanto en la calle como dentro de otro edificio, se
    // lanzan rayos desde varios puntos del cuerpo hacia la cámara. Cualquier
    // edificio (distinto del propio) que tape al personaje se vuelve translúcido
    // sin revelar su interior, dejando ver al personaje real detrás sin silueta.
    for (const height of BODY_SAMPLES) {
      this.sample.set(px, floor * FLOOR_M + height, pz);
      for (const b of this.buildings) {
        if (b === own) continue;
        if (b.hitDistance(this.sample, dir) !== null) ghosts.add(b);
      }
    }
    this.ghostIds = [...ghosts].map((b) => b.def.id);

    let cuts = 0;
    for (const b of this.buildings) {
      cuts += b.updateCutaway(b.contains(px, pz), floor, eye, dir, ghosts.has(b));
    }
    return cuts;
  }
}
