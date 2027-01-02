import * as THREE from 'three';
import { LANDING_M, type Flight } from '../game/upstairs';
import { FLOOR_M, ROOF_THICK, SLAB_THICK, WALL_KEEP_FRACTION, WALL_THICK } from '../config';
import { rotate, type Vec2 } from '../core/geom';
import { mergedCopy, mergeStatic, mergeStaticSteps } from '../render/merge';
import { bakeMetricUv, type Materials, type Surface } from '../render/materials';
import type { Stash } from '../game/loot';
import { furnishFlat, furnishLobby, furnishFloor, furnishStudio } from './furniture';
import { hipRoof, ROOF_PITCH } from './roof';
import type { ShopFit } from './shopPlan';
import { dressFront, frontSolids, wallCladding } from './shopFront';
import { DOOR_WIDTH, doorOf, isShop, lookOf, planOf, shopWindows, type ShopKind, type ShopLook, type StairPlan } from './shops';
import { bladeSign, facadeSign } from './signage';
import type { DoorStyle, VillaPlan } from './estates/plan';
import { LIFT } from './estates/cabin';

/**
 * Edificio genérico con cutaway duro. Se construye alineado a los ejes y luego
 * se gira entero alrededor de su centro: las consultas llegan en coordenadas de
 * mundo y se pasan a las locales.
 *
 * Reglas (equivalentes a D13/D14/D16/D17 del proyecto Godot):
 *  - Desde fuera está cerrado: muros, forjados y tejado completos.
 *  - Desde dentro solo existe hasta la planta pisada y el tejado desaparece.
 *  - En esa planta, las fachadas que miran a la cámara y los tabiques situados
 *    entre ella y el personaje conservan solo el 25 % inferior; puertas y
 *    ventanas caen con su paño. Vale para cualquier giro de cámara.
 *
 * Por dentro no se construye nada hasta que se consigue entrar (`load`): de una
 * casa cerrada solo existe la cáscara. Los choques sí están desde el principio.
 */

export type BuildingKind = 'house' | ShopKind;

export interface BuildingDef {
  id: number;
  x0: number;
  z0: number;
  w: number;
  d: number;
  floors: number;
  doorSide: 'zmin' | 'zmax';
  tint: number;
  /** Giro en radianes alrededor del centro de la huella (por defecto 0). */
  angle?: number;
  /** Cota de la solería de planta baja (por defecto 0). */
  y?: number;
  /** Metros de cimiento visible por debajo de la solería. */
  plinth?: number;
  /** Tipo de local: cambia el letrero y el amueblado de la planta baja. */
  kind?: BuildingKind;
  /** Planta, muebles y fachada propios de este comercio. */
  fit?: ShopFit;
  /** Local en los bajos de un bloque: sin tejado propio. */
  under?: boolean;
  /** Portal de un bloque: abajo, vestíbulo con buzones y ascensor; arriba, un piso. */
  portal?: boolean;
  /** Su piso es un estudio: una habitación con cocina y un baño. */
  studio?: boolean;
  /** Colores de los muebles; si falta, salen al azar del número de la casa. `kitchen` es un modelo de `KITCHENS`. */
  finish?: { wood: number; sofa: number; bed: number; rug: number; accent: number; kitchen: number };
  /** Nombre visible del local (p. ej. «Armería»). */
  name?: string;
  /** Casa de lujo, con su plano: la levanta `estates/villa.ts`. */
  villa?: VillaPlan;
  /** Bloque en cuya azotea está el ático. */
  host?: { poly: readonly Vec2[]; y1: number };
  /** El ascensor de su portal funciona: lleva al ático con ese número. */
  lift?: number;
}

/** Color del toldo de cada local. */
const AWNINGS: Record<string, number> = { bar: 0x8c3a30, clothes: 0x5a3f6b, barber: 0x2f5a7a };

/** Pasa un punto de la huella sin girar a coordenadas de mundo. */
export function localToWorld(def: BuildingDef, x: number, z: number): Vec2 {
  const cx = def.x0 + def.w / 2;
  const cz = def.z0 + def.d / 2;
  const p = rotate(x - cx, z - cz, def.angle ?? 0);
  return { x: cx + p.x, z: cz + p.z };
}

export function worldToLocal(def: BuildingDef, x: number, z: number): Vec2 {
  const cx = def.x0 + def.w / 2;
  const cz = def.z0 + def.d / 2;
  const p = rotate(x - cx, z - cz, -(def.angle ?? 0));
  return { x: cx + p.x, z: cz + p.z };
}

export interface AbRect {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  /** Altura de un mueble sobre su suelo; sin ella llega al techo. */
  top?: number;
}

export interface Opening {
  a: number;
  b: number;
  y0: number;
  y1: number;
  kind: 'door' | 'window';
  /** Solo en las casas de lujo. */
  style?: DoorStyle;
}

export interface Run {
  axis: 'x' | 'z';
  fixed: number;
  from: number;
  to: number;
  openings: Opening[];
  inner: boolean;
}

/** Hoja de una puerta de calle que se abre y se cierra. */
export interface Leaf {
  pivot: THREE.Group;
  /** Paño del hueco: la hoja se oculta con él. */
  piece: THREE.Object3D;
  /** 0 cerrada, 1 abierta de par en par. */
  open: number;
}

interface Piece {
  object: THREE.Object3D;
  /** Centro del paño en coordenadas locales. */
  at: Vec2;
  /** Normal hacia la calle en las fachadas; `null` en los tabiques. */
  out: Vec2 | null;
  /** Media longitud de los paños de muro que corren de norte a sur; 0 en lo demás. */
  half: number;
  cut: boolean;
}

interface Hanging {
  object: THREE.Object3D;
  piece: THREE.Object3D;
}

export interface FloorGroup {
  group: THREE.Group;
  furniture: THREE.Group;
  pieces: Piece[];
  hung: Hanging[];
}

/** Tramo recto; ocupa el rectángulo y sube hacia `climb`. */
export interface StairSpec extends AbRect {
  level: number;
  climb: StairPlan['climb'];
  /** Lado de la barandilla, hacia la habitación. */
  open: 1 | -1;
}
const DOOR_TOP = 2.1;
/** Canto del cerco, y cuánto giran la hoja de un tabique y la de la calle. */
export const JAMB = 0.07;
export const INNER_AJAR = Math.PI * 0.42;
const STREET_AJAR = Math.PI * 0.53;
/** Lo que se despega una cámara de techos, dinteles y suelos. */
const LENS_GAP = 0.1;
const SILL = 0.9;
const WINDOW_TOP = 1.95;
/** Hoja exterior del muro: da el fondo de los huecos. El tabique va por dentro. */
export const SKIN = 0.2;
/** Del eje del muro a su cara exterior. */
export const FACE = WALL_THICK / 2 + SKIN;
const EAVE = 0.5;

/** Pintura de las habitaciones: [zona oeste, zona este]. */
const ROOMS: readonly (readonly [number, number])[] = [
  [0xd99a45, 0xa9bf97],
  [0xe2cb98, 0xc98c6a],
  [0x9fb7a8, 0xe0bd72],
  [0xe3d6b8, 0xb9c4bd],
  [0xcf8d63, 0xe4d2a4],
];
const JOINERY = [0x6d4326, 0x3f5b46, 0x7a4a2a, 0x4c3423, 0x3d5566] as const;

const STAIR_STEPS = 13;
/** Largo y ancho del tramo, y holgura con la pared en la que se apoya. */
const STAIR_RUN = 2.6;
const STAIR_WIDE = 1;
const STAIR_GAP = 0.12;
/** Fondo del pasillo de las plantas altas: la escalera y el paso a su lado. */
const HALL = STAIR_GAP + STAIR_WIDE + 0.98;
/** Fondo del baño de un estudio. */
const STUDIO_BATH = 2.15;
/** En las casas la escalera arranca a un paso largo del muro. */
const HOUSE_STAIR: StairPlan = { wall: 'north', climb: 'east', from: 1 };

/** Fracción subida en ese punto del tramo, de 0 a 1. */
function climbed(s: StairSpec, x: number, z: number): number {
  const t = s.climb === 'east' ? (x - s.x0) / (s.x1 - s.x0) : s.climb === 'west' ? (s.x1 - x) / (s.x1 - s.x0) : (s.z1 - z) / (s.z1 - s.z0);
  return THREE.MathUtils.clamp(t, 0, 1);
}

/** Lo que puede haberse hundido algo en el suelo sin dejar de descansar en él. */
const REST_M = 0.45;
/** Con un forjado se es más estricto: a esta distancia por debajo ya es el techo, no el suelo. */
const SLAB_REST_M = 0.2;

const within = (r: AbRect, x: number, z: number, margin = 0): boolean => x > r.x0 - margin && x < r.x1 + margin && z > r.z0 - margin && z < r.z1 + margin;
/** Alto del zócalo de los locales. */
const DADO_TOP = 1.1;

export class Building {
  readonly root = new THREE.Group();
  floors: FloorGroup[] = [];
  readonly roof = new THREE.Group();
  /** Plantas fundidas y sin muebles: lo que se dibuja con la casa cerrada. */
  protected closed = new THREE.Group();
  /** Contorno dorado que sustituye al edificio cuando tapa al jugador. */
  readonly ghostOutline = new THREE.Group();
  readonly bounds = new THREE.Box3();
  readonly def: BuildingDef;

  protected readonly X0: number;
  protected readonly X1: number;
  protected readonly Z0: number;
  protected readonly Z1: number;
  protected readonly stairs: StairSpec[] = [];
  private readonly colliders: AbRect[][] = [];
  protected readonly furnitureColliders: AbRect[][] = [];
  /** Muebles que no han cabido en cada planta. */
  readonly missed: string[][] = [];
  /** Muebles que se pueden registrar, en coordenadas del mundo. */
  stashes: Stash[] = [];
  protected readonly mats: Materials;
  private readonly ray = new THREE.Ray();
  private readonly scratch = new THREE.Vector3();
  private readonly target = new THREE.Vector3();
  /** Cota de la solería de planta baja. */
  readonly baseY: number;
  /** Acabados del local; las casas no tienen. */
  private readonly look: ShopLook | null;
  protected leaf: Leaf | null = null;
  /** Borde oeste de la puerta de calle. */
  protected readonly doorA: number;
  /** El interior está montado. */
  loaded = false;
  /** Lo que cuelga de los muros del local, para volver a colgarlo al montarlo. */
  private wares: THREE.Object3D[] = [];
  /** Centro del umbral de la calle. */
  readonly door: Vec2;
  /** Cerradura de la puerta de calle: para el jugador, no para los vecinos. */
  locked: boolean;

  /** Con `later`, la tienda se monta después, a trozos, con `stock`. */
  constructor(mats: Materials, def: BuildingDef, later = false) {
    this.mats = mats;
    this.def = def;
    this.X0 = def.x0;
    this.X1 = def.x0 + def.w;
    this.Z0 = def.z0;
    this.Z1 = def.z0 + def.d;

    this.baseY = def.y ?? 0;
    this.look = lookOf(def);
    this.locked = !this.look || def.fit?.club !== undefined;
    this.doorA = this.X0 + doorOf(def);
    this.door = this.doorstep(0);

    this.root.name = `house-${def.id}`;
    // Girar alrededor del centro: mundo = centro + R · (local − centro).
    const origin = localToWorld(def, 0, 0);
    this.root.position.set(origin.x, this.baseY, origin.z);
    this.root.rotation.y = def.angle ?? 0;
    this.root.add(this.roof);
    this.root.add(this.ghostOutline);
    this.roof.name = `house-${def.id}-roof`;
    this.ghostOutline.name = `house-${def.id}-ghost`;

    if (!def.villa || def.villa.stair) for (let level = 0; level < def.floors - 1; level += 1) this.stairs.push(this.flight(level, def.villa?.stair ?? (isShop(def.kind) ? planOf(def).stair : HOUSE_STAIR)));
    for (let floor = 0; floor < def.floors; floor += 1) this.colliders.push(this.buildColliders(floor));
    this.floors = this.blankFloors();
    if (!def.under) this.buildRoof();

    // Caja de oclusión ajustada al volumen construido, sin margen: con margen,
    // estar pegado a la fachada contaba como "detrás del edificio" y el
    // personaje se dibujaba como silueta en plena calle.
    this.bounds.set(
      new THREE.Vector3(this.X0, -0.2, this.Z0),
      new THREE.Vector3(this.X1, def.floors * FLOOR_M + ROOF_THICK + (def.villa ? 0.5 : (Math.min(def.w, def.d) / 2) * ROOF_PITCH), this.Z1),
    );

    this.buildGhostOutline();
    if (def.plinth) {
      this.mesh(this.root, 'rubble', def.w + FACE * 2 + 0.06, def.plinth, def.d + FACE * 2 + 0.06, def.x0 + def.w / 2, -0.09 - def.plinth / 2, def.z0 + def.d / 2, true);
    }
    this.buildShell();
    if (!later) for (const _ of this.stock());
  }

  /** Tramo de una planta a la siguiente. Los de una casa alta van uno encima de otro. */
  private flight(level: number, { wall, climb, from }: StairPlan): StairSpec {
    const base = { level, climb };
    if (wall === 'north') return { ...base, open: 1, x0: this.X0 + from, x1: this.X0 + from + STAIR_RUN, z0: this.Z0 + STAIR_GAP, z1: this.Z0 + STAIR_GAP + STAIR_WIDE };
    const x0 = wall === 'west' ? this.X0 + STAIR_GAP : this.X1 - STAIR_GAP - STAIR_WIDE;
    return { ...base, open: wall === 'west' ? 1 : -1, x0, x1: x0 + STAIR_WIDE, z0: this.Z0 + from, z1: this.Z0 + from + STAIR_RUN };
  }

  protected blankFloors(): FloorGroup[] {
    return Array.from({ length: this.def.floors }, (_, floor) => {
      const group = new THREE.Group();
      group.name = `${this.root.name}-floor-${floor}`;
      const furniture = new THREE.Group();
      group.add(furniture);
      return { group, furniture, pieces: [], hung: [] };
    });
  }

  /** Lo que se ve con el edificio cerrado, fundido: fachadas y, en un local, lo que asoma por la luna. */
  protected buildShell(): void {
    const paint = this.mats.paintwork;
    const floors = this.blankFloors();
    const stage = new THREE.Group();
    for (const [floor, entry] of floors.entries()) {
      stage.add(entry.group);
      const seen = this.look !== null && floor === 0;
      // La planta alta de una casa la viste la fachada del bloque que la contiene.
      if (this.flat && floor > 0) continue;
      for (const run of this.runsFor(floor)) if (!run.inner || seen) this.addRun(entry, run, floor * FLOOR_M);
      if (floor < (this.look ? 2 : 1)) this.buildSlab(entry, floor);
    }
    const ground = floors[0]!;
    // Cerrada tiene techo: si se corta el bloque de encima, no se ve una sala sin muebles.
    if (this.flat) this.mesh(ground.group, 'concrete', this.def.w + 0.2, SLAB_THICK, this.def.d + 0.2, (this.X0 + this.X1) / 2, FLOOR_M - SLAB_THICK / 2 + 0.01, (this.Z0 + this.Z1) / 2, false);
    if (this.look) this.buildStairs(ground, 0);
    this.buildShopSign(floors);
    bakeMetricUv(this.root);
    bakeMetricUv(stage);
    this.closed = mergedCopy(stage, paint, new Set(floors.map((f) => f.furniture)));
    this.root.add(this.closed);
    mergeStatic(this.roof, paint);
    if (this.leaf) {
      mergeStatic(this.leaf.pivot, paint);
      for (const mesh of this.leaf.pivot.children) mesh.castShadow = false;
    }
    this.showSolid();
  }

  /** Lo que se ve de la tienda por la luna del escaparate, con lo que cuelga de sus paredes. */
  *stock(): Generator<void, void, void> {
    if (!this.look) return;
    const { furniture } = this.floors[0]!;
    const hung = yield* this.furnishing(furniture, 0);
    this.wares = hung.map((item) => item.clone());
    yield;
    bakeMetricUv(furniture);
    yield;
    yield* mergeStaticSteps(furniture, this.mats.paintwork);
    yield;
    // Los carteles van con la fachada cerrada: al entrar los llevan los paños que se cortan.
    const decor = new THREE.Group();
    for (const item of hung) decor.add(item);
    bakeMetricUv(decor);
    mergeStatic(decor, this.mats.paintwork);
    this.closed.add(decor);
    this.root.add(furniture);
    this.showSolid();
  }

  /** Monta el interior: tabiques, forjados, escaleras, muebles y los paños que se cortan. */
  load(): void {
    if (this.loaded) return;
    this.loaded = true;
    const paint = this.mats.paintwork;
    const stage = new THREE.Group();
    const floors = this.blankFloors();
    for (const [floor, entry] of floors.entries()) {
      stage.add(entry.group);
      for (const run of this.runsFor(floor)) this.addRun(entry, run, floor * FLOOR_M);
      this.buildSlab(entry, floor);
      this.buildStairs(entry, floor);
      this.buildCeiling(entry, floor);
      const shop = this.look !== null && floor === 0;
      for (const item of shop ? this.wares.map((ware) => ware.clone()) : this.furnish(entry.furniture, floor)) this.hangOn(entry, item);
    }
    this.buildShopSign(floors);
    bakeMetricUv(stage);
    for (const [floor, entry] of floors.entries()) {
      for (const piece of entry.pieces) if (!(piece.object instanceof THREE.Mesh)) mergeStatic(piece.object, paint);
      mergeStatic(entry.furniture, paint);
      mergeStatic(entry.group, paint, new Set([entry.furniture, ...entry.pieces.map((p) => p.object)]));
      if (this.look && floor === 0) entry.furniture = this.floors[0]!.furniture;
      entry.group.visible = false;
      this.root.add(entry.group);
      entry.group.updateMatrixWorld(true);
      entry.group.traverse((node) => { node.matrixAutoUpdate = false; });
    }
    this.floors = floors;
  }

  /** Lo desmonta y devuelve la memoria. */
  unload(): void {
    if (!this.loaded) return;
    this.loaded = false;
    const floors = this.blankFloors();
    if (this.look) floors[0]!.furniture = this.floors[0]!.furniture;
    for (const { group } of this.floors) {
      group.removeFromParent();
      group.traverse((node) => { if (node instanceof THREE.Mesh) (node.geometry as THREE.BufferGeometry).dispose(); });
    }
    this.floors = floors;
    if (this.leaf) this.leaf.piece = floors[0]!.group;
    this.showSolid();
  }

  // ---------------------------------------------------------------- consulta

  contains(wx: number, wz: number): boolean {
    const { x, z } = worldToLocal(this.def, wx, wz);
    return x > this.X0 && x < this.X1 && z > this.Z0 && z < this.Z1;
  }

  /** Altura de la rampa más cercana a `y`, o `null` si no hay escalera. */
  stairHeightAt(wx: number, wz: number, y: number): number | null {
    const { x, z } = worldToLocal(this.def, wx, wz);
    let best: number | null = null;
    for (const s of this.stairs) {
      if (!within(s, x, z)) continue;
      const height = this.baseY + (s.level + climbed(s, x, z)) * FLOOR_M;
      if (best === null || Math.abs(height - y) < Math.abs(best - y)) best = height;
    }
    return best;
  }

  /** Tramos de escalera en el mundo: el pie y la cabeza de cada uno, a un paso de los peldaños. */
  flights(): Flight[] {
    return this.stairs.map((s) => {
      const [mx, mz] = [(s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2];
      const [low, high] = s.climb === 'east' ? [{ x: s.x0 - LANDING_M, z: mz }, { x: s.x1 + LANDING_M, z: mz }]
        : s.climb === 'west' ? [{ x: s.x1 + LANDING_M, z: mz }, { x: s.x0 - LANDING_M, z: mz }]
          : [{ x: mx, z: s.z1 + LANDING_M }, { x: mx, z: s.z0 - LANDING_M }];
      const y = this.baseY + s.level * FLOOR_M;
      return { foot: { ...localToWorld(this.def, low.x, low.z), y }, head: { ...localToWorld(this.def, high.x, high.z), y: y + FLOOR_M } };
    });
  }

  /** ¿Hay una escalera a menos de `margin` metros? */
  nearStairs(wx: number, wz: number, margin: number): boolean {
    const { x, z } = worldToLocal(this.def, wx, wz);
    return this.stairs.some((s) => within(s, x, z, margin));
  }

  /** Huella del peldaño, o el forjado más cercano a `y`. */
  treadAt(wx: number, wz: number, y: number): number {
    const { x, z } = worldToLocal(this.def, wx, wz);
    let best: number | null = null;
    for (const s of this.stairs) {
      if (!within(s, x, z)) continue;
      const i = Math.min(STAIR_STEPS - 1, Math.floor(climbed(s, x, z) * STAIR_STEPS));
      const height = this.baseY + (s.level + (i + 1) / STAIR_STEPS) * FLOOR_M;
      if (Math.abs(height - y) < 1.5 && (best === null || Math.abs(height - y) < Math.abs(best - y))) best = height;
    }
    if (best !== null) return best;
    const level = Math.max(0, Math.round((y - this.baseY) / FLOOR_M));
    return this.baseY + level * FLOOR_M + (level > 0 ? 0.04 : 0);
  }

  /** Suelo o peldaño en el que descansa lo que cae desde la cota `y`: el más alto que no le queda por encima. */
  restAt(wx: number, wz: number, y: number): number {
    const { x, z } = worldToLocal(this.def, wx, wz);
    // Por encima de la cubierta no hay más forjados.
    const level = Math.min(this.def.floors, Math.max(0, Math.floor((y + SLAB_REST_M - this.baseY) / FLOOR_M)));
    const slab = this.baseY + level * FLOOR_M + (level > 0 ? 0.04 : 0);
    let hole: number | null = null;
    for (const s of this.stairs) {
      if ((s.level !== level && s.level !== level - 1) || !within(s, x, z)) continue;
      const height = this.baseY + (s.level + (Math.min(STAIR_STEPS - 1, Math.floor(climbed(s, x, z) * STAIR_STEPS)) + 1) / STAIR_STEPS) * FLOOR_M;
      if (s.level === level && height <= y + REST_M) return height;
      // En el hueco de la escalera no hay forjado: lo que aguanta es el peldaño de abajo.
      if (s.level === level - 1) hole = height;
    }
    return hole ?? slab;
  }

  /** La barandilla de una escalera, con su costado: lo que cae por los peldaños no la cruza, salvo por encima. */
  railBlocks(wx: number, wz: number, y: number, radius: number): boolean {
    const { x, z } = worldToLocal(this.def, wx, wz);
    return this.stairs.some((s) => {
      if (!within(s, x, z, radius + 0.04)) return false;
      const edge = s.climb === 'north' ? (s.open > 0 ? s.x1 - x : x - s.x0) : s.open > 0 ? s.z1 - z : z - s.z0;
      if (Math.abs(edge - 0.05) > radius + 0.035) return false;
      const over = y - this.baseY - (s.level + climbed(s, x, z)) * FLOOR_M;
      return over < 0.95 && (s.level === 0 ? y > this.baseY - 0.3 : over > -0.4);
    });
  }

  /** ¿Hay una luna de ventana o escaparate en ese punto, a esa cota? Las balas la atraviesan. */
  paneAt(wx: number, wz: number, floor: number, y: number): boolean {
    const { x, z } = worldToLocal(this.def, wx, wz);
    const { X0, X1, Z0, Z1 } = this;
    if (x < X0 - 0.4 || x > X1 + 0.4 || z < Z0 - 0.4 || z > Z1 + 0.4) return false;
    const height = y - this.baseY - floor * FLOOR_M;
    this.panes[floor] ??= this.runsFor(floor).filter((run) => !run.inner).flatMap((run) => run.openings.filter((o) => o.kind === 'window').map((o) => ({ ...o, axis: run.axis, fixed: run.fixed })));
    return this.panes[floor]!.some((o) => {
      const [along, across] = o.axis === 'x' ? [x, z] : [z, x];
      return along > o.a + 0.03 && along < o.b - 0.03 && Math.abs(across - o.fixed) < FACE + 0.12 && height > o.y0 && height < o.y1;
    });
  }

  private readonly panes: (Opening & { axis: 'x' | 'z'; fixed: number })[][] = [];

  /** Huecos de puerta de cada planta, y cómo queda la hoja de los que siempre la tienen abierta. */
  private readonly gaps: { a: number; b: number; axis: 'x' | 'z'; fixed: number; turn: number | null }[][] = [];

  private gapsOf(floor: number): (typeof this.gaps)[number] {
    return this.gaps[floor] ??= this.runsFor(floor).flatMap((run) => run.openings.filter((o) => o.kind === 'door').map((o) => ({
      a: o.a, b: o.b, axis: run.axis, fixed: run.fixed,
      turn: o.style === 'gap' || o.style === 'slide' ? Infinity : run.inner ? INNER_AJAR * (run.axis === 'x' ? -1 : 1) : this.look && !this.def.fit?.club ? this.outward(run) * STREET_AJAR : null,
    })));
  }

  /**
   * ¿Estorba algo a una cámara en ese punto? Además de lo que para a una persona,
   * cuentan el techo, los dinteles, la escalera y las hojas abiertas.
   */
  blocksLens(wx: number, wz: number, radius: number, y: number): boolean {
    const height = y - this.baseY;
    const floor = THREE.MathUtils.clamp(Math.floor(height / FLOOR_M), 0, this.def.floors - 1);
    if (this.collide(wx, wz, radius, floor, y - 0.1)) return true;
    const { x, z } = worldToLocal(this.def, wx, wz);
    const above = height - floor * FLOOR_M;
    for (const gap of this.gapsOf(floor)) {
      const [along, across] = gap.axis === 'x' ? [x, z - gap.fixed] : [z, x - gap.fixed];
      if (above > DOOR_TOP - LENS_GAP && Math.abs(across) < WALL_THICK / 2 + radius && along > gap.a - radius && along < gap.b + radius) return true;
      const turn = gap.turn ?? (floor === 0 && this.leaf && this.ajar ? this.leaf.pivot.rotation.y : null);
      if (turn === null || turn === Infinity || above > DOOR_TOP) continue;
      // La hoja: un tramo recto desde la bisagra.
      const [u, v] = [along - gap.a - JAMB, across];
      const [du, dv] = [Math.cos(turn), gap.axis === 'x' ? -Math.sin(turn) : Math.sin(turn)];
      const t = THREE.MathUtils.clamp(u * du + v * dv, 0, gap.b - gap.a - JAMB * 2);
      if (Math.hypot(u - du * t, v - dv * t) < radius) return true;
    }
    if (!this.contains(wx, wz)) return false;
    const well = (level: number): boolean => this.stairs.some((s) => s.level === level && within(s, x, z, -0.08));
    if (above > FLOOR_M - SLAB_THICK - LENS_GAP && !well(floor)) return true;
    if (floor > 0 && above < LENS_GAP && !well(floor - 1)) return true;
    return this.stairs.some((s) => {
      if (!within(s, x, z, 0.08)) return false;
      const tread = (s.level + climbed(s, x, z)) * FLOOR_M;
      return height < tread + 0.3 && (s.level === 0 || height > tread - 0.5);
    });
  }

  /** Techo de una cámara que acompaña a quien pisa a esa cota; en la escalera, el de arriba. */
  lensCeiling(feet: number): number {
    const height = Math.max(0, feet - this.baseY);
    const floor = Math.min(Math.floor((height + 0.3) / FLOOR_M), this.def.floors - 1);
    const climbing = height - floor * FLOOR_M > 0.15 && floor < this.def.floors - 1;
    return this.baseY + (floor + (climbing ? 2 : 1)) * FLOOR_M - SLAB_THICK - LENS_GAP - 0.02;
  }

  /** Metros hacia dentro desde la fachada de la puerta; negativos en la calle. */
  behindFront(wx: number, wz: number): number {
    const { z } = worldToLocal(this.def, wx, wz);
    return this.def.doorSide === 'zmax' ? this.Z1 - z : z - this.Z0;
  }

  /** Metros que faltan para estar en el hueco de la puerta. */
  toDoor(wx: number, wz: number): number {
    const { x } = worldToLocal(this.def, wx, wz);
    return Math.hypot(Math.max(0, Math.abs(x - this.doorA - DOOR_WIDTH / 2) - DOOR_WIDTH / 2), this.behindFront(wx, wz));
  }

  collide(wx: number, wz: number, radius: number, floor: number, y?: number): boolean {
    const { x, z } = worldToLocal(this.def, wx, wz);
    const list = this.colliders[Math.min(floor, this.colliders.length - 1)] ?? [];
    const height = y === undefined ? 0 : y - this.baseY - floor * FLOOR_M;
    for (const r of list) {
      if (r.top !== undefined && height > r.top) continue;
      const cx = THREE.MathUtils.clamp(x, r.x0, r.x1);
      const cz = THREE.MathUtils.clamp(z, r.z0, r.z1);
      if ((x - cx) ** 2 + (z - cz) ** 2 < radius * radius) return true;
    }
    return false;
  }

  // ---------------------------------------------------------- puerta de calle

  /** Lo que se prepara o se mueve al acercarse alguien, además de la puerta de calle. Las casas corrientes no tienen nada. */
  attend(_dt: number, _player: (Vec2 & { floor: number }) | null, _people: readonly (Vec2 & { floor: number; active: boolean })[], _moved: (at: Vec2, open: boolean) => void): void {}

  /** Punto a `out` metros del umbral, hacia la calle si es positivo. */
  doorstep(out: number): Vec2 {
    const zmax = this.def.doorSide === 'zmax';
    return localToWorld(this.def, this.doorA + DOOR_WIDTH / 2, zmax ? this.Z1 + out : this.Z0 - out);
  }

  /** ¿Está ese punto en el hueco de la puerta, a menos de `reach` del muro? */
  atDoor(wx: number, wz: number, reach: number): boolean {
    const { x, z } = worldToLocal(this.def, wx, wz);
    return Math.abs(x - this.doorA - DOOR_WIDTH / 2) < DOOR_WIDTH / 2 + 0.3 && Math.abs(z - (this.def.doorSide === 'zmax' ? this.Z1 : this.Z0)) < reach;
  }

  /** La hoja deja pasar. */
  get ajar(): boolean {
    return this.leaf === null || this.leaf.open > 0.4;
  }

  /** La puerta cerrada, como obstáculo para un círculo. */
  doorBlocks(wx: number, wz: number, radius: number): boolean {
    if (!this.leaf || this.ajar || Math.hypot(wx - this.door.x, wz - this.door.z) > radius + 0.7) return false;
    const { x, z } = worldToLocal(this.def, wx, wz);
    const wall = this.def.doorSide === 'zmax' ? this.Z1 : this.Z0;
    const cx = THREE.MathUtils.clamp(x, this.doorA, this.doorA + DOOR_WIDTH);
    const cz = THREE.MathUtils.clamp(z, wall - 0.05, wall + 0.05);
    return (x - cx) ** 2 + (z - cz) ** 2 < radius * radius;
  }

  /** Mueve la hoja hacia abierta o cerrada; devuelve si acaba de empezar a moverse. */
  swingDoor(open: boolean, dt: number): boolean {
    const leaf = this.leaf;
    if (!leaf || leaf.open === Number(open)) return false;
    const started = leaf.open === Number(!open);
    leaf.open = THREE.MathUtils.clamp(leaf.open + (open ? 1 : -1) * dt * 3.2, 0, 1);
    const eased = leaf.open * leaf.open * (3 - 2 * leaf.open);
    leaf.pivot.rotation.y = (this.def.doorSide === 'zmax' ? 1 : -1) * eased * STREET_AJAR;
    leaf.pivot.updateMatrix();
    leaf.pivot.updateMatrixWorld(true);
    return started;
  }

  /** Tapa al jugador y solo se le ve el contorno: lo de dentro tampoco se enseña. */
  get ghosted(): boolean {
    return this.ghostOutline.visible || (!this.closed.visible && !this.floors[0]!.group.visible);
  }

  /** ¿El volumen del edificio se interpone entre `from` y la cámara? */
  hides(from: THREE.Vector3, camera: THREE.Vector3): boolean {
    this.toLocal(from, this.ray.origin);
    this.toLocal(camera, this.target);
    this.ray.direction.subVectors(this.target, this.ray.origin);
    const reach = this.ray.direction.length();
    this.ray.direction.normalize();
    const point = this.ray.intersectBox(this.bounds, this.scratch);
    return point !== null && point.distanceTo(this.ray.origin) < reach;
  }

  protected toLocal(world: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
    const p = worldToLocal(this.def, world.x, world.z);
    return out.set(p.x, world.y - this.baseY, p.z);
  }

  // ---------------------------------------------------------------- cutaway

  updateCutaway(inside: boolean, floor: number, eye: THREE.Vector3, camera: THREE.Vector3, ghost = false): number {
    if (inside) this.load();
    const cuts = this.cutaway(inside, floor, eye, camera, ghost);
    const ground = this.floors[0]!;
    if (this.look) ground.furniture.visible = !ghost;
    if (this.leaf) this.leaf.pivot.visible = this.closed.visible || (ground.group.visible && this.leaf.piece.visible);
    return cuts;
  }

  protected cutaway(inside: boolean, floor: number, eye: THREE.Vector3, camera: THREE.Vector3, ghost: boolean): number {
    // Edificio fantasma: tapa al jugador desde la cámara y no es el suyo. Se
    // oculta entero y deja su contorno; así se ve al personaje y la habitación
    // de detrás sin enseñar el interior de este (D17).
    if (ghost) {
      for (const entry of this.floors) {
        entry.group.visible = false;
        for (const piece of entry.pieces) piece.object.visible = true;
      }
      this.roof.visible = false;
      this.closed.visible = false;
      // Con la cámara dentro, el caparazón solo teñiría toda la pantalla.
      this.ghostOutline.visible = this.bounds.distanceToPoint(this.toLocal(camera, this.target)) > EAVE + 0.6;
      return 0;
    }
    this.ghostOutline.visible = false;

    for (let i = 0; i < this.floors.length; i += 1) {
      const entry = this.floors[i]!;
      entry.group.visible = inside && i <= floor;
      for (const piece of entry.pieces) {
        if (i !== floor || !inside) piece.object.visible = true;
      }
    }
    this.roof.visible = !inside;
    this.closed.visible = !inside;
    if (!inside) return 0;

    const active = this.floors[floor];
    if (!active) return 0;
    const me = this.toLocal(eye, this.scratch);
    const cam = this.toLocal(camera, this.target);
    const len = Math.hypot(cam.x - me.x, cam.z - me.z) || 1;
    const dx = (cam.x - me.x) / len;
    const dz = (cam.z - me.z) / len;
    let cuts = 0;
    for (const piece of active.pieces) {
      // Fachada: se corta si mira a la cámara. Tabique: si queda entre la
      // cámara y el jugador. La banda muerta evita el parpadeo en el límite.
      const toward = piece.out
        ? piece.out.x * dx + piece.out.z * dz - 0.2
        : ((piece.at.x - me.x) * dx + (piece.at.z - me.z) * dz) / 4;
      if (toward > 0.05) piece.cut = true;
      else if (toward < -0.05) piece.cut = false;
      piece.object.visible = !piece.cut;
      if (piece.cut) cuts += 1;
    }
    return cuts;
  }

  /** Con el jugador dentro y la cámara a ras de suelo: todas sus plantas, enteras. */
  showInside(): void {
    this.load();
    this.showSolid();
    this.closed.visible = false;
    for (const entry of this.floors) {
      entry.group.visible = true;
      for (const piece of entry.pieces) piece.object.visible = true;
    }
  }

  /** Edificio completo y opaco: lo usan las cámaras 3D, que no necesitan corte. */
  showSolid(): void {
    this.ghostOutline.visible = false;
    for (const entry of this.floors) entry.group.visible = false;
    this.closed.visible = true;
    this.roof.visible = true;
    if (this.look) this.floors[0]!.furniture.visible = true;
    if (this.leaf) this.leaf.pivot.visible = true;
  }

  // ---------------------------------------------------------------- muros

  protected runsFor(floor: number): Run[] {
    const { w, d, kind } = this.def;
    const frontZ = this.def.doorSide === 'zmax' ? this.Z1 : this.Z0;
    const backZ = this.def.doorSide === 'zmax' ? this.Z0 : this.Z1;
    const plan = isShop(kind) ? planOf(this.def) : null;
    const shop = floor === 0 ? plan : null;
    const sideWinA = this.Z0 + d * 0.45;
    // Un piso bajo da a la calle por delante y a sus vecinos por los otros tres lados.
    if (this.flat) {
      const window = (a: number): Opening => ({ a, b: a + 1, y0: SILL, y1: WINDOW_TOP, kind: 'window' });
      const wall = { inner: false, openings: [] };
      const street: Opening[] = floor === 0 ? [{ a: this.doorA, b: this.doorA + DOOR_WIDTH, y0: 0, y1: DOOR_TOP, kind: 'door' }, window(this.X0 + w * 0.43), window(this.X0 + w * 0.76)] : [window(this.X0 + w * 0.2), window(this.X0 + w * 0.7)];
      return [
        { ...wall, axis: 'x', fixed: frontZ, from: this.X0, to: this.X1, openings: street },
        { ...wall, axis: 'x', fixed: backZ, from: this.X0, to: this.X1 },
        { ...wall, axis: 'z', fixed: this.X0, from: this.Z0, to: this.Z1 },
        { ...wall, axis: 'z', fixed: this.X1, from: this.Z0, to: this.Z1 },
        ...this.partitions(floor),
      ];
    }
    // Los costados del local, casi ciegos: dejan sitio a las estanterías.
    const side = (wanted: boolean): Opening[] => (wanted ? [{ a: sideWinA, b: sideWinA + 1, y0: shop ? 1.62 : SILL, y1: shop ? DOOR_TOP : WINDOW_TOP, kind: 'window' }] : []);
    const front: Opening[] = [];
    if (floor === 0) front.push({ a: this.doorA, b: this.doorA + DOOR_WIDTH, y0: 0, y1: DOOR_TOP, kind: 'door' });
    if (shop && isShop(kind)) {
      for (const { a, b } of shopWindows(this.def)) front.push({ a: this.X0 + a, b: this.X0 + b, y0: this.def.fit?.front.sill ?? 0.5, y1: DOOR_TOP, kind: 'window' });
    } else if (plan) {
      // Encima del local, ventanas: así cabe el rótulo.
      for (const at of plan.upper) front.push({ a: this.X0 + w * at - 0.5, b: this.X0 + w * at + 0.5, y0: SILL, y1: DOOR_TOP, kind: 'window' });
    } else if (floor === 0) front.push({ a: this.X0 + w * 0.66, b: this.X0 + w * 0.66 + 1, y0: SILL, y1: WINDOW_TOP, kind: 'window' });
    else {
      // Plantas altas: balconeras hasta el suelo, una sobre la puerta.
      for (const a of [this.doorA + 0.1, this.X0 + w * 0.66]) front.push({ a, b: a + 1, y0: 0.06, y1: DOOR_TOP, kind: 'window' });
    }
    // Al fondo está la escalera: abajo, muro ciego; arriba, una ventana que da luz al pasillo.
    const backWinA = this.X0 + w * 0.68;
    const outer = { inner: false };
    return [
      { ...outer, axis: 'x', fixed: frontZ, from: this.X0, to: this.X1, openings: front },
      { ...outer, axis: 'x', fixed: backZ, from: this.X0, to: this.X1, openings: floor === 0 ? [] : [{ a: backWinA, b: backWinA + 1, y0: SILL, y1: WINDOW_TOP, kind: 'window' }] },
      { ...outer, axis: 'z', fixed: this.X0, from: this.Z0, to: this.Z1, openings: side(!shop || shop.side.west) },
      { ...outer, axis: 'z', fixed: this.X1, from: this.Z0, to: this.Z1, openings: side(!shop || shop.side.east) },
      ...this.partitions(floor),
    ];
  }

  /** Vivienda en los bajos de un bloque: salón y cocina a la calle; baño y dormitorio al fondo. Con planta alta, al fondo va la escalera. */
  private get flat(): boolean {
    return this.def.under === true && !isShop(this.def.kind);
  }

  /** Tabiques de esa vivienda: el que la cruza y los que parten cada mitad. */
  private get flatWalls(): { cross: number; front: number; back: number } {
    const { w, d } = this.def;
    return { cross: this.Z1 - d * 0.52, front: this.X0 + w * 0.61, back: this.X0 + w * (this.def.floors > 1 ? 0.6 : 0.36) };
  }

  /** Tabique que separa las habitaciones este y oeste; en las plantas altas, por la mitad. */
  private splitAt(floor: number): number {
    return this.X0 + this.def.w * (floor === 0 ? 0.62 : 0.5);
  }

  protected partitions(floor: number): Run[] {
    const { w, d, kind } = this.def;
    const inner = { inner: true };
    const door = (a: number): Opening => ({ a, b: a + 1.1, y0: 0, y1: DOOR_TOP, kind: 'door' });
    const split = this.splitAt(floor);
    if (this.def.portal && floor === 0) return [];
    if (this.flat && floor === 0) {
      const { cross, front, back } = this.flatWalls;
      const tall = this.def.floors > 1;
      return [
        { ...inner, axis: 'x', fixed: cross, from: this.X0, to: this.X1, openings: [door(this.X0 + w * 0.13), ...(tall ? [] : [door(back + 0.35)])] },
        { ...inner, axis: 'z', fixed: front, from: cross, to: this.Z1, openings: [door(this.Z1 - 1.7)] },
        { ...inner, axis: 'z', fixed: back, from: this.Z0, to: cross, openings: tall ? [door(cross - 1.65)] : [] },
      ];
    }
    if (isShop(kind)) {
      const { wall, stair } = planOf(this.def);
      if (floor === 0) {
        if (!wall) return [];
        const [origin, across] = wall.axis === 'x' ? [this.X0, this.Z0] : [this.Z0, this.X0];
        return [{ ...inner, axis: wall.axis, fixed: across + wall.at, from: origin + wall.from, to: origin + wall.to, openings: [] }];
      }
      // Arriba, el pasillo de la escalera y un solo cuarto.
      if (stair.wall === 'north') return [{ ...inner, axis: 'x', fixed: this.Z0 + HALL, from: this.X0, to: this.X1, openings: [door(this.X0 + w * 0.45)] }];
      return [{ ...inner, axis: 'z', fixed: stair.wall === 'west' ? this.X0 + HALL : this.X1 - HALL, from: this.Z0, to: this.Z1, openings: [door(this.Z0 + 1.6)] }];
    }
    if (floor === 0) return [{ ...inner, axis: 'z', fixed: split, from: this.Z0, to: this.Z1, openings: [door(this.Z0 + d * 0.5)] }];
    if (this.def.studio) {
      // El baño, junto a la escalera; lo demás es una sola habitación.
      const end = this.Z0 + HALL + STUDIO_BATH;
      return [
        { ...inner, axis: 'x', fixed: this.Z0 + HALL, from: this.X0, to: this.X1, openings: [door(this.X0 + 1.1), door(split + 0.3)] },
        { ...inner, axis: 'x', fixed: end, from: this.X0, to: split, openings: [] },
        { ...inner, axis: 'z', fixed: split, from: this.Z0 + HALL, to: end, openings: [] },
      ];
    }
    // Pasillo con la escalera al fondo y una puerta a cada habitación.
    return [
      { ...inner, axis: 'x', fixed: this.Z0 + HALL, from: this.X0, to: this.X1, openings: [door(this.X0 + 1.1), door(split + 0.3)] },
      { ...inner, axis: 'z', fixed: split, from: this.Z0 + HALL, to: this.Z1, openings: [] },
    ];
  }

  /** Habitaciones de una planta (sin el pasillo) y sitios por los que hay que poder pasar. */
  private layout(floor: number): { rooms: AbRect[]; clear: AbRect[] } {
    const pad = WALL_THICK / 2 + 0.04;
    const { kind } = this.def;
    const whole = { x0: this.X0 + pad, x1: this.X1 - pad, z0: this.Z0 + pad, z1: this.Z1 - pad };
    const split = this.splitAt(floor);
    let rooms: AbRect[];
    if (this.def.portal && floor === 0) rooms = [whole];
    else if (this.flat && floor === 0) {
      const { cross, front, back } = this.flatWalls;
      const [west, east] = [{ ...whole, z1: cross - pad, x1: back - pad }, { ...whole, z1: cross - pad, x0: back + pad }];
      // El baño va delante: al este si la escalera ocupa el oeste.
      rooms = [{ ...whole, z0: cross + pad, x1: front - pad }, { ...whole, z0: cross + pad, x0: front + pad }, ...(this.def.floors > 1 ? [east, west] : [west, east])];
    } else if (isShop(kind)) {
      const { wall } = planOf(this.def).stair;
      rooms = floor === 0 ? [whole]
        : wall === 'north' ? [{ ...whole, z0: this.Z0 + HALL + pad }]
          : wall === 'west' ? [{ ...whole, x0: this.X0 + HALL + pad }] : [{ ...whole, x1: this.X1 - HALL - pad }];
    } else {
      const z0 = floor === 0 ? whole.z0 : this.Z0 + HALL + pad;
      rooms = [{ ...whole, z0, x1: split - pad }, { ...whole, z0, x0: split + pad }];
      if (this.def.studio && floor > 0) {
        const end = this.Z0 + HALL + STUDIO_BATH;
        rooms = [{ ...rooms[0]!, x1: split, z0: end + pad }, rooms[1]!, { ...rooms[0]!, z1: end - pad }];
      }
    }
    const clear: AbRect[] = [];
    if (floor === 0) {
      const [z0, z1] = this.def.doorSide === 'zmax' ? [whole.z1 - 1.35, whole.z1 + 0.2] : [whole.z0 - 0.2, whole.z0 + 1.35];
      clear.push({ x0: this.doorA - 0.35, x1: this.doorA + DOOR_WIDTH + 0.35, z0, z1 });
    }
    for (const run of this.partitions(floor)) {
      const across = (reach: number, a: number, b: number): AbRect => (run.axis === 'x'
        ? { x0: a, x1: b, z0: run.fixed - reach, z1: run.fixed + reach } : { x0: run.fixed - reach, x1: run.fixed + reach, z0: a, z1: b });
      clear.push(across(WALL_THICK / 2, run.from, run.to));
      for (const o of run.openings) clear.push(across(run.axis === 'x' ? 0.55 : 1.05, o.a - (run.axis === 'x' ? 0 : 0.35), o.b + (run.axis === 'x' ? 0 : 0.35)));
    }
    // Escalera que sube desde aquí y hueco de la que llega, con sitio para entrar y salir.
    for (const s of this.stairs) {
      if (s.level !== floor && s.level !== floor - 1) continue;
      const foot = s.level === floor ? 0.75 : 0;
      const top = s.level === floor ? 0 : 0.75;
      clear.push(s.climb === 'east' ? { x0: s.x0 - foot, x1: s.x1 + top, z0: s.z0, z1: s.z1 }
        : s.climb === 'west' ? { x0: s.x0 - top, x1: s.x1 + foot, z0: s.z0, z1: s.z1 }
          : { x0: s.x0, x1: s.x1, z0: s.z0 - top, z1: s.z1 + foot });
    }
    return { rooms, clear };
  }

  /** Amuebla una planta y devuelve lo que va colgado. Sin `group`, solo calcula lo que estorba. */
  private furnish(group: THREE.Group | null, floor: number): THREE.Object3D[] {
    const work = this.furnishing(group, floor);
    for (;;) {
      const step = work.next();
      if (step.done) return step.value;
    }
  }

  /** Lo mismo, con una pausa tras cada mueble. */
  protected *furnishing(group: THREE.Group | null, floor: number): Generator<void, THREE.Object3D[], void> {
    const later: (() => void)[] = [];
    const hung: THREE.Object3D[] = [];
    if (floor === 0) this.stashes = [];
    const pieces = (floor > 0 && this.def.studio ? furnishStudio : floor > 0 || !this.flat ? furnishFloor : this.def.portal ? furnishLobby : furnishFlat)(group, this.mats, {
      def: this.def, floor, baseY: floor * FLOOR_M, ...this.layout(floor), missed: (this.missed[floor] = []), hang: (item) => { hung.push(item); },
      stash: (kind, x, z) => { this.stashes.push({ kind, floor, ...localToWorld(this.def, x, z) }); }, later,
    });
    for (const make of later) {
      make();
      yield;
    }
    // Al montarlo se sabe lo que levanta cada mueble.
    if (group) this.furnitureColliders[floor]?.forEach((rect, i) => { rect.top = pieces[i]?.top; });
    else this.furnitureColliders[floor] = pieces;
    return hung;
  }

  /** Sitios de la vivienda en los que se está: el sofá, de cara a la tele, y la cocina. Con el hueco para ponerse de pie. */
  get perches(): Record<'sofa' | 'kitchen', { at: Vec2; front: Vec2; face: number }> {
    const [salon, kitchen] = this.layout(0).rooms as [AbRect, AbRect];
    const put = (x: number, z: number): Vec2 => localToWorld(this.def, x, z);
    const face = (from: Vec2, to: Vec2): number => Math.atan2(to.x - from.x, to.z - from.z);
    const couch = salon.z0 + 1.66;
    const seat = put(salon.x0 + 0.66, couch + 0.41);
    const stove = put(kitchen.x0 + 0.75, kitchen.z0 + 0.98);
    return {
      sofa: { at: seat, front: put(salon.x0 + 1.32, couch + 0.98), face: face(seat, put(salon.x1, couch + 0.41)) },
      kitchen: { at: stove, front: stove, face: face(stove, put(kitchen.x0 + 0.75, kitchen.z0)) },
    };
  }

  /** El ascensor del portal: el centro de la cabina, dónde se espera y hacia dónde dan sus puertas. */
  get lift(): { at: Vec2 & { y: number }; stand: Vec2; face: number; floor: number } | null {
    if (this.def.lift === undefined) return null;
    const room = this.layout(0).rooms[0]!;
    const [x, z] = [room.x1 - LIFT.off - LIFT.d / 2, (room.z0 + room.z1) / 2 + LIFT.along];
    return { at: { ...localToWorld(this.def, x, z), y: this.baseY }, stand: localToWorld(this.def, x - LIFT.d / 2 - 0.85, z), face: (this.def.angle ?? 0) - Math.PI / 2, floor: 0 };
  }

  /** Está montada y a la vista esa planta. */
  showing(floor: number): boolean {
    return this.loaded && this.floors[floor]?.group.visible === true;
  }

  /** ¿Está al aire libre, aunque sea dentro de su planta? */
  openAir(_wx: number, _wz: number): boolean {
    return false;
  }

  /** La cama: el centro del colchón, por dónde se levanta uno, hacia dónde caen los pies y en qué planta está. */
  get bed(): { at: Vec2 & { y: number }; front: Vec2; face: number; floor: number } {
    const floor = this.def.floors - 1;
    const room = this.layout(floor).rooms[floor > 0 ? 1 : 3]!;
    const x = floor > 0 ? room.x1 - 0.68 : (room.x0 + room.x1) / 2 + 0.1;
    const z = room.z0 + 1.02;
    const [head, feet] = [localToWorld(this.def, x, z), localToWorld(this.def, x, z + 0.9)];
    return {
      at: { ...feet, y: this.baseY + floor * FLOOR_M + 0.56 }, front: localToWorld(this.def, x - 1.05, z + 0.35),
      face: Math.atan2(feet.x - head.x, feet.z - head.z), floor,
    };
  }

  /** ¿Están en la misma habitación? */
  sameRoom(a: Vec2, b: Vec2, floor = 0): boolean {
    const [p, q] = [worldToLocal(this.def, a.x, a.z), worldToLocal(this.def, b.x, b.z)];
    const holds = (r: AbRect, at: Vec2): boolean => at.x > r.x0 - 0.2 && at.x < r.x1 + 0.2 && at.z > r.z0 - 0.2 && at.z < r.z1 + 0.2;
    return this.layout(floor).rooms.some((room) => holds(room, p) && holds(room, q));
  }

  /** Cuelga un cuadro del paño que tiene detrás. */
  private hangOn(entry: FloorGroup, item: THREE.Object3D): void {
    const { x, z } = item.position;
    const off = (p: Piece): number => Math.abs(p.at.x - x) * 4 + Math.max(0, Math.abs(p.at.z - z) - p.half);
    const wall = entry.pieces.filter((p) => p.half > 0).sort((a, b) => off(a) - off(b))[0];
    if (!wall) return;
    wall.object.add(item);
    entry.hung.push({ object: item, piece: wall.object });
  }

  /** Lo que cuelga de los muros de una planta y de qué paño. */
  hangings(floor: number): readonly Hanging[] {
    return this.floors[floor]?.hung ?? [];
  }

  /** Lado de la calle de un muro: +1 o −1 sobre su eje transversal. */
  protected outward(run: Run): 1 | -1 {
    const middle = run.axis === 'x' ? (this.Z0 + this.Z1) / 2 : (this.X0 + this.X1) / 2;
    return run.fixed > middle ? 1 : -1;
  }

  /** Por dónde se parte un muro para cambiar de color: cada habitación tiene el suyo. */
  protected seams(run: Run, floor: number): number[] {
    return run.axis === 'x' ? [this.splitAt(floor)] : [];
  }

  protected addRun(entry: FloorGroup, run: Run, base: number): void {
    const cuts: number[] = [run.from, run.to];
    for (const o of run.openings) cuts.push(o.a, o.b);
    for (const at of this.seams(run, Math.round(base / FLOOR_M))) if (at > run.from && at < run.to) cuts.push(at);
    cuts.sort((a, b) => a - b);

    for (const opening of run.openings) this.addDressing(entry, run, opening, base);
    for (let i = 0; i < cuts.length - 1; i += 1) {
      const a = cuts[i]!;
      const b = cuts[i + 1]!;
      if (b - a < 1e-3) continue;
      const opening = run.openings.find((o) => a >= o.a - 1e-3 && b <= o.b + 1e-3);
      if (opening) {
        if (opening.y0 > 0.01) this.addWallPiece(entry, run, a, b, base, base + opening.y0, base);
        if (opening.y1 < FLOOR_M - 0.01) this.addWallPiece(entry, run, a, b, base + opening.y1, base + FLOOR_M, base);
      } else {
        this.addWallPiece(entry, run, a, b, base, base + FLOOR_M, base);
      }
    }
  }

  private addWallPiece(entry: FloorGroup, run: Run, a: number, b: number, y0: number, y1: number, base: number): void {
    const height = y1 - y0;
    if (b - a <= 1e-3 || height <= 1e-3) return;
    const fromBase = Math.abs(y0 - base) < 1e-3;
    const keep = fromBase && height > 1 ? height * WALL_KEEP_FRACTION : 0;
    if (keep > 0.01) this.wallSection(entry.group, run, a, b, y0, y0 + keep, base);
    else if (fromBase) {
      this.wallSection(entry.group, run, a, b, y0, y1, base);
      return;
    }
    if (y1 - y0 - keep <= 0.01) return;
    const piece = new THREE.Group();
    this.wallSection(piece, run, a, b, y0 + keep, y1, base);
    entry.group.add(piece);
    entry.pieces.push({ object: piece, ...this.facing(run, a, b), half: run.axis === 'z' && keep > 0.01 ? (b - a) / 2 : 0, cut: false });
  }

  /** Tramo de muro: hoja interior pintada, hoja exterior de cal y sus remates. */
  protected wallSection(parent: THREE.Group, run: Run, a: number, b: number, y0: number, y1: number, base: number): void {
    const look = this.look;
    const rooms = look ? [look.wall, look.wall] : ROOMS[this.def.id % ROOMS.length]!;
    // Zócalo de azulejo o madera en la planta baja de los locales.
    const dado = (from: number, to: number, across: number, s: number): void => {
      if (!look?.dado || base > 0.1 || y0 > DADO_TOP - 0.02) return;
      const top = Math.min(y1, DADO_TOP);
      box(this.mats.solid(look.dado, look.gloss), from, to, across + s * 0.008, 0.016, (y0 + top) / 2, top - y0);
      if (y1 >= DADO_TOP) box(this.mats.solid(look.trim, look.gloss), from, to, across + s * 0.014, 0.028, DADO_TOP - 0.02, 0.05);
    };
    const h = y1 - y0;
    const y = y0 + h / 2;
    const box = (mat: THREE.Material, from: number, to: number, across: number, thick: number, cy = y, height = h): void => {
      const len = to - from;
      const mesh = new THREE.Mesh(
        run.axis === 'x' ? new THREE.BoxGeometry(len, height, thick) : new THREE.BoxGeometry(thick, height, len),
        mat,
      );
      if (run.axis === 'x') mesh.position.set(from + len / 2, cy, run.fixed + across);
      else mesh.position.set(run.fixed + across, cy, from + len / 2);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
    };
    const low = Math.abs(y0 - base) < 1e-3;
    const skirting = this.mats.timber(0x6a452b);
    if (run.inner) {
      for (const s of [-1, 1]) {
        box(this.mats.innerWall(rooms[s < 0 ? 0 : 1]), a, b, (s * WALL_THICK) / 4, WALL_THICK / 2);
        dado(a, b, (s * WALL_THICK) / 2, s);
        if (low) box(skirting, a, b, s * (WALL_THICK / 2 + 0.008), 0.02, base + 0.05, 0.1);
      }
      return;
    }
    const side = this.outward(run);
    // Al fondo de las plantas altas corre el pasillo, de un solo color.
    const hall = run.axis === 'x' && side < 0 && base > 0;
    const room = hall ? 0 : run.axis === 'x' ? ((a + b) / 2 < this.splitAt(Math.round(base / FLOOR_M)) ? 0 : 1) : side < 0 ? 0 : 1;
    // Las hojas del eje X se llevan las esquinas; las del eje Z encajan entre ellas.
    const grow = (inner: number): [number, number] => {
      const k = run.axis === 'x' ? inner : -inner;
      return [Math.abs(a - run.from) < 1e-3 ? a - k : a, Math.abs(b - run.to) < 1e-3 ? b + k : b];
    };
    const [ia, ib] = grow(WALL_THICK / 2);
    box(this.mats.innerWall(rooms[room]!), ia, ib, 0, WALL_THICK);
    dado(a, b, (-side * WALL_THICK) / 2, -side);
    if (low) box(skirting, a, b, -side * (WALL_THICK / 2 + 0.008), 0.02, base + 0.05, 0.1);

    const outer = side * (WALL_THICK / 2 + SKIN / 2);
    const [oa, ob] = run.axis === 'x' ? grow(FACE) : [ia - 0.14 * Number(ia !== a), ib + 0.14 * Number(ib !== b)];
    const face = side * FACE;
    const front = this.def.fit?.front;
    const street = front && run.axis === 'x' && side > 0 && base < 0.1;
    box(street ? wallCladding(this.mats, front, parent, { a: oa, b: ob, y0, y1, face: run.fixed + face }) : this.mats.plasterTinted(this.def.tint), oa, ob, outer, SKIN);
    // Zócalo de granito y una imposta que marca cada forjado.
    if (low && base < 0.1) box(this.mats.surface('ashlar'), oa, ob, face + side * 0.015, 0.07);
    if (y1 > base + FLOOR_M - 0.01) {
      const last = y1 > this.def.floors * FLOOR_M - 0.01;
      box(this.mats.surface('granite'), oa, ob, face + side * 0.02, last ? 0.16 : 0.09, y1 - (last ? 0.09 : 0.05), last ? 0.18 : 0.1);
    }
  }

  protected addDressing(entry: FloorGroup, run: Run, opening: Opening, base: number): void {
    const len = opening.b - opening.a;
    const h = opening.y1 - opening.y0;
    const center = (opening.a + opening.b) / 2;
    const mid = opening.y0 + h / 2;
    const side = run.inner ? 1 : this.outward(run);
    const group = new THREE.Group();
    const { front } = this.def.fit ?? {};
    const joinery = this.mats.timber(front?.joinery ?? JOINERY[this.def.id % JOINERY.length]!);
    /** `off` a lo largo del muro; `out` desde su eje hacia la calle. */
    const bar = (mat: THREE.Material, off: number, y: number, w: number, height: number, depth: number, out: number, parent: THREE.Object3D = group): THREE.Mesh => {
      const mesh = new THREE.Mesh(
        run.axis === 'x' ? new THREE.BoxGeometry(w, height, depth) : new THREE.BoxGeometry(depth, height, w),
        mat,
      );
      if (run.axis === 'x') mesh.position.set(off, y, side * out);
      else mesh.position.set(side * out, y, off);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };
    group.position.set(run.axis === 'x' ? center : run.fixed, base, run.axis === 'x' ? run.fixed : center);

    const shopfront = this.look !== null && !this.def.fit?.club && base < 0.1;
    let leaf: THREE.Group | null = null;
    if (opening.kind === 'window' && shopfront) {
      // Luna de escaparate: marco y un montante cada metro largo.
      const glass = front?.glass ?? 'wide';
      const panes = Math.max(1, Math.round(len / { wide: 1.3, small: 0.42, tall: 0.55, plate: 99 }[glass]));
      for (const s of [-1, 1]) bar(joinery, 0, mid + s * (h / 2 - 0.035), len, 0.07, 0.12, 0.05);
      for (let i = 0; i <= panes; i += 1) bar(joinery, (-len / 2 + 0.035) + ((len - 0.07) * i) / panes, mid, glass === 'small' && i > 0 && i < panes ? 0.035 : 0.07, h, glass === 'small' ? 0.08 : 0.12, 0.05);
      if (glass === 'small') for (let i = 1; i < Math.round(h / 0.42); i += 1) bar(joinery, 0, opening.y0 + (h * i) / Math.round(h / 0.42), len, 0.035, 0.08, 0.05);
      if (glass === 'tall') bar(joinery, 0, opening.y1 - 0.42, len, 0.06, 0.12, 0.05);
      bar(this.mats.glass, 0, mid, len - 0.08, h - 0.08, 0.012, 0.05).castShadow = false;
      bar(this.mats.surface('granite'), 0, opening.y0 - 0.02, len, 0.05, 0.34, 0.1);
    } else if (opening.kind === 'window') {
      // Marco y dos hojas con peinazos.
      const t = 0.06;
      for (const s of [-1, 1]) {
        bar(joinery, s * (len / 2 - t / 2), mid, t, h, 0.1, 0.02);
        bar(joinery, 0, mid + s * (h / 2 - t / 2), len, t, 0.1, 0.02);
        const leaf = len / 2 - t;
        const at = s * (leaf / 2);
        for (const e of [-1, 1]) {
          bar(joinery, at + e * (leaf / 2 - 0.025), mid, 0.05, h - t * 2, 0.05, 0.03);
          bar(joinery, at, mid + e * (h / 2 - t - 0.03), leaf, 0.06, 0.05, 0.03);
        }
        for (const k of h > 1.5 ? [0.12, 0.62] : [0.45]) bar(joinery, at, opening.y0 + h * k + 0.08, leaf, 0.035, 0.04, 0.03);
      }
      bar(this.mats.glass, 0, mid, len - t, h - t, 0.012, 0.03).castShadow = false;
      bar(this.mats.surface('granite'), 0, opening.y0 - 0.02, len, 0.05, 0.34, 0.1);
      this.addCurtains(group, run, side, len, opening);
      // Persiana enrollada de tablillas, a medio bajar en algunos huecos.
      if ((this.def.id + Math.round(opening.a * 3) + Math.round(base)) % 3 !== 0) {
        const drop = h * (0.18 + 0.14 * ((Math.round(opening.a * 7) + this.def.id) % 3));
        const slat = this.mats.timber(this.def.id % 2 ? 0x5e7a55 : 0x9a7448, 0.8);
        for (let y = 0; y < drop; y += 0.055) bar(slat, 0, opening.y1 - 0.03 - y, len - 0.04, 0.046, 0.022, 0.13);
        bar(slat, 0, opening.y1 - drop - 0.06, len - 0.02, 0.05, 0.04, 0.13);
      }
    } else {
      const jamb = JAMB;
      for (const s of [-1, 1]) bar(joinery, s * (len / 2 - jamb / 2), h / 2, jamb, h, WALL_THICK + 0.05, 0);
      bar(joinery, 0, h - jamb / 2, len, jamb, WALL_THICK + 0.05, 0);
      const leafLen = len - jamb * 2;
      const pivot = new THREE.Group();
      if (run.axis === 'x') pivot.position.x = -len / 2 + jamb;
      else pivot.position.z = -len / 2 + jamb;
      // Las puertas interiores quedan entreabiertas: se ven y se cruzan sin estorbo.
      if (run.inner) pivot.rotation.y = INNER_AJAR * (run.axis === 'x' ? -1 : 1);
      // La del local está abierta de par en par en horario de tienda, que es siempre.
      else if (shopfront) pivot.rotation.y = side * STREET_AJAR;
      else leaf = pivot;
      const paint = run.inner ? this.mats.timber(0x5d8292) : joinery;
      const panel = this.mats.timber(run.inner ? 0x4f7282 : 0x5a3720);
      if (shopfront && !run.inner) {
        // Puerta acristalada con zócalo.
        for (const off of [0.06, leafLen - 0.06]) bar(paint, off, (h - jamb) / 2, 0.12, h - jamb, 0.045, 0.03, pivot);
        for (const [y, height] of [[0.3, 0.6], [h - jamb - 0.07, 0.14]] as const) bar(paint, leafLen / 2, y, leafLen, height, 0.045, 0.03, pivot);
        bar(this.mats.glass, leafLen / 2, 1.24, leafLen - 0.2, 1.3, 0.012, 0.03, pivot).castShadow = false;
      } else bar(paint, leafLen / 2, (h - jamb) / 2, leafLen, h - jamb, 0.045, 0.03, pivot);
      const cols = run.inner ? 2 : 2;
      const rows = [[0.12, 0.62], [0.86, 0.5], [1.46, 0.44]] as const;
      for (let c = 0; c < (shopfront && !run.inner ? 0 : cols); c += 1) {
        const w = leafLen / cols - 0.12;
        for (const [y, height] of rows) {
          bar(panel, (leafLen / cols) * (c + 0.5), y + height / 2, w, height, 0.07, 0.03, pivot);
          bar(paint, (leafLen / cols) * (c + 0.5), y + height / 2, w - 0.1, height - 0.1, 0.085, 0.03, pivot);
        }
      }
      const brass = this.mats.solid(0xb08a45, 0.35, 0.8);
      bar(brass, leafLen - 0.08, 1.02, 0.03, 0.16, 0.1, 0.03, pivot);
      bar(brass, leafLen - 0.12, 1.02, 0.12, 0.025, 0.14, 0.03, pivot);
      if (!run.inner) bar(brass, leafLen / 2, 1.42, 0.1, 0.12, 0.12, 0.03, pivot);
      if (!leaf) group.add(pivot);
    }

    if (!run.inner) this.addStonework(bar, group, run, opening, base);
    entry.group.add(group);
    entry.pieces.push({ object: group, ...this.facing(run, opening.a, opening.b), half: 0, cut: false });
    if (leaf && this.leaf) this.leaf.piece = group;
    else if (leaf) {
      leaf.position.add(group.position);
      this.root.add(leaf);
      this.leaf = { pivot: leaf, piece: group, open: 0 };
    }
  }

  /** Dos paños fruncidos por dentro del hueco. */
  private addCurtains(group: THREE.Group, run: Run, side: number, len: number, opening: Opening): void {
    const h = opening.y1 - opening.y0;
    const lit = (this.def.id * 5 + Math.round(opening.a * 11)) % 3 !== 0;
    for (const s of [-1, 1]) {
      const w = len * 0.46;
      const geometry = new THREE.PlaneGeometry(w, h + 0.1, 24, 1);
      const p = geometry.getAttribute('position');
      for (let i = 0; i < p.count; i += 1) p.setZ(i, Math.sin(p.getX(i) * 42 + s) * 0.022);
      geometry.computeVertexNormals();
      const cloth = new THREE.Mesh(geometry, lit ? this.mats.curtain : this.mats.cloth(0xd8ccb4));
      const off = s * (len / 2 - w / 2 + 0.02);
      const y = opening.y0 + h / 2;
      if (run.axis === 'x') cloth.position.set(off, y, -side * 0.11);
      else {
        cloth.position.set(-side * 0.11, y, off);
        cloth.rotation.y = Math.PI / 2;
      }
      cloth.receiveShadow = true;
      group.add(cloth);
    }
  }

  /** Recercados de granito, rejas, balcones, macetas y toldos. */
  private addStonework(
    bar: (mat: THREE.Material, off: number, y: number, w: number, height: number, depth: number, out: number) => THREE.Mesh,
    group: THREE.Group,
    run: Run,
    opening: Opening,
    base: number,
  ): void {
    const len = opening.b - opening.a;
    const h = opening.y1 - opening.y0;
    const mid = opening.y0 + h / 2;
    const own = this.def.fit?.front;
    const granite = own && own.clad.kind === 'timber' ? this.mats.timber(own.joinery) : this.mats.surface('granite');
    const iron = this.mats.solid(0x25272a, 0.55, 0.6);
    const door = opening.kind === 'door';
    const front = run.axis === 'x' && this.outward(run) > 0;
    const jamb = door ? 0.24 : 0.16;
    // El recercado entra en el hueco y sobresale tres dedos de la fachada.
    for (const s of [-1, 1]) bar(granite, s * (len / 2 + jamb / 2), mid, jamb, h, 0.12, FACE - 0.02);
    bar(granite, 0, opening.y1 + jamb / 2, len + jamb * 2, jamb, 0.13, FACE - 0.02);

    // Los locales llevan el suyo a todo lo ancho. Sobre la puerta taparía a quien la fuerza.
    if (front && base < 0.1 && this.def.id % 2 === 1 && !this.look && !door) {
      // Toldo a rayas con faldón.
      const colors = this.def.id % 4 === 1 ? [0x3f6f97, 0xe9dfca] : [0xa2402f, 0xe9dfca];
      const width = len + 0.8;
      const stripes = 9;
      for (let i = 0; i < stripes; i += 1) {
        const cloth = this.mats.cloth(colors[i % 2]!);
        const off = -width / 2 + (i + 0.5) * (width / stripes);
        const slope = bar(cloth, off, opening.y1 + 0.24, width / stripes, 0.02, 0.95, FACE + 0.44);
        slope.rotation.x = 0.45;
        bar(cloth, off, opening.y1 - 0.06, width / stripes, 0.18, 0.014, FACE + 0.865);
      }
      for (const s of [-1, 1]) bar(iron, s * (width / 2 - 0.05), opening.y1 + 0.02, 0.02, 0.02, 0.86, FACE + 0.43);
    }

    if (door) {
      bar(granite, 0, opening.y1 + jamb * 0.9, 0.24, jamb * 1.7, 0.18, FACE);
      bar(granite, 0, 0.02, len + jamb * 2, 0.07, 0.5, FACE + 0.02);
      return;
    }
    if (front && base > 0.1 && opening.y0 < 0.1) {
      // Balcón de forja con losa moldurada.
      const width = len + 0.6;
      const depth = 0.55;
      bar(granite, 0, -0.02, width, 0.09, depth, FACE + depth / 2 - 0.02);
      bar(granite, 0, -0.1, width - 0.12, 0.08, depth - 0.1, FACE + depth / 2 - 0.08);
      const edge = FACE + depth - 0.07;
      for (const y of [0.1, 0.98]) {
        bar(iron, 0, y, width - 0.04, 0.035, 0.035, edge);
        for (const s of [-1, 1]) bar(iron, s * (width / 2 - 0.03), y, 0.035, 0.035, depth, FACE + depth / 2 - 0.05);
      }
      for (let off = -width / 2 + 0.03; off <= width / 2; off += 0.115) bar(iron, off, 0.54, 0.016, 0.9, 0.016, edge);
      for (let out = FACE + 0.08; out < edge; out += 0.115) {
        for (const s of [-1, 1]) bar(iron, s * (width / 2 - 0.03), 0.54, 0.016, 0.9, 0.016, out);
      }
      this.addPots(bar, group, run, width, edge);
    } else {
      bar(granite, 0, opening.y0 - 0.07, len + jamb * 2, 0.12, 0.2, FACE + 0.02);
      if (base > 0.1 || (this.look && run.axis === 'x' && front)) return;
      for (let off = -len / 2 + 0.08; off < len / 2; off += 0.14) bar(iron, off, mid, 0.018, h - 0.02, 0.018, FACE + 0.05);
      for (const k of [0.06, 0.5, 0.94]) bar(iron, 0, opening.y0 + h * k, len + 0.06, 0.03, 0.022, FACE + 0.05);
    }
  }

  /** Macetas con geranios colgadas de la barandilla. */
  private addPots(
    bar: (mat: THREE.Material, off: number, y: number, w: number, height: number, depth: number, out: number) => THREE.Mesh,
    group: THREE.Group,
    run: Run,
    width: number,
    edge: number,
  ): void {
    const side = this.outward(run);
    const clay = this.mats.solid(0xb0643f, 0.9);
    const leaves = this.mats.foliage('flower');
    for (const off of [-width * 0.3, width * 0.02, width * 0.33]) {
      if ((this.def.id * 7 + Math.round(off * 20)) % 5 === 0) continue;
      bar(clay, off, 0.86, 0.2, 0.17, 0.17, edge + 0.1);
      for (let k = 0; k < 4; k += 1) {
        const card = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.42), leaves);
        card.position.set(off, 1.03, side * (edge + 0.12));
        card.rotation.set(-0.35, (k * Math.PI) / 4, 0);
        const n = card.geometry.getAttribute('normal');
        for (let i = 0; i < n.count; i += 1) n.setXYZ(i, 0, 0.85, 0.5);
        card.castShadow = true;
        card.receiveShadow = true;
        group.add(card);
      }
    }
  }

  protected facing(run: Run, a: number, b: number): { at: Vec2; out: Vec2 | null } {
    const mid = (a + b) / 2;
    const alongX = run.axis === 'x';
    const at = alongX ? { x: mid, z: run.fixed } : { x: run.fixed, z: mid };
    if (run.inner) return { at, out: null };
    const side = run.fixed > (alongX ? (this.Z0 + this.Z1) / 2 : (this.X0 + this.X1) / 2) ? 1 : -1;
    return { at, out: alongX ? { x: 0, z: side } : { x: side, z: 0 } };
  }

  // ---------------------------------------------------------------- forjados

  protected buildSlab(entry: FloorGroup, floor: number): void {
    if (floor === 0) {
      this.mesh(entry.group, 'clayTile', this.def.w, 0.08, this.def.d, (this.X0 + this.X1) / 2, -0.04, (this.Z0 + this.Z1) / 2, false);
      if (this.look) layFloor(entry.group, this.mats, this.look.floor, { x0: this.X0, x1: this.X1, z0: this.Z0, z1: this.Z1 });
      return;
    }

    const stair = this.stairs[floor - 1];
    const rects = subtractRect(this.X0, this.X1, this.Z0, this.Z1, stair ?? null);
    const base = floor * FLOOR_M;
    const y = base - SLAB_THICK / 2;
    for (const r of rects) {
      const w = r.x1 - r.x0;
      const d = r.z1 - r.z0;
      const cx = (r.x0 + r.x1) / 2;
      const cz = (r.z0 + r.z1) / 2;
      this.mesh(entry.group, 'concrete', w, SLAB_THICK, d, cx, y, cz, true);
      this.mesh(entry.group, 'wood', w, 0.04, d, cx, base + 0.02, cz, false);
    }
  }

  /** Cielo raso: solo mira hacia abajo, así que desde arriba no tapa nada. */
  protected buildCeiling(entry: FloorGroup, floor: number): void {
    const stair = floor + 1 < this.def.floors ? this.stairs[floor] : null;
    for (const r of subtractRect(this.X0, this.X1, this.Z0, this.Z1, stair ?? null)) {
      const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(r.x1 - r.x0, r.z1 - r.z0).rotateX(Math.PI / 2), this.mats.surface('plasterInner'));
      ceiling.position.set((r.x0 + r.x1) / 2, (floor + 1) * FLOOR_M - SLAB_THICK - 0.012, (r.z0 + r.z1) / 2);
      entry.group.add(ceiling);
    }
  }

  /** El tramo que sube desde una planta y la baranda del hueco por el que se llega a ella. */
  protected buildStairs(entry: FloorGroup, floor: number): void {
    const s = this.stairs[floor];
    const arrival = this.stairs[floor - 1];
    if (arrival && !s) this.buildBalustrade(entry, arrival, floor * FLOOR_M);
    if (!s) return;
    const alongX = s.climb !== 'north';
    const length = alongX ? s.x1 - s.x0 : s.z1 - s.z0;
    const wide = alongX ? s.z1 - s.z0 : s.x1 - s.x0;
    const going = length / STAIR_STEPS;
    const rise = FLOOR_M / STAIR_STEPS;
    const base = floor * FLOOR_M;
    /** `u`, metros desde el arranque; `v`, desde la pared hacia la barandilla. */
    const put = (kind: Surface, lu: number, h: number, lv: number, u: number, y: number, v: number): THREE.Mesh => {
      const x = s.climb === 'east' ? s.x0 + u : s.climb === 'west' ? s.x1 - u : s.open > 0 ? s.x0 + v : s.x1 - v;
      const z = s.climb === 'north' ? s.z1 - u : s.open > 0 ? s.z0 + v : s.z1 - v;
      return this.mesh(entry.group, kind, alongX ? lu : lv, h, alongX ? lv : lu, x, y, z, true);
    };
    for (let i = 0; i < STAIR_STEPS; i += 1) {
      const top = base + (i + 1) * rise;
      const u = (i + 0.5) * going;
      // El primer tramo es macizo; los de encima dejan cabeza a quien sube por debajo.
      const body = floor === 0 ? top - base - 0.05 : Math.min(top - base - 0.05, rise + 0.1);
      // Tabica encalada y huella de barro con mamperlán de madera.
      put('plasterInner', going, body, wide, u, top - 0.05 - body / 2, wide / 2);
      put('clayTile', going, 0.05, wide, u, top - 0.025, wide / 2);
      put('door', 0.05, 0.06, wide + 0.02, u - going / 2, top - 0.03, wide / 2);
      // Dos balaustres por peldaño.
      for (const k of [-0.25, 0.25]) put('dark', 0.022, 0.86, 0.022, u + k * going, top + 0.43, wide - 0.05);
      // Zanca de madera contra la pared.
      put('door', going + 0.02, 0.24, 0.025, u, top + 0.06, 0.012);
    }
    const rail = put('door', Math.hypot(length, FLOOR_M), 0.06, 0.07, length / 2, base + FLOOR_M / 2 + rise / 2 + 0.88, wide - 0.05);
    const tilt = Math.atan2(FLOOR_M, length);
    if (alongX) rail.rotation.z = s.climb === 'east' ? tilt : -tilt;
    else rail.rotation.x = tilt;
    // Pilarote de arranque y de llegada.
    put('door', 0.1, 1.12, 0.1, 0.05, base + 0.56, wide - 0.05);
    put('door', 0.1, 1.0, 0.1, length - 0.05, base + FLOOR_M + 0.5, wide - 0.05);
  }

  /** Baranda alrededor del hueco de la escalera, abierta por donde se llega. */
  private buildBalustrade(entry: FloorGroup, s: StairSpec, base: number): void {
    const rail = (x0: number, z0: number, x1: number, z1: number): void => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const alongX = x1 - x0 > z1 - z0;
      this.mesh(entry.group, 'door', alongX ? len : 0.07, 0.06, alongX ? 0.07 : len, (x0 + x1) / 2, base + 0.95, (z0 + z1) / 2, true);
      const count = Math.round(len / 0.13);
      for (let i = 0; i <= count; i += 1) {
        const post = i === 0 || i === count;
        this.mesh(entry.group, post ? 'door' : 'dark', post ? 0.08 : 0.022, 0.92, post ? 0.08 : 0.022, x0 + ((x1 - x0) * i) / count, base + 0.48, z0 + ((z1 - z0) * i) / count, true);
      }
    };
    if (s.climb === 'north') {
      const x = s.open > 0 ? s.x1 + 0.04 : s.x0 - 0.04;
      rail(x, s.z0, x, s.z1);
      rail(s.x0, s.z1 + 0.04, s.x1, s.z1 + 0.04);
    } else {
      const foot = s.climb === 'east' ? s.x0 - 0.04 : s.x1 + 0.04;
      rail(s.x0, s.z1 + 0.04, s.x1, s.z1 + 0.04);
      rail(foot, s.z0, foot, s.z1);
    }
  }

  protected buildRoof(): void {
    const top = this.def.floors * FLOOR_M;
    const cx = (this.X0 + this.X1) / 2;
    const cz = (this.Z0 + this.Z1) / 2;
    const out = FACE + EAVE;
    // Alero de madera con canecillos.
    this.mesh(this.roof, 'door', this.def.w + out * 2 - 0.08, 0.06, this.def.d + out * 2 - 0.08, cx, top + 0.05, cz, true);
    for (const s of [-1, 1]) {
      const edgeZ = s > 0 ? this.Z1 : this.Z0;
      const edgeX = s > 0 ? this.X1 : this.X0;
      for (let x = this.X0; x <= this.X1; x += 0.5) {
        this.mesh(this.roof, 'door', 0.09, 0.11, EAVE, x, top - 0.03, edgeZ + s * (FACE + EAVE / 2 - 0.06), true);
      }
      for (let z = this.Z0; z <= this.Z1; z += 0.5) {
        this.mesh(this.roof, 'door', EAVE, 0.11, 0.09, edgeX + s * (FACE + EAVE / 2 - 0.06), top - 0.03, z, true);
      }
    }
    const corners = [
      { x: this.X0 - out, z: this.Z0 - out },
      { x: this.X1 + out, z: this.Z0 - out },
      { x: this.X1 + out, z: this.Z1 + out },
      { x: this.X0 - out, z: this.Z1 + out },
    ];
    const eave = top + 0.09;
    hipRoof(this.roof, this.mats, corners, eave, this.def.id * 31);

    // Chimenea encalada con sombrerete de teja.
    const x = this.X0 + this.def.w * 0.7;
    const z = this.Z0 + this.def.d * 0.34;
    const h = 1.9;
    this.roof.add(this.tinted(0.62, h, 0.62, x, eave + h / 2, z));
    this.mesh(this.roof, 'granite', 0.78, 0.08, 0.78, x, eave + h, z, true);
    for (const [ox, oz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      this.mesh(this.roof, 'plaster', 0.12, 0.2, 0.12, x + ox * 0.22, eave + h + 0.14, z + oz * 0.22, true);
    }
    this.mesh(this.roof, 'roofTile', 0.72, 0.07, 0.72, x, eave + h + 0.27, z, true);
    this.mesh(this.roof, 'roofTile', 0.46, 0.07, 0.46, x, eave + h + 0.33, z, true);
  }

  private tinted(w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.mats.plasterTinted(this.def.tint));
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  /** Letrero del local sobre la puerta y el escaparate, y banderola en la esquina. */
  private buildShopSign(floors: readonly FloorGroup[]): void {
    const { kind } = this.def;
    if (!isShop(kind)) return;
    const parent = (floors[1] ?? floors[0]!).group;
    const wall = this.Z1 + FACE;
    if (this.def.fit) {
      // Al entrar desaparece con la fachada: si no, taparía media tienda.
      const sign = new THREE.Group();
      dressFront(this.mats, this.def, sign, floors[0]!.group, wall);
      parent.add(sign);
      floors[0]!.pieces.push({ object: sign, at: { x: (this.X0 + this.X1) / 2, z: this.Z1 }, out: { x: 0, z: 1 }, half: 0, cut: false });
      if (this.def.fit.pole) this.buildBarberPole(floors[0]!.group);
      return;
    }
    const sign = facadeSign(this.mats, kind, Math.min(4.2, this.def.w - 1.7));
    sign.position.set((this.X0 + this.X1) / 2, 2.83, wall);
    const blade = bladeSign(this.mats, kind);
    blade.position.set(this.X1 - 0.36, 3.2, wall);
    parent.add(sign, blade);
    if (kind !== 'gunshop') this.buildAwning(parent);
    if (kind === 'barber') this.buildBarberPole(floors[0]!.group);
  }

  /** Cilindro de barbero junto a la puerta. */
  private buildBarberPole(parent: THREE.Object3D): void {
    const at = new THREE.Group();
    at.position.set(this.doorA - 0.33, 1.62, this.Z1 + FACE + 0.16);
    const cap = this.mats.solid(0xc4c8ca, 0.22, 0.9);
    const colors = [0xf1eee6, 0xb5302a, 0xf1eee6, 0x2b4f8c].map((c) => this.mats.solid(c, 0.4));
    for (let i = 0; i < 12; i += 1) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 14), colors[i % 4]!);
      ring.position.y = -0.33 + i * 0.06;
      ring.rotation.z = 0.22;
      at.add(ring);
    }
    for (const y of [-0.42, 0.42]) {
      const lid = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), cap);
      lid.position.y = y;
      at.add(lid);
    }
    for (const mesh of at.children) mesh.castShadow = true;
    parent.add(at);
  }

  /** Toldo de rayas sobre la puerta y el escaparate. */
  private buildAwning(parent: THREE.Object3D): void {
    const stripes = [this.mats.cloth(AWNINGS[this.def.kind ?? ''] ?? 0x3f6b4e), this.mats.cloth(0xe9e0cb)];
    const w = this.X1 - this.X0 - 0.7;
    const count = Math.round(w / 0.32);
    const z = this.Z1 + FACE;
    for (let i = 0; i < count; i += 1) {
      const x = this.X0 + 0.35 + ((i + 0.5) * w) / count;
      const slope = new THREE.Mesh(new THREE.BoxGeometry(w / count, 0.025, 1.15), stripes[i % 2]!);
      slope.position.set(x, 2.26, z + 0.55);
      slope.rotation.x = 0.27;
      const fall = new THREE.Mesh(new THREE.BoxGeometry(w / count, 0.17, 0.02), stripes[i % 2]!);
      fall.position.set(x, 2.02, z + 1.1);
      for (const mesh of [slope, fall]) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        parent.add(mesh);
      }
    }
  }

  protected buildGhostOutline(): void {
    const top = this.def.floors * FLOOR_M;
    const w = this.X1 - this.X0 + FACE * 2;
    const d = this.Z1 - this.Z0 + FACE * 2;
    const cx = (this.X0 + this.X1) / 2;
    const cz = (this.Z0 + this.Z1) / 2;
    const overhang = EAVE;
    const t = 0.08;

    const shellMat = this.mats.fadeShell(this.def.tint);
    const volume = (
      sw: number,
      sh: number,
      sd: number,
      x: number,
      y: number,
      z: number,
    ): void => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, sd), shellMat);
      mesh.position.set(x, y, z);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      this.ghostOutline.add(mesh);
      const line = new THREE.LineSegments(
        new THREE.EdgesGeometry(mesh.geometry),
        this.mats.outline,
      );
      line.position.copy(mesh.position);
      this.ghostOutline.add(line);
    };

    // Solo el caparazón: cuatro paredes, tejado y chimenea. Nada de muros
    // interiores, forjados ni aberturas, así no se enseña la casa por dentro.
    volume(w, top, t, cx, top / 2, this.Z0 - FACE + t / 2);
    volume(w, top, t, cx, top / 2, this.Z1 + FACE - t / 2);
    volume(t, top, d, this.X0 - FACE + t / 2, top / 2, cz);
    volume(t, top, d, this.X1 + FACE - t / 2, top / 2, cz);
    volume(w + overhang * 2, ROOF_THICK + 0.12, d + overhang * 2, cx, top + ROOF_THICK / 2 + 0.06, cz);
    volume(0.7, 1.1, 0.7, this.X0 + this.def.w * 0.7, top + ROOF_THICK + 0.55, this.Z0 + this.def.d * 0.3);

    this.ghostOutline.visible = false;
  }

  // ---------------------------------------------------------------- colisión

  private buildColliders(floor: number): AbRect[] {
    const rects: AbRect[] = [];
    for (const run of this.runsFor(floor)) {
      const doors = run.openings.filter((o) => o.kind === 'door');
      const side = run.inner ? 0 : this.outward(run);
      const lo = side < 0 ? FACE : 0.09;
      const hi = side > 0 ? FACE : 0.09;
      const edges = [run.from, run.to];
      for (const d of doors) edges.push(d.a, d.b);
      edges.sort((p, q) => p - q);
      for (let i = 0; i < edges.length - 1; i += 1) {
        const a = edges[i]!;
        const b = edges[i + 1]!;
        if (b - a < 0.05) continue;
        if (doors.some((d) => a >= d.a - 1e-3 && b <= d.b + 1e-3)) continue;
        if (run.axis === 'x') rects.push({ x0: a, x1: b, z0: run.fixed - lo, z1: run.fixed + hi });
        else rects.push({ x0: run.fixed - lo, x1: run.fixed + hi, z0: a, z1: b });
      }
    }
    if (floor === 0 && this.def.fit) rects.push(...frontSolids(this.def, this.Z1 + FACE));
    this.furnish(null, floor);
    rects.push(...this.furnitureColliders[floor]!);
    return rects;
  }

  // ---------------------------------------------------------------- utilidades

  private mesh(
    parent: THREE.Object3D,
    kind: Surface,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    shadow: boolean,
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.mats.surface(kind));
    mesh.position.set(x, y, z);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
}

/** Solado de un local: baldosa a baldosa o tabla a tabla, sobre la solera. */
function layFloor(parent: THREE.Object3D, mats: Materials, floor: ShopLook['floor'], room: AbRect): void {
  const lay = (mat: THREE.Material, x0: number, z0: number, x1: number, z1: number, y: number, turn = 0): void => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat);
    mesh.rotation.set(-Math.PI / 2, 0, turn);
    mesh.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
    mesh.receiveShadow = true;
    parent.add(mesh);
  };
  const across = Math.round((room.x1 - room.x0) / floor.size);
  const w = (room.x1 - room.x0) / across;
  if (floor.kind === 'boards') {
    // Tablas de ancho parejo y largo desigual, a junta perdida.
    for (let i = 0; i < across; i += 1) {
      let z = room.z0;
      for (let k = 0; z < room.z1 - 0.01; k += 1) {
        const end = Math.min(room.z1, z + 1.1 + ((i * 7 + k * 5) % 6) * 0.24);
        lay(mats.timber(floor.tones[(i * 3 + k * 2) % floor.tones.length]!, 0.5), room.x0 + i * w, z, room.x0 + (i + 1) * w - 0.008, end - 0.008, 0.004);
        z = end;
      }
    }
    return;
  }
  const along = Math.round((room.z1 - room.z0) / floor.size);
  const d = (room.z1 - room.z0) / along;
  for (let i = 0; i < across; i += 1) {
    for (let j = 0; j < along; j += 1) {
      const x = room.x0 + i * w;
      const z = room.z0 + j * d;
      lay(mats.solid(floor.tones[(i + j) % 2]!, 0.42), x, z, x + w - 0.008, z + d - 0.008, 0.004);
      // Baldosa hidráulica: un rombo en cada cruce.
      const inlay = floor.tones[2];
      if (inlay !== undefined && i > 0 && j > 0) lay(mats.solid(inlay, 0.42), x - w * 0.2, z - d * 0.2, x + w * 0.2, z + d * 0.2, 0.007, Math.PI / 4);
    }
  }
}

/** Rectángulo grande menos un agujero (hasta 4 piezas). */
export function subtractRect(
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  hole: AbRect | null,
): AbRect[] {
  if (!hole || hole.x0 <= x0 || hole.x1 >= x1 || hole.z0 <= z0 || hole.z1 >= z1) {
    return [{ x0, x1, z0, z1 }];
  }
  const rects: AbRect[] = [];
  if (hole.x0 > x0 + 0.01) rects.push({ x0, x1: hole.x0, z0, z1 });
  if (hole.x1 < x1 - 0.01) rects.push({ x0: hole.x1, x1, z0, z1 });
  if (hole.z0 > z0 + 0.01) rects.push({ x0: hole.x0, x1: hole.x1, z0, z1: hole.z0 });
  if (hole.z1 < z1 - 0.01) rects.push({ x0: hole.x0, x1: hole.x1, z0: hole.z1, z1 });
  return rects;
}
