import * as THREE from 'three';
import { inReach } from './reach';
import { streamsOf, type Streams } from './streams';
import type { LocalRoom } from './localRooms';
import { FLOOR_M } from '../config';
import { circleHitsPolygon, pointInPolygon, segmentHitsPrism, segmentPolygon, type Vec2, rotate } from '../core/geom';
import { apart, under, STOREY_M } from '../core/level';
import type { CollisionWorld } from '../player/player';
import { onTracks } from './railway';
import { deckAt, deckBlocks, deckSurface } from './decks';
import type { Materials } from '../render/materials';
import { prepareBoards } from './locals';
import { preparePlates } from './plates';
import { worldToLocal, type Building } from './building';
import { buildChunk, CHUNK_M, chunkCoordsAt, chunkKey, chunkSteps, isHuge, surfaceAt, type WorldChunk } from './chunks';
import { doorId, gearId, Hall, hallPlot, inHall, toHall } from './halls';
import { stallsIn } from './lockups';
import { Gate, gateId, type Caller } from './gates';
import { Villa } from './estates/villa';
import { BARE, type PremisesLook } from './premises/fittings';
import { inMall, Mall } from './mall';
import { mallPlots, mallRing } from './mallPlan';
import { isShop, planOf, SHOP_REACH } from './shops';
import { clubOpen } from '../game/hours';
import { prepareSigns } from './shopFront';
import { Backdrop, hugeKey } from './backdrop';
import { Middle } from './middle';
import { Canopy } from '../render/canopy';
import { Tree } from './vegetation';
import type { SetPiece } from './setPieces';
import { release } from '../render/merge';
import type { Loft } from './loft/loft';
import { Block, BODY_LOW_M, topAt, type Solid } from './structures';
import { Terrain } from './terrain';
import type { BlockDef, HallDef, NpcSpawn, PickupSpawn, SurfaceKind, ZoneDef } from './zone';

/** Alturas del cuerpo que se usan para decidir si algo tapa al jugador. */
const BODY_SAMPLES = [BODY_LOW_M, 0.95, 1.7] as const;
const ROOM_SAMPLES = [[2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]] as const;
/** Chunks activos alrededor del jugador en cada dirección. */
const ACTIVE_RADIUS = 2;
/** Trozos que se guardan hechos; los más lejanos se sueltan. */
const KEPT_CHUNKS = 120;
/** Trozos a cada lado que a ras de suelo se ven con sus fachadas de verdad, ya sin lo menudo (`Middle`). */
export const MIDDLE_RADIUS = 6;
/** Vértices que se suben a la gráfica por fotograma, como mucho y a pieza entera. */
const WARM_VERTICES = 30000;
/** Y de lo que ya está encendido, que no corre tanta prisa: solo hace falta al mirar al horizonte. */
const WARM_AROUND = 5000;

/** Un trozo que se está subiendo a la gráfica: por qué hijo va y qué mallas de él faltan. */
interface WarmJob {
  chunk: WorldChunk;
  next: number;
  meshes?: THREE.Mesh[];
}
/** Celda del índice de choques y mayor radio que se consulta con él. */
const CELL = 1.5;
const CELL_REACH = 1.2;
/** Metros que la cámara puede quedarse al otro lado de una puerta mientras se cruza. */
const THRESHOLD_M = 1;
/** Tiempo que un volumen sigue atenuado tras dejar de tapar, para no parpadear. */
const GHOST_HOLD_MS = 180;
/** A esta distancia de la puerta de un local se monta su interior. */
const NEAR_SHOP_M = 5;
/** Lejos de una casa forzada, su puerta vuelve a tener llave y el interior se desmonta. */
const RELOCK_M = 40;
/** Planta a partir de la que solo hay áticos. */
const LOFTY = 9;
/** Más alto que cualquier cámara. */
const SKY_M = 1e4;
/** Hasta dónde puede llegar a la vista la sombra de un edificio que no entra en cámara. */
const SHADE_M = 110;
/** Hasta dónde se monta la ciudad del fondo: algo más de lo que alcanza la cámara que ve más lejos. */
const FAR_M = 820;
/** El fondo que queda más lejos se suelta. */
const KEPT_M = 1050;
/** Un edificio grande está hecho antes de llegar a esta distancia. */
const HUGE_NEAR_M = 110;
/** Desde dónde se van levantando con tiempo, y a partir de dónde se sueltan: más lejos basta con su volumen liso. */
const HUGE_AHEAD_M = 150;
const HUGE_GONE_M = 240;

/** Caja de cada obstáculo de un trozo (x0, x1, z0, z1) y, al final, la de todos juntos. */
const solidBoxes = new WeakMap<readonly Solid[], Float32Array>();

export function boxesOf(solids: readonly Solid[]): Float32Array {
  let boxes = solidBoxes.get(solids);
  // La lista de los edificios grandes crece según se levantan.
  if (boxes?.length === (solids.length + 1) * 4) return boxes;
  boxes = new Float32Array((solids.length + 1) * 4);
  const all = [Infinity, -Infinity, Infinity, -Infinity];
  solids.forEach(({ poly }, i) => {
    const box = [Infinity, -Infinity, Infinity, -Infinity];
    for (const p of poly) {
      box[0] = Math.min(box[0]!, p.x);
      box[1] = Math.max(box[1]!, p.x);
      box[2] = Math.min(box[2]!, p.z);
      box[3] = Math.max(box[3]!, p.z);
    }
    boxes!.set(box, i * 4);
    for (const k of [0, 2]) all[k] = Math.min(all[k]!, box[k]!);
    for (const k of [1, 3]) all[k] = Math.max(all[k]!, box[k]!);
  });
  boxes.set(all, solids.length * 4);
  solidBoxes.set(solids, boxes);
  return boxes;
}

/** Lo de un trozo que también se ve a media distancia tal cual: el suelo y las láminas de agua, y en el primer anillo la hierba y los setos. */
const grounded = (child: THREE.Object3D, green: boolean): boolean => child instanceof THREE.Mesh && (child.name === 'terrain' || child.name === '' || (green && /^(grass|garden)/.test(child.name)));

export class World implements CollisionWorld {
  readonly root = new THREE.Group();
  readonly zone: ZoneDef;
  readonly terrain: Terrain;
  readonly streams: Streams;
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
  private centre: readonly [number, number] = [0, 0];
  /** Trozos a cada lado que van con detalle: a ras de suelo se ve más lejos que desde arriba. */
  detail = ACTIVE_RADIUS;
  /** Y los que van a media distancia. Con el mismo valor que `detail` no hay ninguno. */
  view = ACTIVE_RADIUS;
  private readonly middle: Middle | null;
  private readonly canopy = new Canopy();
  /** Los que se ven ahora a media distancia. */
  private midKeys: ReadonlySet<string> = new Set();
  /** Ha cambiado qué trozos se ven con sus árboles de verdad. Quien lo lee lo apaga. */
  regrouped = false;
  private shownKeys: ReadonlySet<string> = new Set();
  /** Los que entraron en el último cambio. */
  activated: readonly string[] = [];
  /** Lo que ha cambiado de sitio o acaba de montarse, para que los caminos lo miren otra vez: x0, z0, x1, z1. Quien lo lee lo vacía. */
  readonly fresh: [number, number, number, number][] = [];
  /** Edificios demasiado grandes para repartirlos: se levantan al acercarse y ya no se quitan. */
  private readonly huge: WorldChunk | null;
  /** Los que faltan por levantar. */
  private readonly plans: { poly: readonly Vec2[]; make: () => Block | Mall; x: number; z: number; r: number; def: BlockDef | null }[] = [];
  /** El que está a medias. */
  private rising: { plan: World['plans'][number]; block: Block | Mall; work: Generator<void, void, void> } | null = null;
  private readonly backdrop: Backdrop | null;
  /** Chunks activos que todavía no están hechos: entre tanto se ve el volumen liso del fondo. */
  private readonly late = new Set<string>();
  /** Chunk que se está preparando antes de que haga falta. */
  private making: { key: string; work: Generator<void, WorldChunk | null, void> } | null = null;
  /** Trozo que se está pasando a media distancia. */
  private thinning: { key: string; work: Generator<void, void, void> } | null = null;
  /** Los que aún no se han subido a la gráfica: solo hace falta cuando están a punto de verse con detalle. */
  private readonly cold = new Set<WorldChunk>();
  /** Trozos recién hechos cuya geometría se sube a la gráfica poco a poco, antes de que hagan falta. */
  private readonly warming: WarmJob[] = [];
  /** Se ha dibujado desde la última vez que se preparó algo. */
  private drawn = false;
  /** Lo que se está subiendo en este fotograma. */
  private warm: THREE.Object3D[] = [];
  private hugeOnes: { block: Block | Mall; plan: World['plans'][number]; root: THREE.Object3D; sphere: THREE.Sphere }[] = [];
  private readonly frustum = new THREE.Frustum();
  private readonly lens = new THREE.Matrix4();
  private readonly wallPrisms: { poly: Vec2[]; top: number; x0: number; x1: number; z0: number; z1: number }[];

  private readonly tracks: ((x: number, z: number) => boolean) | null;

  constructor(mats: Materials, zone: ZoneDef) {
    this.tracks = zone.railway ? onTracks(zone.railway) : null;
    this.mats = mats;
    this.zone = zone;
    for (const hall of zone.halls ?? []) if (hall.kind === 'premises') this.vacant.add(gearId(hall));
    this.terrain = new Terrain(zone.terrain, zone.steps, [...(zone.terraces ?? []), ...(zone.halls ?? []).map(hallPlot), ...(zone.courts ?? []).flatMap((c) => (c.y === undefined ? [] : [{ ...c, y: c.y }])), ...(zone.mall ? mallPlots(zone.mall) : [])]);
    this.streams = streamsOf(zone);
    this.wallPrisms = zone.walls.map((w) => {
      const poly = segmentPolygon(w.a, w.b, w.thick);
      const [xs, zs] = [poly.map((p) => p.x), poly.map((p) => p.z)];
      return { poly, top: Math.min(w.topA, w.topB), x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
    });
    this.root.name = 'world';
    this.root.add(this.canopy.root);
    prepareSigns(zone);
    prepareBoards([...zone.blocks.flatMap((b) => b.flats?.locals ?? []), ...(zone.mall?.units ?? []).flatMap(({ name, kind }) => (name && kind ? [{ edge: 0, a: 0, b: 0, name, kind }] : []))]);
    preparePlates(zone.plates ?? []);
    this.huge = this.buildHuge();
    this.backdrop = zone.urban ? new Backdrop(mats, zone, this.terrain) : null;
    this.middle = this.backdrop && new Middle(mats, this.backdrop.glass);
    if (this.backdrop && this.middle) this.root.add(this.backdrop.root, this.middle.root);
    this.updateChunks(zone.spawn.x, zone.spawn.z);
  }

  // ------------------------------------------------------------------ chunks

  private buildHuge(): WorldChunk | null {
    const { mall } = this.zone;
    const height = (x: number, z: number): number => this.terrain.heightAt(x, z);
    const big = this.zone.blocks.filter((def) => isHuge(def.poly)).map((def) => ({ poly: def.poly, def: def as BlockDef | null, make: (): Block | Mall => new Block(this.mats, def, height, true) }));
    if (mall) big.push({ poly: mallRing(mall), def: null, make: () => (this.mall = new Mall(this.mats, mall, height)) });
    for (const { poly, make, def } of big) {
      const [xs, zs] = [poly.map((p) => p.x), poly.map((p) => p.z)];
      const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
      this.plans.push({ poly, make, def, x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: Math.hypot(x1 - x0, z1 - z0) / 2 });
    }
    if (this.plans.length === 0) return null;
    const root = new THREE.Group();
    root.name = 'chunk-huge';
    this.root.add(root);
    return { key: 'huge', root, buildings: [], occluders: [], solids: [], npcs: [], pickups: [], sets: new Map(), grow: null };
  }

  /** Levanta un paso más del edificio grande más cercano, si falta alguno a menos de `reach` metros. False si no falta. */
  private raise(x: number, z: number, reach: number): boolean {
    if (this.rising) {
      const { block, plan, work } = this.rising;
      if (!work.next().done) return true;
      const { poly } = plan;
      this.rising = null;
      this.hugeOnes.push({ block, plan, root: block.root, sphere: block.bounds() });
      block.root.updateMatrixWorld(true);
      block.root.traverse((node) => { node.matrixAutoUpdate = false; });
      this.huge!.root.add(block.root);
      this.huge!.occluders.push(block);
      this.huge!.solids.push(...block.solids);
      if (plan.def) this.backdrop?.raised.add(hugeKey(plan.def));
      const [xs, zs] = [poly.map((p) => p.x), poly.map((p) => p.z)];
      this.fresh.push([Math.min(...xs) - 1, Math.min(...zs) - 1, Math.max(...xs) + 1, Math.max(...zs) + 1]);
      this.near.clear();
      return true;
    }
    let best = -1;
    let near = reach;
    this.plans.forEach((p, i) => {
      const d = Math.hypot(p.x - x, p.z - z) - p.r;
      if (d < near) [best, near] = [i, d];
    });
    if (best < 0) return false;
    const plan = this.plans.splice(best, 1)[0]!;
    const block = plan.make();
    this.rising = { plan, block, work: block.finishing() };
    return true;
  }

  /** Suelta los edificios grandes que quedan lejos y vuelve a apuntarlos: del fondo sale su volumen liso. */
  private lower(x: number, z: number): void {
    if (!this.backdrop) return;
    this.backdrop.forget(x, z, KEPT_M);
    const gone = this.hugeOnes.filter(({ plan }) => plan.def && Math.hypot(plan.x - x, plan.z - z) - plan.r > HUGE_GONE_M);
    if (gone.length === 0) return;
    this.hugeOnes = this.hugeOnes.filter((one) => !gone.includes(one));
    for (const { block, plan, root } of gone) {
      this.plans.push(plan);
      this.backdrop.raised.delete(hugeKey(plan.def!));
      this.huge!.root.remove(root);
      this.huge!.occluders.splice(this.huge!.occluders.indexOf(block), 1);
      release(root);
    }
    // Lista nueva: las cajas de los choques se guardan por lista.
    this.huge!.solids = this.hugeOnes.flatMap(({ block }) => block.solids);
    this.near.clear();
  }

  /** Guarda un trozo recién montado; los que se van a ver de cerca, ya con su hierba. */
  private keep(key: string, chunk: WorldChunk | null, close: boolean): void {
    if (close) chunk?.grow?.();
    this.chunks.set(key, chunk);
    if (!chunk) return;
    for (const o of chunk.occluders) if (o instanceof Hall) this.fitOut(o);
      else if (o instanceof Gate) o.deed(this.keys.has(o.def.site));
    for (const b of chunk.buildings) if (this.keys.has(b.def.id)) b.locked = false;
    for (const [id, set] of chunk.sets) {
      set.root.visible = !this.struck.has(id);
      for (const part of this.packed.get(id) ?? []) set.show(part, false);
    }
    chunk.root.visible = false;
    this.root.add(chunk.root);
    this.cold.add(chunk);
  }

  /** Acaba de una vez el trozo que ya se estaba montando, si es ese: empezarlo de nuevo tiraba lo hecho. */
  private hurry(key: string): WorldChunk | null {
    if (this.making?.key !== key) return null;
    const { work } = this.making;
    this.making = null;
    for (;;) {
      const step = work.next();
      if (step.done) return step.value;
    }
  }

  /** ¿Está ese trozo a menos de `ring` cuadros de (x, z)? */
  private close(key: string, x: number, z: number, ring: number): boolean {
    const { cx, cz } = chunkCoordsAt(x, z);
    const [i, j] = key.split(',').map(Number) as [number, number];
    return Math.max(Math.abs(i - cx), Math.abs(j - cz)) <= ring;
  }

  /** Enciende de un trozo lo que toca: entero de cerca, solo el suelo a media distancia y nada más allá. */
  private pose(chunk: WorldChunk): void {
    const near = this.active.includes(chunk);
    const mid = !near && this.midKeys.has(chunk.key);
    chunk.root.visible = near || mid;
    const green = mid && this.fringed(chunk.key);
    if (chunk.root.visible) for (const child of chunk.root.children) child.visible = near || grounded(child, green);
    this.middle?.show(chunk.key, mid);
  }

  /** ¿Está pegado a los que van con todo su detalle? */
  private fringed(key: string): boolean {
    const [i, j] = key.split(',').map(Number) as [number, number];
    return Math.max(Math.abs(i - this.centre[0]), Math.abs(j - this.centre[1])) <= this.detail + 1;
  }

  /** Reparte los trozos de media distancia y dice al fondo lo que ya no hace falta que tape. */
  private spread(cx: number, cz: number): void {
    const { middle } = this;
    const keys = new Set<string>();
    if (middle) for (let dz = -this.view; dz <= this.view; dz += 1) for (let dx = -this.view; dx <= this.view; dx += 1) {
      const key = chunkKey(cx + dx, cz + dz);
      if (middle.has(key) && !this.shownKeys.has(key)) keys.add(key);
    }
    this.midKeys = keys;
    for (const chunk of this.chunks.values()) if (chunk) this.pose(chunk);
    this.backdrop?.hide([...this.shownKeys, ...keys]);
    const trees = (chunks: Iterable<WorldChunk | null | undefined>): Tree[] => [...chunks].flatMap((c) => c?.occluders.filter((o) => o instanceof Tree) ?? []);
    this.canopy.plant(trees(this.active), trees([...keys].map((key) => this.chunks.get(key))));
    this.regrouped = true;
  }

  /**
   * Dibuja una vez, fuera de la vista, unas pocas piezas de un trozo preparado. Al activarlo
   * ya está todo en la gráfica y no se nota el salto.
   */
  private warmUp(): void {
    const job = this.warming[0];
    if (job?.chunk.grow) {
      job.chunk.grow();
      this.pose(job.chunk);
      return;
    }
    // Durante la carga se llama muchas veces sin dibujar: lo que no se ha dibujado no ha llegado a la gráfica.
    if (!this.drawn) return;
    this.drawn = false;
    for (const node of this.warm) node.traverse((o) => { o.frustumCulled = true; });
    this.warm = [];
    if (!job) return;
    const { children } = job.chunk.root;
    if (this.active.includes(job.chunk) && (job.next < children.length || job.meshes?.length)) {
      this.warmAround(job);
      return;
    }
    if (job.next >= children.length) {
      this.pose(job.chunk);
      this.warming.shift();
      return;
    }
    let room = WARM_VERTICES;
    const mid = this.midKeys.has(job.chunk.key);
    const green = mid && this.fringed(job.chunk.key);
    children.forEach((child, i) => {
      const now = i === job.next && room > 0;
      child.visible = now || (mid && grounded(child, green));
      if (!now) return;
      job.next += 1;
      child.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.frustumCulled = false;
        room -= (o.geometry as THREE.BufferGeometry).getAttribute('position')?.count ?? 0;
      });
      this.warm.push(child);
    });
    job.chunk.root.visible = true;
  }

  /**
   * Lo mismo con un trozo que ya está encendido. Desde arriba solo entra en cámara una parte; el resto se subía de golpe al
   * mirar al horizonte. Aquí no se enciende nada: lo que esté escondido, por ejemplo para ver al jugador, sigue escondido.
   */
  private warmAround(job: WarmJob): void {
    const { children } = job.chunk.root;
    job.meshes ??= [];
    for (let room = WARM_AROUND; room > 0;) {
      const mesh = job.meshes.pop();
      if (mesh) {
        mesh.frustumCulled = false;
        room -= (mesh.geometry as THREE.BufferGeometry).getAttribute('position')?.count ?? 0;
        this.warm.push(mesh);
        continue;
      }
      if (job.next >= children.length) return;
      children[job.next]!.traverseVisible((o) => { if (o instanceof THREE.Mesh && o.frustumCulled) job.meshes!.push(o); });
      job.next += 1;
    }
  }

  /** Suelta los trozos más lejanos: recorrer la ciudad no debe llenar la memoria. */
  private forget(x: number, z: number): void {
    // Con margen sobre lo que se ve, para no tirar lo que hay que volver a hacer enseguida.
    const kept = Math.max(KEPT_CHUNKS, (this.view * 2 + 5) ** 2);
    if (this.chunks.size <= kept) return;
    const far = [...this.chunks].map(([key, chunk]) => {
      const [cx, cz] = key.split(',').map(Number) as [number, number];
      return { key, chunk, d: Math.hypot((cx + 0.5) * CHUNK_M - x, (cz + 0.5) * CHUNK_M - z) };
    }).sort((a, b) => b.d - a.d);
    for (const { key, chunk } of far.slice(0, this.chunks.size - kept)) {
      if (chunk && this.active.includes(chunk)) continue;
      if (this.thinning?.key === key) continue;
      this.chunks.delete(key);
      if (!chunk) continue;
      this.middle?.drop(key);
      this.cold.delete(chunk);
      const queued = this.warming.findIndex((job) => job.chunk === chunk);
      if (queued >= 0) this.warming.splice(queued, 1);
      this.root.remove(chunk.root);
      release(chunk.root);
      // El suelo es lo único con material propio: la máscara de pavimentos.
      const ground = chunk.root.getObjectByName('terrain');
      if (ground instanceof THREE.Mesh) this.mats.dropTerrain(ground.material as THREE.MeshStandardMaterial);
    }
  }

  /**
   * Prepara con tiempo los chunks a los que se acerca (x, z), sin pasar de `budget` ms; `ring`, cuántos a cada lado. True si ya
   * están todos. Sin `calm` deja para luego la ciudad del fondo y la media distancia.
   */
  prefetch(x: number, z: number, budget: number, ring = this.detail + 1, calm = true): boolean {
    const until = performance.now() + budget;
    this.warmUp();
    while (performance.now() < until) {
      if (!this.making) {
        if (this.raise(x, z, HUGE_AHEAD_M)) continue;
        const { cx, cz } = chunkCoordsAt(x, z);
        let best: { cx: number; cz: number; d: number; ring: number } | null = null;
        for (let dz = -ring; dz <= ring; dz += 1) {
          for (let dx = -ring; dx <= ring; dx += 1) {
            if (this.chunks.has(chunkKey(cx + dx, cz + dz))) continue;
            const d = Math.hypot((cx + dx + 0.5) * CHUNK_M - x, (cz + dz + 0.5) * CHUNK_M - z);
            if (!best || d < best.d) best = { cx: cx + dx, cz: cz + dz, d, ring: Math.max(Math.abs(dx), Math.abs(dz)) };
          }
        }
        if (!best) {
          if (!calm) return true;
          while (performance.now() < until && this.raise(x, z, this.backdrop ? HUGE_AHEAD_M : FAR_M));
          // El anillo pegado al detalle, el resto de la ciudad y, por último, los demás anillos.
          if (this.backdrop?.work(x, z, FAR_M, until) && this.extend(cx, cz, until, this.detail + 1) && this.backdrop.finish(x, z, until)) this.extend(cx, cz, until, this.view);
          return true;
        }
        // Lo de alrededor, primero; después la ciudad del fondo, que se monta en un momento, y al final más detalle.
        if (best.ring > ACTIVE_RADIUS && this.backdrop && !this.backdrop.work(x, z, FAR_M, until)) return false;
        this.making = { key: chunkKey(best.cx, best.cz), work: chunkSteps(best.cx, best.cz, this.zone, this.terrain, this.mats) };
      }
      const step = this.making.work.next();
      if (!step.done) continue;
      if (!this.chunks.has(this.making.key)) {
        this.keep(this.making.key, step.value, this.close(this.making.key, x, z, ring));
        if (this.late.delete(this.making.key)) this.activeCenterKey = '';
      }
      this.making = null;
    }
    return false;
  }

  /** Monta la ciudad del fondo entera durante `budget` milisegundos. True si ya está. */
  survey(x: number, z: number, budget: number): boolean {
    const until = performance.now() + budget;
    return !this.backdrop || (this.backdrop.work(x, z, FAR_M, until) && this.backdrop.finish(x, z, until));
  }

  /** Prepara los trozos de media distancia hasta `reach` cuadros, del más cercano al más lejano. True si no falta ninguno. */
  private extend(cx: number, cz: number, until: number, reach: number): boolean {
    const { middle } = this;
    if (!middle || this.view <= this.detail) return true;
    while (performance.now() < until) {
      if (this.thinning) {
        if (!this.thinning.work.next().done) continue;
        this.thinning = null;
        const [i, j] = this.centre;
        this.spread(i, j);
        continue;
      }
      if (this.making) {
        const step = this.making.work.next();
        if (!step.done) continue;
        if (!this.chunks.has(this.making.key)) this.keep(this.making.key, step.value, false);
        this.making = null;
        continue;
      }
      let best: { cx: number; cz: number; d: number } | null = null;
      for (let dz = -reach; dz <= reach; dz += 1) for (let dx = -reach; dx <= reach; dx += 1) {
        // Los del borde del detalle también: en cuanto se ande, pasan a media distancia.
        if (Math.max(Math.abs(dx), Math.abs(dz)) < this.detail) continue;
        const key = chunkKey(cx + dx, cz + dz);
        if (middle.has(key) || this.chunks.get(key) === null) continue;
        const d = Math.hypot(dx, dz);
        if (!best || d < best.d) best = { cx: cx + dx, cz: cz + dz, d };
      }
      if (!best) return true;
      const key = chunkKey(best.cx, best.cz);
      const chunk = this.chunks.get(key);
      if (chunk) this.thinning = { key, work: middle.make(chunk) };
      else this.making = { key, work: chunkSteps(best.cx, best.cz, this.zone, this.terrain, this.mats) };
    }
    return false;
  }

  /** Monta la ciudad que se ve al fondo desde ahí, sin pasar de `budget` ms. True si ya está. */
  outskirts(x: number, z: number, budget: number): boolean {
    const until = performance.now() + budget;
    while (this.raise(x, z, HUGE_AHEAD_M)) if (performance.now() >= until) return false;
    return this.backdrop?.work(x, z, FAR_M, until) ?? true;
  }

  /** El centro comercial, cuando ya está levantado. */
  mall: Mall | null = null;

  /** ¿Está a otro piso que quien juega? Desde el aparcamiento no se dibuja la gente de las tiendas. */
  overhead(x: number, y: number, z: number): boolean {
    return this.mall !== null && this.mall.sunk && inMall(this.mall.def, x, z) && !this.mall.below(x, y, z);
  }

  /** Activa los chunks cercanos a (x, z). Devuelve true si cambió el central. */
  updateChunks(x: number, z: number): boolean {
    const { cx, cz } = chunkCoordsAt(x, z);
    const centerKey = `${chunkKey(cx, cz)}:${this.detail}:${this.view}`;
    if (centerKey === this.activeCenterKey) return false;
    this.activeCenterKey = centerKey;
    this.centre = [cx, cz];

    const first = this.active.length === 0;
    const before = new Set(this.active);
    this.late.clear();
    this.active = [];
    for (let dz = -this.detail; dz <= this.detail; dz += 1) {
      for (let dx = -this.detail; dx <= this.detail; dx += 1) {
        const key = chunkKey(cx + dx, cz + dz);
        let chunk = this.chunks.get(key);
        // Los del borde pueden esperar si detrás hay algo que los tape; los de al lado, no.
        if (chunk === undefined && this.backdrop && !first && Math.max(Math.abs(dx), Math.abs(dz)) >= ACTIVE_RADIUS) {
          this.late.add(key);
          continue;
        }
        if (chunk === undefined) {
          chunk = this.hurry(key) ?? buildChunk(cx + dx, cz + dz, this.zone, this.terrain, this.mats);
          this.keep(key, chunk, true);
        }
        if (chunk) this.active.push(chunk);
      }
    }
    for (const chunk of this.cold) {
      const [i, j] = chunk.key.split(',').map(Number) as [number, number];
      if (Math.max(Math.abs(i - cx), Math.abs(j - cz)) > this.detail + 1) continue;
      this.cold.delete(chunk);
      this.warming.push({ chunk, next: 0 });
    }
    this.activated = this.active.filter((c) => !before.has(c)).map((c) => c.key);
    for (const key of this.activated) {
      if (key === 'huge') continue;
      const [i, j] = key.split(',').map(Number) as [number, number];
      // Con margen: un edificio asoma en los trozos vecinos.
      this.fresh.push([(i - 1) * CHUNK_M, (j - 1) * CHUNK_M, (i + 2) * CHUNK_M, (j + 2) * CHUNK_M]);
    }
    while (this.raise(x, z, HUGE_NEAR_M));
    if (this.huge) this.active.push(this.huge);
    this.shownKeys = new Set(this.active.map((c) => c.key));
    this.spread(cx, cz);
    this.buildings = this.active.flatMap((c) => c.buildings);
    this.npcSpawns = this.active.flatMap((c) => c.npcs);
    this.weaponPickups = this.active.flatMap((c) => c.pickups);
    this.near.clear();
    this.forget(x, z);
    this.lower(x, z);
    return true;
  }

  /** ¿Está montado todo lo que hay alrededor? Hasta entonces faltan muros con los que chocar. */
  get settled(): boolean {
    return this.late.size === 0;
  }

  /** ¿Están ya los muros de todo lo que hay a menos de `reach` metros de un punto? */
  walled(x: number, z: number, reach: number): boolean {
    const [low, high] = [chunkCoordsAt(x - reach, z - reach), chunkCoordsAt(x + reach, z + reach)];
    for (let cz = low.cz; cz <= high.cz; cz += 1) for (let cx = low.cx; cx <= high.cx; cx += 1) {
      const key = chunkKey(cx, cz);
      const chunk = this.chunks.get(key);
      if (this.late.has(key) || chunk === undefined || (chunk && !this.active.includes(chunk))) return false;
    }
    return true;
  }

  /** Locales con interior a la vista en los trozos activos. */
  localRooms(): LocalRoom[] {
    return this.active.flatMap((c) => c.occluders.flatMap((o) => (o instanceof Block || o instanceof Mall ? o.rooms : [])));
  }

  /** ¿Está ya con todo su detalle el trozo de ese punto? */
  detailed(x: number, z: number): boolean {
    const { cx, cz } = chunkCoordsAt(x, z);
    const key = chunkKey(cx, cz);
    return this.shownKeys.has(key) || this.midKeys.has(key);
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
    const { client } = planOf(shop.def);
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
  updateDoors(dt: number, player: (Vec2 & { floor: number }) | null, people: readonly (Vec2 & { floor: number; active: boolean })[], moved: (at: Vec2, open: boolean) => void, hour = 12): void {
    for (const b of this.buildings) {
      const away = player ? Math.hypot(player.x - b.door.x, player.z - b.door.z) : Infinity;
      if (player && away > RELOCK_M) b.unload();
      const club = b.def.fit?.club;
      if (isShop(b.def.kind)) {
        if (away < NEAR_SHOP_M) b.load();
        if (!club) continue;
      }
      let open = people.some((a) => a.active && a.floor === 0 && Math.hypot(a.x - b.door.x, a.z - b.door.z) < 1.2 && b.atDoor(a.x, a.z, 0.62));
      if (player) {
        const near = player.floor === 0 && b.atDoor(player.x, player.z, 1.05);
        // Una discoteca abre a sus horas; quien esté dentro al cerrar puede salir.
        if (club) b.locked = !clubOpen(club, hour) && !b.contains(player.x, player.z);
        else if (near && b.contains(player.x, player.z)) b.locked = false;
        if (near && (!b.locked || b.ajar)) {
          open = true;
          b.load();
        }
        if (!club && away > RELOCK_M) b.locked = !this.keys.has(b.def.id);
      }
      if (b.swingDoor(open, dt)) moved(b.door, open);
      b.attend(dt, player, people, moved);
    }
  }

  private gates(): Gate[] {
    return this.zone.gates ? this.active.flatMap((c) => c.occluders.filter((o) => o instanceof Gate)) : [];
  }

  /**
   * Cancelas de las fincas. `who` es el jugador; `force`, los agentes que le persiguen, a los que se les abre la de a
   * pie. Con alguien en el hueco no se cierran.
   */
  updateGates(dt: number, who: Caller, force: readonly Vec2[], moved: (gate: Gate, open: boolean) => void): void {
    for (const gate of this.gates()) {
      const { def } = gate;
      const forced = def.kind === 'foot' && gate.holds(who) && force.some((p) => Math.hypot(p.x - def.x, p.z - def.z) < 14);
      const open = forced || gate.wants(who) || (gate.open > 0 && gate.occupied(who, who.car ? 1.4 : 0.35));
      if (gate.swing(open, dt)) moved(gate, open);
      const id = gateId(def);
      if (this.struck.has(id) === gate.passable) continue;
      if (gate.passable) this.struck.add(id);
      else this.struck.delete(id);
      this.near.clear();
      this.fresh.push([def.x - def.w, def.z - def.w, def.x + def.w, def.z + def.w]);
    }
  }

  /** La casa de lujo en la que está, si es una. */
  villaAt(x: number, z: number): Villa | null {
    const b = this.buildingAt(x, z);
    return b instanceof Villa ? b : null;
  }

  /** Abre los portones y las puertas de cristal a quien llega, y los cierra detrás. `moved` avisa al empezar. */
  updateHalls(dt: number, who: Vec2 & { car: boolean; leaving: boolean }, moved: (hall: Hall, open: boolean) => void, guests: readonly (Vec2 & { car: boolean; leaving: boolean })[] = []): void {
    for (const hall of this.halls()) {
      const open = hall.wants(who) || (hall.def.kind === 'premises' && guests.length > 0 && guests.some((g) => hall.wants(g)));
      if (hall.swing(open, dt)) moved(hall, hall.open > 0 && hall.open < 0.5);
      // A medio abrir ya se cabe; el paso solo se corta cuando casi toca el suelo.
      const [id, free] = [doorId(hall.def), hall.open > 0.6];
      if (this.struck.has(id) === free) continue;
      if (free) this.struck.add(id);
      else this.struck.delete(id);
      this.near.clear();
    }
  }

  /** Locales sin dueño: lo que iría montado dentro no estorba. */
  private readonly vacant = new Set<string>();
  /** Cómo está cada local del jugador, también los que ahora no están montados. */
  private readonly owned = new Map<number, PremisesLook>();

  /** Pone un local a nombre del jugador y con lo que tenga dentro; `null`, vacío y cerrado. Devuelve si se ha notado. */
  furnish(def: HallDef, look: PremisesLook | null): boolean {
    const [had, has] = [this.owned.has(def.id), look !== null];
    if (look) this.owned.set(def.id, look);
    else this.owned.delete(def.id);
    if (had !== has) {
      if (has) this.vacant.delete(gearId(def));
      else this.vacant.add(gearId(def));
      this.near.clear();
    }
    const hall = this.halls().find((o) => o.def.id === def.id);
    return hall ? this.fitOut(hall) : false;
  }

  private fitOut(hall: Hall): boolean {
    const { def } = hall;
    if (stallsIn(def)) hall.locked = !this.keys.has(stallsIn(def)!.id);
    if (def.kind !== 'premises') return false;
    const look = this.owned.get(def.id);
    hall.locked = !look || look.sealed === true;
    return hall.refit(look ?? BARE);
  }

  /** Garajes y casas de los que el jugador tiene llave. */
  private keys: ReadonlySet<string | number> = new Set();

  /** Le da las llaves: nombres de garaje y números de casa. Lo que no esté aquí vuelve a estar cerrado para él. */
  unlock(keys: ReadonlySet<string | number>): void {
    const old = this.keys;
    this.keys = keys;
    // También en los trozos montados que ahora no se ven: no se vuelven a mirar al salir a escena.
    for (const chunk of this.chunks.values()) {
      if (!chunk) continue;
      for (const o of chunk.occluders) {
        if (o instanceof Hall) this.fitOut(o);
        else if (o instanceof Gate) o.deed(keys.has(o.def.site));
      }
      for (const b of chunk.buildings) if (old.has(b.def.id) !== keys.has(b.def.id)) b.locked = !keys.has(b.def.id);
    }
  }

  /** ¿Es esa casa del jugador? */
  mine(house: number): boolean {
    return this.keys.has(house);
  }

  private halls(): Hall[] {
    return this.active.flatMap((c) => c.occluders.filter((o) => o instanceof Hall));
  }

  /** Nave en la que cae ese punto. */
  hallAt(x: number, z: number): Hall | null {
    return this.halls().find((o) => inHall(o.def, x, z)) ?? null;
  }

  // ---------------------------------------------------------------- consulta

  /** La vivienda en la que está quien juega; fuera de ella, nada cambia. */
  loft: Loft | null = null;

  /** La vivienda, si ese punto cae en su planta y se pregunta desde su altura. */
  private aloft(x: number, z: number): Loft | null {
    return this.loft && !apart(this.loft.y) && this.loft.holds(x, z) ? this.loft : null;
  }

  /** Bloque de la ciudad que está montado. */
  blockOf(id: number): Block | null {
    for (const chunk of this.active) for (const o of chunk.occluders) if (o instanceof Block && o.id === id) return o;
    return null;
  }

  contains(x: number, z: number): boolean {
    if (this.aloft(x, z)) return true;
    return this.buildingAt(x, z) !== null || (this.zone.halls?.some((h) => Math.abs(h.x - x) < 40 && Math.abs(h.z - z) < 40 && inHall(h, x, z)) ?? false) || (this.zone.mall !== undefined && inMall(this.zone.mall, x, z));
  }

  buildingAt(x: number, z: number): Building | null {
    for (const b of this.buildings) if (b.contains(x, z)) return b;
    return null;
  }

  /** Una casa de las que hay cerca, por su número. */
  house(id: number): Building | undefined {
    return this.buildings.find((b) => b.def.id === id);
  }

  /** La terraza de un ático: está dentro de su edificio, pero al aire. */
  openAir(x: number, z: number): boolean {
    return this.buildingAt(x, z)?.openAir(x, z) ?? false;
  }

  /** Plantas del edificio en ese punto (1 fuera de cualquier edificio). */
  maxFloorAt(x: number, z: number): number {
    return this.buildingAt(x, z)?.def.floors ?? 1;
  }

  /** Cota del suelo de planta baja: solería del edificio o terreno. */
  groundAt(x: number, z: number): number {
    return this.aloft(x, z)?.y ?? this.deckAt(x, z) ?? this.buildingAt(x, z)?.baseY ?? this.terrain.heightAt(x, z);
  }

  /** Metros de agua que hay sobre el lecho para quien está a esa cota; 0 en seco o por un puente. */
  waterAt(x: number, z: number, y: number): number {
    const level = this.streams.levelAt(x, z);
    if (level === null) return 0;
    const bed = this.terrain.heightAt(x, z);
    return y > level + 0.1 && y - bed > 0.15 ? 0 : Math.max(0, level - bed);
  }

  /** Cota del puente que se pisa en ese punto, o `null`. Depende de la altura desde la que se pregunta. */
  deckAt(x: number, z: number): number | null {
    return this.zone.decks ? deckAt(this.zone.decks, x, z) : null;
  }

  /** ¿Hay un puente en ese punto, por arriba o por abajo? */
  bridged(x: number, z: number): boolean {
    return this.zone.decks?.some((d) => d.slabs.some((s) => pointInPolygon(x, z, s.poly))) ?? false;
  }

  collide(x: number, z: number, radius: number, floor: number, y?: number): boolean {
    const loft = this.aloft(x, z);
    if (loft) return loft.touches(x, z, radius, y);
    return !inReach(this.zone, x, z, radius) || this.touches(x, z, radius, floor, y);
  }

  walls(x: number, z: number, radius: number, floor: number): boolean {
    return this.collide(x, z, radius, floor) || this.doorBlocks(x, z, radius, floor);
  }

  /** Obstáculos que cambian de sitio: los coches del tren. */
  rolling: readonly Solid[] = [];
  /** Coches aparcados de adorno: tampoco son de ningún trozo. */
  parked: ((x: number, z: number, radius: number, y?: number) => boolean) | null = null;

  /** Choca con algo de verdad: el límite del mapa no cuenta, que los coches van y vienen de más allá. */
  touches(x: number, z: number, radius: number, floor: number, y?: number): boolean {
    const loft = this.aloft(x, z);
    if (loft) return loft.touches(x, z, radius, y);
    if (floor >= LOFTY && !this.buildingAt(x, z)?.def.host) {
      // Desde un ático la ciudad queda a sus pies: cuenta la altura, no la planta, y el tiro acaba en el suelo.
      if (y !== undefined && y < this.terrain.heightAt(x, z)) return true;
      floor = 0;
    }
    return this.around(x, z, radius).buildings.some((b) => b.collide(x, z, radius, floor, y)) || this.touchesThings(x, z, radius, floor, y);
  }

  /** Lo que estorba a una cámara a ras de suelo; `floor` es la planta de quien juega. */
  blocksLens(x: number, z: number, radius: number, floor: number, y: number): boolean {
    if (this.loft) return this.loft.blocksLens(x, z, radius, y);
    return this.around(x, z, radius).buildings.some((b) => b.blocksLens(x, z, radius, y)) || this.touchesThings(x, z, radius, floor, y - 0.1);
  }

  /**
   * Hasta dónde puede ir la cámara de quien está ahí: qué techo tiene y si vale un
   * punto. Dentro no se queda en la calle, ni al revés; junto a la puerta se la
   * deja pasar lo justo para que cruzar no dé un salto. En coche solo cuentan las naves.
   */
  shelterAt(x: number, z: number, y: number, driving = false): { ceiling: number; holds: (x: number, z: number) => boolean } {
    if (this.loft) return this.loft.shelter(x, z);
    const own = driving ? null : this.buildingAt(x, z);
    const buildings = driving ? [] : this.around(x, z, CELL_REACH).buildings;
    const spare = own ? Math.max(0, THRESHOLD_M - own.behindFront(x, z)) : 0;
    if (own?.openAir(x, z)) return { ceiling: SKY_M, holds: () => true };
    // Por una puerta se pasa bajo el dintel, y fuera suele haber toldo o marquesina.
    let ceiling = own ? own.lensCeiling(y) - spare * 0.2 : Infinity;
    if (!own) for (const b of buildings) {
      const gap = b.toDoor(x, z);
      if (gap < 2.5 && Math.abs(y - b.baseY) < 1) ceiling = Math.min(ceiling, b.lensCeiling(b.baseY) - 0.2 + gap * 0.6);
    }
    const hall = own ? null : this.hallAt(x, z);
    // De la cubierta cuelgan rótulos y luces: a pie se va por debajo.
    if (hall) ceiling = hall.def.y + (driving ? hall.def.h - 0.75 : FLOOR_M);
    return {
      ceiling,
      holds: (cx, cz) => {
        if (driving) return true;
        if (hall && !inHall(hall.def, cx, cz) && toHall(hall.def, cx, cz).z > Math.max(0, THRESHOLD_M + toHall(hall.def, x, z).z)) return false;
        const there = this.around(cx, cz, 0.05).buildings.find((b) => b.contains(cx, cz)) ?? null;
        if (there === own) return true;
        if (own) return !there && -own.behindFront(cx, cz) <= spare;
        return there!.behindFront(cx, cz) <= Math.max(0, THRESHOLD_M - there!.toDoor(x, z));
      },
    };
  }

  /** Choca con algo que no es un edificio. */
  private touchesThings(x: number, z: number, radius: number, floor: number, y?: number): boolean {
    const { solids } = this.around(x, z, radius);
    if (floor > 0) return false;
    for (const s of solids) if (deckBlocks(s) && !under(s.top) && (y === undefined || topAt(s, x, z) > y) && circleHitsPolygon(x, z, radius, s.poly)) return true;
    for (const s of this.rolling) if ((y === undefined || s.top > y) && circleHitsPolygon(x, z, radius, s.poly)) return true;
    // Por la planta de tiendas no se choca con lo aparcado debajo.
    const slab = this.parked === null ? null : this.deckAt(x, z);
    if (slab !== null && slab - this.terrain.heightAt(x, z) > STOREY_M) return false;
    return this.parked !== null && this.parked(x, z, radius, y);
  }

  /** Luna de un edificio, reja o malla en ese punto: para una bala no es pared. */
  paneAt(x: number, z: number, floor: number, y: number): boolean {
    if (this.aloft(x, z)) return false;
    const { buildings, solids } = this.around(x, z, 0.05);
    if (buildings.some((b) => b.paneAt(x, z, floor, y))) return true;
    const hit = floor > 0 ? [] : solids.filter((s) => deckBlocks(s) && !under(s.top) && topAt(s, x, z) > y && circleHitsPolygon(x, z, 0.05, s.poly));
    return hit.length > 0 && hit.every((s) => s.airy);
  }

  /** Plantas de los obstáculos que toca un círculo. */
  solidsAt(x: number, z: number, radius: number): (readonly Vec2[])[] {
    return this.solidsNear(x, z, radius).filter(deckBlocks).map((s) => s.poly);
  }

  /** Candidatos a chocar con un círculo: los de su celda, o todos si es muy grande. */
  private around(x: number, z: number, radius: number): { buildings: Building[]; solids: Solid[] } {
    if (radius > CELL_REACH) return { buildings: this.buildings, solids: this.solidsNear(x, z, radius) };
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
        solids: this.solidsNear(cx, cz, reach),
      };
      this.near.set(key, cell);
    }
    return cell;
  }

  /** Obstáculos que toca un círculo. Las cajas descartan casi todo sin mirar los polígonos. */
  private solidsNear(x: number, z: number, reach: number): Solid[] {
    const out: Solid[] = [];
    for (const chunk of this.active) {
      const box = boxesOf(chunk.solids);
      const n = chunk.solids.length;
      const hit = (k: number): boolean => box[k]! < x + reach && box[k + 1]! > x - reach && box[k + 2]! < z + reach && box[k + 3]! > z - reach;
      if (!hit(n * 4)) continue;
      for (let i = 0; i < n; i += 1) if (hit(i * 4) && !this.cleared(chunk.solids[i]!) && circleHitsPolygon(x, z, reach, chunk.solids[i]!.poly)) out.push(chunk.solids[i]!);
    }
    return out;
  }

  /** Rincones recogidos: ni se ven ni estorban. */
  private readonly struck = new Set<string>();

  /** Monta o recoge el decorado de un rincón. */
  dress(id: string, on: boolean): void {
    for (const part of [...this.packed.get(id) ?? []]) this.dressPart(id, part, true);
    if (this.struck.has(id) !== on) return;
    if (on) this.struck.delete(id);
    else this.struck.add(id);
    this.near.clear();
    const set = this.setOf(id);
    if (set) set.root.visible = on;
  }

  /** Piezas quitadas de decorados que se están montando o recogiendo. */
  private readonly packed = new Map<string, Set<number>>();

  private setOf(id: string): SetPiece | undefined {
    for (const chunk of this.chunks.values()) {
      const set = chunk?.sets.get(id);
      if (set) return set;
    }
    return undefined;
  }

  private cleared({ of, part }: Solid): boolean {
    return of !== undefined && (this.struck.has(of) || this.vacant.has(of) || (part !== undefined && this.packed.get(of)?.has(part) === true));
  }

  /** Dónde está cada pieza de un rincón, si está a mano. */
  partsOf(id: string): readonly Vec2[] | null {
    return this.setOf(id)?.parts ?? null;
  }

  /** Pone o quita una pieza suelta del decorado. */
  dressPart(id: string, part: number, on: boolean): void {
    let gone = this.packed.get(id);
    if (!gone) this.packed.set(id, gone = new Set());
    if (on) gone.delete(part);
    else gone.add(part);
    this.near.clear();
    this.setOf(id)?.show(part, on);
  }

  /** En una escalinata los coches van despacio. */
  stepsAt(x: number, z: number): boolean {
    return this.terrain.stepsAt(x, z) !== null;
  }

  stairHeightAt(x: number, z: number, y: number): number | null {
    return this.aloft(x, z) ? null : this.buildingAt(x, z)?.stairHeightAt(x, z, y) ?? null;
  }

  /** Hay peldaños a menos de un paso largo: los pies tienen que buscar huella. */
  nearStairs(x: number, z: number): boolean {
    return !this.aloft(x, z) && (this.terrain.stepsAt(x, z, 0.9) !== null || (this.buildingAt(x, z)?.nearStairs(x, z, 0.9) ?? false));
  }

  /** Pavimento de la calle en ese punto. */
  surfaceAt(x: number, z: number): SurfaceKind {
    if (this.aloft(x, z)) return 'slabs';
    if (this.tracks?.(x, z)) return 'asphalt';
    if (this.deckAt(x, z) !== null) return deckSurface(this.zone.decks!, x, z);
    return this.terrain.stepsAt(x, z) ? 'slabs' : surfaceAt(this.zone, x, z);
  }

  /** Altura real que se pisa, peldaño a peldaño. */
  treadAt(x: number, z: number, y: number): number {
    return this.aloft(x, z)?.y ?? this.deckAt(x, z) ?? this.buildingAt(x, z)?.treadAt(x, z, y) ?? this.terrain.treadAt(x, z);
  }

  /** Barandilla de una escalera de interior a esa cota. */
  railBlocks(x: number, z: number, y: number, radius: number): boolean {
    return this.buildingAt(x, z)?.railBlocks(x, z, y, radius) ?? false;
  }

  /** Dónde descansa lo que cae desde la cota `y`: suelo, forjado o peldaño. */
  restAt(x: number, z: number, y: number): number {
    return this.aloft(x, z)?.y ?? this.deckAt(x, z) ?? this.buildingAt(x, z)?.restAt(x, z, y) ?? this.terrain.treadAt(x, z);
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
    // Son miles: antes de mirar sus lados, que la línea pase por su recuadro.
    const [x0, x1, z0, z1] = [Math.min(target.x, camera.x) - 0.01, Math.max(target.x, camera.x) + 0.01, Math.min(target.z, camera.z) - 0.01, Math.max(target.z, camera.z) + 0.01];
    return this.wallPrisms.some((w) => w.x0 < x1 && w.x1 > x0 && w.z0 < z1 && w.z1 > z0 && segmentHitsPrism(target, camera, w.poly, w.top));
  }

  // ----------------------------------------------------------------- cutaway

  /** Reparte las copas de los árboles sin dibujar, para compilarlas con lo demás. */
  leaf(): void {
    this.canopy.update();
  }

  /** Antes de dibujar: aparta los edificios grandes y la ciudad lejana que no entran en cámara. */
  cull(camera: THREE.Camera, x: number, z: number): void {
    this.drawn = true;
    camera.updateMatrixWorld();
    this.canopy.update();
    this.frustum.setFromProjectionMatrix(this.lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    this.backdrop?.cull(this.frustum);
    this.middle?.cull(this.frustum);
    if (!this.backdrop?.warm()) this.middle?.warm();
    for (const { root, sphere } of this.hugeOnes) {
      // Cerca se quedan aunque no se vean: su sombra sí.
      root.visible = Math.hypot(sphere.center.x - x, sphere.center.z - z) < sphere.radius + SHADE_M || this.frustum.intersectsSphere(sphere);
    }
  }

  showSolid(at: THREE.Vector3): void {
    this.mall?.whole(at);
    this.ghostIds = [];
    const own = this.buildingAt(at.x, at.z);
    for (const b of this.buildings) {
      b.root.visible = true;
      if (b === own) b.showInside();
      else b.showSolid();
    }
    for (const chunk of this.active) for (const o of chunk.occluders) o.setHidden(false);
  }

  /**
   * Abre el edificio del jugador y atenúa lo que se interponga entre su cuerpo y
   * la cámara. Funciona con cualquier giro: solo depende de la posición de esta.
   */
  updateCutaway(px: number, pz: number, floor: number, camera: THREE.Vector3, aloft: number | null = null): number {
    const own = aloft === null ? this.buildingAt(px, pz) : null;
    const now = performance.now();
    const feet = aloft ?? this.groundAt(px, pz) + floor * FLOOR_M;
    const points = BODY_SAMPLES.map((h) => new THREE.Vector3(px, feet + h, pz));
    // Dentro de casa también cuenta el suelo de alrededor: la habitación se ve entera.
    if (own) {
      for (const [dx, dz] of ROOM_SAMPLES) {
        if (own.contains(px + dx, pz + dz)) points.push(new THREE.Vector3(px + dx, feet + 0.2, pz + dz));
      }
    }
    // En una nave, la planta entera: hay que ver el coche, no solo a quien lo lleva.
    if (this.loft) for (const p of this.loft.corners()) points.push(new THREE.Vector3(p.x, feet + 0.3, p.z));
    const hall = aloft === null && floor === 0 && !this.loft ? this.hallAt(px, pz) : null;
    if (hall) for (const [u, v] of [[-0.4, 0.12], [0.4, 0.12], [-0.4, 0.88], [0.4, 0.88], [0, 0.5]] as const) {
      const at = rotate(u * hall.def.w, -v * hall.def.d, hall.def.angle);
      points.push(new THREE.Vector3(hall.def.x + at.x, feet + 0.6, hall.def.z + at.z));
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
      b.root.visible = !this.overhead(b.door.x, b.baseY, b.door.z);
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
