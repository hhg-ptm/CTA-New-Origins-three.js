import * as THREE from 'three';
import { FLOOR_M } from '../config';
import { circleHitsPolygon, segmentHitsPrism, segmentPolygon, type Vec2 } from '../core/geom';
import type { CollisionWorld } from '../player/player';
import type { Materials } from '../render/materials';
import { worldToLocal, type Building } from './building';
import { buildChunk, CHUNK_M, chunkCoordsAt, chunkKey, chunkSteps, isHuge, surfaceAt, type WorldChunk } from './chunks';
import { isShop, SHOP_PLAN, SHOP_REACH } from './shops';
import { Backdrop } from './backdrop';
import { Block, type Solid } from './structures';
import { Terrain } from './terrain';
import type { NpcSpawn, PickupSpawn, SurfaceKind, ZoneDef } from './zone';

/** Alturas del cuerpo que se usan para decidir si algo tapa al jugador. */
const BODY_SAMPLES = [0.2, 0.95, 1.7] as const;
const ROOM_SAMPLES = [[2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]] as const;
/** Chunks activos alrededor del jugador en cada dirección. */
const ACTIVE_RADIUS = 2;
/** Celda del índice de choques y mayor radio que se consulta con él. */
const CELL = 1.5;
const CELL_REACH = 1.2;
/** Tiempo que un volumen sigue atenuado tras dejar de tapar, para no parpadear. */
const GHOST_HOLD_MS = 180;
/** A esta distancia de la puerta de un local se monta su interior. */
const NEAR_SHOP_M = 5;
/** Lejos de una casa forzada, su puerta vuelve a tener llave y el interior se desmonta. */
const RELOCK_M = 40;

export class World implements CollisionWorld {
  readonly root = new THREE.Group();
  readonly zone: ZoneDef;
  readonly terrain: Terrain;
  buildings: Building[] = [];
  npcSpawns: NpcSpawn[] = [];
  weaponPickups: PickupSpawn[] = [];
  /** Ids de los volúmenes atenuados para no tapar al jugador. */
  ghostIds: number[] = [];

  readonly mats: Materials;
  private readonly sample = new THREE.Vector3();
  private readonly dir = new THREE.Vector3();
  private readonly chunks = new Map<string, WorldChunk | null>();
  private active: WorldChunk[] = [];
  private readonly ghostUntil = new Map<number, number>();
  /** Qué edificios y obstáculos tocan cada celda; se rellena al consultarla. */
  private readonly near = new Map<number, { buildings: Building[]; solids: Solid[] }>();
  private activeCenterKey = '';
  /** Los que entraron en el último cambio. */
  activated: readonly string[] = [];
  /** Edificios demasiado grandes para repartirlos: siempre cargados. */
  private readonly huge: WorldChunk | null;
  private readonly backdrop: Backdrop | null;
  /** Chunks activos que todavía no están hechos: entre tanto se ve el volumen liso del fondo. */
  private readonly late = new Set<string>();
  /** Chunk que se está preparando antes de que haga falta. */
  private making: { key: string; work: Generator<void, WorldChunk | null, void> } | null = null;
  private readonly wallPrisms: { poly: Vec2[]; top: number }[];

  constructor(mats: Materials, zone: ZoneDef) {
    this.mats = mats;
    this.zone = zone;
    this.terrain = new Terrain(zone.terrain, zone.steps);
    this.wallPrisms = zone.walls.map((w) => ({ poly: segmentPolygon(w.a, w.b, w.thick), top: Math.min(w.topA, w.topB) }));
    this.root.name = 'world';
    this.huge = this.buildHuge();
    this.backdrop = zone.urban ? new Backdrop(mats, zone, this.terrain) : null;
    if (this.backdrop) this.root.add(this.backdrop.root);
    this.updateChunks(zone.spawn.x, zone.spawn.z);
  }

  // ------------------------------------------------------------------ chunks

  private buildHuge(): WorldChunk | null {
    const occluders = this.zone.blocks.filter((d) => isHuge(d.poly)).map((d) => new Block(this.mats, d));
    if (occluders.length === 0) return null;
    const root = new THREE.Group();
    root.name = 'chunk-huge';
    for (const o of occluders) root.add(o.root);
    root.updateMatrixWorld(true);
    root.traverse((node) => { node.matrixAutoUpdate = false; });
    this.root.add(root);
    return { key: 'huge', root, buildings: [], occluders, solids: occluders.flatMap((o) => o.solids), npcs: [], pickups: [] };
  }

  private keep(key: string, chunk: WorldChunk | null): void {
    this.chunks.set(key, chunk);
    if (!chunk) return;
    chunk.root.visible = false;
    this.root.add(chunk.root);
  }

  /** Prepara con tiempo los chunks a los que se acerca (x, z), sin pasar de `budget` ms. True si ya están todos. */
  prefetch(x: number, z: number, budget: number): boolean {
    const until = performance.now() + budget;
    while (performance.now() < until) {
      if (!this.making) {
        const { cx, cz } = chunkCoordsAt(x, z);
        let best: { cx: number; cz: number; d: number } | null = null;
        for (let dz = -ACTIVE_RADIUS - 1; dz <= ACTIVE_RADIUS + 1; dz += 1) {
          for (let dx = -ACTIVE_RADIUS - 1; dx <= ACTIVE_RADIUS + 1; dx += 1) {
            if (this.chunks.has(chunkKey(cx + dx, cz + dz))) continue;
            const d = Math.hypot((cx + dx + 0.5) * CHUNK_M - x, (cz + dz + 0.5) * CHUNK_M - z);
            if (!best || d < best.d) best = { cx: cx + dx, cz: cz + dz, d };
          }
        }
        if (!best) return true;
        this.making = { key: chunkKey(best.cx, best.cz), work: chunkSteps(best.cx, best.cz, this.zone, this.terrain, this.mats) };
      }
      const step = this.making.work.next();
      if (!step.done) continue;
      if (!this.chunks.has(this.making.key)) {
        this.keep(this.making.key, step.value);
        if (this.late.delete(this.making.key)) this.activeCenterKey = '';
      }
      this.making = null;
    }
    return false;
  }

  /** Activa los chunks cercanos a (x, z). Devuelve true si cambió el central. */
  updateChunks(x: number, z: number): boolean {
    const { cx, cz } = chunkCoordsAt(x, z);
    const centerKey = chunkKey(cx, cz);
    if (centerKey === this.activeCenterKey) return false;
    this.activeCenterKey = centerKey;

    const first = this.active.length === 0;
    const before = new Set(this.active);
    this.late.clear();
    this.active = [];
    for (let dz = -ACTIVE_RADIUS; dz <= ACTIVE_RADIUS; dz += 1) {
      for (let dx = -ACTIVE_RADIUS; dx <= ACTIVE_RADIUS; dx += 1) {
        const key = chunkKey(cx + dx, cz + dz);
        let chunk = this.chunks.get(key);
        // Los del borde pueden esperar si detrás hay algo que los tape; los de al lado, no.
        if (chunk === undefined && this.backdrop && !first && Math.max(Math.abs(dx), Math.abs(dz)) === ACTIVE_RADIUS) {
          this.late.add(key);
          continue;
        }
        if (chunk === undefined) {
          chunk = buildChunk(cx + dx, cz + dz, this.zone, this.terrain, this.mats);
          this.keep(key, chunk);
        }
        if (chunk) this.active.push(chunk);
      }
    }
    for (const chunk of this.chunks.values()) if (chunk) chunk.root.visible = this.active.includes(chunk);
    this.activated = this.active.filter((c) => !before.has(c)).map((c) => c.key);
    if (this.huge) this.active.push(this.huge);
    this.backdrop?.hide(this.active.map((c) => c.key));
    this.buildings = this.active.flatMap((c) => c.buildings);
    this.npcSpawns = this.active.flatMap((c) => c.npcs);
    this.weaponPickups = this.active.flatMap((c) => c.pickups);
    this.near.clear();
    return true;
  }

  activeChunkCount(): number {
    return this.active.length;
  }

  get gunShop(): Building | null {
    return this.buildings.find((b) => b.def.kind === 'gunshop') ?? null;
  }

  /** Local ante cuyo mostrador está ese punto, o `null`. */
  shopAt(x: number, z: number, floor: number): Building | null {
    if (floor !== 0) return null;
    const shop = this.buildingAt(x, z);
    if (!shop || !isShop(shop.def.kind)) return null;
    const { client } = SHOP_PLAN[shop.def.kind];
    const p = worldToLocal(shop.def, x, z);
    return Math.hypot(p.x - shop.def.x0 - client.x, p.z - shop.def.z0 - client.z) <= SHOP_REACH ? shop : null;
  }

  // ------------------------------------------------------------------ puertas

  /** Casa cerrada con llave ante cuya puerta está ese punto de la calle. */
  lockedAt(x: number, z: number, floor: number): Building | null {
    if (floor !== 0) return null;
    return this.buildings.find((b) => b.locked && !b.ajar && !b.contains(x, z) && b.atDoor(x, z, 1.05)) ?? null;
  }

  /** Una puerta con la llave echada no deja entrar; desde dentro se abre sin más. */
  lockBlocks(x: number, z: number, radius: number, floor: number): boolean {
    return floor === 0 && this.buildings.some((b) => b.locked && !b.contains(x, z) && b.doorBlocks(x, z, radius));
  }

  /** Una puerta cerrada, con llave o sin ella, para balas y miradas. */
  doorBlocks(x: number, z: number, radius: number, floor: number): boolean {
    return floor === 0 && this.buildings.some((b) => b.doorBlocks(x, z, radius));
  }

  /**
   * Abre las puertas de calle a quien se acerca y las cierra detrás. Los vecinos
   * tienen llave; el jugador solo pasa si no está echada o si sale. Al irse lejos
   * se vuelve a echar. `moved` avisa de la que empieza a abrirse o cerrarse.
   */
  updateDoors(dt: number, player: (Vec2 & { floor: number }) | null, people: readonly (Vec2 & { floor: number; active: boolean })[], moved: (at: Vec2, open: boolean) => void): void {
    for (const b of this.buildings) {
      const away = player ? Math.hypot(player.x - b.door.x, player.z - b.door.z) : Infinity;
      if (player && away > RELOCK_M) b.unload();
      if (isShop(b.def.kind)) {
        if (away < NEAR_SHOP_M) b.load();
        continue;
      }
      let open = people.some((a) => a.active && a.floor === 0 && Math.hypot(a.x - b.door.x, a.z - b.door.z) < 1.2 && b.atDoor(a.x, a.z, 0.62));
      if (player) {
        const near = player.floor === 0 && b.atDoor(player.x, player.z, 1.05);
        if (near && b.contains(player.x, player.z)) b.locked = false;
        if (near && (!b.locked || b.ajar)) {
          open = true;
          b.load();
        }
        if (away > RELOCK_M) b.locked = true;
      }
      if (b.swingDoor(open, dt)) moved(b.door, open);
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

  /** Plantas del edificio en ese punto (1 fuera de cualquier edificio). */
  maxFloorAt(x: number, z: number): number {
    return this.buildingAt(x, z)?.def.floors ?? 1;
  }

  /** Cota del suelo de planta baja: solería del edificio o terreno. */
  groundAt(x: number, z: number): number {
    return this.buildingAt(x, z)?.baseY ?? this.terrain.heightAt(x, z);
  }

  collide(x: number, z: number, radius: number, floor: number): boolean {
    const { x0, x1, z0, z1 } = this.zone.bounds;
    return x - radius < x0 || x + radius > x1 || z - radius < z0 || z + radius > z1 || this.touches(x, z, radius, floor);
  }

  /** Choca con algo de verdad: el límite del mapa no cuenta, que los coches van y vienen de más allá. */
  touches(x: number, z: number, radius: number, floor: number): boolean {
    const { buildings, solids } = this.around(x, z, radius);
    for (const b of buildings) if (b.collide(x, z, radius, floor)) return true;
    if (floor > 0) return false;
    for (const s of solids) if (circleHitsPolygon(x, z, radius, s.poly)) return true;
    return false;
  }

  /** Candidatos a chocar con un círculo: los de su celda, o todos si es muy grande. */
  private around(x: number, z: number, radius: number): { buildings: Building[]; solids: Solid[] } {
    if (radius > CELL_REACH) return { buildings: this.buildings, solids: this.active.flatMap((c) => c.solids) };
    const i = Math.floor(x / CELL);
    const j = Math.floor(z / CELL);
    const key = i * 4096 + j;
    let cell = this.near.get(key);
    if (!cell) {
      // Círculo que envuelve la celda más el mayor radio admitido.
      const cx = (i + 0.5) * CELL;
      const cz = (j + 0.5) * CELL;
      const reach = CELL * Math.SQRT1_2 + CELL_REACH;
      cell = {
        buildings: this.buildings.filter(({ def }) => {
          const p = worldToLocal(def, cx, cz);
          const dx = Math.max(def.x0 - p.x, 0, p.x - def.x0 - def.w);
          const dz = Math.max(def.z0 - p.z, 0, p.z - def.z0 - def.d);
          // Margen para lo que sobresale de la planta: escalones, toldos, jambas.
          return Math.hypot(dx, dz) < reach + 1.5;
        }),
        solids: this.active.flatMap((c) => c.solids.filter((s) => circleHitsPolygon(cx, cz, reach, s.poly))),
      };
      this.near.set(key, cell);
    }
    return cell;
  }

  /** En una escalinata los coches van despacio. */
  stepsAt(x: number, z: number): boolean {
    return this.terrain.stepsAt(x, z) !== null;
  }

  stairHeightAt(x: number, z: number, y: number): number | null {
    return this.buildingAt(x, z)?.stairHeightAt(x, z, y) ?? null;
  }

  /** Hay peldaños a menos de un paso largo: los pies tienen que buscar huella. */
  nearStairs(x: number, z: number): boolean {
    return this.terrain.stepsAt(x, z, 0.9) !== null || (this.buildingAt(x, z)?.nearStairs(x, z, 0.9) ?? false);
  }

  /** Pavimento de la calle en ese punto. */
  surfaceAt(x: number, z: number): SurfaceKind {
    return this.terrain.stepsAt(x, z) ? 'slabs' : surfaceAt(this.zone, x, z);
  }

  /** Altura real que se pisa, peldaño a peldaño. */
  treadAt(x: number, z: number, y: number): number {
    return this.buildingAt(x, z)?.treadAt(x, z, y) ?? this.terrain.treadAt(x, z);
  }

  /** True si el terreno o un muro de contención tapan `target` desde `camera`. */
  terrainHides(target: THREE.Vector3, camera: THREE.Vector3): boolean {
    this.dir.subVectors(camera, target);
    const steps = Math.ceil(Math.hypot(this.dir.x, this.dir.z) / 0.4);
    for (let i = 1; i <= steps; i += 1) {
      this.sample.copy(target).addScaledVector(this.dir, i / steps);
      if (this.sample.y > target.y + 14) break;
      if (this.terrain.baseHeightAt(this.sample.x, this.sample.z) > this.sample.y) return true;
    }
    return this.wallPrisms.some((w) => segmentHitsPrism(target, camera, w.poly, w.top));
  }

  // ----------------------------------------------------------------- cutaway

  showSolid(): void {
    this.ghostIds = [];
    for (const b of this.buildings) b.showSolid();
    for (const chunk of this.active) for (const o of chunk.occluders) o.setHidden(false);
  }

  /**
   * Abre el edificio del jugador y atenúa lo que se interponga entre su cuerpo y
   * la cámara. Funciona con cualquier giro: solo depende de la posición de esta.
   */
  updateCutaway(px: number, pz: number, floor: number, camera: THREE.Vector3): number {
    const own = this.buildingAt(px, pz);
    const now = performance.now();
    const feet = this.groundAt(px, pz) + floor * FLOOR_M;
    const points = BODY_SAMPLES.map((h) => new THREE.Vector3(px, feet + h, pz));
    // Dentro de casa también cuenta el suelo de alrededor: la habitación se ve entera.
    if (own) {
      for (const [dx, dz] of ROOM_SAMPLES) {
        if (own.contains(px + dx, pz + dz)) points.push(new THREE.Vector3(px + dx, feet + 0.2, pz + dz));
      }
    }
    const hidden = (id: number, test: (from: THREE.Vector3) => boolean): boolean => {
      for (const point of points) {
        if (test(point)) {
          this.ghostUntil.set(id, now + GHOST_HOLD_MS);
          break;
        }
      }
      return (this.ghostUntil.get(id) ?? 0) > now;
    };

    this.ghostIds = [];
    let cuts = 0;
    for (const b of this.buildings) {
      const ghost = b !== own && hidden(b.def.id, (from) => b.hides(from, camera));
      if (ghost) this.ghostIds.push(b.def.id);
      this.sample.set(px, feet + 1.15, pz);
      cuts += b.updateCutaway(b === own, floor, this.sample, camera, ghost);
    }
    for (const chunk of this.active) {
      for (const o of chunk.occluders) {
        const ghost = hidden(o.id, (from) => o.hides(from, camera));
        if (ghost) this.ghostIds.push(o.id);
        o.setHidden(ghost);
      }
    }
    return cuts;
  }
}
