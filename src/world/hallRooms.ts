import * as THREE from 'three';
import { localBoard } from '../render/localSigns';
import type { Materials } from '../render/materials';
import { buildPlant } from './kit';
import type { HallDef } from './zone';

/**
 * Interiores públicos: el vestíbulo de la estación y la sala del Palacio de Congresos.
 * En los ejes de la nave: +Z hacia la calle desde la fachada; dentro, z negativa.
 */
type Put = (mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => void;
/** Mueble que estorba: centro, ancho, fondo y alto. */
export type Blocker = readonly [x: number, z: number, w: number, d: number, top: number];

/** Rótulos de dentro. */
const LETTERS = { board: 0x1c2f45, ink: '#f4f1e6', font: 'narrow' } as const;
const AMBER = new THREE.MeshBasicMaterial({ color: 0xffb03a });
const SCREEN = new THREE.MeshBasicMaterial({ color: 0xcfe2ee });

function letters(g: THREE.Group, text: string, wide: number, x: number, y: number, z: number): void {
  const face = localBoard(text, LETTERS, wide, wide / 8);
  if (!face) return;
  face.position.set(x, y, z);
  g.add(face);
}

function plant(g: THREE.Group, mats: Materials, x: number, z: number): void {
  const pot = new THREE.Group();
  buildPlant(pot, mats);
  pot.position.set(x, 0.03, z);
  g.add(pot);
}

/** Taquilla y mostrador: dónde se sienta quien atiende. */
export const deskOf = ({ kind, w, d }: Pick<HallDef, 'kind' | 'w' | 'd'>): { x: number; z: number } => (kind === 'station' ? { x: -w * 0.22, z: -d + 0.85 } : { x: -w / 2 + 2.3, z: -2.6 });

/** Bancos del vestíbulo de la estación: centro de cada uno. */
const BENCHES = [[0.2, 0.42], [0.36, 0.42], [0.2, 0.66], [0.36, 0.66]] as const;

/** Filas de butacas: seis, partidas por un pasillo. */
const ROWS = 6;
const rowZ = (d: number, k: number): number => -d + 7.4 + k * 1.25;
const AISLE = 1.7;
const blockWide = (w: number): number => (w - 0.5 - AISLE - 2.2) / 2;

export function roomBlockers({ kind, w, d }: HallDef): Blocker[] {
  const desk = deskOf({ kind, w, d });
  if (kind === 'station') return [
    [desk.x, desk.z + 0.75, w * 0.36, 0.6, 1.1], [desk.x - w * 0.18, desk.z - 0.05, 0.12, 1.4, 2.3], [desk.x + w * 0.18, desk.z - 0.05, 0.12, 1.4, 2.3],
    ...BENCHES.map(([u, v]): Blocker => [w * u, -d * v, 2.1, 0.6, 0.8]),
    [-w / 2 + 0.7, -d * 0.42, 0.75, 2, 1.9], [w / 2 - 0.7, -0.9, 0.5, 0.5, 1.2], [-w / 2 + 0.7, -0.9, 0.5, 0.5, 1.2],
  ];
  const wide = blockWide(w);
  return [
    [desk.x, desk.z + 0.75, 3, 0.6, 1.1], [0, -d + 2, w - 0.5, 3.4, 0.7], [w / 2 - 0.8, -1, 0.5, 0.5, 1.2],
    ...Array.from({ length: ROWS }, (_, k) => [-1, 1].map((s): Blocker => [s * (AISLE + wide) / 2, rowZ(d, k), wide, 0.62, 0.95])).flat(),
  ];
}

export function furnishRoom(g: THREE.Group, mats: Materials, def: HallDef, put: Put): void {
  if (def.kind === 'station') station(g, mats, def, put);
  else congress(g, mats, def, put);
}

function station(g: THREE.Group, mats: Materials, { w, d, look }: HallDef, put: Put): void {
  const back = -d + 0.25;
  const desk = deskOf({ kind: 'station', w, d });
  const wide = w * 0.36;
  const [steel, dark, wood, trim] = [mats.solid(0xa9afb2, 0.35, 0.6), mats.solid(0x24282c, 0.6), mats.timber(0x8a6238), mats.solid(look.trim, 0.6)];
  // Taquilla: mostrador, cristal con dos ventanillas y cartel.
  put(wood, wide, 1, 0.5, desk.x, 0.5, desk.z + 0.75);
  put(mats.solid(0xe9e5da, 0.3), wide + 0.1, 0.06, 0.66, desk.x, 1.03, desk.z + 0.75);
  for (const s of [-1, 1]) put(trim, 0.12, 2.5, 1.4, desk.x + s * wide * 0.5, 1.25, desk.z - 0.05);
  put(trim, wide + 0.12, 0.5, 0.14, desk.x, 2.5, desk.z + 0.72);
  for (const s of [-1, 0, 1]) put(steel, 0.05, 1.2, 0.05, desk.x + s * wide * 0.48, 1.65, desk.z + 0.72);
  put(mats.pane, wide, 0.75, 0.02, desk.x, 1.87, desk.z + 0.72);
  for (const s of [-1, 1]) {
    put(dark, 0.5, 0.34, 0.04, desk.x + s * wide * 0.3, 1.28, desk.z + 0.62);
    put(steel, 0.12, 0.1, 0.12, desk.x + s * wide * 0.3, 1.1, desk.z + 0.62);
  }
  letters(g, 'BILLETES', 2.4, desk.x, 2.5, desk.z + 0.8);
  // Panel de salidas: filas de letras ámbar.
  const board = w * 0.24;
  put(dark, 4.4, 1.7, 0.12, board, 2.9, back + 0.08);
  letters(g, 'SALIDAS', 2.4, board, 3.5, back + 0.16);
  for (let row = 0; row < 5; row += 1) {
    const y = 3.14 - row * 0.2;
    for (const [from, long] of [[-1.95, 0.4], [-1.35, 0.9 + ((row * 7) % 4) * 0.22], [1, 0.25], [1.5, 0.45]] as const) put(AMBER, long, 0.07, 0.02, board + from + long / 2, y, back + 0.15);
  }
  // Reloj de la estación.
  const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 28), mats.solid(0xf6f4ec, 0.4));
  clock.rotation.x = Math.PI / 2;
  clock.position.set(0, 3.1, back + 0.08);
  g.add(clock);
  for (const [long, turn] of [[0.22, -0.9], [0.32, 0.5]] as const) {
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.035, long, 0.02), dark);
    hand.position.set(Math.sin(turn) * long * 0.45, 3.1 + Math.cos(turn) * long * 0.45, back + 0.14);
    hand.rotation.z = -turn;
    g.add(hand);
  }
  // Bancos de chapa perforada, de cuatro plazas.
  for (const [u, v] of BENCHES) {
    const [x, z] = [w * u, -d * v];
    for (let k = 0; k < 4; k += 1) {
      put(trim, 0.47, 0.05, 0.45, x - 0.78 + k * 0.52, 0.45, z);
      put(trim, 0.47, 0.42, 0.04, x - 0.78 + k * 0.52, 0.7, z - 0.24);
    }
    put(steel, 2.05, 0.05, 0.08, x, 0.38, z);
    for (const s of [-0.8, 0.8]) put(steel, 0.06, 0.4, 0.42, x + s, 0.2, z);
  }
  // Máquinas de bebida y de billetes contra el muro.
  for (const [k, tint] of [0x9a2f2a, 0x2f5f8a].entries()) {
    const z = -d * 0.42 - 0.5 + k;
    put(mats.solid(tint, 0.4, 0.2), 0.7, 1.85, 0.9, -w / 2 + 0.7, 0.95, z);
    put(SCREEN, 0.02, 0.9, 0.6, -w / 2 + 1.06, 1.25, z);
  }
  // Una maleta que alguien ha dejado junto al banco.
  put(mats.cloth(0x3f5a4a), 0.4, 0.55, 0.24, w * 0.2 - 1.3, 0.32, -d * 0.42);
  for (const s of [-1, 1]) plant(g, mats, s * (w / 2 - 0.7), -0.9);
}

function congress(g: THREE.Group, mats: Materials, { w, d, look }: HallDef, put: Put): void {
  const back = -d + 0.25;
  const desk = deskOf({ kind: 'congress', w, d });
  const [wood, pale, dark, cloth] = [mats.timber(0x8a5f3a), mats.solid(0xece9e1, 0.3), mats.solid(0x24282c, 0.6), mats.cloth(look.trim)];
  // Acreditaciones, a la entrada.
  put(wood, 3, 1, 0.55, desk.x, 0.5, desk.z + 0.75);
  put(pale, 3.1, 0.06, 0.7, desk.x, 1.03, desk.z + 0.75);
  put(dark, 0.5, 0.34, 0.04, desk.x - 0.7, 1.26, desk.z + 0.72);
  for (let k = 0; k < 6; k += 1) put(pale, 0.11, 0.015, 0.16, desk.x + 0.2 + k * 0.17, 1.07, desk.z + 0.72);
  letters(g, 'ACREDITACIONES', 2.6, desk.x, 0.6, desk.z + 1.04);
  // Alfombra hasta el escenario.
  put(cloth, AISLE - 0.1, 0.012, d - 4.6, 0, 0.034, -(d - 4) / 2);
  // Escenario con tarima, telón, pantalla, atril y mesa de ponentes.
  put(wood, w - 0.5, 0.65, 3.4, 0, 0.34, -d + 2);
  put(dark, w - 0.5, 0.62, 0.03, 0, 0.32, -d + 3.72);
  for (const s of [-1, 1]) for (let k = 0; k < 7; k += 1) put(cloth, 0.2, 4.2, 0.12 + (k % 2) * 0.1, s * (w / 2 - 0.4 - k * 0.2), 2.75, back + 0.2);
  put(dark, 6.2, 3.3, 0.08, 0, 3.05, back + 0.06);
  put(SCREEN, 5.9, 3, 0.03, 0, 3.05, back + 0.12);
  put(mats.solid(look.trim, 0.6), 5.9, 0.5, 0.02, 0, 4.2, back + 0.15);
  letters(g, 'III JORNADAS DEL JAMÓN', 3.6, 0, 4.2, back + 0.17);
  for (const [k, long] of [2.6, 3.4, 1.9].entries()) put(mats.solid(0x5a6f80, 0.7), long, 0.1, 0.02, -2.3 + long / 2, 3.45 - k * 0.4, back + 0.15);
  put(wood, 0.6, 1.1, 0.45, -w * 0.3, 1.2, -d + 2.7);
  put(dark, 0.03, 0.3, 0.03, -w * 0.3, 1.9, -d + 2.7);
  put(cloth, 3.4, 0.72, 0.7, w * 0.17, 1.02, -d + 2.2);
  for (let k = 0; k < 3; k += 1) {
    put(dark, 0.45, 0.5, 0.06, w * 0.17 - 1.1 + k * 1.1, 1.35, -d + 1.35);
    put(mats.pane, 0.07, 0.2, 0.07, w * 0.17 - 1.1 + k * 1.1, 1.48, -d + 2.2);
  }
  // Butacas.
  const wide = blockWide(w);
  const seats = Math.floor(wide / 0.58);
  for (let k = 0; k < ROWS; k += 1) for (const s of [-1, 1]) {
    const [cx, z] = [s * (AISLE + wide) / 2, rowZ(d, k)];
    for (let i = 0; i < seats; i += 1) {
      const x = cx - wide / 2 + ((i + 0.5) * wide) / seats;
      put(cloth, 0.46, 0.12, 0.46, x, 0.44, z - 0.05);
      put(cloth, 0.46, 0.55, 0.1, x, 0.72, z + 0.22);
      put(dark, 0.4, 0.38, 0.08, x, 0.2, z + 0.1);
    }
    for (let i = 0; i <= seats; i += 1) put(wood, 0.05, 0.06, 0.4, cx - wide / 2 + (i * wide) / seats, 0.64, z);
  }
  plant(g, mats, w / 2 - 0.8, -1);
}
