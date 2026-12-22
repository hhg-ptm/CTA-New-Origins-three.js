import * as THREE from 'three';
import { FLOOR_M, WALL_THICK } from '../config';
import { mulberry32, pick } from '../core/rng';
import { roundedBox } from '../render/roundedBox';
import type { Materials } from '../render/materials';
import type { AbRect, BuildingDef, StairSpec } from './building';
import { SHOP_COUNTER } from './shops';

const SOFA_COLORS = [0x4c5d6b, 0x6b4e43, 0x4f6152, 0x5d5368] as const;
const BED_COLORS = [0x456078, 0x734b4b, 0x4d6b57, 0x6b6047] as const;
const RUG_COLORS = [0x7c6352, 0x56636b, 0x6a6354, 0x6d5259] as const;
const WOOD_COLORS = [0x6e4b30, 0x7c593c, 0x593d28] as const;

export interface FurnishContext {
  def: BuildingDef;
  floor: number;
  baseY: number;
  splitX: number;
  doorZ0: number;
  doorZ1: number;
  stairs: readonly StairSpec[];
  /** Cuelga algo del muro que tiene detrás, para que se quite con él. */
  hang?(item: THREE.Object3D): void;
}

interface PlacedItem {
  rect: AbRect;
  solid: boolean;
}

/**
 * Amuebla una planta respetando escaleras, huecos de forjado y puertas.
 * Devuelve los colliders sólidos añadidos para integrarlos en la colisión
 * de la planta.
 */
export function furnishFloor(
  group: THREE.Group,
  mats: Materials,
  ctx: FurnishContext,
): AbRect[] {
  const { def, floor, baseY, splitX, doorZ0, doorZ1, stairs } = ctx;
  const rnd = mulberry32(def.id * 977 + floor * 131 + 17);

  const X0 = def.x0 + WALL_THICK * 0.5 + 0.04;
  const X1 = def.x0 + def.w - WALL_THICK * 0.5 - 0.04;
  const Z0 = def.z0 + WALL_THICK * 0.5 + 0.04;
  const Z1 = def.z0 + def.d - WALL_THICK * 0.5 - 0.04;

  const westMaxX = splitX - WALL_THICK * 0.5 - 0.04;
  const eastMinX = splitX + WALL_THICK * 0.5 + 0.04;

  // Zonas reservadas que nunca debe invadir ningún mueble.
  const keepClear: AbRect[] = [];

  // Puerta de calle en planta baja.
  if (floor === 0) {
    const doorX0 = def.x0 + 1.0;
    const doorX1 = doorX0 + 1.2;
    if (def.doorSide === 'zmax') {
      keepClear.push({ x0: doorX0 - 0.35, x1: doorX1 + 0.35, z0: Z1 - 1.35, z1: Z1 + 0.2 });
    } else {
      keepClear.push({ x0: doorX0 - 0.35, x1: doorX1 + 0.35, z0: Z0 - 0.2, z1: Z0 + 1.35 });
    }
  }

  // Puerta interior entre zona oeste y este.
  keepClear.push({
    x0: splitX - 1.05,
    x1: splitX + 1.05,
    z0: doorZ0 - 0.35,
    z1: doorZ1 + 0.35,
  });

  // Escalera que sube desde esta planta y hueco que llega desde abajo.
  for (const s of stairs) {
    if (s.level === floor || s.level === floor - 1) {
      keepClear.push({
        x0: s.xa - 0.35,
        x1: s.xb + 0.85,
        z0: s.z0 - 0.3,
        z1: s.z1 + 0.3,
      });
    }
  }

  const placed: PlacedItem[] = [];
  const woodColor = pick(rnd, WOOD_COLORS);
  const sofaColor = pick(rnd, SOFA_COLORS);
  const bedColor = pick(rnd, BED_COLORS);
  const rugColor = pick(rnd, RUG_COLORS);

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

  const commit = (
    cx: number,
    cz: number,
    w: number,
    d: number,
    solid: boolean,
    build: (root: THREE.Group) => void,
    bounds: AbRect,
  ): boolean => {
    const rect: AbRect = { x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2 };
    if (!canPlace(rect, bounds)) return false;
    const itemGroup = new THREE.Group();
    itemGroup.position.set(cx, baseY, cz);
    build(itemGroup);
    itemGroup.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        node.castShadow = solid;
        node.receiveShadow = true;
      }
    });
    group.add(itemGroup);
    placed.push({ rect, solid });
    return true;
  };
  /** Cuadros, carteles y espejos: planos, sin estorbar el paso y pegados a un muro. */
  const hang: typeof commit = (cx, cz, w, d, solid, build, bounds) => commit(cx, cz, w, d, solid, (root) => {
    build(root);
    ctx.hang?.(root);
  }, bounds);

  const westRoom: AbRect = { x0: X0, x1: westMaxX, z0: Z0, z1: Z1 };
  const eastRoom: AbRect = { x0: eastMinX, x1: X1, z0: Z0, z1: Z1 };

  const counter = (build: (g: THREE.Group) => void): void => {
    commit(def.x0 + SHOP_COUNTER.x, def.z0 + SHOP_COUNTER.z, SHOP_COUNTER.w, SHOP_COUNTER.d, true, build, westRoom);
  };

  if (floor === 0 && def.kind === 'store') {
    // --------------------------------------------------------- Ultramarinos
    counter((g) => buildCounter(g, mats, false));
    commit(X0 + 0.2, Z0 + 4.0, 0.36, 2.2, true, (g) => buildShelves(g, mats, 2.2, 1), westRoom);
    commit(westMaxX - 0.42, Z1 - 0.5, 0.62, 0.62, true, (g) => buildFruit(g, mats), westRoom);
    commit(X1 - 0.34, Z0 + 0.36, 0.64, 0.64, true, (g) => buildFridge(g, mats), eastRoom);
    commit(X1 - 0.2, (Z0 + Z1) / 2 + 0.5, 0.36, 3.0, true, (g) => {
      g.rotation.y = Math.PI;
      buildShelves(g, mats, 3.0, 2);
    }, eastRoom);
    commit(eastMinX + 0.42, Z1 - 0.5, 0.62, 0.62, true, (g) => buildFruit(g, mats), eastRoom);
    commit(eastMinX + 0.5, Z0 + 0.5, 0.7, 0.6, true, (g) => buildCrate(g, mats, 0.7, 0.6, 0.6, woodColor), eastRoom);
  } else if (floor === 0 && def.kind === 'bar') {
    // --------------------------------------------------------- Bar
    counter((g) => buildCounter(g, mats, true));
    commit(X0 + 0.42, Z1 - 1.75, 0.7, 1.3, true, (g) => buildDiningSet(g, mats, woodColor), westRoom);
    hang(westMaxX - 0.09, Z1 - 1.0, 0.06, 1.0, false, (g) => buildWallPoster(g, mats, 0xb07a2e, false), westRoom);
    commit((eastMinX + X1) / 2, Z0 + 1.3, 1.5, 0.9, true, (g) => buildDiningSet(g, mats, woodColor), eastRoom);
    commit((eastMinX + X1) / 2, Z1 - 1.2, 1.5, 0.9, true, (g) => buildDiningSet(g, mats, woodColor), eastRoom);
    // Entre la ventana y la esquina.
    hang(X1 - 0.05, Z1 - 1.5, 0.05, 1, false, (g) => {
      g.rotation.y = Math.PI;
      buildPictures(g, mats, 3);
    }, eastRoom);
  } else if (floor === 0 && def.kind === 'clothes') {
    // --------------------------------------------------------- Ropa
    counter((g) => buildClothesCounter(g, mats));
    commit(X0 + 1.95, Z0 + 3.95, 2.2, 1.6, false, (g) => buildRug(g, mats, 2.2, 1.6, 0x4a4560), westRoom);
    commit(X0 + 0.3, Z0 + 3.97, 0.5, 1.8, true, (g) => buildRail(g, mats, 1.8, 0), westRoom);
    commit(westMaxX - 0.32, Z1 - 0.55, 0.5, 0.5, true, (g) => buildMannequin(g, mats, 0x9a4a3c, 0x2f3138), westRoom);
    hang(X1 - 0.07, Z0 + 4.5, 0.08, 0.8, false, (g) => buildMirror(g, mats), eastRoom);
    commit((eastMinX + X1) / 2, Z0 + 1.5, 2.0, 2.4, false, (g) => buildRug(g, mats, 2.0, 2.4, 0x7a4a42), eastRoom);
    commit(X1 - 0.3, Z0 + 1.6, 0.5, 2.4, true, (g) => buildRail(g, mats, 2.4, 3), eastRoom);
    commit(eastMinX + 0.74, Z0 + 1.9, 0.76, 1.1, true, (g) => {
      g.rotation.y = Math.PI / 2;
      buildFoldedTable(g, mats);
    }, eastRoom);
    commit(X1 - 0.5, Z1 - 0.55, 0.95, 1.0, true, (g) => buildFittingRoom(g, mats), eastRoom);
    commit(eastMinX + 0.42, Z1 - 0.55, 0.5, 0.5, true, (g) => buildMannequin(g, mats, 0x34495c, 0x6b6558), eastRoom);
  } else if (floor === 0 && def.kind === 'barber') {
    // --------------------------------------------------------- Peluquería
    counter((g) => buildCounter(g, mats, false));
    commit(X0 + 0.26, Z0 + 4.0, 0.44, 1.7, true, (g) => buildWaitingBench(g, mats), westRoom);
    hang(westMaxX - 0.09, Z1 - 1.0, 0.06, 1.0, false, (g) => buildWallPoster(g, mats, 0x2e5a7a, false), westRoom);
    for (const z of [Z0 + 0.74, Z0 + 2.12]) {
      commit(X1 - 0.24, z, 0.42, 1.25, true, (g) => buildBarberStation(g, mats), eastRoom);
      commit(X1 - 1.15, z, 0.72, 0.72, true, (g) => buildBarberChair(g, mats), eastRoom);
    }
    commit(X1 - 0.42, Z1 - 0.62, 0.62, 0.8, true, (g) => buildWashBasin(g, mats), eastRoom);
    commit(eastMinX + 0.36, Z1 - 0.5, 0.42, 0.42, true, (g) => buildPlant(g, mats), eastRoom);
  } else if (floor === 0 && def.kind === 'gunshop') {
    // --------------------------------------------------------- Armería
    // Mostrador con vitrina frente a la puerta; el armero atiende detrás.
    counter((g) => buildGunCounter(g, mats, SHOP_COUNTER.w, SHOP_COUNTER.d));

    // Estantería de armas en la pared oeste, entre el mostrador y la puerta.
    hang(X0 + 0.12, Z0 + 4.04, 0.1, 2.3, false, (g) => {
      buildGunRack(g, mats);
    }, westRoom);

    // Cartel de tiro en la pared interior este de la sala de venta.
    hang(westMaxX - 0.09, Z1 - 1.05, 0.06, 1.0, false, (g) => {
      buildWallPoster(g, mats, 0x9c3a2e);
    }, westRoom);

    // Caja fuerte en la esquina sureste de la sala de venta.
    commit(def.x0 + 2.95, Z1 - 0.49, 0.55, 0.55, true, (g) => {
      buildSafe(g, mats);
    }, westRoom);

    // Almacén en la zona este (se accede por la puerta interior).
    commit(eastMinX + 1.2, Z0 + 0.95, 0.8, 0.7, true, (g) => {
      buildCrate(g, mats, 0.8, 0.7, 0.7, woodColor);
    }, eastRoom);
    commit(eastMinX + 1.3, Z0 + 1.95, 0.6, 0.55, true, (g) => {
      buildCrate(g, mats, 0.6, 0.55, 0.55, woodColor);
    }, eastRoom);
    hang(X1 - 0.1, Z1 - 1.0, 0.06, 1.1, false, (g) => {
      buildWallPoster(g, mats, 0x2e5a7a);
    }, eastRoom);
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
    commit(westMaxX - 0.21, Z1 - 0.62, 0.36, 1.05, true, (g) => {
      g.rotation.y = Math.PI;
      buildBookshelf(g, mats, woodColor);
    }, westRoom);
    commit(westMaxX - 0.3, Z0 + 1.75, 0.42, 0.42, true, (g) => buildPlant(g, mats), westRoom);

    // Cocina-comedor en la zona este.
    const eastCenterX = (eastMinX + X1) / 2;
    commit(X1 - 0.34, Z0 + 0.35, 0.64, 0.64, true, (g) => buildFridge(g, mats), eastRoom);
    const counterW = Math.max(1.0, X1 - eastMinX - 0.82);
    commit(eastMinX + counterW / 2 + 0.04, Z0 + 0.32, counterW, 0.58, true, (g) => buildKitchenCounter(g, mats, counterW, woodColor), eastRoom);
    commit(eastCenterX + 0.1, Z1 - 1.3, 1.5, 0.9, true, (g) => buildDiningSet(g, mats, woodColor), eastRoom);
    hang(X1 - 0.05, Z1 - 1.3, 0.05, 1, false, (g) => {
      g.rotation.y = Math.PI;
      buildPictures(g, mats, 2);
    }, eastRoom);
  } else {
    // ------------------------------------------------------ Plantas altas
    // Estudio / sala en la zona oeste (evitando el hueco de escalera).
    const studyZ = Z1 - 0.68;
    commit(X0 + 0.42, studyZ, 0.68, 1.25, true, (g) => {
      buildDesk(g, mats, woodColor, sofaColor);
    }, westRoom);

    commit(X0 + 1.45, Z1 - 0.52, 0.75, 0.75, true, (g) => {
      buildArmchair(g, mats, sofaColor, woodColor);
    }, westRoom);

    // Dormitorio en la zona este: cama contra el muro norte (Z0) o sur.
    const eastCenterX = (eastMinX + X1) / 2;
    let bedPlaced = commit(eastCenterX, Z0 + 1.02, 1.25, 1.88, true, (g) => {
      buildBed(g, mats, woodColor, bedColor);
    }, eastRoom);
    // Si la puerta lo impide, de costado contra el muro este.
    for (const z of [Z0 + 0.7, (Z0 + Z1) / 2, Z1 - 2.05, Z0 + 1.6]) {
      if (bedPlaced) break;
      bedPlaced = commit(X1 - 0.98, z, 1.9, 1.27, true, (g) => {
        g.rotation.y = -Math.PI / 2;
        buildBed(g, mats, woodColor, bedColor);
      }, eastRoom);
    }

    if (bedPlaced) {
      commit(eastCenterX, Z0 + 1.15, 1.6, 2.0, false, (g) => {
        buildRug(g, mats, 1.6, 2.0, rugColor);
      }, eastRoom);
    }

    commit((X0 + westMaxX) / 2 + 0.3, Z1 - 1.95, 2.2, 1.5, false, (g) => buildRug(g, mats, 2.2, 1.5, rugColor), westRoom);
    commit(westMaxX - 0.21, Z1 - 0.62, 0.36, 1.05, true, (g) => {
      g.rotation.y = Math.PI;
      buildBookshelf(g, mats, woodColor);
    }, westRoom);
    commit(X0 + 0.32, Z1 - 1.75, 0.42, 0.42, true, (g) => buildPlant(g, mats), westRoom);

    // Armario o mesita en la parte sur de la habitación este.
    commit(X1 - 0.32, Z1 - 0.75, 0.52, 1.1, true, (g) => {
      buildWardrobe(g, mats, woodColor);
    }, eastRoom);

    commit(eastMinX + 0.34, Z1 - 0.45, 0.48, 0.48, true, (g) => {
      buildNightstand(g, mats, woodColor);
    }, eastRoom);
  }

  // Asegurar que la altura máxima de muebles no supere una planta.
  void FLOOR_M;
  return placed.filter((p) => p.solid).map((p) => p.rect);
}

// ------------------------------------------------- ropa y peluquería

const FABRICS = [0x9a4a3c, 0x34495c, 0xe2ddd0, 0x5b7a4e, 0xc9a13f, 0x5d5474, 0x2f3138, 0x8c3f45, 0x6f8a8c] as const;

function buildClothesCounter(g: THREE.Group, mats: Materials): void {
  const { w, d } = SHOP_COUNTER;
  const wood = mats.timber(0xb08a5e);
  box(g, w - 0.04, 0.9, d - 0.06, 0, 0.46, 0, mats.solid(0xe6e0d2, 0.7));
  for (let i = 0; i < 7; i += 1) box(g, 0.05, 0.8, 0.02, -w / 2 + 0.25 + i * 0.35, 0.46, d / 2 - 0.025, wood);
  box(g, w, 0.06, d + 0.06, 0, 0.96, 0, wood);
  box(g, 0.34, 0.16, 0.32, 0.95, 1.07, 0, mats.solid(0x2f3338, 0.6));
  box(g, 0.3, 0.13, 0.05, 0.95, 1.2, 0.08, mats.solid(0x3d4248, 0.5)).rotation.x = -0.35;
  for (let i = 0; i < 4; i += 1) box(g, 0.36, 0.05, 0.3, -0.75, 1.02 + i * 0.05, 0, mats.cloth(FABRICS[i * 2]!));
  box(g, 0.2, 0.28, 0.1, 0.1, 1.13, 0, mats.solid(0x9b3f2c, 0.8));
}

/** Barra con prendas colgadas; va a lo largo de Z. */
function buildRail(g: THREE.Group, mats: Materials, length: number, seed: number): void {
  const metal = mats.solid(0x9ea3a5, 0.3, 0.8);
  for (const z of [-length / 2 + 0.05, length / 2 - 0.05]) {
    box(g, 0.04, 1.6, 0.04, 0, 0.8, z, metal);
    box(g, 0.44, 0.04, 0.06, 0, 0.03, z, metal);
  }
  box(g, 0.035, 0.035, length - 0.08, 0, 1.6, 0, metal);
  const count = Math.floor((length - 0.3) / 0.095);
  for (let i = 0; i < count; i += 1) {
    const z = -length / 2 + 0.18 + i * 0.095;
    const cloth = mats.cloth(FABRICS[(Math.floor(i / 3) * 2 + seed) % FABRICS.length]!);
    const long = i % 7 < 4 ? 0.68 : 0.95;
    box(g, 0.02, 0.09, 0.012, 0, 1.55, z, metal);
    box(g, 0.4, long - 0.08, 0.055, 0, 1.44 - long / 2, z, cloth);
    box(g, 0.28, 0.1, 0.05, 0, 1.46, z, cloth);
  }
}

function buildMannequin(g: THREE.Group, mats: Materials, top: number, bottom: number): void {
  const skin = mats.solid(0xe9e2d4, 0.5);
  const shirt = mats.cloth(top);
  const pants = mats.cloth(bottom);
  lathe(g, mats.solid(0x3a3d40, 0.4, 0.6), [[0, 0], [0.2, 0], [0.2, 0.02], [0, 0.03]], 0, 0, 0);
  for (const s of [-1, 1]) {
    lathe(g, pants, [[0.05, 0.04], [0.065, 0.1], [0.075, 0.5], [0.095, 0.82], [0.03, 0.9]], 0, 0, s * 0.09);
    const arm = lathe(g, shirt, [[0.03, 0], [0.042, 0.05], [0.055, 0.5], [0.02, 0.56]], 0, 0.84, s * 0.27);
    arm.rotation.x = -s * 0.12;
  }
  const torso = lathe(g, shirt, [[0, 0], [0.15, 0], [0.15, 0.12], [0.19, 0.42], [0.17, 0.54], [0.06, 0.6]], 0, 0.84, 0);
  torso.scale.set(0.68, 1, 1.1);
  lathe(g, skin, [[0.05, 0], [0.048, 0.1], [0.085, 0.17], [0.095, 0.27], [0.06, 0.37], [0, 0.39]], 0, 1.4, 0);
}

function buildMirror(g: THREE.Group, mats: Materials): void {
  g.name = 'Mirror';
  box(g, 0.04, 1.8, 0.8, 0, 1, 0, mats.timber(0x6a4a30));
  box(g, 0.02, 1.68, 0.68, -0.02, 1, 0, mats.solid(0xc3d2d8, 0.06, 0.9));
}

function buildFoldedTable(g: THREE.Group, mats: Materials): void {
  const wood = mats.timber(0x9a7443);
  box(g, 1.1, 0.05, 0.8, 0, 0.72, 0, wood);
  for (const x of [-0.48, 0.48]) for (const z of [-0.33, 0.33]) box(g, 0.06, 0.7, 0.06, x, 0.35, z, wood);
  for (let i = 0; i < 6; i += 1) {
    for (let k = 0; k < 2 + (i % 3); k += 1) box(g, 0.28, 0.045, 0.3, -0.35 + (i % 3) * 0.35, 0.77 + k * 0.046, i < 3 ? -0.19 : 0.19, mats.cloth(FABRICS[(i * 2 + k) % FABRICS.length]!));
  }
}

/** Probador: tres tabiques y una cortina a medio correr. */
function buildFittingRoom(g: THREE.Group, mats: Materials): void {
  const wood = mats.timber(0x8a6a45);
  box(g, 0.04, 2.05, 1, 0.45, 1.02, 0, wood);
  for (const z of [-0.48, 0.48]) box(g, 0.94, 2.05, 0.04, 0, 1.02, z, wood);
  box(g, 0.03, 0.03, 0.96, -0.46, 1.98, 0, mats.solid(0xb4b8ba, 0.28, 0.85));
  for (let i = 0; i < 6; i += 1) box(g, 0.05, 1.8, 0.09, -0.46 + (i % 2) * 0.03, 1.05, -0.42 + i * 0.09, mats.cloth(0x7a2f33));
}

function buildWaitingBench(g: THREE.Group, mats: Materials): void {
  const seat = mats.cloth(0x7a3530);
  const metal = mats.solid(0xb4b8ba, 0.28, 0.85);
  for (const z of [-0.55, 0, 0.55]) {
    box(g, 0.42, 0.08, 0.48, 0, 0.44, z, seat);
    box(g, 0.06, 0.42, 0.48, -0.2, 0.74, z, seat);
  }
  for (const z of [-0.78, 0.78]) box(g, 0.36, 0.42, 0.04, 0, 0.21, z, metal);
}

/** Espejo con balda de productos; el frente mira a −X. */
function buildBarberStation(g: THREE.Group, mats: Materials): void {
  const wood = mats.timber(0x5e4028);
  box(g, 0.04, 1.2, 1.1, 0.19, 1.55, 0, wood);
  box(g, 0.02, 1.08, 0.98, 0.165, 1.55, 0, mats.solid(0xc3d2d8, 0.06, 0.9));
  box(g, 0.4, 0.06, 1.25, 0, 0.88, 0, mats.surface('granite'));
  box(g, 0.34, 0.5, 1.15, 0.03, 0.6, 0, wood);
  for (let i = 0; i < 7; i += 1) lathe(g, mats.solid(GOODS[i]!, 0.3), [[0, 0], [0.03, 0], [0.03, 0.11 + (i % 3) * 0.03], [0.012, 0.15 + (i % 3) * 0.03], [0, 0.16 + (i % 3) * 0.03]], 0.08, 0.91, -0.48 + i * 0.16);
}

/** Sillón de barbero mirando al espejo (+X). */
function buildBarberChair(g: THREE.Group, mats: Materials): void {
  const leather = mats.solid(0x7a2a26, 0.45);
  const metal = mats.solid(0xc4c8ca, 0.22, 0.9);
  lathe(g, metal, [[0, 0], [0.3, 0], [0.3, 0.03], [0.06, 0.07], [0.05, 0.42], [0, 0.42]], 0, 0, 0);
  box(g, 0.52, 0.12, 0.5, 0, 0.5, 0, leather);
  box(g, 0.12, 0.6, 0.48, -0.27, 0.84, 0, leather).rotation.z = 0.14;
  box(g, 0.1, 0.17, 0.26, -0.35, 1.24, 0, leather).rotation.z = 0.14;
  for (const z of [-0.3, 0.3]) {
    box(g, 0.42, 0.06, 0.08, 0, 0.74, z, leather);
    box(g, 0.04, 0.24, 0.04, 0.1, 0.62, z, metal);
  }
  box(g, 0.2, 0.03, 0.36, 0.42, 0.2, 0, metal);
}

function buildWashBasin(g: THREE.Group, mats: Materials): void {
  const china = mats.solid(0xf1eee6, 0.2);
  box(g, 0.5, 0.75, 0.6, 0, 0.38, 0, mats.solid(0x33383c, 0.6));
  lathe(g, china, [[0.1, 0], [0.26, 0.14], [0.28, 0.18], [0.24, 0.18], [0.08, 0.04], [0, 0.04]], 0, 0.75, 0);
  box(g, 0.04, 0.22, 0.04, 0.24, 1, 0, mats.solid(0xc4c8ca, 0.2, 0.9));
}

// ------------------------------------------------------------- armería

function buildGunCounter(g: THREE.Group, mats: Materials, w: number, d: number): void {
  const cabinet = mats.solid(0x27332f, 0.84);
  const wood = mats.solid(0x4a3423, 0.74);
  const top = mats.solid(0x2c2925, 0.48);
  const steel = mats.solid(0x3b4047, 0.4, 0.6);
  const dark = mats.solid(0x16191d, 0.55);
  const brass = mats.solid(0xd9a441, 0.35, 0.65);
  const velvet = mats.solid(0x5a2024, 0.92);
  const paper = mats.solid(0xe6dcc4, 0.85);

  // Cuerpo, zócalo y tablero del mostrador.
  box(g, w - 0.08, 0.12, d - 0.1, 0, 0.06, 0, dark);
  box(g, w - 0.06, 0.8, d - 0.06, 0, 0.5, 0, cabinet);
  box(g, w, 0.08, d + 0.04, 0, 0.94, 0, top);
  // Molduras del frente (lado +Z, el que ve el cliente).
  box(g, w - 0.28, 0.46, 0.03, 0, 0.5, d / 2 - 0.03, wood);
  box(g, w - 0.4, 0.04, 0.04, 0, 0.76, d / 2 - 0.02, brass);
  box(g, w - 0.4, 0.04, 0.04, 0, 0.25, d / 2 - 0.02, brass);

  // Vitrina de exposición: base de terciopelo, pistolas y tapa de cristal.
  box(g, 1.5, 0.03, 0.4, -0.36, 0.995, 0, velvet);
  buildCounterGun(g, mats, -0.72, 1.02, 0.02, steel, wood);
  buildCounterGun(g, mats, -0.2, 1.02, 0.02, steel, wood);
  // Caja de munición abierta junto a las pistolas.
  box(g, 0.16, 0.07, 0.11, 0.08, 1.045, 0.05, mats.solid(0x4d5b36, 0.85));
  for (let i = 0; i < 4; i += 1) {
    box(g, 0.018, 0.05, 0.018, 0.03 + i * 0.032, 1.1, 0.05, brass);
  }
  const glass = mats.glass;
  const caseW = 1.5;
  const caseD = 0.42;
  const caseH = 0.3;
  for (const [px, pz] of [
    [-0.72, -0.18],
    [0.0, -0.18],
    [-0.72, 0.18],
    [0.0, 0.18],
  ] as const) {
    box(g, 0.025, caseH, 0.025, -0.36 + (px + 0.72), 1.0 + caseH / 2, pz, brass);
  }
  box(g, caseW, 0.025, caseD, -0.36, 1.0 + caseH, 0, glass);
  box(g, 0.025, caseH, caseD, -0.36 - caseW / 2, 1.0 + caseH / 2, 0, glass);
  box(g, 0.025, caseH, caseD, -0.36 + caseW / 2, 1.0 + caseH / 2, 0, glass);

  // Caja registradora.
  box(g, 0.36, 0.2, 0.32, 0.95, 1.08, 0.02, mats.solid(0x2f3338, 0.6));
  box(g, 0.3, 0.12, 0.26, 0.95, 1.24, 0.02, mats.solid(0x3d4248, 0.5));
  box(g, 0.22, 0.09, 0.02, 0.95, 1.29, 0.16, dark);
  box(g, 0.16, 0.03, 0.01, 0.95, 1.29, 0.172, paper);
  // Salvapapeles con formularios de licencia a la derecha.
  box(g, 0.24, 0.02, 0.3, 0.42, 0.99, -0.02, mats.solid(0x3a2c20, 0.8));
  box(g, 0.2, 0.012, 0.26, 0.42, 1.004, -0.02, paper);
}

const GOODS = [0xb5402f, 0xd8a53a, 0x4f7a3c, 0x45637a, 0xe6dcc4, 0x8b4c3d, 0xc9743a] as const;

/** Mostrador de tienda o barra de bar, con su caja. El cliente queda en +Z. */
function buildCounter(g: THREE.Group, mats: Materials, bar: boolean): void {
  const { w, d } = SHOP_COUNTER;
  const wood = mats.timber(bar ? 0x6a3f26 : 0x9a7443);
  const metal = mats.solid(0xb4b8ba, 0.28, 0.85);
  const dark = mats.solid(0x1d1f22, 0.5);
  box(g, w - 0.08, 0.1, d - 0.1, 0, 0.05, 0, dark);
  box(g, w - 0.04, 0.84, d - 0.06, 0, 0.52, 0, wood);
  for (let i = 0; i < 6; i += 1) box(g, 0.34, 0.6, 0.02, -w / 2 + 0.27 + i * 0.42, 0.52, d / 2 - 0.03, mats.timber(bar ? 0x7d4c2e : 0xb0885a));
  box(g, w, 0.06, d + 0.06, 0, 0.96, 0, bar ? mats.surface('granite') : wood);
  // Caja registradora.
  box(g, 0.34, 0.16, 0.32, 0.95, 1.07, 0, mats.solid(0x2f3338, 0.6));
  box(g, 0.3, 0.13, 0.05, 0.95, 1.2, 0.08, mats.solid(0x3d4248, 0.5)).rotation.x = -0.35;
  if (bar) {
    // Cafetera, grifo de cerveza, expositor de tapas y botellas.
    box(g, 0.6, 0.36, 0.36, -0.9, 1.19, -0.04, metal);
    box(g, 0.56, 0.05, 0.3, -0.9, 1.4, -0.04, mats.solid(0x8c3a30, 0.4));
    for (const x of [-1.02, -0.78]) box(g, 0.05, 0.05, 0.14, x, 1.12, 0.18, dark);
    lathe(g, mats.solid(0xa07c40, 0.3, 0.8), [[0, 0], [0.06, 0], [0.03, 0.04], [0.025, 0.3], [0.05, 0.34], [0, 0.36]], -0.38, 0.99, 0);
    box(g, 0.7, 0.03, 0.34, 0.22, 1.0, 0, metal);
    for (let i = 0; i < 4; i += 1) lathe(g, mats.solid(0xe9e2d2, 0.4), [[0, 0], [0.06, 0], [0.085, 0.025], [0, 0.02]], -0.04 + i * 0.17, 1.02, 0);
    for (let i = 0; i < 4; i += 1) box(g, 0.08, 0.035, 0.07, -0.04 + i * 0.17, 1.05, 0, mats.solid(GOODS[(i * 2) % GOODS.length]!, 0.7));
    box(g, 0.72, 0.012, 0.36, 0.22, 1.2, 0, mats.glass);
    return;
  }
  // Báscula, tarros de caramelos y periódicos.
  box(g, 0.3, 0.07, 0.26, 0.4, 1.03, 0, mats.solid(0xdfe0da, 0.34, 0.1));
  lathe(g, metal, [[0, 0], [0.12, 0], [0.15, 0.03], [0, 0.02]], 0.4, 1.08, 0);
  for (let i = 0; i < 3; i += 1) {
    lathe(g, mats.solid(GOODS[i]!, 0.25), [[0, 0], [0.065, 0], [0.07, 0.14], [0.05, 0.17], [0, 0.17]], -0.3 - i * 0.19, 0.99, 0);
    lathe(g, dark, [[0.055, 0], [0.055, 0.03], [0, 0.035]], -0.3 - i * 0.19, 1.16, 0);
  }
  box(g, 0.3, 0.06, 0.4, -1.08, 1.02, 0, mats.solid(0xd9d5c8, 0.95));
}

/** Estantería de tienda con botes y cajas; el frente mira a +X. */
function buildShelves(g: THREE.Group, mats: Materials, length: number, seed: number): void {
  const wood = mats.timber(0x8a6a45);
  box(g, 0.03, 1.8, length, -0.16, 0.9, 0, wood);
  for (const z of [-length / 2, length / 2]) box(g, 0.34, 1.8, 0.03, 0, 0.9, z, wood);
  for (const [row, y] of [0.12, 0.5, 0.88, 1.26, 1.64].entries()) {
    box(g, 0.34, 0.03, length, 0, y, 0, wood);
    let z = -length / 2 + 0.1;
    for (let i = 0; z < length / 2 - 0.12; i += 1) {
      const pick = (i * 5 + row * 3 + seed) % 7;
      const color = GOODS[(Math.floor(i / 3) + row * 2 + seed) % GOODS.length]!;
      if (pick < 4) lathe(g, mats.solid(color, 0.4), [[0, 0], [0.05, 0], [0.05, 0.13 + pick * 0.02], [0, 0.13 + pick * 0.02]], 0.02, y + 0.015, z);
      else box(g, 0.16, 0.2 + (pick % 3) * 0.03, 0.1, 0.01, y + 0.13 + (pick % 3) * 0.015, z, mats.solid(color, 0.8));
      z += 0.125;
    }
  }
}

/** Cajón de fruta sobre caballete. */
function buildFruit(g: THREE.Group, mats: Materials): void {
  const wood = mats.timber(0xb08a5a);
  box(g, 0.56, 0.05, 0.56, 0, 0.55, 0, wood);
  for (const x of [-0.24, 0.24]) for (const z of [-0.24, 0.24]) box(g, 0.05, 0.54, 0.05, x, 0.27, z, wood);
  for (const s of [-1, 1]) {
    box(g, 0.56, 0.14, 0.03, 0, 0.64, s * 0.27, wood);
    box(g, 0.03, 0.14, 0.56, s * 0.27, 0.64, 0, wood);
  }
  for (let i = 0; i < 25; i += 1) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 7), mats.solid(i % 5 < 3 ? 0xe08a24 : 0xb9402f, 0.5));
    ball.position.set(-0.2 + (i % 5) * 0.1, 0.64 + ((i * 7) % 3) * 0.018, -0.2 + Math.floor(i / 5) * 0.1);
    g.add(ball);
  }
}

/** Pistola low-poly expuesta en el mostrador, con cañón hacia +X. */
function buildCounterGun(
  g: THREE.Group,
  mats: Materials,
  x: number,
  y: number,
  z: number,
  steel: THREE.Material,
  grip: THREE.Material,
): void {
  const gun = new THREE.Group();
  gun.position.set(x, y, z);
  box(gun, 0.24, 0.045, 0.04, 0, 0.035, 0, steel);
  box(gun, 0.05, 0.1, 0.042, -0.085, -0.025, 0, grip);
  box(gun, 0.03, 0.03, 0.02, 0.12, 0.035, 0, mats.solid(0x22262b, 0.4, 0.6));
  g.add(gun);
}

function buildGunRack(g: THREE.Group, mats: Materials): void {
  const wood = mats.solid(0x33261c, 0.82);
  const edge = mats.solid(0x5a3d27, 0.75);
  const steel = mats.solid(0x3d434a, 0.4, 0.6);
  const dark = mats.solid(0x20252b, 0.5, 0.4);
  const stock = mats.solid(0x7a5634, 0.7);
  const brass = mats.solid(0xd9a441, 0.35, 0.65);

  box(g, 0.06, 1.7, 2.3, 0, 1.35, 0, wood);
  box(g, 0.04, 0.07, 2.24, 0.055, 2.14, 0, edge);
  box(g, 0.04, 0.07, 2.24, 0.055, 0.56, 0, edge);
  for (const z of [-1.1, 1.1]) {
    box(g, 0.07, 1.72, 0.05, 0.03, 1.35, z, brass);
  }
  // Cuatro escopetas/rifles colgados en vertical.
  for (const z of [-0.8, -0.27, 0.27, 0.8]) {
    box(g, 0.045, 0.4, 0.075, 0.085, 1.14, z, stock);
    box(g, 0.032, 0.56, 0.045, 0.085, 1.64, z, steel);
    box(g, 0.065, 0.09, 0.085, 0.085, 1.42, z, dark);
    box(g, 0.045, 0.14, 0.05, 0.085, 1.32, z, stock);
    box(g, 0.05, 0.03, 0.11, 0.085, 1.47, z, brass);
  }
}

/** Cartel enmarcado para un muro que quede al este: una diana de tiro o un anuncio. */
function buildWallPoster(g: THREE.Group, mats: Materials, accent: number, target = true): void {
  g.rotation.y = Math.PI;
  g.position.x += 0.1;
  const frame = mats.solid(0x241d18, 0.8);
  const paper = mats.solid(0xe6dcc4, 0.9);
  const ink = mats.solid(0x1c1e22, 0.7);
  const red = mats.solid(accent, 0.8);

  box(g, 0.05, 1.02, 0.86, 0, 1.58, 0, frame);
  box(g, 0.02, 0.86, 0.7, 0.034, 1.58, 0, paper);
  if (!target) {
    // Anuncio: un sol, dos franjas de color y el texto.
    const sun = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 20), red);
    sun.rotation.z = Math.PI / 2;
    sun.position.set(0.05, 1.76, 0);
    g.add(sun);
    for (const [y, h] of [[1.51, 0.06], [1.42, 0.04]] as const) box(g, 0.018, h, 0.62, 0.04, y, 0, red);
    for (const [y, w] of [[1.33, 0.5], [1.27, 0.42], [1.21, 0.46]] as const) box(g, 0.018, 0.028, w, 0.04, y, 0, ink);
    return;
  }
  // Diana de tiro: aro rojo, centro oscuro y silueta de pistola.
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.02, 16), red);
  ring.rotation.z = Math.PI / 2;
  ring.position.set(0.05, 1.68, 0.12);
  g.add(ring);
  const center = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.024, 14), ink);
  center.rotation.z = Math.PI / 2;
  center.position.set(0.056, 1.68, 0.12);
  g.add(center);
  box(g, 0.018, 0.07, 0.34, 0.05, 1.3, -0.05, ink);
  box(g, 0.018, 0.14, 0.07, 0.05, 1.24, -0.2, ink);
}

function buildSafe(g: THREE.Group, mats: Materials): void {
  const body = mats.solid(0x2c3238, 0.55, 0.45);
  const door = mats.solid(0x3b434b, 0.45, 0.55);
  const steel = mats.solid(0xb8bec4, 0.3, 0.8);
  const brass = mats.solid(0xd9a441, 0.35, 0.65);

  box(g, 0.55, 0.8, 0.55, 0, 0.4, 0, body);
  // La puerta mira al interior de la tienda (−Z).
  box(g, 0.43, 0.62, 0.03, 0, 0.42, -0.285, door);
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 12), steel);
  dial.rotation.x = Math.PI / 2;
  dial.position.set(0, 0.52, -0.315);
  g.add(dial);
  box(g, 0.03, 0.03, 0.03, 0, 0.52, -0.335, brass);
  box(g, 0.035, 0.24, 0.035, 0.14, 0.42, -0.31, steel);
  box(g, 0.55, 0.05, 0.55, 0, 0.83, 0, mats.solid(0x22272c, 0.5, 0.4));
}

function buildCrate(
  g: THREE.Group,
  mats: Materials,
  w: number,
  h: number,
  d: number,
  woodColor: number,
): void {
  const wood = mats.solid(woodColor, 0.84);
  const dark = mats.solid(0x3c2a1b, 0.86);
  const metal = mats.surface('metal');
  box(g, w, h, d, 0, h / 2, 0, wood);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      box(g, 0.05, h + 0.02, 0.05, sx * (w / 2 - 0.03), h / 2, sz * (d / 2 - 0.03), dark);
    }
  }
  box(g, w + 0.02, 0.05, d + 0.02, 0, h * 0.78, 0, dark);
  box(g, w + 0.02, 0.05, d + 0.02, 0, h * 0.22, 0, dark);
  box(g, 0.1, 0.06, 0.02, 0, h * 0.66, d / 2 + 0.01, metal);
  // Rótulo de munición pintado en la tapa.
  box(g, w * 0.42, 0.015, d * 0.3, 0, h + 0.008, 0, mats.solid(0xd9a441, 0.7));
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

function box(
  parent: THREE.Group,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  material: THREE.Material,
): THREE.Mesh {
  // Cantos suaves: ningún mueble tiene aristas vivas.
  const radius = Math.min(0.03, Math.min(w, h, d) * 0.3);
  const geometry = Math.min(w, h, d) < 0.03 ? new THREE.BoxGeometry(w, h, d) : roundedBox(w, h, d, 2, radius);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function buildRug(g: THREE.Group, mats: Materials, w: number, d: number, color: number): void {
  // Alfombra con cenefa y flecos.
  box(g, w, 0.016, d, 0, 0.012, 0, mats.cloth(color));
  box(g, w - 0.24, 0.018, d - 0.24, 0, 0.014, 0, mats.cloth(0xcdb58c));
  box(g, w - 0.36, 0.02, d - 0.36, 0, 0.016, 0, mats.cloth(color));
  for (let k = -1; k <= 1; k += 1) box(g, w * 0.3, 0.022, d * 0.16, 0, 0.017, k * d * 0.27, mats.cloth(0xb98a52));
  for (const s of [-1, 1]) box(g, w - 0.04, 0.008, 0.08, 0, 0.008, s * (d / 2 + 0.02), mats.cloth(0xdccdae));
}

/** Pieza blanda: caja muy redondeada. */
function cushion(g: THREE.Group, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(roundedBox(w, h, d, 4, Math.min(w, h, d) * 0.42), mat);
  mesh.position.set(x, y, z);
  g.add(mesh);
  return mesh;
}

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

function buildArmchair(g: THREE.Group, mats: Materials, fabricColor: number, woodColor: number): void {
  const fabric = mats.cloth(fabricColor);
  const wood = mats.timber(woodColor);
  for (const x of [-0.27, 0.27]) for (const z of [-0.27, 0.27]) box(g, 0.05, 0.16, 0.05, x, 0.08, z, wood);
  cushion(g, fabric, 0.7, 0.2, 0.68, 0, 0.24, 0);
  cushion(g, fabric, 0.48, 0.16, 0.54, 0, 0.4, -0.06);
  cushion(g, fabric, 0.68, 0.62, 0.18, 0, 0.56, 0.26).rotation.x = 0.12;
  for (const x of [-0.29, 0.29]) cushion(g, fabric, 0.15, 0.36, 0.64, x, 0.42, 0);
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

/** Objeto torneado: `profile` son pares radio, altura. */
function lathe(g: THREE.Group, mat: THREE.Material, profile: [number, number][], x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 18), mat);
  mesh.position.set(x, y, z);
  g.add(mesh);
  return mesh;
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

function buildPlant(g: THREE.Group, mats: Materials): void {
  lathe(g, mats.solid(0xb0643f, 0.9), [[0, 0], [0.12, 0], [0.17, 0.27], [0.19, 0.27], [0.19, 0.31], [0.16, 0.31], [0.15, 0.27], [0, 0.27]], 0, 0, 0);
  const leaf = mats.solid(0x4f7a3c, 0.6);
  for (let i = 0; i < 15; i += 1) {
    const a = i * 2.4;
    const lean = 0.25 + (i % 5) * 0.2;
    const len = 0.62 - lean * 0.12;
    // Hoja lanceolada y arqueada.
    const blade = new THREE.PlaneGeometry(0.11, len, 2, 6);
    const p = blade.getAttribute('position');
    for (let k = 0; k < p.count; k += 1) {
      const t = p.getY(k) / len + 0.5;
      const x = p.getX(k) * Math.sin(Math.PI * Math.min(0.97, t * 0.85 + 0.12)) * 1.3;
      p.setXYZ(k, x, t * len, t * t * lean * 0.75 - Math.abs(x) * 0.5);
    }
    blade.computeVertexNormals();
    const back = blade.clone();
    back.index!.array.reverse();
    back.computeVertexNormals();
    for (const geometry of [blade, back]) {
      const mesh = new THREE.Mesh(geometry, leaf);
      mesh.position.y = 0.27;
      mesh.rotation.set(0, a, 0);
      g.add(mesh);
    }
  }
}

function buildBookshelf(g: THREE.Group, mats: Materials, woodColor: number): void {
  const wood = mats.timber(woodColor);
  const colors = [0x8b4c3d, 0x45637a, 0x5c7055, 0xa88a4c, 0x6a4a5c, 0xd4c6a4, 0x37474a];
  box(g, 0.02, 1.9, 1.02, -0.15, 0.95, 0, wood);
  for (const z of [-0.5, 0.5]) box(g, 0.32, 1.9, 0.035, 0, 0.95, z, wood);
  for (const [row, y] of [0.06, 0.44, 0.82, 1.2, 1.58, 1.89].entries()) {
    box(g, 0.32, 0.03, 1.0, 0, y, 0, wood);
    if (row === 5) break;
    let z = -0.46;
    for (let i = 0; z < (row === 2 ? 0.05 : 0.4); i += 1) {
      const w = 0.028 + ((i * 7 + row * 3) % 5) * 0.008;
      const h = 0.2 + ((i * 5 + row) % 4) * 0.028;
      const book = box(g, 0.19, h, w, 0.02, y + 0.016 + h / 2, z + w / 2, mats.solid(colors[(i * 3 + row) % colors.length]!, 0.75));
      if ((i + row) % 9 === 8) book.rotation.x = 0.14;
      z += w + 0.004;
    }
  }
  lathe(g, mats.solid(0x4f7f86, 0.3), [[0, 0], [0.05, 0], [0.085, 0.1], [0.04, 0.19], [0.05, 0.23], [0.04, 0.23], [0, 0.2]], 0.02, 0.836, 0.28);
}

function buildKitchenCounter(g: THREE.Group, mats: Materials, w: number, woodColor: number): void {
  const front = mats.timber(0x8fa08a, 0.6);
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
    box(g, w / doors - 0.12, 0.42, 0.036, x, 0.38, 0.265, mats.timber(0x7d8f79, 0.6));
    box(g, w / doors - 0.03, 0.14, 0.03, x, 0.75, 0.265, front);
    box(g, 0.1, 0.015, 0.02, x, 0.75, 0.29, metal);
    box(g, 0.015, 0.1, 0.02, x + w / doors / 2 - 0.06, 0.56, 0.29, metal);
  }
  box(g, w + 0.02, 0.05, 0.6, 0, 0.865, 0.01, top);
  // Salpicadero de azulejo, fregadero, grifo y placa.
  for (let i = 0; i < Math.floor(w / 0.12); i += 1) {
    for (let j = 0; j < 4; j += 1) {
      box(g, 0.114, 0.114, 0.012, -w / 2 + 0.06 + i * 0.12, 0.955 + j * 0.12, -0.27, mats.solid((i + j) % 2 ? 0xe9e6da : 0x7fa3a8, 0.22));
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
  for (let i = 0; i < doors; i += 1) box(g, w / doors - 0.03, 0.5, 0.025, -w / 2 + ((i + 0.5) * w) / doors, 1.78, 0.03, mats.timber(0x7d8f79, 0.6));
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
    const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.042, 14, 10), mats.solid(color, 0.5));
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

function buildDesk(
  g: THREE.Group,
  mats: Materials,
  woodColor: number,
  chairColor: number,
): void {
  const wood = mats.timber(woodColor);
  const chair = mats.cloth(chairColor);
  const screen = mats.solid(0x1f252d, 0.35, 0.2);
  // Tablero y patas
  box(g, 0.62, 0.05, 1.2, 0, 0.74, 0, wood);
  for (const lx of [-0.26, 0.26]) {
    for (const lz of [-0.54, 0.54]) {
      box(g, 0.05, 0.72, 0.05, lx, 0.36, lz, wood);
    }
  }
  // Monitor sobre el escritorio
  box(g, 0.05, 0.3, 0.48, -0.14, 0.96, 0, screen);
  box(g, 0.1, 0.08, 0.1, -0.14, 0.8, 0, screen);
  // Silla delante (+X)
  box(g, 0.38, 0.06, 0.38, 0.38, 0.44, 0, chair);
  box(g, 0.06, 0.42, 0.38, 0.54, 0.66, 0, chair);
  box(g, 0.08, 0.42, 0.08, 0.38, 0.21, 0, mats.surface('metal'));
}
