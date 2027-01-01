import * as THREE from 'three';
import type { PremisesKind } from '../../empire/catalog';
import type { Materials } from '../../render/materials';
import { BENCH, benchesOf, coolerAt, dryerAt, packingAt, pressAt, TABLE, tablesOf, TANK_R, tanksOf, TRAY, traysOf, truckAt } from './layout';

export type Put = (mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => THREE.Mesh;
/** Cilindro de pie, o tumbado a lo largo de X o de Z. */
export type Tube = (mat: THREE.Material, r: number, long: number, x: number, y: number, z: number, lie?: 'x' | 'z' | '') => THREE.Mesh;
type Draw = (put: Put, tube: Tube, mats: Materials, size: { w: number; d: number; h: number }) => void;

/** Lo que da luz propia. */
export const GLOW = {
  white: new THREE.MeshBasicMaterial({ color: 0xfff6e2 }),
  grow: new THREE.MeshBasicMaterial({ color: 0xffd6f4 }),
  amber: new THREE.MeshBasicMaterial({ color: 0xffa23a }),
  screen: new THREE.MeshBasicMaterial({ color: 0x1f3d4a }),
  ink: new THREE.MeshBasicMaterial({ color: 0x8fe0c0 }),
  green: new THREE.MeshBasicMaterial({ color: 0x6fe08a }),
} as const;

/** Carro, escalera y cubo: lo justo. */
const trastero: Draw = (put, tube, mats, { w, d }) => {
  const steel = mats.solid(0xa9afb2, 0.4, 0.6);
  const x = -w / 2 + 0.55;
  const z = -d * 0.42;
  for (const s of [-0.18, 0.18]) put(steel, 0.04, 1.2, 0.04, x, 0.65, z + s);
  for (const y of [0.3, 0.75, 1.2]) put(steel, 0.04, 0.04, 0.4, x, y, z);
  put(steel, 0.32, 0.03, 0.42, x + 0.17, 0.08, z);
  for (const s of [-0.2, 0.2]) tube(mats.solid(0x24282c, 0.8), 0.09, 0.04, x, 0.1, z + s, 'z');
  put(mats.solid(0x9c7a50, 0.95), 0.3, 0.26, 0.36, x + 0.17, 0.23, z);
  tube(mats.solid(0x3a5a7a, 0.6), 0.13, 0.28, x, 0.16, z + 0.75);
};

const cultivo: Draw = (put, tube, mats, { w, d, h }) => {
  const [alu, dark, soil, white] = [mats.solid(0xb4babc, 0.4, 0.6), mats.solid(0x2a2d30, 0.6), mats.solid(0x4a3526, 0.95), mats.solid(0xe6e8e4, 0.5)];
  for (const { x, z } of traysOf({ w, d })) {
    for (const s of [-1, 1]) for (const t of [-1, 1]) put(alu, 0.05, 2.3, 0.05, x + s * (TRAY.w / 2 - 0.03), 1.15, z + t * (TRAY.d / 2 - 0.03));
    put(white, TRAY.w, 0.16, TRAY.d, x, 0.74, z);
    put(soil, TRAY.w - 0.1, 0.04, TRAY.d - 0.1, x, 0.83, z);
    // Pantalla de las lámparas, con su cable.
    put(alu, TRAY.w - 0.2, 0.06, TRAY.d - 0.3, x, 2.22, z);
    for (const s of [-0.5, 0.5]) put(dark, 0.02, h - 2.7, 0.02, x + s, 2.25 + (h - 2.7) / 2, z);
    // Riego.
    for (const s of [-0.45, 0.45]) tube(dark, 0.018, TRAY.d - 0.1, x + s + 0.13, 0.9, z, 'z');
  }
  // Bidón de agua y extractor con su tubo.
  const tank = { x: -w / 2 + 3.3, z: -d + 0.85 };
  tube(mats.solid(0x2f6a8a, 0.5), 0.45, 1.3, tank.x, 0.68, tank.z);
  tube(dark, 0.46, 0.06, tank.x, 1.36, tank.z);
  tube(alu, 0.17, d - 2, -w / 2 + 3.25, h - 0.95, -d / 2, 'z');
  for (const z of [-3.9, -6.8, -9.7]) put(alu, 0.5, 0.35, 0.5, -w / 2 + 3.25, h - 0.95, z);
};

const procesado: Draw = (put, tube, mats, { w, d }) => {
  const [steel, dark, green, cloth] = [mats.solid(0xbfc5c7, 0.3, 0.7), mats.solid(0x2a2d30, 0.6), mats.solid(0x3f6b5a, 0.5, 0.2), mats.cloth(0xe2dcc8)];
  for (const { x, z } of tablesOf({ w, d })) {
    put(steel, TABLE.w, 0.05, TABLE.d, x, 0.9, z);
    put(steel, TABLE.w - 0.16, 0.03, TABLE.d - 0.2, x, 0.3, z);
    for (const s of [-1, 1]) for (const t of [-1, 0, 1]) put(steel, 0.05, 0.9, 0.05, x + s * (TABLE.w / 2 - 0.05), 0.45, z + t * (TABLE.d / 2 - 0.06));
    // Balanza y envasadora en cada mesa.
    put(dark, 0.3, 0.08, 0.3, x, 0.97, z - 1.6);
    put(steel, 0.26, 0.02, 0.26, x, 1.02, z - 1.6);
    put(green, 0.5, 0.22, 0.42, x, 1.04, z + 1.6);
    put(dark, 0.52, 0.04, 0.2, x, 1.17, z + 1.68);
    // Taburetes.
    for (const t of [-0.9, 0.8]) {
      tube(dark, 0.17, 0.05, x + 0.85, 0.62, z + t);
      tube(steel, 0.03, 0.6, x + 0.85, 0.3, z + t);
      tube(steel, 0.16, 0.02, x + 0.85, 0.02, z + t);
    }
  }
  const press = pressAt({ w, d });
  put(green, 1.4, 0.7, 1.2, press.x, 0.36, press.z);
  for (const s of [-0.6, 0.6]) put(green, 0.14, 1.4, 0.3, press.x + s, 1.4, press.z);
  put(green, 1.4, 0.24, 0.4, press.x, 2.1, press.z);
  tube(steel, 0.1, 0.7, press.x, 1.65, press.z);
  put(steel, 0.8, 0.1, 0.6, press.x, 1.28, press.z);
  put(mats.solid(0xe0ae24, 0.6), 1.42, 0.08, 1.22, press.x, 0.74, press.z);
  // Secadero: bastidor con cuerdas.
  const dry = dryerAt({ w, d });
  for (const s of [-1, 1]) for (const t of [-1, 1]) put(steel, 0.05, 2.2, 0.05, dry.x + s * 0.87, 1.1, dry.z + t * 0.5);
  for (const y of [1.25, 2.15]) for (const t of [-0.4, 0, 0.4]) tube(steel, 0.015, 1.74, dry.x, y, dry.z + t, 'x');
  put(cloth, 1.8, 0.02, 1.1, dry.x, 2.22, dry.z);
};

/** Lo que hay sobre las mesas mientras se trabaja. */
export function workshopWork(put: Put, mats: Materials, size: { w: number; d: number }, stage: number, busy: boolean): void {
  const [leaf, pack, foil] = [mats.solid(0x6a8a45, 0.95), mats.solid(0xb08a3a, 0.5), mats.solid(0xd8dcdc, 0.25, 0.3)];
  const dry = dryerAt(size);
  if (stage > 0) for (const y of [1.25, 2.15]) for (const t of [-0.4, 0, 0.4]) for (let k = 0; k < 7; k += 1) put(leaf, 0.13, 0.34 + ((k * 3 + y * 10) % 3) * 0.06, 0.13, dry.x - 0.72 + k * 0.24, y - 0.24, dry.z + t);
  for (const { x, z } of tablesOf(size)) {
    // Montones que bajan y paquetes que suben.
    for (let k = 0; k < 4; k += 1) {
      if (stage === 0) continue;
      if (k >= stage) put(leaf, 0.44, 0.1, 0.38, x - 0.1, 0.97, z - 1.05 + k * 0.6);
      else for (let n = 0; n < 4; n += 1) put(n % 2 ? foil : pack, 0.16, 0.06, 0.22, x - 0.2 + (n % 2) * 0.24, 0.96 + Math.floor(n / 2) * 0.065, z - 1.05 + k * 0.6);
    }
    put(busy ? GLOW.green : mats.solid(0x3a3f42, 0.6), 0.05, 0.03, 0.02, x + 0.16, 1.1, z + 1.83);
  }
  const press = pressAt(size);
  put(busy ? GLOW.green : mats.solid(0x8a2a24, 0.5), 0.09, 0.09, 0.03, press.x + 0.6, 1.5, press.z + 0.17);
  if (stage > 1) put(pack, 0.6, 0.18, 0.44, press.x, 0.88, press.z);
}

const laboratorio: Draw = (put, tube, mats, { w, d, h }) => {
  const [steel, white, dark, blue] = [mats.solid(0xc4cacc, 0.25, 0.75), mats.solid(0xeef0ee, 0.35), mats.solid(0x2a2d30, 0.5), mats.solid(0x3a6a8a, 0.4, 0.3)];
  // Zócalo de azulejo en los muros del laboratorio.
  put(white, 0.02, 2.2, d - 3, -w / 2 + 0.29, 1.1, -d / 2 - 0.8);
  put(white, w - 0.6, 2.2, 0.02, 0, 1.1, -d + 0.29);
  for (const { x, z } of tanksOf({ w, d })) {
    for (let k = 0; k < 3; k += 1) put(steel, 0.08, 0.5, 0.08, x + Math.cos(k * 2.1) * 0.5, 0.25, z + Math.sin(k * 2.1) * 0.5);
    tube(steel, TANK_R, 0.9, x, 0.9, z);
    // Anillo de cristal: dentro se ve el líquido.
    for (const y of [1.36, 1.99]) tube(dark, TANK_R + 0.03, 0.05, x, y, z);
    for (let k = 0; k < 6; k += 1) put(dark, 0.05, 0.6, 0.05, x + Math.cos(k * 1.047) * TANK_R, 1.68, z + Math.sin(k * 1.047) * TANK_R);
    tube(steel, TANK_R, 0.34, x, 2.19, z);
    tube(steel, 0.3, 0.2, x, 2.45, z);
    tube(steel, 0.07, h - 3.3, x, 2.5 + (h - 3.3) / 2, z);
    // Manómetro y mando.
    tube(white, 0.1, 0.04, x + TANK_R + 0.02, 1.05, z + 0.1, 'x');
    put(blue, 0.06, 0.22, 0.22, x + TANK_R + 0.02, 0.75, z + 0.1);
  }
  tube(steel, 0.16, 7, -w / 2 + 1.3, h - 0.8, -7.1, 'z');
  for (const { x, z } of benchesOf({ w, d })) {
    put(white, BENCH.w, 0.84, BENCH.d, x, 0.43, z);
    put(dark, BENCH.w + 0.06, 0.05, BENCH.d + 0.06, x, 0.88, z);
    for (let k = 0; k < 4; k += 1) put(steel, 0.02, 0.03, 0.4, x + BENCH.w / 2 + 0.01, 0.66, z - BENCH.d / 2 + 0.5 + k * 0.8);
    // Estante con frascos.
    for (const t of [-1, 1]) put(steel, 0.04, 0.5, 0.04, x - 0.36, 1.15, z + t * (BENCH.d / 2 - 0.2));
    put(steel, 0.24, 0.03, BENCH.d - 0.3, x - 0.36, 1.38, z);
    for (let k = 0; k < 9; k += 1) tube(k % 3 ? white : mats.solid(0x8a5a2a, 0.3), 0.055, 0.14 + (k % 2) * 0.05, x - 0.36, 1.48 + (k % 2) * 0.025, z - 1.35 + k * 0.34);
    put(dark, 0.34, 0.3, 0.3, x + 0.1, 1.05, z + 1.3);
    put(GLOW.screen, 0.01, 0.16, 0.2, x + 0.275, 1.1, z + 1.3);
  }
  const cool = coolerAt({ w, d });
  put(steel, 1.2, 2, 0.8, cool.x, 1, cool.z);
  put(mats.pane, 1.04, 1.5, 0.02, cool.x, 1.1, cool.z + 0.41);
  put(dark, 0.03, 0.5, 0.05, cool.x + 0.5, 1.1, cool.z + 0.45);
  // Duchas de emergencia y extintor: aquí se trabaja en serio.
  put(mats.solid(0xb0342a, 0.5), 0.2, 0.5, 0.2, cool.x + 1.2, 0.95, -d + 0.42);
};

export function labWork(put: Put, tube: Tube, mats: Materials, size: { w: number; d: number }, stage: number, busy: boolean): void {
  const amber = busy ? GLOW.amber : mats.solid(0xa8641e, 0.3);
  for (const [i, { x, z }] of tanksOf(size).entries()) {
    const full = stage === 0 ? 0 : Math.max(0.12, 0.6 - (i * 0.06 + (stage - 1) * 0.1));
    if (full > 0) tube(amber, TANK_R - 0.06, full, x, 1.38 + full / 2, z);
    put(busy ? GLOW.green : mats.solid(0x8a2a24, 0.5), 0.02, 0.05, 0.05, x + TANK_R + 0.06, 0.8, z + 0.1);
  }
  // Ampollas que se van llenando sobre las mesas.
  for (const { x, z } of benchesOf(size)) for (let k = 0; k < 12; k += 1) {
    const ready = stage > 0 && k < stage * 3;
    tube(ready ? amber : mats.solid(0xd8e2e4, 0.15), 0.035, 0.16, x + 0.02 + (k % 3) * 0.13, 0.99, z - 1.2 + Math.floor(k / 3) * 0.5);
  }
}

const centro: Draw = (put, tube, mats, { w, d }) => {
  const [steel, dark, yellow, card] = [mats.solid(0xa9afb2, 0.4, 0.6), mats.solid(0x24282c, 0.7), mats.solid(0xe0ae24, 0.5), mats.solid(0xa98352, 0.95)];
  // Línea de embalaje con rodillos.
  const pack = packingAt({ w, d });
  for (const s of [-1, 1]) put(steel, 0.05, 0.12, 6, pack.x + s * 0.42, 0.86, pack.z);
  for (let k = 0; k < 26; k += 1) tube(steel, 0.035, 0.8, pack.x, 0.88, pack.z - 2.9 + k * 0.232, 'x');
  for (const t of [-2.7, 0, 2.7]) for (const s of [-0.4, 0.4]) put(steel, 0.06, 0.82, 0.06, pack.x + s, 0.41, pack.z + t);
  for (const [t, size] of [[-2, 0.5], [-0.9, 0.4], [0.6, 0.55]] as const) {
    put(card, size, size * 0.7, size, pack.x, 0.92 + size * 0.35, pack.z + t);
    put(mats.solid(0xd8c8a0, 0.5), 0.07, size * 0.71, size + 0.01, pack.x, 0.92 + size * 0.355, pack.z + t);
  }
  // Carretilla elevadora: horquilla hacia la puerta.
  const { x, z } = truckAt({ w, d });
  put(yellow, 1, 0.55, 1.3, x, 0.55, z - 0.3);
  put(dark, 1.02, 0.5, 0.4, x, 0.6, z - 1);
  put(dark, 0.5, 0.1, 0.45, x, 0.9, z - 0.35);
  put(dark, 0.5, 0.45, 0.1, x, 1.15, z - 0.58);
  for (const s of [-0.45, 0.45]) for (const t of [-0.85, 0.3]) put(dark, 0.05, 1.3, 0.05, x + s, 1.45, z + t);
  put(yellow, 1, 0.05, 1.25, x, 2.1, z - 0.28);
  for (const s of [-0.28, 0.28]) {
    put(steel, 0.08, 2, 0.1, x + s, 1.05, z + 0.5);
    put(steel, 0.12, 0.05, 0.75, x + s, 0.12, z + 0.9);
  }
  for (const s of [-0.48, 0.48]) for (const t of [-0.75, 0.25]) tube(dark, 0.24, 0.16, x + s, 0.24, z + t, 'x');
  tube(dark, 0.14, 0.03, x, 1.15, z + 0.12);
  // Calles pintadas.
  for (const s of [-1, 1]) put(yellow, 0.1, 0.006, d - 2, s * 2.9, 0.03, -d / 2);
  for (let k = 0; k < 3; k += 1) put(mats.solid(0xe8e6dc, 0.8), 1.8, 0.006, 0.1, 0, 0.03, -4 - k * 5);
};

export const gearOf: Readonly<Record<PremisesKind, Draw>> = { trastero, cultivo, procesado, laboratorio, centro };
