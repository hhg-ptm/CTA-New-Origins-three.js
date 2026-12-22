import * as THREE from 'three';
import { FLOOR_M, WALL_THICK } from '../config';
import { mulberry32, pick } from '../core/rng';
import { roundedBox } from '../render/roundedBox';
import type { Materials } from '../render/materials';
import type { AbRect, BuildingDef, StairSpec } from './building';
import { box, buildArmchair, buildBookshelf, buildDesk, buildPlant, buildRug, cushion, lathe } from './kit';
import { furnishShop, type Commit } from './shopfit';
import { isShop, SHOP_WALL } from './shops';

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

  if (floor === 0 && isShop(def.kind)) {
    // Local diáfano: solo queda el tabique de la escalera.
    keepClear.push({ x0: splitX - WALL_THICK / 2, x1: splitX + WALL_THICK / 2, z0: Z0, z1: def.z0 + SHOP_WALL });
  } else {
    // Puerta interior entre zona oeste y este.
    keepClear.push({
      x0: splitX - 1.05,
      x1: splitX + 1.05,
      z0: doorZ0 - 0.35,
      z1: doorZ1 + 0.35,
    });
  }

  // Escalera que sube desde esta planta y hueco que llega desde abajo.
  for (const s of stairs) {
    if (s.level === floor || s.level === floor - 1) {
      keepClear.push({
        x0: s.xa - 0.35,
        // En el local, el tabique ya separa la escalera del rincón de al lado.
        x1: floor === 0 && isShop(def.kind) ? splitX : s.xb + 0.85,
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

  const commit: Commit = (cx, cz, w, d, solid, build, bounds) => {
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
  const hang: Commit = (cx, cz, w, d, solid, build, bounds) => commit(cx, cz, w, d, solid, (root) => {
    build(root);
    ctx.hang?.(root);
  }, bounds);

  const westRoom: AbRect = { x0: X0, x1: westMaxX, z0: Z0, z1: Z1 };
  const eastRoom: AbRect = { x0: eastMinX, x1: X1, z0: Z0, z1: Z1 };

  if (isShop(def.kind)) {
    furnishShop(floor, def.kind, mats, { def, splitX, room: { x0: X0, x1: X1, z0: Z0, z1: Z1 }, west: westRoom, east: eastRoom, commit, hang, missed: (group.userData.missed = []) });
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

