import * as THREE from 'three';
import type { Materials } from '../../render/materials';
import { buildMirror, buildToilet } from '../homeRooms';
import { box, buildBookshelf, buildDesk, buildPlant, cushion, lathe } from '../kit';
import type { VillaPiece } from './plan';

/**
 * Muebles de las casas de lujo. Todos se construyen centrados en su huella, con la espalda a −Z y el frente a +Z;
 * quien los coloca los gira por cuartos de vuelta.
 */
type Make = VillaPiece['make'];

const CHROME = 0xc9ced1;
const steel = (mats: Materials): THREE.Material => mats.solid(CHROME, 0.22, 0.85);
const black = (mats: Materials): THREE.Material => mats.solid(0x17191b, 0.32, 0.2);
const gold = (mats: Materials): THREE.Material => mats.solid(0xb9924a, 0.3, 0.8);
const stone = (mats: Materials, color = 0xece8e0): THREE.Material => mats.solid(color, 0.16);

/** Los muebles que ya había dan la espalda a −X: se ponen de frente. */
const facing = (build: (g: THREE.Group, mats: Materials) => void): Make => (g, mats) => {
  const inner = new THREE.Group();
  inner.rotation.y = -Math.PI / 2;
  build(inner, mats);
  g.add(inner);
};
export const toilet = facing(buildToilet);
export const mirror = facing(buildMirror);
export const plant: Make = (g, mats) => buildPlant(g, mats);
export const bookshelf = facing((g, mats) => buildBookshelf(g, mats, 0x4a3626));
export const desk = facing((g, mats) => buildDesk(g, mats, 0x4a3626, 0x3c4348));

/** Sofá bajo de módulos, con o sin brazo largo; `w` a lo ancho. */
export const sofa = (w: number, color: number, throwColor: number): Make => (g, mats) => {
  const cloth = mats.cloth(color);
  box(g, w, 0.12, 0.9, 0, 0.14, 0, mats.timber(0x3a2c20));
  cushion(g, cloth, w, 0.2, 0.92, 0, 0.29, 0);
  cushion(g, cloth, w, 0.5, 0.2, 0, 0.56, -0.37);
  for (const s of [-1, 1]) cushion(g, cloth, 0.2, 0.34, 0.92, s * (w / 2 - 0.1), 0.46, 0);
  const seats = Math.round((w - 0.4) / 0.75);
  const each = (w - 0.42) / seats;
  for (let i = 0; i < seats; i += 1) {
    const x = -w / 2 + 0.21 + each * (i + 0.5);
    cushion(g, cloth, each - 0.02, 0.14, 0.68, x, 0.42, 0.1);
    cushion(g, cloth, each - 0.04, 0.36, 0.16, x, 0.66, -0.24).rotation.x = -0.18;
  }
  cushion(g, mats.cloth(throwColor), 0.4, 0.36, 0.13, w / 2 - 0.42, 0.68, -0.08).rotation.set(-0.3, -0.25, 0);
  box(g, 0.5, 0.02, 0.86, -w / 2 + 0.52, 0.5, 0.08, mats.cloth(throwColor));
};

/** Butaca de cuero sobre aro de metal. */
export const armchair = (color: number): Make => (g, mats) => {
  const hide = mats.solid(color, 0.5);
  lathe(g, steel(mats), [[0, 0], [0.3, 0], [0.3, 0.02], [0.04, 0.05], [0.035, 0.26], [0, 0.26]], 0, 0, 0);
  cushion(g, hide, 0.74, 0.18, 0.7, 0, 0.36, 0.02);
  cushion(g, hide, 0.74, 0.58, 0.16, 0, 0.68, -0.3).rotation.x = -0.16;
  for (const s of [-1, 1]) cushion(g, hide, 0.13, 0.3, 0.62, s * 0.34, 0.5, 0);
};

/** Mesa baja de dos alturas, con libros y un cuenco. */
export const coffeeTable: Make = (g, mats) => {
  box(g, 1.3, 0.06, 0.7, 0, 0.33, 0, stone(mats, 0xd9d4ca));
  box(g, 1.1, 0.24, 0.06, 0, 0.16, 0, black(mats));
  box(g, 0.06, 0.24, 0.56, 0, 0.16, 0, black(mats));
  box(g, 0.34, 0.04, 0.24, -0.34, 0.38, 0.06, mats.solid(0x2f4a5c, 0.7));
  box(g, 0.3, 0.035, 0.22, -0.33, 0.418, 0.05, mats.solid(0xc9763f, 0.7));
  lathe(g, mats.solid(0x39434a, 0.25), [[0, 0], [0.07, 0], [0.17, 0.09], [0.155, 0.09], [0.06, 0.02], [0, 0.02]], 0.32, 0.36, -0.06);
};

/** Mueble bajo con el televisor encima. La pantalla la pone aparte `television.ts`. */
export const SCREEN = { w: 1.72, h: 0.97, y: 1.12 } as const;
export const mediaUnit: Make = (g, mats) => {
  box(g, 2.6, 0.34, 0.42, 0, 0.27, 0, mats.timber(0x5d452f));
  box(g, 2.64, 0.03, 0.44, 0, 0.455, 0, stone(mats, 0x2b2e31));
  for (const x of [-0.65, 0, 0.65]) box(g, 0.012, 0.3, 0.01, x, 0.27, 0.212, black(mats));
  box(g, 0.7, 0.02, 0.24, 0, 0.48, 0, black(mats));
  box(g, 0.09, 0.14, 0.04, 0, 0.56, -0.02, black(mats));
  box(g, SCREEN.w + 0.05, SCREEN.h + 0.05, 0.045, 0, SCREEN.y, 0, black(mats));
  box(g, SCREEN.w, SCREEN.h, 0.006, 0, SCREEN.y, 0.0245, mats.solid(0x0d1114, 0.12, 0.25));
  // Barra de sonido y un jarrón.
  box(g, 1, 0.07, 0.09, 0, 0.51, 0.14, mats.solid(0x25282b, 0.8));
  lathe(g, mats.solid(0xb96f4a, 0.5), [[0, 0], [0.06, 0], [0.1, 0.14], [0.045, 0.3], [0.06, 0.36], [0, 0.36]], 1.08, 0.47, 0);
};

/** Lámpara de arco. */
export const arcLamp: Make = (g, mats) => {
  lathe(g, stone(mats, 0x2c2e31), [[0, 0], [0.2, 0], [0.2, 0.06], [0, 0.06]], 0, 0, 0);
  const arc = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.014, 6, 24, Math.PI * 0.72), steel(mats));
  arc.position.set(0.85, 1.15, 0);
  arc.rotation.z = Math.PI * 0.28;
  g.add(arc);
  box(g, 0.028, 1.15, 0.028, 0, 0.6, 0, steel(mats));
  lathe(g, mats.curtain, [[0.2, 0], [0.13, 0.2], [0.02, 0.22]], 1.35, 1.62, 0);
};

export const rug = (w: number, d: number, color: number): Make => (g, mats) => {
  box(g, w, 0.018, d, 0, 0.01, 0, mats.cloth(color));
  for (const s of [-1, 1]) box(g, w - 0.1, 0.02, 0.04, 0, 0.011, s * (d / 2 - 0.16), mats.cloth(0xcfc6b2));
};

/** Mesa de comedor de tablero macizo con sus sillas alrededor. La huella incluye las sillas. */
export const dining = (w: number, seats: number): Make => (g, mats) => {
  const wood = mats.timber(0x6b4c31, 0.45);
  box(g, w, 0.06, 1, 0, 0.74, 0, wood);
  for (const s of [-1, 1]) {
    box(g, 0.08, 0.7, 0.7, s * (w / 2 - 0.3), 0.36, 0, black(mats));
    for (let i = 0; i < seats; i += 1) {
      const x = -w / 2 + (w * (i + 0.5)) / seats;
      const z = s * 0.62;
      cushion(g, mats.cloth(0x8b9196), 0.46, 0.09, 0.44, x, 0.46, z);
      cushion(g, mats.cloth(0x8b9196), 0.46, 0.42, 0.07, x, 0.72, z + s * 0.21);
      for (const u of [-0.18, 0.18]) for (const v of [-0.16, 0.16]) box(g, 0.025, 0.42, 0.025, x + u, 0.21, z + v, black(mats));
    }
  }
  lathe(g, mats.solid(0x4f6a5a, 0.35), [[0, 0], [0.07, 0], [0.12, 0.12], [0.05, 0.28], [0.06, 0.3], [0, 0.3]], 0, 0.77, 0);
  for (let i = 0; i < 7; i += 1) box(g, 0.01, 0.34, 0.01, Math.cos(i * 1.7) * 0.05, 1.18, Math.sin(i * 1.7) * 0.05, mats.solid(0x7a8f5a, 0.8)).rotation.set(Math.sin(i * 1.7) * 0.3, 0, -Math.cos(i * 1.7) * 0.3);
};
/** Tres lámparas colgadas sobre la mesa. */
export const pendants = (w: number, drop: number): Make => (g, mats) => {
  for (const k of [-1, 0, 1]) {
    box(g, 0.012, 2.27 - drop, 0.012, (k * w) / 3, (2.27 + drop) / 2, 0, black(mats));
    lathe(g, black(mats), [[0.14, 0], [0.1, 0.12], [0.02, 0.17], [0, 0.17]], (k * w) / 3, drop - 0.15, 0);
    lathe(g, mats.curtain, [[0, 0], [0.13, 0.005], [0, 0.01]], (k * w) / 3, drop - 0.145, 0);
  }
};

/** Cocina corrida de frentes lisos: encimera de piedra, placa, fregadero y horno. Con `high`, armarios arriba. */
export const kitchenRun = (w: number, front: number, high: boolean, what: 'hob' | 'sink'): Make => (g, mats) => {
  const face = mats.solid(front, 0.35);
  const top = stone(mats);
  box(g, w, 0.1, 0.52, 0, 0.05, -0.02, black(mats));
  box(g, w, 0.78, 0.6, 0, 0.49, 0, face);
  box(g, w + 0.01, 0.04, 0.64, 0, 0.9, 0.01, top);
  const doors = Math.max(1, Math.round(w / 0.6));
  for (let i = 1; i < doors; i += 1) box(g, 0.008, 0.76, 0.01, -w / 2 + (w * i) / doors, 0.49, 0.301, black(mats));
  box(g, w, 0.018, 0.012, 0, 0.84, 0.303, black(mats));
  box(g, w, 0.5, 0.02, 0, 1.17, -0.3, top);
  if (high) {
    box(g, w, 0.66, 0.34, 0, 1.78, -0.14, face);
    box(g, w - 0.1, 0.012, 0.05, 0, 1.445, 0, mats.curtain);
    for (let i = 1; i < doors; i += 1) box(g, 0.008, 0.64, 0.01, -w / 2 + (w * i) / doors, 1.78, 0.032, black(mats));
  }
  if (what === 'hob') {
    box(g, 0.76, 0.012, 0.5, 0, 0.926, 0.01, mats.solid(0x121416, 0.1, 0.2));
    for (const [x, z] of [[-0.2, -0.1], [0.2, -0.1], [-0.2, 0.13], [0.2, 0.13]] as const) lathe(g, mats.solid(0x4a4e52, 0.4), [[0.07, 0], [0.085, 0], [0.085, 0.002], [0.07, 0.002]], x, 0.932, z);
    box(g, 0.6, 0.56, 0.02, 0, 0.48, 0.302, mats.solid(0x1b1e21, 0.12, 0.3));
    box(g, 0.46, 0.02, 0.04, 0, 0.72, 0.33, steel(mats));
    lathe(g, steel(mats), [[0, 0], [0.1, 0], [0.1, 0.12], [0.11, 0.12], [0.02, 0.15], [0, 0.17]], 0.2, 0.934, 0.13);
  } else {
    box(g, 0.66, 0.02, 0.4, 0, 0.912, 0.02, mats.solid(0x8d9296, 0.25, 0.7));
    box(g, 0.58, 0.01, 0.32, 0, 0.918, 0.02, mats.solid(0x565b5f, 0.35, 0.6));
    box(g, 0.03, 0.34, 0.03, 0, 1.08, -0.22, steel(mats));
    box(g, 0.03, 0.03, 0.22, 0, 1.25, -0.12, steel(mats));
  }
};
/** Columna de frigorífico y horno, hasta arriba. */
export const larder = (w: number, front: number): Make => (g, mats) => {
  box(g, w, 2.12, 0.62, 0, 1.08, 0, mats.solid(front, 0.35));
  box(g, w / 2 - 0.02, 1.96, 0.02, -w / 4, 1.1, 0.315, mats.solid(0xa9aeb1, 0.28, 0.75));
  box(g, 0.03, 0.9, 0.04, -0.05, 1.15, 0.345, black(mats));
  box(g, w / 2 - 0.06, 0.56, 0.02, w / 4, 1.3, 0.315, mats.solid(0x16191b, 0.12, 0.3));
  box(g, w / 2 - 0.12, 0.02, 0.04, w / 4, 1.5, 0.34, steel(mats));
  box(g, w / 2 - 0.06, 0.36, 0.02, w / 4, 0.78, 0.315, mats.solid(0x16191b, 0.12, 0.3));
};
/** Isla con vuelo para los taburetes, que van en su espalda. */
export const island = (w: number, front: number, stools: number): Make => (parent, mats) => {
  // Centrada con los taburetes incluidos.
  const g = new THREE.Group();
  g.position.z = 0.16;
  parent.add(g);
  box(g, w, 0.84, 0.62, 0, 0.44, 0.16, mats.solid(front, 0.35));
  box(g, w + 0.06, 0.06, 1, 0, 0.9, 0, stone(mats));
  for (const s of [-1, 1]) box(g, 0.06, 0.9, 0.98, s * (w / 2), 0.45, 0, stone(mats));
  lathe(g, mats.solid(0xd9d2c0, 0.4), [[0, 0], [0.08, 0], [0.18, 0.08], [0.165, 0.08], [0.07, 0.015], [0, 0.015]], w * 0.28, 0.93, 0.1);
  for (const [x, z, c] of [[-0.05, 0.02, 0x8fae3c], [0.05, 0, 0xd1a53a], [0, 0.07, 0x8fae3c]] as const) {
    const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), mats.solid(c, 0.5));
    fruit.position.set(w * 0.28 + x, 1, 0.1 + z);
    g.add(fruit);
  }
  for (let i = 0; i < stools; i += 1) {
    const x = -w / 2 + (w * (i + 0.5)) / stools;
    cushion(g, mats.solid(0x6a4a34, 0.5), 0.38, 0.08, 0.36, x, 0.66, -0.62);
    cushion(g, mats.solid(0x6a4a34, 0.5), 0.38, 0.2, 0.05, x, 0.8, -0.79);
    lathe(g, black(mats), [[0, 0], [0.19, 0], [0.19, 0.02], [0.03, 0.04], [0.025, 0.62], [0, 0.62]], x, 0, -0.62);
  }
};

/** Mueble bar: bajo de madera, balda de botellas con luz detrás y copas colgadas. */
export const barUnit: Make = (g, mats) => {
  const wood = mats.timber(0x4a3424, 0.4);
  box(g, 1.3, 0.9, 0.44, 0, 0.45, 0, wood);
  box(g, 1.36, 0.04, 0.48, 0, 0.92, 0.01, stone(mats, 0x2d3034));
  for (const x of [-0.22, 0.22]) box(g, 0.01, 0.8, 0.01, x, 0.45, 0.222, black(mats));
  box(g, 1.3, 1.02, 0.03, 0, 1.47, -0.2, mats.solid(0x8aa0a6, 0.08, 0.6));
  for (const y of [1.28, 1.66]) box(g, 1.26, 0.022, 0.2, 0, y, -0.1, wood);
  box(g, 1.2, 0.012, 0.02, 0, 1.93, -0.15, mats.curtain);
  const glass = [0x6b3a1c, 0x2f4a2c, 0xa97a34, 0xcfd8d6, 0x7a2f2a, 0x31506a];
  for (const [row, y] of [1.29, 1.67].entries()) for (let i = 0; i < 8; i += 1) {
    const color = glass[(i * 5 + row * 2) % glass.length]!;
    lathe(g, mats.solid(color, 0.14, 0.1), [[0, 0], [0.036, 0], [0.038, 0.16], [0.014, 0.22], [0.014, 0.28], [0, 0.28]], -0.52 + i * 0.148, y, -0.09);
    if ((i + row) % 2 === 0) lathe(g, mats.solid(0xe9e1cb, 0.8), [[0.0385, 0.05], [0.0395, 0.05], [0.0395, 0.12], [0.0385, 0.12]], -0.52 + i * 0.148, y, -0.09);
  }
  // Cubitera, coctelera y dos vasos sobre el mostrador.
  lathe(g, steel(mats), [[0, 0], [0.07, 0], [0.09, 0.15], [0.085, 0.15], [0.06, 0.01], [0, 0.01]], -0.42, 0.94, 0.06);
  lathe(g, steel(mats), [[0, 0], [0.04, 0], [0.045, 0.14], [0.03, 0.18], [0.02, 0.23], [0, 0.23]], 0.44, 0.94, 0.04);
  for (const x of [0.12, 0.24]) lathe(g, mats.solid(0xbfd0d2, 0.06, 0.3), [[0, 0], [0.032, 0], [0.036, 0.09], [0.033, 0.09], [0.03, 0.012], [0, 0.012]], x, 0.94, 0.1);
};

/** Cama grande con cabecero de tela hasta los lados y mesillas. La cabecera queda a −Z. */
export const BED = { top: 0.62, w: 1.8, d: 2.1 } as const;
export const bed = (cover: number, head: number): Make => (g, mats) => {
  const linen = mats.cloth(0xf0ece2);
  box(g, 3.1, 1.15, 0.1, 0, 0.6, -1.08, mats.cloth(head));
  for (let i = -3; i <= 3; i += 1) box(g, 0.012, 1.1, 0.012, i * 0.44, 0.6, -1.028, mats.solid(0x6a5f52, 0.8));
  box(g, 1.86, 0.2, 2.1, 0, 0.2, 0.02, mats.timber(0x4a3626));
  cushion(g, linen, 1.8, 0.28, 2.04, 0, 0.42, 0.02);
  cushion(g, mats.cloth(cover), 1.94, 0.16, 1.42, 0, 0.53, 0.38);
  cushion(g, linen, 1.92, 0.12, 0.3, 0, 0.57, -0.36);
  for (const x of [-0.45, 0.45]) {
    cushion(g, linen, 0.76, 0.18, 0.42, x, 0.64, -0.74).rotation.x = -0.24;
    cushion(g, mats.cloth(head), 0.46, 0.3, 0.14, x * 1.06, 0.74, -0.52).rotation.x = -0.5;
  }
  box(g, 1.9, 0.03, 0.44, 0, 0.625, 0.78, mats.cloth(0x6f6558));
  for (const s of [-1, 1]) {
    box(g, 0.46, 0.34, 0.4, s * 1.26, 0.27, -0.82, mats.timber(0x4a3626));
    box(g, 0.46, 0.012, 0.01, s * 1.26, 0.28, -0.615, gold(mats));
    lathe(g, gold(mats), [[0, 0], [0.07, 0], [0.07, 0.015], [0.01, 0.03], [0.01, 0.22], [0, 0.22]], s * 1.26, 0.44, -0.86);
    lathe(g, mats.curtain, [[0.11, 0], [0.11, 0.17]], s * 1.26, 0.62, -0.86);
  }
};

/** Vestidor abierto: barras con ropa, cajones y zapatos. */
export const wardrobe = (w: number): Make => (g, mats) => {
  const wood = mats.timber(0x8a7358, 0.5);
  box(g, w, 0.03, 0.56, 0, 2.18, 0, wood);
  box(g, w, 0.06, 0.56, 0, 0.03, 0, wood);
  box(g, w, 2.14, 0.02, 0, 1.1, -0.27, wood);
  const bays = Math.round(w / 0.95);
  const wide = w / bays;
  const tints = [0x2b3440, 0x8b2f2c, 0xd8d2c4, 0x49604a, 0x3c5a78, 0x6b5a48, 0x1d1f22, 0xb98a3c, 0x7d8a92];
  for (let i = 0; i <= bays; i += 1) box(g, 0.03, 2.14, 0.56, -w / 2 + wide * i + (i === 0 ? 0.015 : i === bays ? -0.015 : 0), 1.1, 0, wood);
  for (let i = 0; i < bays; i += 1) {
    const x = -w / 2 + wide * (i + 0.5);
    box(g, wide - 0.06, 0.012, 0.02, x, 2.155, 0.2, mats.curtain);
    if (i % 3 === 1) {
      // Cajones abajo y jerséis doblados arriba.
      for (let k = 0; k < 4; k += 1) {
        box(g, wide - 0.06, 0.2, 0.5, x, 0.18 + k * 0.22, 0, wood);
        box(g, 0.16, 0.014, 0.02, x, 0.2 + k * 0.22, 0.26, gold(mats));
      }
      for (const y of [1.02, 1.42, 1.8]) {
        box(g, wide - 0.06, 0.022, 0.5, x, y, 0, wood);
        for (let k = 0; k < 2; k += 1) for (let n = 0; n < 3; n += 1) box(g, 0.3, 0.055, 0.34, x + (k - 0.5) * 0.38, y + 0.04 + n * 0.058, 0.02, mats.cloth(tints[(i * 3 + k * 2 + n + Math.round(y * 5)) % tints.length]!));
      }
      continue;
    }
    box(g, wide - 0.06, 0.02, 0.02, x, 1.98, 0, steel(mats));
    const count = Math.floor((wide - 0.14) / 0.075);
    for (let k = 0; k < count; k += 1) {
      const long = 0.78 + ((k * 5 + i * 3) % 4) * 0.1;
      box(g, 0.045, long, 0.42, x - wide / 2 + 0.1 + k * 0.075, 1.93 - long / 2, 0.01, mats.cloth(tints[(k * 2 + i) % tints.length]!));
    }
    for (let k = 0; k < 3; k += 1) for (const s of [-0.05, 0.05]) box(g, 0.085, 0.07, 0.26, x - 0.27 + k * 0.27 + s, 0.1, 0.06, mats.solid([0x2a2422, 0xe8e6e0, 0x7a4a2c][(k + i) % 3]!, 0.5));
  }
};
/** Espejo de cuerpo entero. */
export const fullMirror: Make = (g, mats) => {
  box(g, 0.8, 1.9, 0.04, 0, 1.02, 0, black(mats));
  box(g, 0.74, 1.84, 0.01, 0, 1.02, 0.024, mats.solid(0xa9c0c6, 0.05, 0.6));
};
export const pouf = (color: number): Make => (g, mats) => {
  cushion(g, mats.cloth(color), 0.9, 0.34, 0.5, 0, 0.24, 0);
  box(g, 0.8, 0.06, 0.4, 0, 0.04, 0, black(mats));
};

/** Armero empotrado: fondo de tela verde con sus soportes y luz. Las armas guardadas las cuelga `gunRack.ts`. */
export const ARMOURY = { w: 1.5, h: 2, d: 0.4 } as const;
/** Soportes: dos por fila. */
export const HOOKS = { x: [-0.3, 0.3], y: [0.78, 1.12, 1.46, 1.76] } as const;
export const armoury: Make = (g, mats) => {
  const frame = mats.timber(0x3a2a1e, 0.45);
  const { w, h, d } = ARMOURY;
  box(g, w, 0.5, d, 0, 0.25, 0, frame);
  for (const x of [-0.37, 0.37]) box(g, 0.68, 0.4, 0.02, x, 0.26, d / 2, mats.timber(0x4d382a, 0.45));
  for (const x of [-0.06, 0.06]) box(g, 0.02, 0.12, 0.03, x, 0.3, d / 2 + 0.02, gold(mats));
  box(g, w, h - 0.5, 0.02, 0, 0.5 + (h - 0.5) / 2, -d / 2 + 0.01, mats.cloth(0x2f4a3c));
  for (const s of [-1, 1]) box(g, 0.05, h - 0.5, d, s * (w / 2 - 0.025), 0.5 + (h - 0.5) / 2, 0, frame);
  box(g, w, 0.07, d, 0, h, 0, frame);
  box(g, w - 0.16, 0.014, 0.03, 0, h - 0.045, 0.1, mats.curtain);
  for (const y of HOOKS.y) for (const x of HOOKS.x) box(g, 0.05, 0.03, 0.09, x, y, -d / 2 + 0.06, gold(mats));
};

/** Ducha de obra: plato, mampara de cristal al frente y a un lado, y rociador. `open` es el lado por el que se entra. */
export const SHOWER = { w: 1.5, d: 1.3, h: 2.05 } as const;
export const shower = (open: 1 | -1): Make => (g, mats) => {
  const { w, d, h } = SHOWER;
  box(g, w, 0.05, d, 0, 0.025, 0, stone(mats, 0x5b6063));
  box(g, 0.5, 0.01, 0.05, 0, 0.054, -d / 2 + 0.16, steel(mats));
  box(g, w, 2.2, 0.03, 0, 1.13, -d / 2 + 0.015, stone(mats, 0x8f9a98));
  // Mampara: cristal al ácido, con un paso por un lado.
  const pane = mats.solid(0xdfe9ea, 0.35);
  for (const [x, wide] of [[-open * 0.36, w - 0.72]] as const) {
    box(g, wide, 0.03, 0.05, x, h, d / 2 - 0.02, steel(mats));
    for (const s of [-1, 1]) box(g, 0.03, h, 0.04, x + s * (wide / 2 - 0.015), h / 2, d / 2 - 0.02, steel(mats));
    box(g, wide - 0.06, 0.55, 0.012, x, 0.32, d / 2 - 0.02, pane);
  }
  box(g, 0.02, 1, 0.02, 0, 1.6, -d / 2 + 0.05, steel(mats));
  box(g, 0.02, 0.02, 0.4, 0, 2.1, -d / 2 + 0.24, steel(mats));
  lathe(g, steel(mats), [[0, 0], [0.14, 0], [0.14, 0.014], [0.02, 0.03], [0, 0.03]], 0, 2.07, -d / 2 + 0.46);
  box(g, 0.18, 0.05, 0.05, 0, 1.12, -d / 2 + 0.06, steel(mats));
  box(g, 0.3, 0.02, 0.1, 0.46, 1.2, -d / 2 + 0.08, steel(mats));
  for (const [x, c] of [[0.37, 0xd8d2c2], [0.46, 0x4f7a78], [0.55, 0xb97f4a]] as const) box(g, 0.05, 0.17, 0.05, x, 1.3, -d / 2 + 0.08, mats.solid(c, 0.4));
};
/** Bañera exenta. */
export const tub: Make = (g, mats) => {
  lathe(g, stone(mats, 0xf4f2ec), [[0, 0], [0.34, 0], [0.36, 0.1], [0.42, 0.56], [0.4, 0.57], [0.36, 0.52], [0.3, 0.14], [0, 0.12]], 0, 0, 0).scale.set(1.95, 1, 0.98);
  box(g, 0.03, 0.86, 0.03, 0.98, 0.43, 0, steel(mats));
  box(g, 0.24, 0.03, 0.03, 0.88, 0.85, 0, steel(mats));
};
/** Lavabo doble con cajones y espejo con luz. */
export const vanity = (w: number): Make => (g, mats) => {
  box(g, w, 0.42, 0.5, 0, 0.62, 0, mats.timber(0x6d5138, 0.5));
  box(g, w, 0.01, 0.01, 0, 0.62, 0.252, black(mats));
  box(g, w + 0.02, 0.05, 0.53, 0, 0.855, 0.005, stone(mats));
  box(g, w - 0.1, 0.9, 0.03, 0, 1.55, -0.235, mats.solid(0xa9c0c6, 0.05, 0.6));
  box(g, w - 0.06, 0.02, 0.04, 0, 2.02, -0.22, mats.curtain);
  for (const s of w > 1.2 ? [-1, 1] : [0]) {
    const x = (s * w) / 4;
    lathe(g, stone(mats, 0xf7f5f0), [[0, 0.01], [0.12, 0.01], [0.2, 0.11], [0.185, 0.11], [0.11, 0.03], [0, 0.03]], x, 0.87, 0.02);
    box(g, 0.025, 0.26, 0.025, x, 1, -0.19, steel(mats));
    box(g, 0.025, 0.025, 0.15, x, 1.12, -0.125, steel(mats));
  }
  for (const k of [0, 1, 2]) box(g, 0.3, 0.05, 0.2, w / 2 - 0.26, 0.36 + k * 0.001 + k * 0.05 - 0.05, 0.02, mats.cloth(k % 2 ? 0xe9e4d8 : 0x7f9a98));
};
/** Cuadro grande para colgar: fondo y tres manchas. */
export const canvas = (w: number, h: number, colors: readonly [number, number, number]): Make => (g, mats) => {
  box(g, w, h, 0.03, 0, 0, 0, black(mats));
  box(g, w - 0.05, h - 0.05, 0.01, 0, 0, 0.018, mats.cloth(colors[0]));
  box(g, w * 0.5, h * 0.3, 0.008, -w * 0.12, h * 0.12, 0.024, mats.cloth(colors[1]));
  box(g, w * 0.34, h * 0.42, 0.008, w * 0.16, -h * 0.13, 0.028, mats.cloth(colors[2]));
};
/** Consola del recibidor con un cuenco para las llaves. */
export const sideboard = (w: number): Make => (g, mats) => {
  box(g, w, 0.05, 0.34, 0, 0.8, 0, mats.timber(0x6b4c31, 0.45));
  for (const s of [-1, 1]) box(g, 0.04, 0.78, 0.32, s * (w / 2 - 0.05), 0.39, 0, black(mats));
  lathe(g, mats.solid(0xb9924a, 0.3, 0.7), [[0, 0], [0.05, 0], [0.12, 0.05], [0.11, 0.05], [0.04, 0.012], [0, 0.012]], -w * 0.25, 0.825, 0);
  lathe(g, mats.solid(0x3b4a52, 0.35), [[0, 0], [0.05, 0], [0.08, 0.16], [0.03, 0.34], [0.04, 0.38], [0, 0.38]], w * 0.24, 0.825, 0);
};
