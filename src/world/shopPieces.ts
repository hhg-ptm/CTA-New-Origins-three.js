import * as THREE from 'three';
import type { Materials } from '../render/materials';
import { box, buildMannequin, cushion, dinnerTable, lathe } from './kit';
import type { ShopFit, TableStyle } from './shopPlan';

/** Muebles de los comercios con planta propia. Todos miran a +Z y van a lo largo de X. */

const CLOTHS = [0x9a4a3c, 0x34495c, 0xe2ddd0, 0x5b7a4e, 0xc9a13f, 0x5d5474, 0x2f3138, 0x8c3f45, 0x6f8a8c] as const;
const steel = (mats: Materials): THREE.Material => mats.solid(0xb4b8ba, 0.28, 0.85);
const iron = (mats: Materials): THREE.Material => mats.solid(0x2a2c2f, 0.5, 0.5);
const mirror = (mats: Materials): THREE.Material => mats.solid(0xc3d2d8, 0.06, 0.9);

/**
 * Los mismos materiales, teñidos con la madera y el color de una casa. Así un
 * mueble corriente cambia de aspecto sin tener que hacerlo dos veces.
 */
export function houseColors(mats: Materials, wood: number, tone: number): Materials {
  const base = { h: 0, s: 0, l: 0 };
  new THREE.Color(wood).getHSL(base);
  const own = { h: 0, s: 0, l: 0 };
  const styled = Object.create(mats) as Materials;
  // Se conserva algo del claroscuro de cada pieza.
  styled.timber = (color, roughness) => {
    new THREE.Color(color).getHSL(own);
    return mats.timber(new THREE.Color().setHSL(base.h, base.s, THREE.MathUtils.clamp(base.l + (own.l - 0.3) * 0.4, 0.04, 0.9)).getHex(), roughness);
  };
  const swap = (color: number): number => (HOUSE_TONES.has(color) ? tone : color);
  styled.solid = (color, roughness, metalness) => mats.solid(swap(color), roughness, metalness);
  styled.cloth = (color) => mats.cloth(swap(color));
  return styled;
}

/** Colores del mobiliario corriente que en cada casa son los suyos. */
const HOUSE_TONES: ReadonlySet<number> = new Set([0x8c2f28, 0x7a2a26, 0x2b4f8c, 0x2e6b7a, 0x7a3530, 0x7a2f33, 0x27332f, 0x23563c, 0xb0596a, 0x5a2024, 0x6b2226, 0x33463a, 0x7b1f52, 0x6b5a78]);

/** Frente del mostrador, sobre el mueble corriente; el cliente está en +Z y `z` es la cara. */
export function counterFront(g: THREE.Group, mats: Materials, clad: ShopFit['clad'], w: number, z: number): void {
  if (clad === 'plain') box(g, w - 0.04, 0.8, 0.03, 0, 0.5, z, mats.solid(0x23563c, 0.45));
  else if (clad === 'stone') box(g, w - 0.02, 0.84, 0.05, 0, 0.5, z, mats.surface('ashlar'));
  else if (clad === 'slats') {
    box(g, w - 0.04, 0.82, 0.02, 0, 0.5, z, mats.timber(0x3c281a));
    for (let x = -w / 2 + 0.06; x < w / 2 - 0.03; x += 0.09) box(g, 0.05, 0.82, 0.025, x, 0.5, z + 0.02, mats.timber(0xb08a5e));
  } else if (clad === 'tiles') {
    const tones = [mats.solid(0x23563c, 0.22), mats.solid(0xefe6d2, 0.22)];
    const cols = Math.round(w / 0.16);
    for (let i = 0; i < cols; i += 1) for (let j = 0; j < 5; j += 1) box(g, w / cols - 0.008, 0.152, 0.02, -w / 2 + (i + 0.5) * (w / cols), 0.18 + j * 0.16, z, tones[(i + j) % 2]!);
  } else {
    // Cuarterones.
    const cols = Math.max(2, Math.round(w / 0.6));
    box(g, w - 0.04, 0.82, 0.02, 0, 0.5, z, mats.timber(0x4a3020));
    for (let i = 0; i < cols; i += 1) {
      const x = -w / 2 + (i + 0.5) * (w / cols);
      box(g, w / cols - 0.12, 0.6, 0.03, x, 0.5, z + 0.01, mats.timber(0x6a452b));
      box(g, w / cols - 0.24, 0.46, 0.03, x, 0.5, z + 0.022, mats.timber(0x7d5636));
    }
  }
}

function ham(g: THREE.Group, mats: Materials, x: number, y: number, z: number, k: number): void {
  const piece = new THREE.Group();
  piece.position.set(x, y, z);
  piece.rotation.set(0.08, k % 2 ? 0.7 : 0, (k % 3) * 0.05 - 0.05);
  lathe(piece, mats.solid(k % 2 ? 0x8a4526 : 0x9c5530, 0.55), [[0, 0], [0.06, 0.02], [0.1, 0.1], [0.105, 0.18], [0.07, 0.3], [0.032, 0.4], [0.026, 0.5], [0, 0.52]], 0, 0, 0).scale.z = 0.62;
  box(piece, 0.05, 0.07, 0.035, 0, 0.51, 0, mats.solid(0x241c18, 0.7));
  g.add(piece);
}

/** Pared de quesos y jamones: baldas abajo y la barra arriba. */
function hams(g: THREE.Group, mats: Materials, w: number): void {
  const wood = mats.timber(0x5e3a24);
  box(g, w, 2, 0.04, 0, 1, -0.17, wood);
  for (const y of [0.5, 0.95]) {
    box(g, w, 0.04, 0.34, 0, y, 0, wood);
    for (let i = 0; i < Math.floor(w / 0.36); i += 1) lathe(g, mats.solid([0xd9b45e, 0xb07a35, 0xe6cf9a, 0x6d4a2c][(i + Math.round(y * 4)) % 4]!, 0.7), [[0, 0], [0.09, 0], [0.098, 0.04], [0.09, 0.09], [0, 0.09]], -w / 2 + 0.18 + i * 0.36, y + 0.02, 0.02);
  }
  box(g, w, 0.04, 0.04, 0, 1.95, 0.05, iron(mats));
  for (let i = 0; i < Math.floor(w / 0.46); i += 1) ham(g, mats, -w / 2 + 0.24 + i * 0.46, 1.4, 0.05, i);
}

function bread(g: THREE.Group, mats: Materials, w: number): void {
  const wood = mats.timber(0x9a7443);
  for (const x of [-w / 2 + 0.02, w / 2 - 0.02]) box(g, 0.04, 1.7, 0.42, x, 0.85, 0, wood);
  for (let row = 0; row < 3; row += 1) {
    const y = 0.3 + row * 0.56;
    box(g, w - 0.06, 0.03, 0.42, 0, y, 0, wood).rotation.x = 0.14;
    const loaf = row % 2 === 0;
    for (let i = 0; i < Math.floor((w - 0.1) / (loaf ? 0.15 : 0.27)); i += 1) {
      const x = -w / 2 + 0.15 + i * (loaf ? 0.15 : 0.27);
      if (loaf) box(g, 0.07, 0.07, 0.36, x, y + 0.055, 0, mats.solid([0xc88a48, 0xb97a3c][i % 2]!, 0.85)).rotation.x = 0.14;
      else lathe(g, mats.solid([0xc88a48, 0xd9a050, 0xa86a34][i % 3]!, 0.85), [[0, 0], [0.085, 0.01], [0.08, 0.06], [0, 0.09]], x, y + 0.015, 0);
    }
  }
}

function baskets(g: THREE.Group, mats: Materials): void {
  for (let i = 0; i < 6; i += 1) box(g, 0.44, 0.05, 0.32, 0, 0.1 + i * 0.07, 0, mats.solid(i % 2 ? 0x23563c : 0x1c2622, 0.5));
  for (const s of [-1, 1]) box(g, 0.02, 0.22, 0.28, s * 0.21, 0.56, 0, iron(mats));
}

/** Bancos corridos enfrentados con la mesa en medio. */
function booth(g: THREE.Group, mats: Materials): void {
  const wood = mats.timber(0x5e3a24);
  const seat = mats.solid(0x8c2f28, 0.5);
  for (const s of [-1, 1]) {
    box(g, 0.08, 1.15, 0.92, s * 0.83, 0.575, 0, wood);
    box(g, 0.4, 0.4, 0.9, s * 0.6, 0.2, 0, wood);
    cushion(g, seat, 0.4, 0.12, 0.88, s * 0.6, 0.45, 0);
    cushion(g, seat, 0.11, 0.5, 0.86, s * 0.74, 0.76, 0);
  }
  box(g, 0.6, 0.05, 0.86, 0, 0.74, 0, mats.timber(0x8a5a34));
  box(g, 0.08, 0.72, 0.5, 0, 0.36, 0, iron(mats));
  for (const [x, z] of [[-0.16, 0.12], [0.17, -0.1]] as const) {
    lathe(g, mats.solid(0xf4f1ea, 0.3), [[0, 0], [0.07, 0], [0.1, 0.016], [0, 0.012]], x, 0.77, z);
    lathe(g, mats.solid(0xe0a232, 0.25), [[0, 0], [0.028, 0], [0.034, 0.11], [0, 0.11]], x, 0.77, z + 0.18);
  }
}

/** Mesa de mesón para muchos, con bancos. */
function longTable(g: THREE.Group, mats: Materials, w: number): void {
  const wood = mats.timber(0x7a4d2c);
  box(g, w, 0.07, 0.74, 0, 0.74, 0, wood);
  for (const x of [-w / 2 + 0.25, w / 2 - 0.25]) {
    box(g, 0.09, 0.7, 0.6, x, 0.35, 0, wood);
    for (const s of [-1, 1]) box(g, 0.07, 0.42, 0.24, x, 0.21, s * 0.56, wood);
  }
  for (const s of [-1, 1]) box(g, w - 0.1, 0.06, 0.28, 0, 0.44, s * 0.56, wood);
  for (let i = 0; i < Math.floor(w / 0.55); i += 1) {
    const x = -w / 2 + 0.32 + i * 0.55;
    for (const s of [-1, 1]) {
      lathe(g, mats.solid(0xb0643f, 0.6), [[0, 0], [0.08, 0], [0.11, 0.035], [0, 0.02]], x, 0.775, s * 0.2);
      lathe(g, mats.solid([0x8a4a2a, 0xc9793c, 0x6f8a3a][(i + s + 1) % 3]!, 0.7), [[0, 0], [0.075, 0], [0.04, 0.03], [0, 0.035]], x, 0.79, s * 0.2);
    }
    if (i % 2 === 0) lathe(g, mats.solid(0xa2542f, 0.7), [[0, 0], [0.06, 0], [0.08, 0.09], [0.04, 0.17], [0.05, 0.2], [0, 0.19]], x + 0.25, 0.775, 0);
  }
}

/** Botellero de pared, tumbadas y con el culo hacia fuera. */
function wineRack(g: THREE.Group, mats: Materials, w: number): void {
  const wood = mats.timber(0x5e3a24);
  const cols = Math.round(w / 0.4);
  const wide = w / cols;
  box(g, w, 1.9, 0.03, 0, 0.95, -0.155, wood);
  for (let i = 0; i <= cols; i += 1) box(g, 0.03, 1.9, 0.32, THREE.MathUtils.clamp(-w / 2 + i * wide, -w / 2 + 0.015, w / 2 - 0.015), 0.95, 0, wood);
  for (let row = 0; row <= 5; row += 1) box(g, w, 0.03, 0.32, 0, 0.06 + row * 0.365, 0, wood);
  const base = new THREE.CylinderGeometry(0.04, 0.04, 0.24, 8).rotateX(Math.PI / 2);
  for (let i = 0; i < cols; i += 1) {
    for (let row = 0; row < 5; row += 1) {
      for (let k = 0; k < 7; k += 1) {
        // Celdas a medio llenar y alguna vacía.
        if (k >= [4, 7, 0, 3, 4][(i * 2 + row * 3) % 5]!) continue;
        const mesh = new THREE.Mesh(base, mats.solid([0x24301f, 0x3a1720, 0x6b5a24][(i + row) % 3]!, 0.25));
        // Apiladas: cuatro abajo y tres encima.
        mesh.position.set(-w / 2 + (i + 0.5) * wide + (k < 4 ? k - 1.5 : k - 5) * 0.087, 0.12 + row * 0.365 + (k < 4 ? 0 : 0.076), 0.02);
        g.add(mesh);
      }
    }
  }
}

function hearth(g: THREE.Group, mats: Materials): void {
  const stone = mats.surface('ashlar');
  for (const s of [-1, 1]) box(g, 0.28, 1.15, 0.5, s * 0.61, 0.575, 0, stone);
  box(g, 1.5, 0.24, 0.54, 0, 1.24, 0, mats.timber(0x5a3420));
  box(g, 1.1, 1, 0.36, 0, 1.85, -0.06, mats.solid(0xe8dcc2, 0.95));
  box(g, 0.96, 1.1, 0.04, 0, 0.56, -0.22, mats.solid(0x1a1614, 0.95));
  box(g, 0.96, 0.08, 0.5, 0, 0.04, 0, stone);
  for (let i = 0; i < 4; i += 1) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.62, 7).rotateZ(Math.PI / 2), mats.timber(0x4a2e1c));
    log.position.set((i % 2) * 0.05, 0.14 + Math.floor(i / 2) * 0.1, -0.08 + (i % 2) * 0.13);
    log.rotation.y = i * 0.35 - 0.5;
    g.add(log);
  }
  for (let i = 0; i < 6; i += 1) lathe(g, mats.solid(i % 2 ? 0xf0a030 : 0xe0561c, 0.6), [[0, 0], [0.05, 0.03], [0.035, 0.12], [0, 0.24 + (i % 3) * 0.05]], -0.2 + i * 0.08, 0.24, -0.02 + (i % 2) * 0.05);
  for (const [x, h] of [[-0.55, 0.22], [-0.3, 0.16], [0.35, 0.2], [0.58, 0.14]] as const) lathe(g, mats.solid(x < 0 ? 0xb0643f : 0xb07a35, 0.4, x < 0 ? 0 : 0.6), [[0, 0], [0.06, 0], [0.075, h * 0.5], [0.05, h], [0, h]], x, 1.36, 0.08);
}

/** Cocina vista: plancha, fogones, campana y sartenes. */
function kitchen(g: THREE.Group, mats: Materials, w: number): void {
  const metal = steel(mats);
  box(g, w, 0.86, 0.6, 0, 0.45, 0, metal);
  box(g, w, 0.04, 0.62, 0, 0.9, 0, mats.solid(0x8d9396, 0.25, 0.85));
  box(g, w, 1, 0.03, 0, 1.4, -0.29, mats.solid(0xefeee8, 0.2));
  for (let i = 0; i < Math.floor(w / 0.65); i += 1) box(g, 0.5, 0.5, 0.02, -w / 2 + 0.33 + i * 0.65, 0.42, 0.305, mats.solid(0x565d62, 0.3, 0.7));
  box(g, w * 0.7, 0.3, 0.5, -w * 0.1, 2.02, -0.04, metal);
  box(g, 0.7, 0.03, 0.44, -w / 2 + 0.45, 0.935, 0.02, mats.solid(0x26282a, 0.5));
  for (let i = 0; i < 4; i += 1) lathe(g, mats.solid(0x8a4a2a, 0.7), [[0, 0], [0.06, 0], [0.05, 0.03], [0, 0.04]], -w / 2 + 0.24 + i * 0.14, 0.95, 0.02 + (i % 2) * 0.1);
  for (let i = 0; i < Math.floor((w - 0.95) / 0.34); i += 1) {
    const x = -w / 2 + 1.08 + i * 0.34;
    lathe(g, iron(mats), [[0, 0], [0.11, 0], [0.11, 0.02], [0, 0.02]], x, 0.92, 0);
    lathe(g, mats.solid(i % 2 ? 0xb5532a : 0x9ba1a4, 0.3, 0.7), [[0, 0], [0.1, 0], [0.11, 0.13 + (i % 2) * 0.06], [0, 0.12 + (i % 2) * 0.06]], x, 0.94, 0);
  }
}

/** Expositor de pared con ropa doblada y una barra de prendas. */
function foldedWall(g: THREE.Group, mats: Materials, w: number): void {
  const wood = mats.timber(0xb08a5e);
  box(g, w, 2, 0.03, 0, 1, -0.17, wood);
  const bays = Math.max(1, Math.round(w / 0.9));
  const wide = w / bays;
  for (let i = 0; i <= bays; i += 1) box(g, 0.04, 2, 0.36, THREE.MathUtils.clamp(-w / 2 + i * wide, -w / 2 + 0.02, w / 2 - 0.02), 1, 0, wood);
  box(g, w, 0.04, 0.38, 0, 2, 0, wood);
  for (let bay = 0; bay < bays; bay += 1) {
    const x0 = -w / 2 + (bay + 0.5) * wide;
    if (bay % 2) {
      box(g, wide - 0.05, 0.03, 0.03, x0, 1.72, 0, steel(mats));
      for (let k = 0; k < Math.floor((wide - 0.14) / 0.15); k += 1) box(g, 0.05, 0.85, 0.3, x0 - wide / 2 + 0.14 + k * 0.15, 1.26, 0, mats.cloth(CLOTHS[(Math.floor(k / 2) + bay) % CLOTHS.length]!));
      box(g, wide - 0.05, 0.03, 0.34, x0, 0.5, 0, wood);
      for (const s of [-1, 1]) box(g, 0.28, 0.2, 0.26, x0 + s * wide * 0.22, 0.62, 0, mats.timber(0x8a6a45));
      continue;
    }
    for (let row = 0; row < 4; row += 1) {
      const y = 0.12 + row * 0.48;
      box(g, wide - 0.05, 0.03, 0.34, x0, y, 0, wood);
      const n = Math.floor((wide - 0.1) / 0.36);
      for (let k = 0; k < n; k += 1) for (let j = 0; j < 2 + ((k + row) % 2); j += 1) box(g, 0.3, 0.05, 0.28, x0 + (k - (n - 1) / 2) * 0.36, y + 0.045 + j * 0.052, 0.01, mats.cloth(CLOTHS[(k * 2 + row * 3) % CLOTHS.length]!));
    }
  }
}

function podium(g: THREE.Group, mats: Materials): void {
  box(g, 1.7, 0.18, 1, 0, 0.09, 0, mats.solid(0xf4f1ea, 0.4));
  box(g, 1.72, 0.03, 1.02, 0, 0.19, 0, mats.timber(0xb08a5e));
  for (const [i, [x, z, turn]] of ([[-0.5, -0.1, -1.9], [0.05, 0.15, -1.5], [0.55, -0.1, -1.1]] as const).entries()) {
    const doll = new THREE.Group();
    doll.position.set(x, 0.2, z);
    doll.rotation.y = turn;
    buildMannequin(doll, mats, CLOTHS[i * 3 + 1]!, CLOTHS[i * 2]!);
    g.add(doll);
  }
}

/** Sofá bajo, de espaldas a −Z. */
function sofa(g: THREE.Group, mats: Materials): void {
  const cloth = mats.cloth(0x7a3530);
  for (const x of [-0.7, 0.7]) for (const z of [-0.28, 0.28]) box(g, 0.05, 0.14, 0.05, x, 0.07, z, mats.timber(0x4a3020));
  cushion(g, cloth, 1.58, 0.22, 0.72, 0, 0.25, 0);
  cushion(g, cloth, 1.56, 0.5, 0.18, 0, 0.55, -0.27);
  for (const s of [-1, 1]) {
    cushion(g, cloth, 0.16, 0.36, 0.7, s * 0.71, 0.42, 0);
    cushion(g, cloth, 0.62, 0.14, 0.52, s * 0.32, 0.41, 0.06);
  }
  cushion(g, mats.cloth(0xe6dcc4), 0.34, 0.32, 0.12, 0.4, 0.62, -0.12).rotation.x = -0.25;
}

function doubleMirror(g: THREE.Group, mats: Materials): void {
  for (const s of [-1, 1]) {
    box(g, 0.76, 1.95, 0.05, s * 0.4, 1.02, 0, mats.timber(0x8a6a45));
    box(g, 0.66, 1.83, 0.02, s * 0.4, 1.02, 0.026, mirror(mats));
  }
}

/** Isla de peluquería con espejo por las dos caras. */
function mirrorIsland(g: THREE.Group, mats: Materials): void {
  const wood = mats.timber(0x8a6a45);
  box(g, 1.4, 0.08, 0.5, 0, 0.86, 0, mats.solid(0xefeae0, 0.25));
  box(g, 1.3, 0.8, 0.3, 0, 0.42, 0, wood);
  box(g, 1.3, 1.1, 0.06, 0, 1.45, 0, wood);
  for (const s of [-1, 1]) {
    box(g, 1.16, 0.96, 0.012, 0, 1.45, s * 0.036, mirror(mats));
    // Bombillas alrededor.
    for (let i = 0; i < 5; i += 1) lathe(g, mats.solid(0xfff0c8, 0.3), [[0, 0], [0.026, 0.012], [0.022, 0.045], [0, 0.055]], -0.5 + i * 0.25, 1.97, s * 0.03);
    for (let i = 0; i < 6; i += 1) lathe(g, mats.solid([0x2e8b8b, 0xe2a04a, 0xc2486a, 0xf0ece0][i % 4]!, 0.3), [[0, 0], [0.028, 0], [0.028, 0.12], [0.012, 0.16], [0, 0.17]], -0.55 + i * 0.13, 0.9, s * 0.17);
  }
}

/** Vitrina alta de escopetas. */
function gunCabinet(g: THREE.Group, mats: Materials, w: number): void {
  const wood = mats.timber(0x4a3020);
  box(g, w, 0.5, 0.42, 0, 0.25, 0, wood);
  for (let i = 0; i < Math.round(w / 0.6); i += 1) box(g, w / Math.round(w / 0.6) - 0.08, 0.36, 0.02, -w / 2 + (i + 0.5) * (w / Math.round(w / 0.6)), 0.26, 0.215, mats.timber(0x6a452b));
  box(g, w, 1.5, 0.03, 0, 1.25, -0.18, mats.cloth(0x5a2024));
  for (const s of [-1, 1]) box(g, 0.05, 1.5, 0.38, s * (w / 2 - 0.025), 1.25, 0, wood);
  box(g, w + 0.06, 0.12, 0.44, 0, 2.05, 0, wood);
  box(g, w - 0.1, 0.05, 0.16, 0, 1.62, -0.08, wood);
  const count = Math.max(2, Math.floor((w - 0.2) / 0.4));
  const metal = mats.solid(0x4a5058, 0.32, 0.7);
  for (let i = 0; i < count; i += 1) {
    const gun = new THREE.Group();
    gun.position.set((i - (count - 1) / 2) * ((w - 0.2) / count), 0.52, -0.04);
    const stock = mats.timber([0x9a5f34, 0x6e3f22, 0xb07a45][i % 3]!, 0.45);
    box(gun, 0.13, 0.28, 0.045, 0.02, 0.14, 0, stock);
    box(gun, 0.07, 0.18, 0.04, 0, 0.36, 0, stock);
    box(gun, 0.07, 0.17, 0.05, 0, 0.5, 0, mats.solid(i % 2 ? 0xa8a294 : 0x3a3f46, 0.3, 0.7));
    box(gun, 0.05, 0.24, 0.045, 0, 0.7, 0, stock);
    lathe(gun, metal, [[0, 0], [0.014, 0], [0.014, 0.6], [0, 0.6]], 0, 0.78, 0);
    g.add(gun);
  }
  const doors = Math.round(w / 0.85);
  for (let i = 0; i < doors; i += 1) {
    const x = -w / 2 + (i + 0.5) * (w / doors);
    box(g, w / doors - 0.05, 1.44, 0.01, x, 1.25, 0.19, mats.pane);
    for (const s of [-1, 1]) box(g, 0.035, 1.46, 0.03, x + s * (w / doors / 2 - 0.02), 1.25, 0.19, wood);
  }
}

function rods(g: THREE.Group, mats: Materials, w: number): void {
  const wood = mats.timber(0x8a6a45);
  for (const y of [0.18, 1.1]) box(g, w, 0.06, 0.2, 0, y, -0.06, wood);
  for (const s of [-1, 1]) box(g, 0.05, 1.2, 0.24, s * (w / 2 - 0.025), 0.6, -0.06, wood);
  box(g, w, 0.3, 0.36, 0, 0.15, 0.02, mats.solid(0x2e6b7a, 0.6));
  for (let i = 0; i < Math.floor(w / 0.27); i += 1) {
    const x = -w / 2 + 0.16 + i * 0.27;
    const color = mats.solid([0x1f4f7a, 0x2a2c2f, 0xb0402e, 0x3f6b4e][i % 4]!, 0.35);
    lathe(g, color, [[0, 0], [0.014, 0], [0.005, 1.75], [0, 1.75]], x, 0.3, -0.06);
    lathe(g, mats.solid(0xc8a878, 0.9), [[0, 0], [0.018, 0], [0.018, 0.3], [0, 0.3]], x, 0.32, -0.06);
    box(g, 0.05, 0.07, 0.07, x, 0.7, 0, steel(mats));
  }
}

function targets(g: THREE.Group, mats: Materials, w: number): void {
  box(g, w, 1.7, 0.06, 0, 1.1, -0.06, mats.timber(0x9a7443));
  const n = Math.floor(w / 0.78);
  for (let i = 0; i < n; i += 1) {
    const x = (i - (n - 1) / 2) * 0.78;
    for (const [k, r] of [0.32, 0.25, 0.18, 0.11, 0.045].entries()) {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.012, 20).rotateX(Math.PI / 2), mats.solid(k % 2 ? 0xa5342a : 0xf0ead8, 0.8));
      disc.position.set(x, 1.3, -0.02 + k * 0.008);
      g.add(disc);
    }
    for (let k = 0; k < 4; k += 1) box(g, 0.02, 0.02, 0.012, x + Math.cos(k * 2.3 + i) * 0.13, 1.3 + Math.sin(k * 2.3 + i) * 0.14, 0.022, mats.solid(0x15171a, 0.8));
    box(g, 0.5, 0.18, 0.03, x, 0.5, -0.02, mats.solid(0xe8e0cc, 0.9));
  }
}

/** Cabeza de toro disecada, para colgar; mira a +Z. */
function bull(g: THREE.Group, mats: Materials): void {
  const hide = mats.solid(0x1e1916, 0.8);
  const horn = mats.solid(0xe0d2b0, 0.4);
  lathe(g, mats.timber(0x5e3a24), [[0, 0], [0.3, 0], [0.32, 0.03], [0.28, 0.05], [0, 0.05]], 0, 1.75, -0.01).rotation.x = Math.PI / 2;
  cushion(g, hide, 0.38, 0.42, 0.24, 0, 1.75, 0.13);
  cushion(g, hide, 0.28, 0.36, 0.24, 0, 1.68, 0.3).rotation.x = -0.35;
  cushion(g, mats.solid(0x3a302a, 0.7), 0.2, 0.13, 0.12, 0, 1.55, 0.38);
  for (const s of [-1, 1]) {
    cushion(g, hide, 0.15, 0.07, 0.05, s * 0.24, 1.82, 0.16);
    const a = lathe(g, horn, [[0.035, 0], [0.028, 0.16], [0, 0.18]], s * 0.14, 1.92, 0.17);
    a.rotation.z = -s * 1.2;
    const b = lathe(g, horn, [[0.028, 0], [0.012, 0.16], [0, 0.22]], s * 0.295, 1.98, 0.17);
    b.rotation.z = -s * 0.1;
    box(g, 0.02, 0.025, 0.02, s * 0.11, 1.76, 0.4, mats.solid(0xb8862a, 0.2));
  }
}

const PAINTS = [0x7a8f6a, 0xc98a4a, 0x4a6a8a, 0xa84a3a, 0xd9c27a, 0x5a4a6a] as const;
/** Tres láminas de la ciudad, enmarcadas. */
function pictures(g: THREE.Group, mats: Materials, seed: number): void {
  for (const [i, [x, y, w, h]] of ([[-0.24, 1.62, 0.4, 0.52], [0.22, 1.74, 0.36, 0.28], [0.22, 1.4, 0.36, 0.28]] as const).entries()) {
    box(g, w, h, 0.03, x, y, 0, mats.timber(0x3c2a1c));
    box(g, w - 0.06, h - 0.06, 0.012, x, y, 0.014, mats.solid(0xefe6d0, 0.9));
    // Paisaje de tejados y torre.
    box(g, w - 0.12, (h - 0.12) * 0.55, 0.006, x, y + h * 0.16, 0.02, mats.solid(PAINTS[(i + seed) % 6]!, 0.9));
    box(g, w - 0.12, (h - 0.12) * 0.42, 0.006, x, y - h * 0.18, 0.02, mats.solid(PAINTS[(i * 2 + seed + 3) % 6]!, 0.9));
    box(g, w * 0.14, h * 0.4, 0.006, x + (i - 1) * 0.05, y, 0.025, mats.solid(0xd8c49a, 0.9));
  }
}

function dressform(g: THREE.Group, mats: Materials): void {
  buildMannequin(g, mats, 0x34495c, 0x2f3138);
  g.children.forEach((c) => { c.rotation.y -= Math.PI / 2; });
}

/** Cabina del pinchadiscos: el público está en +Z, y quien pincha, detrás. */
function djBooth(g: THREE.Group, mats: Materials, w: number): void {
  const black = mats.solid(0x16171a, 0.5, 0.2);
  const metal = steel(mats);
  box(g, w, 1, 0.06, 0, 0.5, 0.36, mats.solid(0x1d1e22, 0.35, 0.3));
  for (const s of [-1, 1]) box(g, 0.06, 1, 0.74, s * (w / 2 - 0.03), 0.5, 0, black);
  box(g, w, 0.06, 0.78, 0, 0.98, 0, black);
  // Paneles del frente, con su junta.
  const n = Math.round(w / 0.4);
  for (let i = 0; i < n; i += 1) box(g, w / n - 0.05, 0.78, 0.02, -w / 2 + (i + 0.5) * (w / n), 0.5, 0.4, mats.solid(i % 2 ? 0x34363d : 0x2a2c32, 0.25, 0.4));
  for (const s of [-1, 1]) {
    // Plato con su disco y el brazo.
    box(g, 0.44, 0.07, 0.36, s * 0.52, 1.045, 0, mats.solid(0x3a3c41, 0.35, 0.5));
    lathe(g, metal, [[0, 0], [0.155, 0], [0.155, 0.014], [0, 0.014]], s * 0.52 - 0.04, 1.08, 0);
    lathe(g, mats.solid(0x0f0f11, 0.2), [[0, 0], [0.145, 0], [0.145, 0.006], [0, 0.006]], s * 0.52 - 0.04, 1.094, 0);
    lathe(g, mats.solid(s > 0 ? 0xd8a020 : 0xc0392b, 0.6), [[0, 0], [0.045, 0], [0.045, 0.002], [0, 0.002]], s * 0.52 - 0.04, 1.1, 0);
    box(g, 0.014, 0.014, 0.24, s * 0.52 + 0.15, 1.12, 0.01, metal).rotation.y = 0.35;
  }
  // Mesa de mezclas: mandos y correderas.
  box(g, 0.3, 0.08, 0.36, 0, 1.05, 0, mats.solid(0x24262b, 0.4, 0.3));
  for (let i = 0; i < 4; i += 1) {
    for (let k = 0; k < 3; k += 1) lathe(g, mats.solid([0xe8e8e8, 0x38a0d8, 0xd84848][k]!, 0.4), [[0, 0], [0.013, 0], [0.01, 0.022], [0, 0.022]], -0.1 + i * 0.066, 1.09, 0.12 - k * 0.055);
    box(g, 0.022, 0.018, 0.03, -0.1 + i * 0.066, 1.098, -0.1 + (i % 3) * 0.02, metal);
  }
  if (w < 2.2) return;
  // Portátil y una caja de discos.
  box(g, 0.32, 0.015, 0.22, w / 2 - 0.24, 1.02, 0.02, metal);
  box(g, 0.32, 0.22, 0.012, w / 2 - 0.24, 1.13, 0.14, metal).rotation.x = 0.25;
  for (let i = 0; i < 9; i += 1) box(g, 0.022, 0.26, 0.28, -w / 2 + 0.12 + i * 0.026, 1.14, 0, mats.solid([0xb0402e, 0x2e6b7a, 0xe2ddd0, 0x3a2a4a, 0xc9a13f][i % 5]!, 0.7));
}

/** Torre de sonido: graves abajo y agudos arriba. */
function speaker(g: THREE.Group, mats: Materials): void {
  const cabinet = mats.solid(0x17181b, 0.7);
  const cone = mats.solid(0x2c2e33, 0.5);
  const ring = mats.solid(0x4a4d54, 0.4, 0.5);
  const driver = (r: number, x: number, y: number): void => {
    lathe(g, ring, [[0, 0], [r, 0], [r, 0.02], [r * 0.9, 0.024], [0, 0.024]], x, y, 0.275).rotation.x = Math.PI / 2;
    lathe(g, cone, [[r * 0.84, 0.03], [r * 0.3, 0.006], [r * 0.26, 0.03], [0, 0.036]], x, y, 0.275).rotation.x = Math.PI / 2;
  };
  box(g, 0.58, 0.95, 0.54, 0, 0.5, 0, cabinet);
  box(g, 0.5, 0.72, 0.48, 0, 1.36, 0.02, cabinet);
  driver(0.23, 0, 0.32);
  driver(0.23, 0, 0.76);
  driver(0.17, 0, 1.22);
  box(g, 0.34, 0.14, 0.02, 0, 1.58, 0.265, ring);
  box(g, 0.28, 0.09, 0.02, 0, 1.58, 0.272, cone);
  for (const s of [-1, 1]) box(g, 0.02, 0.05, 0.2, s * 0.295, 0.7, 0, ring);
}

/** Construye uno de estos muebles; `false` si no es de aquí. */
export function buildPiece(g: THREE.Group, mats: Materials, piece: string, long: number, seed: number, table: TableStyle): boolean {
  switch (piece) {
    case 'jamones': hams(g, mats, long); break;
    case 'pan': bread(g, mats, long); break;
    case 'cestas': baskets(g, mats); break;
    case 'mesa': dinnerTable(g, mats, table, seed); break;
    case 'mesa larga': longTable(g, mats, long); break;
    case 'reservado': booth(g, mats); break;
    case 'vinos': wineRack(g, mats, long); break;
    case 'chimenea': hearth(g, mats); break;
    case 'cocina': kitchen(g, mats, long); break;
    case 'doblado': foldedWall(g, mats, long); break;
    case 'podio': podium(g, mats); break;
    case 'sofá': sofa(g, mats); break;
    case 'espejo doble': doubleMirror(g, mats); break;
    case 'isla': mirrorIsland(g, mats); break;
    case 'armero': gunCabinet(g, mats, long); break;
    case 'cañas': rods(g, mats, long); break;
    case 'dianas': targets(g, mats, long); break;
    case 'toro': bull(g, mats); break;
    case 'cuadros': pictures(g, mats, seed); break;
    case 'cabina': djBooth(g, mats, long); break;
    case 'altavoz': speaker(g, mats); break;
    case 'maniquí': dressform(g, mats); break;
    default: return false;
  }
  return true;
}
