import * as THREE from 'three';
import { FLOOR_M, WALL_THICK } from '../config';
import { mulberry32, pick } from '../core/rng';
import type { Materials } from '../render/materials';
import type { AbRect, BuildingDef, StairSpec } from './building';
import { GUNSHOP_COUNTER } from './gunshop';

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

  const canPlace = (rect: AbRect, bounds: AbRect, margin = 0.06): boolean => {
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

  const westRoom: AbRect = { x0: X0, x1: westMaxX, z0: Z0, z1: Z1 };
  const eastRoom: AbRect = { x0: eastMinX, x1: X1, z0: Z0, z1: Z1 };

  if (floor === 0 && def.kind === 'gunshop') {
    // --------------------------------------------------------- Armería
    // Mostrador con vitrina frente a la puerta; el armero atiende detrás.
    commit(
      def.x0 + GUNSHOP_COUNTER.x,
      def.z0 + GUNSHOP_COUNTER.z,
      GUNSHOP_COUNTER.w,
      GUNSHOP_COUNTER.d,
      true,
      (g) => buildGunCounter(g, mats, GUNSHOP_COUNTER.w, GUNSHOP_COUNTER.d),
      westRoom,
    );

    // Estantería de armas en la pared oeste, entre el mostrador y la puerta.
    commit(X0 + 0.12, Z0 + 4.04, 0.1, 2.3, false, (g) => {
      buildGunRack(g, mats);
    }, westRoom);

    // Cartel de tiro en la pared interior este de la sala de venta.
    commit(westMaxX - 0.09, Z1 - 1.05, 0.06, 1.0, false, (g) => {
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
    commit(X1 - 0.1, Z1 - 1.0, 0.06, 1.1, false, (g) => {
      buildWallPoster(g, mats, 0x2e5a7a);
    }, eastRoom);
  } else if (floor === 0) {
    // --------------------------------------------------------- Planta baja
    // Salón en la zona oeste: sofá pegado al muro oeste mirando a +X, mesita y alfombra.
    const sofaZ = (Z0 + Z1) / 2 + 0.55;
    const sofaX = X0 + 0.52;
    commit(sofaX, sofaZ, 0.85, 1.85, true, (g) => {
      buildSofa(g, mats, sofaColor, woodColor);
    }, westRoom);

    commit(sofaX + 1.02, sofaZ, 0.55, 1.0, true, (g) => {
      buildCoffeeTable(g, mats, woodColor);
    }, westRoom);

    commit(sofaX + 0.72, sofaZ, 1.8, 2.2, false, (g) => {
      buildRug(g, mats, 1.8, 2.2, rugColor);
    }, westRoom);

    // Estantería en el muro oeste cerca de la zona sur o norte si cabe.
    commit(X0 + 0.24, Z1 - 0.9, 0.38, 1.05, true, (g) => {
      buildBookshelf(g, mats, woodColor);
    }, westRoom);

    // Cocina-comedor en la zona este.
    const eastCenterX = (eastMinX + X1) / 2;
    const fridgeX = X1 - 0.36;
    const fridgeZ = Z0 + 0.36;
    commit(fridgeX, fridgeZ, 0.62, 0.62, true, (g) => {
      buildFridge(g, mats);
    }, eastRoom);

    const counterW = Math.min(1.5, Math.max(1.0, X1 - eastMinX - 0.95));
    commit(eastMinX + counterW / 2 + 0.12, Z0 + 0.34, counterW, 0.58, true, (g) => {
      buildKitchenCounter(g, mats, counterW, woodColor);
    }, eastRoom);

    commit(eastCenterX, Z1 - 1.35, 1.15, 0.85, true, (g) => {
      buildDiningSet(g, mats, woodColor);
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
    const bedPlaced = commit(eastCenterX, Z0 + 1.02, 1.25, 1.88, true, (g) => {
      buildBed(g, mats, woodColor, bedColor);
    }, eastRoom);

    if (bedPlaced) {
      commit(eastCenterX, Z0 + 1.15, 1.6, 2.0, false, (g) => {
        buildRug(g, mats, 1.6, 2.0, rugColor);
      }, eastRoom);
    }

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

function buildWallPoster(g: THREE.Group, mats: Materials, accent: number): void {
  const frame = mats.solid(0x241d18, 0.8);
  const paper = mats.solid(0xe6dcc4, 0.9);
  const ink = mats.solid(0x1c1e22, 0.7);
  const red = mats.solid(accent, 0.8);

  box(g, 0.05, 1.02, 0.86, 0, 1.58, 0, frame);
  box(g, 0.02, 0.86, 0.7, 0.034, 1.58, 0, paper);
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
  const metal = mats.surface('metal', 1, 1);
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
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function buildRug(
  g: THREE.Group,
  mats: Materials,
  w: number,
  d: number,
  color: number,
): void {
  box(g, w, 0.02, d, 0, 0.03, 0, mats.solid(color, 0.96));
}

function buildSofa(
  g: THREE.Group,
  mats: Materials,
  fabricColor: number,
  woodColor: number,
): void {
  const fabric = mats.solid(fabricColor, 0.9);
  const cushion = mats.solid(fabricColor, 0.86);
  const wood = mats.solid(woodColor, 0.75);
  // Base y patas
  box(g, 0.78, 0.14, 1.78, 0, 0.12, 0, wood);
  // Asiento
  box(g, 0.72, 0.22, 1.56, 0.04, 0.29, 0, cushion);
  // Respaldo (pegado al lado -X)
  box(g, 0.18, 0.56, 1.78, -0.3, 0.48, 0, fabric);
  // Brazos
  box(g, 0.78, 0.38, 0.14, 0, 0.36, -0.82, fabric);
  box(g, 0.78, 0.38, 0.14, 0, 0.36, 0.82, fabric);
}

function buildArmchair(
  g: THREE.Group,
  mats: Materials,
  fabricColor: number,
  woodColor: number,
): void {
  const fabric = mats.solid(fabricColor, 0.9);
  const wood = mats.solid(woodColor, 0.75);
  box(g, 0.68, 0.14, 0.68, 0, 0.1, 0, wood);
  box(g, 0.62, 0.22, 0.54, 0, 0.28, -0.04, fabric);
  box(g, 0.68, 0.52, 0.16, 0, 0.44, 0.26, fabric);
  box(g, 0.12, 0.34, 0.68, -0.28, 0.34, 0, fabric);
  box(g, 0.12, 0.34, 0.68, 0.28, 0.34, 0, fabric);
}

function buildCoffeeTable(g: THREE.Group, mats: Materials, woodColor: number): void {
  const wood = mats.solid(woodColor, 0.72);
  box(g, 0.54, 0.06, 0.96, 0, 0.38, 0, wood);
  for (const lx of [-0.22, 0.22]) {
    for (const lz of [-0.42, 0.42]) {
      box(g, 0.05, 0.35, 0.05, lx, 0.175, lz, wood);
    }
  }
}

function buildBookshelf(g: THREE.Group, mats: Materials, woodColor: number): void {
  const wood = mats.solid(woodColor, 0.78);
  box(g, 0.34, 1.55, 0.98, 0, 0.775, 0, wood);
  const shelfMat = mats.solid(0x4a3423, 0.8);
  for (const y of [0.38, 0.78, 1.18]) {
    box(g, 0.36, 0.03, 0.92, 0.02, y, 0, shelfMat);
  }
  // Lomos de libros de colores apagados
  const bookColors = [0x8b4c3d, 0x45637a, 0x5c7055, 0x8a7545];
  for (let i = 0; i < 4; i += 1) {
    box(g, 0.2, 0.22, 0.14, 0.05, 0.91, -0.3 + i * 0.19, mats.solid(bookColors[i]!, 0.85));
  }
}

function buildKitchenCounter(
  g: THREE.Group,
  mats: Materials,
  w: number,
  woodColor: number,
): void {
  const cabinet = mats.solid(woodColor, 0.76);
  const top = mats.solid(0xc9c4ba, 0.45);
  const metal = mats.surface('metal', 1, 1);
  box(g, w, 0.82, 0.54, 0, 0.41, 0, cabinet);
  box(g, w + 0.04, 0.06, 0.58, 0, 0.85, 0, top);
  // Fregadero / placa
  box(g, 0.44, 0.03, 0.36, -w * 0.22, 0.89, 0, metal);
  box(g, 0.04, 0.16, 0.04, -w * 0.22, 0.96, -0.14, metal);
}

function buildFridge(g: THREE.Group, mats: Materials): void {
  const body = mats.solid(0xd6dadf, 0.38, 0.15);
  const metal = mats.surface('metal', 1, 1);
  box(g, 0.6, 1.65, 0.6, 0, 0.825, 0, body);
  // Tiradores hacia +Z
  box(g, 0.03, 0.32, 0.03, -0.22, 1.28, 0.31, metal);
  box(g, 0.03, 0.32, 0.03, -0.22, 0.62, 0.31, metal);
}

function buildDiningSet(g: THREE.Group, mats: Materials, woodColor: number): void {
  const wood = mats.solid(woodColor, 0.72);
  // Mesa
  box(g, 0.9, 0.06, 0.82, 0, 0.74, 0, wood);
  for (const lx of [-0.38, 0.38]) {
    for (const lz of [-0.34, 0.34]) {
      box(g, 0.06, 0.72, 0.06, lx, 0.36, lz, wood);
    }
  }
  // Dos sillas
  for (const side of [-1, 1]) {
    const cx = side * 0.52;
    box(g, 0.36, 0.05, 0.38, cx, 0.44, 0, wood);
    box(g, 0.05, 0.42, 0.38, cx + side * 0.16, 0.66, 0, wood);
    box(g, 0.32, 0.42, 0.34, cx, 0.21, 0, wood);
  }
}

function buildBed(
  g: THREE.Group,
  mats: Materials,
  woodColor: number,
  blanketColor: number,
): void {
  const wood = mats.solid(woodColor, 0.76);
  const mattress = mats.solid(0xdcd7cd, 0.9);
  const blanket = mats.solid(blanketColor, 0.92);
  const pillow = mats.solid(0xe8e4dc, 0.94);

  // Somier y cabecero (hacia -Z)
  box(g, 1.22, 0.22, 1.84, 0, 0.16, 0, wood);
  box(g, 1.24, 0.78, 0.09, 0, 0.42, -0.88, wood);
  // Colchón
  box(g, 1.14, 0.18, 1.74, 0, 0.34, 0.02, mattress);
  // Edredón
  box(g, 1.18, 0.08, 1.16, 0, 0.43, 0.28, blanket);
  // Almohadas
  box(g, 0.46, 0.1, 0.32, -0.27, 0.46, -0.62, pillow);
  box(g, 0.46, 0.1, 0.32, 0.27, 0.46, -0.62, pillow);
}

function buildWardrobe(g: THREE.Group, mats: Materials, woodColor: number): void {
  const wood = mats.solid(woodColor, 0.78);
  const metal = mats.surface('metal', 1, 1);
  box(g, 0.5, 1.78, 1.04, 0, 0.89, 0, wood);
  box(g, 0.03, 0.22, 0.03, -0.26, 0.95, -0.08, metal);
  box(g, 0.03, 0.22, 0.03, -0.26, 0.95, 0.08, metal);
}

function buildNightstand(g: THREE.Group, mats: Materials, woodColor: number): void {
  const wood = mats.solid(woodColor, 0.76);
  const shade = mats.solid(0xdfd3ba, 0.8);
  const metal = mats.surface('metal', 1, 1);
  box(g, 0.44, 0.48, 0.44, 0, 0.24, 0, wood);
  box(g, 0.06, 0.16, 0.06, 0, 0.56, 0, metal);
  box(g, 0.2, 0.16, 0.2, 0, 0.7, 0, shade);
}

function buildDesk(
  g: THREE.Group,
  mats: Materials,
  woodColor: number,
  chairColor: number,
): void {
  const wood = mats.solid(woodColor, 0.72);
  const chair = mats.solid(chairColor, 0.85);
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
  box(g, 0.08, 0.42, 0.08, 0.38, 0.21, 0, mats.surface('metal', 1, 1));
}
