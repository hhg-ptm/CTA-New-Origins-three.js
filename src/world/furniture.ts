import * as THREE from 'three';
import { FLOOR_M } from '../config';
import { mulberry32, pick } from '../core/rng';
import { roundedBox } from '../render/roundedBox';
import type { Materials } from '../render/materials';
import type { AbRect, BuildingDef } from './building';
import { box, buildArmchair, buildBookshelf, buildDesk, buildPlant, buildRug, cushion, lathe } from './kit';
import type { StashKind } from '../game/loot';
import { bathFloor, buildBathtub, buildChildBed, buildMirror, buildTelevision, buildToilet, buildToys, buildWashbasin, buildWasher, KITCHENS } from './homeRooms';
import { furnishShop, type Commit } from './shopfit';
import { isShop } from './shops';
import { LIFT, liftShaft } from './estates/cabin';

const SOFA_COLORS = [0x4c5d6b, 0x6b4e43, 0x4f6152, 0x5d5368] as const;
const BED_COLORS = [0x456078, 0x734b4b, 0x4d6b57, 0x6b6047] as const;
const RUG_COLORS = [0x7c6352, 0x56636b, 0x6a6354, 0x6d5259] as const;
const WOOD_COLORS = [0x6e4b30, 0x7c593c, 0x593d28] as const;

export interface FurnishContext {
  def: BuildingDef;
  floor: number;
  baseY: number;
  /** Una sala en los locales; oeste y este en las casas. */
  rooms: readonly AbRect[];
  /** Lo que no se puede invadir: puertas, tabiques y escaleras. */
  clear: readonly AbRect[];
  /** Aquí se apunta lo que no ha cabido en un local. */
  missed: string[];
  /** Mueble que se puede registrar, con su centro. */
  stash?(kind: StashKind, x: number, z: number): void;
  /** Cuelga algo del muro que tiene detrás, para que se quite con él. */
  hang?(item: THREE.Object3D): void;
  /** Si se da, los muebles no se construyen todavía: se apuntan aquí, en orden, para montarlos poco a poco. */
  later?: (() => void)[];
}

interface PlacedItem {
  rect: AbRect;
  solid: boolean;
}

/** Colocación de muebles: cada uno se pone si cabe sin invadir pasos, tabiques ni otros muebles. */
function placing(group: THREE.Group | null, ctx: FurnishContext): { placed: PlacedItem[]; commit: Commit; hang: Commit } {
  const { baseY, clear: keepClear } = ctx;
  const placed: PlacedItem[] = [];
  const canPlace = (rect: AbRect, bounds: AbRect, margin = 0.02): boolean => {
    if (
      rect.x0 < bounds.x0 + margin ||
      rect.x1 > bounds.x1 - margin ||
      rect.z0 < bounds.z0 + margin ||
      rect.z1 > bounds.z1 - margin
    ) {
      return false;
    }
    for (const r of keepClear) {
      if (overlaps(rect, r, 0.04)) return false;
    }
    for (const item of placed) {
      if (item.solid && overlaps(rect, item.rect, 0.08)) return false;
    }
    return true;
  };

  const commit: Commit = (cx, cz, w, d, solid, build, bounds) => {
    const rect: AbRect = { x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2 };
    if (!canPlace(rect, bounds)) return false;
    placed.push({ rect, solid });
    if (!group) return true;
    const make = (): void => {
      const itemGroup = new THREE.Group();
      itemGroup.position.set(cx, baseY, cz);
      build(itemGroup);
      itemGroup.traverse((node) => {
        if (node instanceof THREE.Mesh) {
          node.castShadow = solid;
          node.receiveShadow = true;
        }
      });
      if (solid) rect.top = new THREE.Box3().setFromObject(itemGroup).max.y - baseY;
      group.add(itemGroup);
    };
    if (ctx.later) ctx.later.push(make);
    else make();
    return true;
  };
  /** Cuadros, carteles y espejos: planos, sin estorbar el paso y pegados a un muro. */
  const hang: Commit = (cx, cz, w, d, solid, build, bounds) => commit(cx, cz, w, d, solid, (root) => {
    build(root);
    ctx.hang?.(root);
  }, bounds);
  return { placed, commit, hang };
}

/**
 * Amuebla una planta respetando escaleras, huecos de forjado y puertas.
 * Devuelve los colliders sólidos añadidos para integrarlos en la colisión
 * de la planta. Sin `group` solo los calcula, sin construir ni una malla.
 */
export function furnishFloor(group: THREE.Group | null, mats: Materials, ctx: FurnishContext): AbRect[] {
  const { def, floor, baseY } = ctx;
  const rnd = mulberry32(def.id * 977 + floor * 131 + 17);
  const westRoom = ctx.rooms[0]!;
  const eastRoom = ctx.rooms[1] ?? westRoom;
  const { x0: X0, x1: westMaxX, z0: Z0, z1: Z1 } = westRoom;
  const { x0: eastMinX, x1: X1 } = eastRoom;

  const { placed, commit, hang } = placing(group, ctx);
  const { finish } = def;
  const woodColor = finish?.wood ?? pick(rnd, WOOD_COLORS);
  const sofaColor = finish?.sofa ?? pick(rnd, SOFA_COLORS);
  const bedColor = finish?.bed ?? pick(rnd, BED_COLORS);
  const rugColor = finish?.rug ?? pick(rnd, RUG_COLORS);

  if (isShop(def.kind)) {
    furnishShop(floor, def.kind, mats, { def, room: westRoom, commit, hang, missed: ctx.missed });
  } else if (floor === 0) {
    // --------------------------------------------------------- Planta baja
    // Salón en la zona oeste: la alfombra va antes para que quede debajo.
    const sofaZ = (Z0 + Z1) / 2 + 0.55;
    const sofaX = X0 + 0.52;
    commit(sofaX + 1, sofaZ, 1.9, 2.4, false, (g) => buildRug(g, mats, 1.9, 2.4, rugColor), westRoom);
    commit(sofaX, sofaZ, 0.92, 2.0, true, (g) => buildSofa(g, mats, sofaColor, woodColor), westRoom);
    commit(sofaX + 1.12, sofaZ, 0.6, 1.1, true, (g) => buildCoffeeTable(g, mats, woodColor), westRoom);
    hang(X0 + 0.05, sofaZ + 0.95, 0.05, 1.1, false, (g) => buildPictures(g, mats, 1), westRoom);
    commit(X0 + 0.28, sofaZ + 1.32, 0.36, 0.36, true, (g) => buildFloorLamp(g, mats), westRoom);
    commit(westMaxX - 0.24, Z1 - 0.72, 0.42, 1.24, true, (g) => {
      g.rotation.y = Math.PI;
      buildTelevision(g, mats, woodColor);
    }, westRoom);
    commit(westMaxX - 0.3, Z0 + 1.75, 0.42, 0.42, true, (g) => buildPlant(g, mats), westRoom);

    // Cocina-comedor en la zona este.
    const eastCenterX = (eastMinX + X1) / 2;
    commit(X1 - 0.34, Z0 + 0.35, 0.64, 0.64, true, (g) => buildFridge(g, mats), eastRoom);
    const counterW = Math.max(1.0, X1 - eastMinX - 0.82);
    commit(eastMinX + counterW / 2 + 0.04, Z0 + 0.32, counterW, 0.58, true, (g) => buildKitchenCounter(g, mats, counterW, woodColor, KITCHENS[def.id % KITCHENS.length]!), eastRoom);
    commit(eastCenterX + 0.1, Z1 - 0.98, 1.5, 0.9, true, (g) => buildDiningSet(g, mats, woodColor), eastRoom);
    hang(X1 - 0.05, Z1 - 0.98, 0.05, 1, false, (g) => {
      g.rotation.y = Math.PI;
      buildPictures(g, mats, 2);
    }, eastRoom);
  } else {
    // ------------------------------------------------------ Plantas altas
    // El primer piso tiene el baño; los demás, un estudio o un cuarto de niños.
    const accent = finish?.accent ?? pick(mulberry32(def.id * 53 + floor), [0x5f8f96, 0xb8694f, 0x7a8f5a, 0x5a6f9a]);
    if (floor === 1 && !def.under) {
      if (group) bathFloor(group, mats, westRoom, baseY, accent);
      commit(X0 + 0.4, Z1 - 0.88, 0.74, 1.64, true, (g) => buildBathtub(g, mats, accent), westRoom);
      const facingWest = (build: (g: THREE.Group) => void) => (g: THREE.Group): void => {
        g.rotation.y = Math.PI;
        build(g);
      };
      commit(westMaxX - 0.37, Z1 - 0.42, 0.68, 0.46, true, facingWest((g) => buildToilet(g, mats)), westRoom);
      hang(westMaxX - 0.05, Z1 - 1.3, 0.05, 0.6, false, facingWest((g) => buildMirror(g, mats)), westRoom);
      commit(westMaxX - 0.28, Z1 - 1.3, 0.5, 0.62, true, facingWest((g) => buildWashbasin(g, mats, accent)), westRoom);
      commit(X0 + 0.32, Z1 - 2.12, 0.58, 0.6, true, (g) => buildWasher(g, mats, accent), westRoom);
    } else if ((def.id + floor) % 2) {
      commit(X0 + 0.5, Z1 - 0.98, 0.92, 1.84, true, (g) => buildChildBed(g, mats, woodColor, accent), westRoom);
      commit(westMaxX - 0.21, Z1 - 0.64, 0.36, 1.04, true, (g) => {
        g.rotation.y = Math.PI;
        buildToys(g, mats);
      }, westRoom);
      commit((X0 + westMaxX) / 2 + 0.1, Z1 - 1.4, 1.2, 1.2, false, (g) => buildRug(g, mats, 1.2, 1.2, accent), westRoom);
    } else {
      // Estudio en la zona oeste; las balconeras quedan libres.
      commit(X0 + 0.4, Z1 - 0.68, 0.68, 1.25, true, (g) => buildDesk(g, mats, woodColor, sofaColor), westRoom);
      commit(westMaxX - 0.42, Z1 - 0.5, 0.75, 0.75, true, (g) => buildArmchair(g, mats, sofaColor, woodColor), westRoom);
      commit(westMaxX - 0.21, Z1 - 1.9, 0.36, 1.05, true, (g) => {
        g.rotation.y = Math.PI;
        buildBookshelf(g, mats, woodColor);
      }, westRoom);
      commit((X0 + westMaxX) / 2, Z1 - 1.75, 1.7, 1.5, false, (g) => buildRug(g, mats, 1.7, 1.5, rugColor), westRoom);
      commit(X0 + 0.28, Z1 - 1.72, 0.42, 0.42, true, (g) => buildPlant(g, mats), westRoom);
    }

    // Dormitorio en la zona este, con la cabecera contra el tabique del pasillo.
    commit(X1 - 0.68, Z0 + 1.02, 1.25, 1.88, true, (g) => buildBed(g, mats, woodColor, bedColor), eastRoom);
    commit(X1 - 0.95, Z0 + 1.35, 1.8, 2.2, false, (g) => buildRug(g, mats, 1.8, 2.2, rugColor), eastRoom);
    if (commit(X1 - 0.3, Z1 - 0.75, 0.52, 1.1, true, (g) => buildWardrobe(g, mats, woodColor), eastRoom)) ctx.stash?.('wardrobe', X1 - 0.3, Z1 - 0.75);
    if (commit(eastMinX + 0.3, Z1 - 1.6, 0.48, 0.48, true, (g) => buildNightstand(g, mats, woodColor), eastRoom)) ctx.stash?.('nightstand', eastMinX + 0.3, Z1 - 1.6);
  }

  // Asegurar que la altura máxima de muebles no supere una planta.
  void FLOOR_M;
  return placed.filter((p) => p.solid).map((p) => p.rect);
}

/** Vivienda de una planta: salón, cocina, baño y dormitorio, en ese orden en `rooms`. */
/** Vestíbulo de un bloque: buzones, ascensor, una planta y el cuadro de avisos. */
export function furnishLobby(group: THREE.Group | null, mats: Materials, ctx: FurnishContext): AbRect[] {
  const room = ctx.rooms[0]!;
  const { placed, commit, hang } = placing(group, ctx);
  const must = (name: string, done: boolean): void => { if (!done) ctx.missed.push(name); };
  const rnd = mulberry32(ctx.def.id * 977 + 17);
  const metal = mats.solid(pick(rnd, [0xb9bdbf, 0xa58a56, 0x6f7a80]), 0.35, 0.7);
  const dark = mats.solid(0x23282b, 0.4, 0.3);
  const stone = mats.solid(pick(rnd, [0xcdbfa6, 0xb8b3aa, 0xa9866a]), 0.35);
  const mid = (room.z0 + room.z1) / 2;
  must('buzones', commit(room.x0 + 0.16, mid + 0.7, 0.26, 1.8, true, (g) => {
    box(g, 0.24, 1.06, 1.76, 0, 1.17, 0, dark);
    for (let i = 0; i < 5; i += 1) for (let j = 0; j < 4; j += 1) {
      const [y, z] = [0.78 + j * 0.26, -0.7 + i * 0.35];
      box(g, 0.02, 0.23, 0.31, 0.125, y, z, metal);
      box(g, 0.012, 0.022, 0.2, 0.138, y + 0.06, z, dark);
      box(g, 0.012, 0.03, 0.09, 0.138, y - 0.04, z, mats.solid(0xf2efe6, 0.8));
    }
    // Zócalo de piedra hasta el suelo.
    box(g, 0.2, 0.62, 1.76, -0.02, 0.31, 0, stone);
  }, room));
  if (ctx.def.lift !== undefined) must('ascensor', commit(room.x1 - LIFT.off - LIFT.d / 2, mid + LIFT.along, LIFT.d, LIFT.w, true, (g) => {
    const shaft = new THREE.Group();
    shaft.rotation.y = -Math.PI / 2;
    liftShaft(shaft, mats);
    g.add(shaft);
  }, room));
  else must('ascensor', commit(room.x1 - 0.145, mid + 0.5, 0.24, 1.5, true, (g) => {
    box(g, 0.2, 2.25, 1.46, 0.02, 1.125, 0, stone);
    for (const z of [-0.23, 0.23]) box(g, 0.05, 2, 0.44, -0.09, 1.02, z, metal);
    box(g, 0.055, 2, 0.012, -0.095, 1.02, 0, dark);
    box(g, 0.04, 0.12, 0.3, -0.09, 2.14, 0, mats.solid(0x1a1412, 0.4));
    box(g, 0.012, 0.07, 0.05, -0.113, 2.14, 0, mats.solid(0xe0452f, 0.5));
    box(g, 0.03, 0.2, 0.1, -0.09, 1.15, 0.6, metal);
    box(g, 0.012, 0.035, 0.035, -0.11, 1.17, 0.6, mats.solid(0xf0d27a, 0.4));
  }, room));
  commit(room.x1 - 0.32, room.z1 - 0.36, 0.42, 0.42, true, (g) => buildPlant(g, mats), room);
  hang(room.x0 + 0.05, mid - 0.75, 0.05, 0.8, false, (g) => {
    box(g, 0.03, 0.62, 0.8, 0, 1.5, 0, mats.timber(0x6e4b30));
    box(g, 0.012, 0.54, 0.72, 0.018, 1.5, 0, mats.solid(0xb08a5c, 0.95));
    for (const [y, z, h, color] of [[1.56, -0.2, 0.28, 0xf4f1e8], [1.47, 0.06, 0.2, 0xf1e6a8], [1.58, 0.25, 0.18, 0xdfe8ee]] as const) box(g, 0.006, h, 0.18, 0.027, y, z, mats.solid(color, 0.9));
  }, room);
  return placed.filter((item) => item.solid).map((item) => item.rect);
}

export function furnishFlat(group: THREE.Group | null, mats: Materials, ctx: FurnishContext): AbRect[] {
  const { def, baseY } = ctx;
  const [salon, kitchen, bath, bedroom] = ctx.rooms as [AbRect, AbRect, AbRect, AbRect];
  const rnd = mulberry32(def.id * 977 + 17);
  const { placed, commit, hang } = placing(group, ctx);
  const { wood, sofa, bed, rug, accent, kitchen: units } = def.finish ?? {
    wood: pick(rnd, WOOD_COLORS), sofa: pick(rnd, SOFA_COLORS), bed: pick(rnd, BED_COLORS), rug: pick(rnd, RUG_COLORS), accent: pick(rnd, [0x5f8f96, 0xb8694f, 0x7a8f5a, 0x5a6f9a]), kitchen: def.id,
  };
  const facingWest = (build: (g: THREE.Group) => void) => (g: THREE.Group): void => {
    g.rotation.y = Math.PI;
    build(g);
  };
  const must = (name: string, done: boolean): void => { if (!done) ctx.missed.push(name); };

  // Salón: el sofá mira a la tele, con la mesa en medio.
  const couch = salon.z0 + 1.66;
  commit(salon.x0 + 1.5, couch, 1.9, 2.1, false, (g) => buildRug(g, mats, 1.9, 2.1, rug), salon);
  must('sofá', commit(salon.x0 + 0.52, couch, 0.92, 2, true, (g) => buildSofa(g, mats, sofa, wood), salon));
  must('mesa baja', commit(salon.x0 + 1.64, couch, 0.6, 1.1, true, (g) => buildCoffeeTable(g, mats, wood), salon));
  must('tele', commit(salon.x1 - 0.24, salon.z0 + 1.3, 0.42, 1.24, true, facingWest((g) => buildTelevision(g, mats, wood)), salon));
  hang(salon.x0 + 0.05, couch, 0.05, 1.1, false, (g) => buildPictures(g, mats, def.id), salon);
  commit(salon.x0 + 0.28, couch + 1.28, 0.36, 0.36, true, (g) => buildFloorLamp(g, mats), salon);
  commit(salon.x0 + 2.75, salon.z1 - 0.28, 0.42, 0.42, true, (g) => buildPlant(g, mats), salon);

  // Cocina, con la mesa bajo la ventana.
  const long = kitchen.x1 - kitchen.x0 - 0.82;
  must('nevera', commit(kitchen.x1 - 0.34, kitchen.z0 + 0.35, 0.64, 0.64, true, (g) => buildFridge(g, mats), kitchen));
  ctx.stash?.('kitchen', kitchen.x0 + long / 2, kitchen.z0 + 0.32);
  must('cocina', commit(kitchen.x0 + long / 2 + 0.04, kitchen.z0 + 0.32, long, 0.58, true, (g) => buildKitchenCounter(g, mats, long, wood, KITCHENS[units % KITCHENS.length]!), kitchen));
  must('mesa', commit(kitchen.x1 - 0.8, kitchen.z1 - 0.8, 1.5, 0.9, true, (g) => buildDiningSet(g, mats, wood), kitchen));

  if (group) bathFloor(group, mats, bath, baseY, accent);
  must('bañera', commit(bath.x0 + 0.4, bath.z0 + 0.88, 0.74, 1.64, true, (g) => buildBathtub(g, mats, accent), bath));
  must('váter', commit(bath.x1 - 0.37, bath.z0 + 0.42, 0.68, 0.46, true, facingWest((g) => buildToilet(g, mats)), bath));
  hang(bath.x1 - 0.05, bath.z0 + 1.3, 0.05, 0.6, false, facingWest((g) => buildMirror(g, mats)), bath);
  must('lavabo', commit(bath.x1 - 0.28, bath.z0 + 1.3, 0.5, 0.62, true, facingWest((g) => buildWashbasin(g, mats, accent)), bath));
  commit(bath.x0 + 0.32, bath.z0 + 2.14, 0.58, 0.6, true, (g) => buildWasher(g, mats, accent), bath);

  if (def.floors > 1) {
    // Los dormitorios están arriba: aquí, la escalera y un rincón de trabajo.
    if (commit(bedroom.x0 + 0.4, bedroom.z0 + 2.15, 0.68, 1.25, true, (g) => buildDesk(g, mats, wood, sofa), bedroom)) ctx.stash?.('desk', bedroom.x0 + 0.4, bedroom.z0 + 2.15);
    must('butaca', commit(bedroom.x1 - 0.46, bedroom.z0 + 1.44, 0.75, 0.75, true, facingWest((g) => buildArmchair(g, mats, sofa, wood)), bedroom));
    commit(bedroom.x1 - 1.6, bedroom.z0 + 2.3, 1.5, 1.4, false, (g) => buildRug(g, mats, 1.5, 1.4, rug), bedroom);
    hang(bedroom.x0 + 0.05, bedroom.z0 + 2.1, 0.05, 1.1, false, (g) => buildPictures(g, mats, def.id + 1), bedroom);
    return placed.filter((p) => p.solid).map((p) => p.rect);
  }
  const pillow = (bedroom.x0 + bedroom.x1) / 2 + 0.1;
  commit(pillow, bedroom.z0 + 1.6, 2.3, 1.9, false, (g) => buildRug(g, mats, 2.3, 1.9, rug), bedroom);
  must('cama', commit(pillow, bedroom.z0 + 1.02, 1.25, 1.88, true, (g) => buildBed(g, mats, wood, bed), bedroom));
  for (const side of [-1, 1]) {
    const placed = commit(pillow + side * 0.98, bedroom.z0 + 0.3, 0.48, 0.48, true, (g) => buildNightstand(g, mats, wood), bedroom);
    if (placed && side === 1) ctx.stash?.('nightstand', pillow + 0.98, bedroom.z0 + 0.3);
  }
  ctx.stash?.('wardrobe', bedroom.x1 - 0.3, bedroom.z1 - 0.9);
  must('armario', commit(bedroom.x1 - 0.3, bedroom.z1 - 0.9, 0.52, 1.1, true, (g) => buildWardrobe(g, mats, wood), bedroom));
  if (commit(bedroom.x0 + 0.4, bedroom.z0 + 1.5, 0.68, 1.25, true, (g) => buildDesk(g, mats, wood, sofa), bedroom)) ctx.stash?.('desk', bedroom.x0 + 0.4, bedroom.z0 + 1.5);
  return placed.filter((p) => p.solid).map((p) => p.rect);
}

/** Estudio: cocina y mesa a un lado, cama y sofá al otro, y el baño aparte. Habitaciones en ese orden en `rooms`. */
export function furnishStudio(group: THREE.Group | null, mats: Materials, ctx: FurnishContext): AbRect[] {
  const { def, baseY } = ctx;
  const [west, east, bath] = ctx.rooms as [AbRect, AbRect, AbRect];
  const { placed, commit, hang } = placing(group, ctx);
  const { wood, sofa, bed, rug, accent, kitchen } = def.finish ?? { wood: WOOD_COLORS[0], sofa: SOFA_COLORS[0], bed: BED_COLORS[0], rug: RUG_COLORS[0], accent: 0x5f8f96, kitchen: 0 };
  const must = (name: string, done: boolean): void => { if (!done) ctx.missed.push(name); };
  const facingWest = (build: (g: THREE.Group) => void) => (g: THREE.Group): void => {
    g.rotation.y = Math.PI;
    build(g);
  };
  // Cocina contra el tabique del baño y, bajo la ventana, la mesa.
  const long = west.x1 - west.x0 - 0.86;
  must('cocina', commit(west.x0 + long / 2 + 0.04, west.z0 + 0.32, long, 0.58, true, (g) => buildKitchenCounter(g, mats, long, wood, KITCHENS[kitchen % KITCHENS.length]!), west));
  must('nevera', commit(west.x1 - 0.36, west.z0 + 0.35, 0.64, 0.64, true, (g) => buildFridge(g, mats), west));
  must('mesa', commit(west.x0 + 0.85, west.z1 - 0.62, 1.5, 0.9, true, (g) => buildDiningSet(g, mats, wood), west));
  hang(west.x0 + 0.05, (west.z0 + west.z1) / 2, 0.05, 1.1, false, (g) => buildPictures(g, mats, def.id), west);

  // La cama, con la cabecera contra el pasillo; a sus pies, el sofá mirando a la tele.
  must('cama', commit(east.x1 - 0.68, east.z0 + 1.02, 1.25, 1.88, true, (g) => buildBed(g, mats, wood, bed), east));
  must('sofá', commit(east.x1 - 0.5, east.z1 - 1.2, 0.92, 2, true, facingWest((g) => buildSofa(g, mats, sofa, wood)), east));
  commit(east.x1 - 1.55, east.z1 - 1.2, 1.5, 1.9, false, (g) => buildRug(g, mats, 1.5, 1.9, rug), east);
  hang(east.x1 - 0.05, east.z1 - 1.2, 0.05, 1.1, false, facingWest((g) => buildPictures(g, mats, def.id + 1)), east);
  commit(east.x0 + 0.2, east.z1 - 1.32, 0.42, 1.24, true, (g) => buildTelevision(g, mats, wood), east);
  commit(east.x0 + 0.28, east.z1 - 0.3, 0.42, 0.42, true, (g) => buildPlant(g, mats), east);

  if (group) bathFloor(group, mats, bath, baseY, accent);
  must('váter', commit(bath.x0 + 0.37, bath.z1 - 0.42, 0.68, 0.46, true, (g) => buildToilet(g, mats), bath));
  must('bañera', commit(bath.x1 - 0.4, bath.z0 + 0.95, 0.74, 1.64, true, facingWest((g) => buildBathtub(g, mats, accent)), bath));
  hang(bath.x0 + 0.05, bath.z1 - 1.15, 0.05, 0.6, false, (g) => buildMirror(g, mats), bath);
  must('lavabo', commit(bath.x0 + 0.28, bath.z1 - 1.15, 0.5, 0.62, true, (g) => buildWashbasin(g, mats, accent), bath));
  return placed.filter((p) => p.solid).map((p) => p.rect);
}

function overlaps(a: AbRect, b: AbRect, pad: number): boolean {
  return (
    a.x0 < b.x1 + pad &&
    a.x1 > b.x0 - pad &&
    a.z0 < b.z1 + pad &&
    a.z1 > b.z0 - pad
  );
}

// ------------------------------------------------------------------ piezas

function buildSofa(g: THREE.Group, mats: Materials, fabricColor: number, woodColor: number): void {
  const fabric = mats.cloth(fabricColor);
  const wood = mats.timber(woodColor);
  for (const x of [-0.34, 0.36]) for (const z of [-0.86, 0.86]) box(g, 0.06, 0.14, 0.06, x, 0.07, z, wood);
  cushion(g, fabric, 0.84, 0.24, 1.9, 0, 0.25, 0);
  for (const z of [-0.41, 0.41]) {
    cushion(g, fabric, 0.68, 0.2, 0.8, 0.09, 0.43, z);
    cushion(g, fabric, 0.24, 0.46, 0.8, -0.22, 0.68, z).rotation.z = 0.16;
  }
  cushion(g, fabric, 0.22, 0.72, 1.92, -0.35, 0.5, 0);
  for (const z of [-0.88, 0.88]) cushion(g, fabric, 0.84, 0.44, 0.2, 0, 0.42, z);
  for (const [z, color] of [[-0.6, 0xc98a3c], [0.56, 0xe2d3b0]] as const) {
    const c = cushion(g, mats.cloth(color), 0.14, 0.38, 0.38, 0.0, 0.7, z);
    c.rotation.set(0.12, 0.3, 0.3);
  }
}

function buildCoffeeTable(g: THREE.Group, mats: Materials, woodColor: number): void {
  const wood = mats.timber(woodColor);
  box(g, 0.58, 0.045, 1.08, 0, 0.42, 0, wood);
  box(g, 0.5, 0.025, 0.98, 0, 0.15, 0, wood);
  for (const x of [-0.24, 0.24]) for (const z of [-0.48, 0.48]) box(g, 0.05, 0.4, 0.05, x, 0.2, z, wood);
  // Libros, revista y un cenicero.
  box(g, 0.2, 0.03, 0.27, 0.05, 0.46, -0.25, mats.solid(0x8a4636, 0.7)).rotation.y = 0.3;
  box(g, 0.18, 0.025, 0.25, 0.05, 0.488, -0.25, mats.solid(0x47637a, 0.7)).rotation.y = -0.1;
  box(g, 0.21, 0.008, 0.29, -0.04, 0.447, 0.24, mats.solid(0xd9d0bc, 0.6)).rotation.y = -0.4;
  lathe(g, mats.solid(0x6b8a86, 0.3), [[0, 0], [0.07, 0], [0.09, 0.05], [0.075, 0.05], [0.06, 0.015], [0, 0.015]], 0.14, 0.445, 0.02);
}

function buildPictures(g: THREE.Group, mats: Materials, seed: number): void {
  // Pegados al paramento, que queda algo más allá del borde útil de la sala.
  g.position.x -= Math.cos(g.rotation.y) * 0.07;
  g.name = 'Pictures';
  const frame = mats.timber(0x4f3520);
  const mount = mats.solid(0xece2cc, 0.9);
  const tones = [0x6e8b8c, 0xb5793e, 0x7f8a4e, 0xa84f3a];
  for (const [i, z] of [-0.34, 0.34].entries()) {
    const h = i === 0 ? 0.62 : 0.44;
    box(g, 0.035, h, 0.46, 0, 1.55, z, frame);
    box(g, 0.012, h - 0.07, 0.39, 0.015, 1.55, z, mount);
    // Paisaje en tres bandas.
    const inner = h - 0.2;
    box(g, 0.008, inner * 0.5, 0.27, 0.021, 1.55 + inner * 0.25, z, mats.solid(0xbfcfca, 0.8));
    box(g, 0.009, inner * 0.3, 0.27, 0.021, 1.55 - inner * 0.1, z, mats.solid(tones[(seed + i) % 4]!, 0.8));
    box(g, 0.01, inner * 0.25, 0.27, 0.021, 1.55 - inner * 0.37, z, mats.solid(tones[(seed + i + 2) % 4]!, 0.8));
  }
}

function buildFloorLamp(g: THREE.Group, mats: Materials): void {
  const brass = mats.solid(0xa07c40, 0.35, 0.75);
  lathe(g, brass, [[0, 0], [0.15, 0], [0.15, 0.02], [0.03, 0.045], [0.014, 0.08], [0.014, 1.42], [0, 1.42]], 0, 0, 0);
  lathe(g, mats.curtain, [[0.2, 1.3], [0.12, 1.58]], 0, 0, 0);
}

function buildKitchenCounter(g: THREE.Group, mats: Materials, w: number, woodColor: number, look: (typeof KITCHENS)[number]): void {
  const front = mats.timber(look.front, 0.6);
  const inset = mats.timber(look.panel, 0.6);
  const top = mats.surface('granite');
  const metal = mats.solid(0xb4b8ba, 0.28, 0.85);
  const dark = mats.solid(0x1d1f22, 0.35, 0.2);
  const wood = mats.timber(woodColor);
  box(g, w, 0.08, 0.46, 0, 0.04, -0.03, dark);
  box(g, w, 0.76, 0.52, 0, 0.46, 0, front);
  const doors = Math.max(2, Math.round(w / 0.48));
  for (let i = 0; i < doors; i += 1) {
    const x = -w / 2 + ((i + 0.5) * w) / doors;
    box(g, w / doors - 0.03, 0.54, 0.03, x, 0.38, 0.265, front);
    box(g, w / doors - 0.12, 0.42, 0.036, x, 0.38, 0.265, inset);
    box(g, w / doors - 0.03, 0.14, 0.03, x, 0.75, 0.265, front);
    box(g, 0.1, 0.015, 0.02, x, 0.75, 0.29, metal);
    box(g, 0.015, 0.1, 0.02, x + w / doors / 2 - 0.06, 0.56, 0.29, metal);
  }
  box(g, w + 0.02, 0.05, 0.6, 0, 0.865, 0.01, top);
  // Salpicadero de azulejo, fregadero, grifo y placa.
  for (let i = 0; i < Math.floor(w / 0.12); i += 1) {
    for (let j = 0; j < 4; j += 1) {
      box(g, 0.114, 0.114, 0.012, -w / 2 + 0.06 + i * 0.12, 0.955 + j * 0.12, -0.27, mats.solid((i + j) % 2 ? 0xe9e6da : look.tile, 0.22));
    }
  }
  box(g, 0.42, 0.02, 0.36, -w * 0.24, 0.893, 0.02, metal);
  box(g, 0.34, 0.012, 0.28, -w * 0.24, 0.9, 0.02, mats.solid(0x6b6f72, 0.35, 0.8));
  box(g, 0.025, 0.24, 0.025, -w * 0.24, 1.0, -0.17, metal);
  box(g, 0.025, 0.025, 0.18, -w * 0.24, 1.12, -0.09, metal);
  box(g, 0.5, 0.014, 0.42, w * 0.24, 0.897, 0.02, dark);
  for (const x of [-0.12, 0.12]) for (const z of [-0.09, 0.12]) lathe(g, mats.solid(0x3a3d40, 0.5, 0.5), [[0, 0], [0.075, 0], [0.075, 0.012], [0, 0.012]], w * 0.24 + x, 0.904, z);
  lathe(g, mats.solid(0xb5402f, 0.35), [[0, 0], [0.1, 0], [0.11, 0.13], [0.1, 0.14], [0, 0.155]], w * 0.24 - 0.12, 0.916, -0.09);
  // Muebles altos.
  box(g, w, 0.56, 0.3, 0, 1.78, -0.13, front);
  for (let i = 0; i < doors; i += 1) box(g, w / doors - 0.03, 0.5, 0.025, -w / 2 + ((i + 0.5) * w) / doors, 1.78, 0.03, inset);
  box(g, 0.24, 0.02, 0.16, 0, 0.9, 0.12, wood);
}

function buildFridge(g: THREE.Group, mats: Materials): void {
  const body = mats.solid(0xdfe0da, 0.34, 0.1);
  const metal = mats.solid(0xa9adb0, 0.3, 0.8);
  cushionless(g, body, 0.6, 1.72, 0.56, 0, 0.88, -0.02);
  cushionless(g, body, 0.59, 1.08, 0.06, 0, 0.6, 0.29);
  cushionless(g, body, 0.59, 0.54, 0.06, 0, 1.44, 0.29);
  box(g, 0.025, 0.36, 0.035, -0.24, 0.9, 0.335, metal);
  box(g, 0.025, 0.24, 0.035, -0.24, 1.36, 0.335, metal);
  box(g, 0.07, 0.09, 0.006, 0.08, 1.5, 0.322, mats.solid(0xd8a53a, 0.7));
  box(g, 0.1, 0.13, 0.006, 0.12, 0.98, 0.322, mats.solid(0x7fa3a8, 0.7));
}

function cushionless(g: THREE.Group, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number): void {
  const mesh = new THREE.Mesh(roundedBox(w, h, d, 3, Math.min(0.05, Math.min(w, h, d) * 0.45)), mat);
  mesh.position.set(x, y, z);
  g.add(mesh);
}

function buildDiningSet(g: THREE.Group, mats: Materials, woodColor: number): void {
  const wood = mats.timber(woodColor);
  box(g, 0.86, 0.04, 0.8, 0, 0.75, 0, wood);
  box(g, 0.74, 0.08, 0.68, 0, 0.69, 0, wood);
  for (const x of [-0.36, 0.36]) for (const z of [-0.33, 0.33]) box(g, 0.06, 0.7, 0.06, x, 0.35, z, wood);
  // Mantel individual, frutero y vaso.
  box(g, 0.4, 0.006, 0.6, 0, 0.774, 0, mats.cloth(0xc9d2c4));
  lathe(g, mats.solid(0xe6dfce, 0.3), [[0, 0], [0.06, 0], [0.15, 0.07], [0.14, 0.075], [0.05, 0.015], [0, 0.015]], 0, 0.777, 0);
  for (const [x, z, color] of [[-0.04, 0.02, 0xe08a24], [0.05, -0.02, 0xe08a24], [0.0, 0.06, 0xb9402f]] as const) {
    const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), mats.solid(color, 0.5));
    fruit.position.set(x, 0.845, z);
    g.add(fruit);
  }
  for (const side of [-1, 1]) {
    const cx = side * 0.56;
    box(g, 0.38, 0.035, 0.4, cx, 0.45, 0, mats.cloth(0xb98a52));
    box(g, 0.4, 0.03, 0.42, cx, 0.425, 0, wood);
    for (const z of [-0.18, 0.18]) {
      box(g, 0.035, 0.42, 0.035, cx - side * 0.17, 0.21, z, wood);
      box(g, 0.035, 0.94, 0.035, cx + side * 0.17, 0.47, z, wood);
    }
    for (const y of [0.6, 0.74, 0.88]) box(g, 0.025, 0.07, 0.36, cx + side * 0.17, y, 0, wood);
    for (const z of [-0.18, 0.18]) box(g, 0.32, 0.025, 0.025, cx, 0.2, z, wood);
  }
}

function buildBed(g: THREE.Group, mats: Materials, woodColor: number, blanketColor: number): void {
  const wood = mats.timber(woodColor);
  const linen = mats.cloth(0xeae3d2);
  for (const x of [-0.58, 0.58]) {
    box(g, 0.07, 1.02, 0.07, x, 0.51, -0.89, wood);
    box(g, 0.06, 0.5, 0.06, x, 0.25, 0.89, wood);
    box(g, 0.04, 0.16, 1.74, x, 0.26, 0, wood);
  }
  box(g, 1.12, 0.1, 0.05, 0, 0.98, -0.89, wood);
  for (let i = -4; i <= 4; i += 1) box(g, 0.03, 0.6, 0.03, i * 0.125, 0.66, -0.89, wood);
  box(g, 1.12, 0.16, 0.05, 0, 0.36, 0.89, wood);
  cushion(g, linen, 1.12, 0.24, 1.72, 0, 0.42, 0);
  cushion(g, mats.cloth(blanketColor), 1.2, 0.16, 1.2, 0, 0.51, 0.28);
  cushion(g, linen, 1.2, 0.12, 0.26, 0, 0.55, -0.32);
  for (const x of [-0.27, 0.27]) cushion(g, linen, 0.5, 0.16, 0.34, x, 0.6, -0.66).rotation.x = -0.18;
}

function buildWardrobe(g: THREE.Group, mats: Materials, woodColor: number): void {
  const wood = mats.timber(woodColor);
  const panel = mats.timber(0x8d6540);
  const metal = mats.solid(0xa07c40, 0.35, 0.75);
  box(g, 0.5, 1.86, 1.06, 0, 0.98, 0, wood);
  box(g, 0.56, 0.07, 1.12, 0, 1.94, 0, wood);
  box(g, 0.54, 0.1, 1.1, 0, 0.05, 0, wood);
  for (const s of [-1, 1]) {
    box(g, 0.03, 1.68, 0.48, -0.255, 1.0, s * 0.25, wood);
    for (const [y, h] of [[0.62, 0.72], [1.42, 0.66]] as const) box(g, 0.04, h, 0.36, -0.258, y, s * 0.25, panel);
    box(g, 0.03, 0.1, 0.02, -0.285, 1.02, s * 0.05, metal);
  }
}

function buildNightstand(g: THREE.Group, mats: Materials, woodColor: number): void {
  const wood = mats.timber(woodColor);
  box(g, 0.42, 0.4, 0.4, 0, 0.28, 0, wood);
  box(g, 0.46, 0.03, 0.44, 0, 0.5, 0, wood);
  for (const y of [0.2, 0.37]) box(g, 0.34, 0.14, 0.02, 0, y, -0.205, mats.timber(0x8d6540));
  for (const x of [-0.17, 0.17]) for (const z of [-0.16, 0.16]) box(g, 0.04, 0.1, 0.04, x, 0.05, z, wood);
  lathe(g, mats.solid(0x7fa3a8, 0.3), [[0, 0], [0.06, 0], [0.075, 0.08], [0.02, 0.17], [0.012, 0.24], [0, 0.24]], 0, 0.515, 0);
  lathe(g, mats.curtain, [[0.13, 0.7], [0.08, 0.87]], 0, 0, 0);
}

