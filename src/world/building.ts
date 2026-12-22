import * as THREE from 'three';
import { FLOOR_M, ROOF_THICK, SLAB_THICK, WALL_KEEP_FRACTION, WALL_THICK } from '../config';
import { rotate, type Vec2 } from '../core/geom';
import { mergedCopy, mergeStatic } from '../render/merge';
import { bakeMetricUv, type Materials, type Surface } from '../render/materials';
import { furnishFloor } from './furniture';
import { hipRoof, ROOF_PITCH } from './roof';
import { isShop, SHOP_LOOK, SHOP_WALL, SHOP_WINDOW, type ShopKind, type ShopLook } from './shops';
import { bladeSign, facadeSign } from './signage';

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
  /** Nombre visible del local (p. ej. «Armería»). */
  name?: string;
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
}

interface Opening {
  a: number;
  b: number;
  y0: number;
  y1: number;
  kind: 'door' | 'window';
}

interface Run {
  axis: 'x' | 'z';
  fixed: number;
  from: number;
  to: number;
  openings: Opening[];
  inner: boolean;
}

/** Hoja de una puerta de calle que se abre y se cierra. */
interface Leaf {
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

interface FloorGroup {
  group: THREE.Group;
  furniture: THREE.Group;
  pieces: Piece[];
  hung: Hanging[];
}

export interface StairSpec {
  level: number;
  xa: number;
  xb: number;
  z0: number;
  z1: number;
  east: boolean;
}

const DOOR_WIDTH = 1.2;
const DOOR_TOP = 2.1;
const SILL = 0.9;
const WINDOW_TOP = 1.95;
/** Hoja exterior del muro: da el fondo de los huecos. El tabique va por dentro. */
const SKIN = 0.2;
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

const STAIR_STEPS = 16;
/** Alto del zócalo de los locales. */
const DADO_TOP = 1.1;

export class Building {
  readonly root = new THREE.Group();
  readonly floors: FloorGroup[] = [];
  readonly roof = new THREE.Group();
  /** Plantas fundidas y sin muebles: lo que se dibuja con la casa cerrada. */
  private closed = new THREE.Group();
  /** Contorno dorado que sustituye al edificio cuando tapa al jugador. */
  readonly ghostOutline = new THREE.Group();
  readonly bounds = new THREE.Box3();
  readonly def: BuildingDef;

  private readonly X0: number;
  private readonly X1: number;
  private readonly Z0: number;
  private readonly Z1: number;
  private readonly stairs: StairSpec[] = [];
  private readonly colliders: AbRect[][] = [];
  private readonly furnitureColliders: AbRect[][] = [];
  private readonly mats: Materials;
  private readonly ray = new THREE.Ray();
  private readonly scratch = new THREE.Vector3();
  private readonly target = new THREE.Vector3();
  /** Cota de la solería de planta baja. */
  readonly baseY: number;
  /** Acabados del local; las casas no tienen. */
  private readonly look: ShopLook | null;
  private leaf: Leaf | null = null;
  /** Dónde va el tabique entre las dos habitaciones. */
  private readonly split: number;
  /** Centro del umbral de la calle. */
  readonly door: Vec2;
  /** Cerradura de la puerta de calle: para el jugador, no para los vecinos. */
  locked: boolean;

  constructor(mats: Materials, def: BuildingDef) {
    this.mats = mats;
    this.def = def;
    this.X0 = def.x0;
    this.X1 = def.x0 + def.w;
    this.Z0 = def.z0;
    this.Z1 = def.z0 + def.d;

    this.baseY = def.y ?? 0;
    this.look = isShop(def.kind) ? SHOP_LOOK[def.kind] : null;
    this.locked = !this.look;
    // En un local estrecho el tabique deja paso al final del mostrador.
    this.split = this.X0 + (this.look ? Math.max(def.w * 0.62, 3.62) : def.w * 0.62);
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

    for (let i = 0; i < def.floors - 1; i += 1) {
      const band = 0.15 + i * 1.3;
      this.stairs.push({
        level: i,
        // Pegada al muro oeste: sin hueco detrás de la escalera donde el
        // jugador quedaría tapado por la propia escalera desde la cámara.
        xa: this.X0 + 0.15,
        xb: this.X0 + def.w * 0.52,
        z0: this.Z0 + band,
        z1: this.Z0 + band + 1.15,
        east: true,
      });
    }

    for (let floor = 0; floor < def.floors; floor += 1) {
      const group = new THREE.Group();
      group.name = `${this.root.name}-floor-${floor}`;
      const furniture = new THREE.Group();
      group.add(furniture);
      this.floors.push({ group, furniture, pieces: [], hung: [] });
      this.root.add(group);
    }

    for (let floor = 0; floor < def.floors; floor += 1) this.buildFloor(floor);
    for (let floor = 0; floor < def.floors; floor += 1) this.buildSlab(floor);
    this.buildStairs();
    this.buildRoof();
    if (isShop(def.kind)) this.buildShopSign(def.kind);

    for (let floor = 0; floor < def.floors; floor += 1) {
      this.colliders.push(this.buildColliders(floor));
    }

    // Caja de oclusión ajustada al volumen construido, sin margen: con margen,
    // estar pegado a la fachada contaba como "detrás del edificio" y el
    // personaje se dibujaba como silueta en plena calle.
    this.bounds.set(
      new THREE.Vector3(this.X0, -0.2, this.Z0),
      new THREE.Vector3(this.X1, def.floors * FLOOR_M + ROOF_THICK + (Math.min(def.w, def.d) / 2) * ROOF_PITCH, this.Z1),
    );

    this.buildGhostOutline();
    if (def.plinth) {
      this.mesh(this.root, 'rubble', def.w + FACE * 2 + 0.06, def.plinth, def.d + FACE * 2 + 0.06, def.x0 + def.w / 2, -0.09 - def.plinth / 2, def.z0 + def.d / 2, true);
    }
    this.mergeMeshes();
  }

  /** Funde lo que nunca se oculta por separado para ahorrar llamadas de dibujo. */
  private mergeMeshes(): void {
    const paint = this.mats.paintwork;
    bakeMetricUv(this.root);
    const shell = new THREE.Group();
    for (const entry of this.floors) shell.add(entry.group);
    this.closed = mergedCopy(shell, paint, new Set(this.floors.map((f) => f.furniture)));
    for (const entry of this.floors) this.root.add(entry.group);
    this.root.add(this.closed);
    for (const entry of this.floors) {
      for (const piece of entry.pieces) if (!(piece.object instanceof THREE.Mesh)) mergeStatic(piece.object, paint);
      mergeStatic(entry.furniture, paint);
      mergeStatic(entry.group, paint, new Set([entry.furniture, ...entry.pieces.map((p) => p.object)]));
    }
    mergeStatic(this.roof, paint);
    // Por la luna del escaparate se ve la tienda montada.
    if (this.look) this.root.add(this.floors[0]!.furniture);
    if (this.leaf) {
      mergeStatic(this.leaf.pivot, paint);
      for (const mesh of this.leaf.pivot.children) mesh.castShadow = false;
    }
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
      if (x < s.xa || x > s.xb || z < s.z0 || z > s.z1) continue;
      const t = THREE.MathUtils.clamp(
        s.east ? (x - s.xa) / (s.xb - s.xa) : (s.xb - x) / (s.xb - s.xa),
        0,
        1,
      );
      const height = this.baseY + s.level * FLOOR_M + t * FLOOR_M;
      if (best === null || Math.abs(height - y) < Math.abs(best - y)) best = height;
    }
    return best;
  }

  /** ¿Hay una escalera a menos de `margin` metros? */
  nearStairs(wx: number, wz: number, margin: number): boolean {
    const { x, z } = worldToLocal(this.def, wx, wz);
    return this.stairs.some((s) => x > s.xa - margin && x < s.xb + margin && z > s.z0 - margin && z < s.z1 + margin);
  }

  /** Huella del peldaño, o el forjado más cercano a `y`. */
  treadAt(wx: number, wz: number, y: number): number {
    const { x, z } = worldToLocal(this.def, wx, wz);
    for (const s of this.stairs) {
      if (x < s.xa || x > s.xb || z < s.z0 || z > s.z1) continue;
      const t = (s.east ? x - s.xa : s.xb - x) / (s.xb - s.xa);
      const i = Math.min(STAIR_STEPS - 1, Math.floor(t * STAIR_STEPS));
      const height = this.baseY + (s.level + (i + 1) / STAIR_STEPS) * FLOOR_M;
      if (Math.abs(height - y) < 1.5) return height;
    }
    const level = Math.max(0, Math.round((y - this.baseY) / FLOOR_M));
    return this.baseY + level * FLOOR_M + (level > 0 ? 0.04 : 0);
  }

  collide(wx: number, wz: number, radius: number, floor: number): boolean {
    const { x, z } = worldToLocal(this.def, wx, wz);
    const list = this.colliders[Math.min(floor, this.colliders.length - 1)] ?? [];
    for (const r of list) {
      const cx = THREE.MathUtils.clamp(x, r.x0, r.x1);
      const cz = THREE.MathUtils.clamp(z, r.z0, r.z1);
      if ((x - cx) ** 2 + (z - cz) ** 2 < radius * radius) return true;
    }
    return false;
  }

  // ---------------------------------------------------------- puerta de calle

  /** Punto a `out` metros del umbral, hacia la calle si es positivo. */
  doorstep(out: number): Vec2 {
    const zmax = this.def.doorSide === 'zmax';
    return localToWorld(this.def, this.X0 + 1 + DOOR_WIDTH / 2, zmax ? this.Z1 + out : this.Z0 - out);
  }

  /** ¿Está ese punto en el hueco de la puerta, a menos de `reach` del muro? */
  atDoor(wx: number, wz: number, reach: number): boolean {
    const { x, z } = worldToLocal(this.def, wx, wz);
    return Math.abs(x - this.X0 - 1 - DOOR_WIDTH / 2) < DOOR_WIDTH / 2 + 0.3 && Math.abs(z - (this.def.doorSide === 'zmax' ? this.Z1 : this.Z0)) < reach;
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
    const cx = THREE.MathUtils.clamp(x, this.X0 + 1, this.X0 + 1 + DOOR_WIDTH);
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
    leaf.pivot.rotation.y = (this.def.doorSide === 'zmax' ? 1 : -1) * eased * Math.PI * 0.53;
    leaf.pivot.updateMatrix();
    leaf.pivot.updateMatrixWorld(true);
    return started;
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

  private toLocal(world: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
    const p = worldToLocal(this.def, world.x, world.z);
    return out.set(p.x, world.y - this.baseY, p.z);
  }

  // ---------------------------------------------------------------- cutaway

  updateCutaway(inside: boolean, floor: number, eye: THREE.Vector3, camera: THREE.Vector3, ghost = false): number {
    const cuts = this.cutaway(inside, floor, eye, camera, ghost);
    const ground = this.floors[0]!;
    if (this.look) ground.furniture.visible = !ghost;
    if (this.leaf) this.leaf.pivot.visible = this.closed.visible || (ground.group.visible && this.leaf.piece.visible);
    return cuts;
  }

  private cutaway(inside: boolean, floor: number, eye: THREE.Vector3, camera: THREE.Vector3, ghost: boolean): number {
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

  private runsFor(floor: number): Run[] {
    const w = this.def.w;
    const d = this.def.d;
    const frontZ = this.def.doorSide === 'zmax' ? this.Z1 : this.Z0;
    const backZ = this.def.doorSide === 'zmax' ? this.Z0 : this.Z1;
    const doorA = this.X0 + 1.0;
    const frontWinA = this.X0 + w * 0.66;
    const sideWinA = this.Z0 + d * 0.45;
    const backWinA = this.X0 + w * 0.2;
    // El local da a la calle con escaparate y deja los costados libres para estanterías.
    const shop = floor === 0 && this.look !== null;
    // La armería no tiene más hueco que el de la calle.
    const side: Opening[] = shop && this.def.kind === 'gunshop' ? [] : [{ a: sideWinA, b: sideWinA + 1, y0: shop ? 1.62 : SILL, y1: shop ? DOOR_TOP : WINDOW_TOP, kind: 'window' }];

    const front: Opening[] = [
      shop
        ? { a: this.X0 + SHOP_WINDOW.from, b: this.X1 - SHOP_WINDOW.margin, y0: 0.5, y1: DOOR_TOP, kind: 'window' }
        : { a: frontWinA, b: frontWinA + 1, y0: SILL, y1: WINDOW_TOP, kind: 'window' },
    ];
    if (floor === 0) {
      front.unshift({ a: doorA, b: doorA + DOOR_WIDTH, y0: 0, y1: DOOR_TOP, kind: 'door' });
    } else {
      // Plantas altas: balconeras hasta el suelo, una sobre la puerta. La tienda
      // lleva ventanas para dejar sitio al rótulo.
      const low = isShop(this.def.kind) ? SILL : 0.06;
      front[0]!.y0 = low;
      front[0]!.y1 = DOOR_TOP;
      front.unshift({ a: doorA + 0.1, b: doorA + 1.1, y0: low, y1: DOOR_TOP, kind: 'window' });
    }

    const [doorZ0, doorZ1] = this.interiorDoorBand(floor);

    return [
      { axis: 'x', fixed: frontZ, from: this.X0, to: this.X1, inner: false, openings: front },
      {
        axis: 'x',
        fixed: backZ,
        from: this.X0,
        to: this.X1,
        inner: false,
        openings: [{ a: backWinA, b: backWinA + 1, y0: SILL, y1: WINDOW_TOP, kind: 'window' }],
      },
      {
        axis: 'z',
        fixed: this.X0,
        from: this.Z0,
        to: this.Z1,
        inner: false,
        openings: side,
      },
      {
        axis: 'z',
        fixed: this.X1,
        from: this.Z0,
        to: this.Z1,
        inner: false,
        openings: side,
      },
      {
        axis: 'z',
        fixed: this.split,
        from: this.Z0,
        // En el local solo queda el tramo que separa la escalera: lo demás es diáfano.
        to: shop ? this.Z0 + SHOP_WALL : this.Z1,
        inner: true,
        openings: shop ? [] : [{ a: doorZ0, b: doorZ1, y0: 0, y1: DOOR_TOP, kind: 'door' }],
      },
    ];
  }

  private interiorDoorBand(floor: number): [number, number] {
    const stair = floor > 0 ? this.stairs[floor - 1] : undefined;
    if (stair) return [stair.z0 - 0.05, stair.z1 + 0.05];
    return [this.Z0 + this.def.d * 0.5, this.Z0 + this.def.d * 0.5 + 1.1];
  }

  private buildFloor(floor: number): void {
    const entry = this.floors[floor];
    if (!entry) return;
    const base = floor * FLOOR_M;
    for (const run of this.runsFor(floor)) this.addRun(entry, run, base);
    const hung: THREE.Object3D[] = [];
    const [doorZ0, doorZ1] = this.interiorDoorBand(floor);
    this.furnitureColliders[floor] = furnishFloor(entry.furniture, this.mats, {
      def: this.def,
      floor,
      baseY: base,
      splitX: this.split,
      doorZ0,
      doorZ1,
      stairs: this.stairs,
      hang: (item) => { hung.push(item); },
    });
    for (const item of hung) this.hangOn(entry, item);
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
  private outward(run: Run): 1 | -1 {
    const middle = run.axis === 'x' ? (this.Z0 + this.Z1) / 2 : (this.X0 + this.X1) / 2;
    return run.fixed > middle ? 1 : -1;
  }

  private addRun(entry: FloorGroup, run: Run, base: number): void {
    const cuts: number[] = [run.from, run.to];
    for (const o of run.openings) cuts.push(o.a, o.b);
    // Cada habitación tiene su color: el muro se parte en el tabique.
    const split = this.split;
    if (run.axis === 'x') cuts.push(split);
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
  private wallSection(parent: THREE.Group, run: Run, a: number, b: number, y0: number, y1: number, base: number): void {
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
    const room = run.axis === 'x' ? ((a + b) / 2 < this.split ? 0 : 1) : side < 0 ? 0 : 1;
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
    box(this.mats.plasterTinted(this.def.tint), oa, ob, outer, SKIN);
    const face = side * FACE;
    // Zócalo de granito y una imposta que marca cada forjado.
    if (low && base < 0.1) box(this.mats.surface('ashlar'), oa, ob, face + side * 0.015, 0.07);
    if (y1 > base + FLOOR_M - 0.01) {
      const last = y1 > this.def.floors * FLOOR_M - 0.01;
      box(this.mats.surface('granite'), oa, ob, face + side * 0.02, last ? 0.16 : 0.09, y1 - (last ? 0.09 : 0.05), last ? 0.18 : 0.1);
    }
  }

  private addDressing(entry: FloorGroup, run: Run, opening: Opening, base: number): void {
    const len = opening.b - opening.a;
    const h = opening.y1 - opening.y0;
    const center = (opening.a + opening.b) / 2;
    const mid = opening.y0 + h / 2;
    const side = run.inner ? 1 : this.outward(run);
    const group = new THREE.Group();
    const joinery = this.mats.timber(JOINERY[this.def.id % JOINERY.length]!);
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

    const shopfront = this.look !== null && base < 0.1;
    let leaf: THREE.Group | null = null;
    if (opening.kind === 'window' && shopfront) {
      // Luna de escaparate: marco y un montante cada metro largo.
      const panes = Math.max(1, Math.round(len / 1.3));
      for (const s of [-1, 1]) bar(joinery, 0, mid + s * (h / 2 - 0.035), len, 0.07, 0.12, 0.05);
      for (let i = 0; i <= panes; i += 1) bar(joinery, (-len / 2 + 0.035) + ((len - 0.07) * i) / panes, mid, 0.07, h, 0.12, 0.05);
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
      const jamb = 0.07;
      for (const s of [-1, 1]) bar(joinery, s * (len / 2 - jamb / 2), h / 2, jamb, h, WALL_THICK + 0.05, 0);
      bar(joinery, 0, h - jamb / 2, len, jamb, WALL_THICK + 0.05, 0);
      const leafLen = len - jamb * 2;
      const pivot = new THREE.Group();
      if (run.axis === 'x') pivot.position.x = -len / 2 + jamb;
      else pivot.position.z = -len / 2 + jamb;
      // Las puertas interiores quedan entreabiertas: se ven y se cruzan sin estorbo.
      if (run.inner) pivot.rotation.y = Math.PI * 0.42;
      // La del local está abierta de par en par en horario de tienda, que es siempre.
      else if (shopfront) pivot.rotation.y = side * Math.PI * 0.53;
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
    if (leaf) {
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
    const granite = this.mats.surface('granite');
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

  private facing(run: Run, a: number, b: number): { at: Vec2; out: Vec2 | null } {
    const mid = (a + b) / 2;
    const alongX = run.axis === 'x';
    const at = alongX ? { x: mid, z: run.fixed } : { x: run.fixed, z: mid };
    if (run.inner) return { at, out: null };
    const side = run.fixed > (alongX ? (this.Z0 + this.Z1) / 2 : (this.X0 + this.X1) / 2) ? 1 : -1;
    return { at, out: alongX ? { x: 0, z: side } : { x: side, z: 0 } };
  }

  // ---------------------------------------------------------------- forjados

  private buildSlab(floor: number): void {
    const entry = this.floors[floor];
    if (!entry) return;

    if (floor === 0) {
      this.mesh(entry.group, 'clayTile', this.def.w, 0.08, this.def.d, (this.X0 + this.X1) / 2, -0.04, (this.Z0 + this.Z1) / 2, false);
      if (this.look) layFloor(entry.group, this.mats, this.look.floor, { x0: this.X0, x1: this.X1, z0: this.Z0, z1: this.Z1 });
      return;
    }

    const stair = this.stairs[floor - 1];
    const hole = stair
      ? {
          x0: stair.xa,
          x1: stair.xb + 0.05,
          z0: stair.z0,
          z1: stair.z1,
        }
      : null;
    const rects = subtractRect(this.X0, this.X1, this.Z0, this.Z1, hole);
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

  private buildStairs(): void {
    const steps = STAIR_STEPS;
    const rise = FLOOR_M / steps;
    for (const s of this.stairs) {
      const entry = this.floors[s.level];
      if (!entry) continue;
      const run = (s.xb - s.xa) / steps;
      const depth = s.z1 - s.z0;
      const zc = (s.z0 + s.z1) / 2;
      const base = s.level * FLOOR_M;
      for (let i = 0; i < steps; i += 1) {
        const top = base + (i + 1) * rise;
        const x = s.east ? s.xa + i * run + run / 2 : s.xb - i * run - run / 2;
        // Tabica encalada y huella de barro con mamperlán de madera.
        this.mesh(entry.group, 'plasterInner', run, top - base - 0.05, depth, x, base + (top - base - 0.05) / 2, zc, true);
        this.mesh(entry.group, 'clayTile', run, 0.05, depth, x, top - 0.025, zc, true);
        this.mesh(entry.group, 'door', 0.05, 0.06, depth + 0.02, x - (s.east ? run / 2 : -run / 2), top - 0.03, zc, true);
        // Barandilla del lado abierto.
        const rail = s.z1 - 0.04;
        if (i % 2 === 0) this.mesh(entry.group, 'dark', 0.025, 0.86, 0.025, x, top + 0.43, rail, true);
      }
      const slope = new THREE.Mesh(
        new THREE.BoxGeometry(Math.hypot(s.xb - s.xa, FLOOR_M), 0.06, 0.07),
        this.mats.surface('door'),
      );
      slope.position.set((s.xa + s.xb) / 2, base + FLOOR_M / 2 + rise / 2 + 0.88, s.z1 - 0.04);
      slope.rotation.z = Math.atan2(FLOOR_M, s.xb - s.xa) * (s.east ? 1 : -1);
      slope.castShadow = true;
      entry.group.add(slope);
    }
  }

  private buildRoof(): void {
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
  private buildShopSign(kind: ShopKind): void {
    const parent = this.floors[1]?.group ?? this.root;
    const wall = this.Z1 + FACE;
    const sign = facadeSign(this.mats, kind, Math.min(4.2, this.def.w - 1.7));
    sign.position.set((this.X0 + this.X1) / 2, 2.83, wall);
    const blade = bladeSign(this.mats, kind);
    blade.position.set(this.X1 - 0.36, 3.2, wall);
    parent.add(sign, blade);
    if (kind !== 'gunshop') this.buildAwning(parent);
    if (kind === 'barber') this.buildBarberPole();
  }

  /** Cilindro de barbero junto a la puerta. */
  private buildBarberPole(): void {
    const at = new THREE.Group();
    at.position.set(this.X0 + 0.55, 1.62, this.Z1 + FACE + 0.16);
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
    (this.floors[0]?.group ?? this.root).add(at);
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

  private buildGhostOutline(): void {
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
    const extras = this.furnitureColliders[floor];
    if (extras) rects.push(...extras);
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
function subtractRect(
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
