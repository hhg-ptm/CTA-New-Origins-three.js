import * as THREE from 'three';
import { pieceOf, type Piece } from '../../estate/catalog';
import { mulberry32 } from '../../core/rng';
import { bakeMetricUv, type Materials } from '../../render/materials';
import { buildPlant, cushion, box as boxed, lathe } from '../kit';

/**
 * Los muebles del catálogo. Cada uno se levanta en el centro de su hueco, apoyado en y = 0, con la espalda hacia −Z y mirando a +Z.
 * Nada sale de las medidas del catálogo: por ellas se decide si cabe.
 */
type Draw = (g: THREE.Group, mats: Materials, piece: Piece, tint: number) => void;

/** Pantallas y bombillas: brillan solas. */
const GLOWS = new Map<number, THREE.MeshBasicMaterial>();
const glow = (color: number): THREE.MeshBasicMaterial => {
  let m = GLOWS.get(color);
  if (!m) GLOWS.set(color, m = new THREE.MeshBasicMaterial({ color }));
  return m;
};
const WARM = 0xffe3b0;

const box = (g: THREE.Group, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh => boxed(g, w, h, d, x, y, z, mat);
const tube = (g: THREE.Group, mat: THREE.Material, r: number, long: number, x: number, y: number, z: number, lie: '' | 'x' | 'z' = '', sides = 12): THREE.Mesh => {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, long, sides), mat);
  mesh.position.set(x, y, z);
  if (lie) mesh.rotation[lie === 'x' ? 'z' : 'x'] = Math.PI / 2;
  g.add(mesh);
  return mesh;
};
const legs = (g: THREE.Group, mat: THREE.Material, w: number, d: number, h: number, thick = 0.05): void => {
  for (const x of [-1, 1]) for (const z of [-1, 1]) box(g, mat, thick, h, thick, x * (w / 2 - thick / 2 - 0.02), h / 2, z * (d / 2 - thick / 2 - 0.02));
};
const darker = (color: number, k = 0.75): number => new THREE.Color(color).multiplyScalar(k).getHex();

// ---------------------------------------------------------------- asientos

const sofa = (seats: number, shape: 'soft' | 'tufted' | 'low'): Draw => (g, mats, { w, d, h }, tint) => {
  const fabric = mats.cloth(tint);
  const wood = mats.timber(0x3a2a20);
  const arm = shape === 'low' ? 0.24 : shape === 'tufted' ? 0.2 : 0.16;
  const seat = shape === 'low' ? 0.38 : 0.42;
  legs(g, wood, w - 0.1, d - 0.1, 0.12);
  cushion(g, fabric, w, 0.22, d, 0, 0.2, 0);
  cushion(g, fabric, w, h - 0.16, 0.24, 0, 0.14 + (h - 0.16) / 2, -d / 2 + 0.12);
  for (const s of [-1, 1]) cushion(g, fabric, arm, shape === 'tufted' ? h - 0.2 : 0.5, d - 0.04, s * (w / 2 - arm / 2), shape === 'tufted' ? 0.14 + (h - 0.2) / 2 : 0.35, 0);
  const inner = w - arm * 2;
  for (let i = 0; i < seats; i += 1) {
    const x = -inner / 2 + (i + 0.5) * (inner / seats);
    cushion(g, fabric, inner / seats - 0.015, 0.17, d - 0.26, x, seat - 0.05, 0.09);
    if (shape !== 'tufted') cushion(g, fabric, inner / seats - 0.05, 0.36, 0.17, x, seat + 0.19, -d / 2 + 0.3).rotation.x = -0.16;
  }
  if (shape === 'tufted') {
    const stud = mats.cloth(darker(tint, 0.55));
    for (let row = 0; row < 2; row += 1) for (let i = 0; i < 9 - row; i += 1) box(g, stud, 0.028, 0.028, 0.02, -inner / 2 + 0.1 + (i + row / 2) * ((inner - 0.2) / 8), 0.5 + row * 0.13, -d / 2 + 0.245);
    for (const s of [-1, 1]) tube(g, fabric, 0.11, d - 0.05, s * (w / 2 - 0.11), h - 0.13, 0, 'z', 16);
    tube(g, fabric, 0.11, w, 0, h - 0.11, -d / 2 + 0.12, 'x', 16);
  } else {
    // Dos cojines de otro color.
    for (const s of [-1, 1]) cushion(g, mats.cloth(s < 0 ? 0xe0d3ba : darker(tint, 0.6)), 0.4, 0.38, 0.14, s * (inner / 2 - 0.24), seat + 0.2, -d / 2 + 0.42).rotation.set(-0.3, s * -0.3, 0);
    if (shape === 'low') cushion(g, mats.cloth(0xcfc4ae), 0.62, 0.05, d - 0.3, inner / 2 - 0.3, seat + 0.05, 0.1);
  }
};

const armchair = (shape: 'plain' | 'wing' | 'club'): Draw => (g, mats, { w, d, h }, tint) => {
  const fabric = mats.cloth(tint);
  legs(g, mats.timber(shape === 'wing' ? 0xa8794a : 0x3a2a20), w - 0.14, d - 0.12, 0.17, 0.045);
  cushion(g, fabric, w - 0.06, 0.18, d - 0.04, 0, 0.25, 0);
  cushion(g, fabric, w - 0.34, 0.17, d - 0.2, 0, 0.39, 0.06);
  const back = cushion(g, fabric, w - (shape === 'wing' ? 0.1 : 0.04), h - 0.26, 0.2, 0, 0.24 + (h - 0.26) / 2, -d / 2 + 0.13);
  if (shape === 'wing') {
    back.rotation.x = -0.06;
    for (const s of [-1, 1]) cushion(g, fabric, 0.1, 0.44, 0.3, s * (w / 2 - 0.06), h - 0.34, -d / 2 + 0.24);
    cushion(g, mats.cloth(0xe0d3ba), 0.42, 0.22, 0.12, 0, h - 0.3, -d / 2 + 0.27);
  }
  for (const s of [-1, 1]) cushion(g, fabric, shape === 'club' ? 0.2 : 0.13, shape === 'club' ? 0.46 : 0.34, d - 0.1, s * (w / 2 - (shape === 'club' ? 0.1 : 0.075)), shape === 'club' ? 0.4 : 0.42, 0.02);
};

const silla: Draw = (g, mats, { w, d, h }, tint) => {
  const wood = mats.timber(tint);
  for (const x of [-1, 1]) {
    box(g, wood, 0.035, 0.44, 0.035, x * (w / 2 - 0.03), 0.22, d / 2 - 0.03);
    box(g, wood, 0.035, h, 0.035, x * (w / 2 - 0.03), h / 2, -d / 2 + 0.03);
  }
  box(g, wood, w, 0.035, d - 0.02, 0, 0.455, 0.01);
  for (const y of [0.6, 0.7, 0.8]) box(g, wood, w - 0.06, 0.055, 0.02, 0, y, -d / 2 + 0.03);
  box(g, wood, w - 0.06, 0.025, 0.025, 0, 0.2, d / 2 - 0.03);
};
const acolchada: Draw = (g, mats, { w, d, h }, tint) => {
  const iron = mats.solid(0x24262a, 0.45, 0.5);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const leg = box(g, iron, 0.025, 0.42, 0.025, x * (w / 2 - 0.07), 0.21, z * (d / 2 - 0.09));
    leg.rotation.set(z * -0.1, 0, x * 0.1);
  }
  cushion(g, mats.cloth(tint), w, 0.11, d - 0.04, 0, 0.45, 0.02);
  cushion(g, mats.cloth(tint), w - 0.02, 0.36, 0.09, 0, h - 0.18, -d / 2 + 0.06).rotation.x = -0.1;
};
const taburete: Draw = (g, mats, { w, h }, tint) => {
  const iron = mats.solid(0x24262a, 0.45, 0.5);
  lathe(g, mats.timber(tint), [[0, h - 0.05], [w / 2 - 0.01, h - 0.05], [w / 2, h - 0.02], [w / 2 - 0.02, h], [0, h - 0.01]], 0, 0, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) box(g, iron, 0.022, h - 0.04, 0.022, x * 0.13, (h - 0.04) / 2, z * 0.13);
  for (const s of [-1, 1]) {
    box(g, iron, 0.28, 0.018, 0.018, 0, 0.26, s * 0.13);
    box(g, iron, 0.018, 0.018, 0.28, s * 0.13, 0.26, 0);
  }
};
const banco: Draw = (g, mats, { w, d, h }, tint) => {
  const wood = mats.timber(tint);
  for (let i = 0; i < 4; i += 1) box(g, wood, w, 0.04, d / 4 - 0.012, 0, h - 0.02, -d / 2 + (i + 0.5) * (d / 4));
  legs(g, wood, w - 0.12, d - 0.02, h - 0.04, 0.05);
  box(g, wood, w - 0.2, 0.05, 0.025, 0, h - 0.11, 0);
};
const tumbona: Draw = (g, mats, { w, d, h }, tint) => {
  const wood = mats.timber(0xa8794a);
  for (const s of [-1, 1]) box(g, wood, 0.05, 0.06, d, s * (w / 2 - 0.025), 0.3, 0);
  for (const z of [-d / 2 + 0.2, d / 2 - 0.2]) for (const s of [-1, 1]) box(g, wood, 0.05, 0.3, 0.05, s * (w / 2 - 0.025), 0.15, z);
  cushion(g, mats.cloth(tint), w - 0.08, 0.1, d * 0.64, 0, 0.36, d * 0.18);
  const back = cushion(g, mats.cloth(tint), w - 0.08, 0.1, d * 0.36, 0, 0.5, -d * 0.3);
  back.rotation.x = 0.62;
  cushion(g, mats.cloth(0xf2eee2), w - 0.2, 0.08, 0.2, 0, h - 0.12, -d / 2 + 0.16).rotation.x = 0.62;
};

// ------------------------------------------------------------------- mesas

const mesa = (round = false): Draw => (g, mats, { w, d, h }, tint) => {
  const wood = mats.timber(tint);
  if (round) {
    lathe(g, wood, [[0, h - 0.04], [w / 2 - 0.02, h - 0.04], [w / 2, h - 0.02], [w / 2 - 0.01, h], [0, h]], 0, 0, 0);
    for (let k = 0; k < 3; k += 1) tube(g, wood, 0.022, h - 0.03, Math.cos(k * 2.1) * w * 0.32, (h - 0.03) / 2, Math.sin(k * 2.1) * w * 0.32);
    return;
  }
  box(g, wood, w, 0.045, d, 0, h - 0.0225, 0);
  legs(g, wood, w, d, h - 0.04, 0.06);
  for (const s of [-1, 1]) box(g, wood, w - 0.16, 0.07, 0.02, 0, h - 0.085, s * (d / 2 - 0.06));
};
const marmol: Draw = (g, mats, { w, d, h }, tint) => {
  box(g, mats.flooring('stone', tint), w, 0.05, d, 0, h - 0.025, 0);
  const brass = mats.solid(0xb08d3c, 0.3, 0.8);
  for (const s of [-1, 1]) {
    box(g, brass, 0.03, h - 0.05, 0.03, s * (w / 2 - 0.12), (h - 0.05) / 2, -d / 2 + 0.1);
    box(g, brass, 0.03, h - 0.05, 0.03, s * (w / 2 - 0.12), (h - 0.05) / 2, d / 2 - 0.1);
    box(g, brass, 0.03, 0.03, d - 0.2, s * (w / 2 - 0.12), 0.015, 0);
  }
};
const banquete: Draw = (g, mats, { w, d, h }, tint) => {
  const wood = mats.timber(tint, 0.35);
  box(g, wood, w, 0.05, d, 0, h - 0.025, 0);
  box(g, wood, w - 0.3, 0.09, d - 0.26, 0, h - 0.095, 0);
  for (const s of [-1, 1]) {
    lathe(g, wood, [[0, 0.06], [0.07, 0.06], [0.06, 0.14], [0.11, 0.26], [0.06, 0.42], [0.1, h - 0.12], [0, h - 0.12]], s * (w / 2 - 0.5), 0, 0);
    for (const t of [-1, 1]) box(g, wood, 0.07, 0.07, 0.42, s * (w / 2 - 0.5), 0.06, t * 0.2).rotation.x = t * 0.1;
  }
  box(g, wood, w - 1, 0.06, 0.06, 0, 0.24, 0);
};
const auxiliar: Draw = (g, mats, { w, h }, tint) => {
  const metal = mats.solid(tint, 0.35, 0.6);
  lathe(g, metal, [[0, h - 0.03], [w / 2 - 0.01, h - 0.03], [w / 2, h], [w / 2 - 0.015, h], [w / 2 - 0.02, h - 0.02], [0, h - 0.02]], 0, 0, 0);
  tube(g, metal, 0.018, h - 0.03, 0, h / 2, 0);
  lathe(g, metal, [[0, 0], [w / 2 - 0.05, 0], [w / 2 - 0.06, 0.015], [0, 0.025]], 0, 0, 0);
};
/** Cajones de frente, repartidos en filas y columnas, con su tirador. */
function drawers(g: THREE.Group, mats: Materials, front: THREE.Material, w: number, y0: number, y1: number, z: number, rows: number, cols: number, knob = 0xb08d3c): void {
  const [dw, dh] = [w / cols, (y1 - y0) / rows];
  for (let r = 0; r < rows; r += 1) for (let c = 0; c < cols; c += 1) {
    const [x, y] = [-w / 2 + (c + 0.5) * dw, y0 + (r + 0.5) * dh];
    box(g, front, dw - 0.014, dh - 0.014, 0.02, x, y, z);
    box(g, mats.solid(knob, 0.35, 0.7), Math.min(0.14, dw * 0.3), 0.014, 0.02, x, y + dh * 0.22, z + 0.016);
  }
}
const cajonera = (rows: number, cols: number, foot = 0.1): Draw => (g, mats, { w, d, h }, tint) => {
  const wood = mats.timber(tint);
  box(g, wood, w - 0.02, h - foot - 0.03, d - 0.05, 0, foot + (h - foot - 0.03) / 2, -0.015);
  box(g, wood, w, 0.03, d, 0, h - 0.015, 0);
  legs(g, wood, w, d - 0.03, foot, 0.045);
  drawers(g, mats, mats.timber(tint, 0.5), w - 0.05, foot + 0.01, h - 0.04, d / 2 - 0.035, rows, cols);
};
const consola: Draw = (g, mats, { w, d, h }, tint) => {
  const wood = mats.timber(tint, 0.45);
  box(g, wood, w, 0.035, d, 0, h - 0.018, 0);
  box(g, wood, w - 0.08, 0.12, d - 0.04, 0, h - 0.095, 0);
  drawers(g, mats, wood, w - 0.1, h - 0.15, h - 0.04, d / 2 - 0.015, 1, 2);
  legs(g, wood, w - 0.04, d, h - 0.15, 0.04);
  box(g, wood, w - 0.1, 0.02, d - 0.06, 0, 0.16, 0);
};
function computer(g: THREE.Group, mats: Materials, x: number, y: number, z: number, wide = 0.6): void {
  const dark = mats.solid(0x1b1d20, 0.35, 0.2);
  box(g, dark, wide, wide * 0.58, 0.03, x, y + 0.1 + wide * 0.29, z);
  box(g, glow(0x1f3d4a), wide - 0.04, wide * 0.58 - 0.04, 0.006, x, y + 0.1 + wide * 0.29, z + 0.017);
  for (let i = 0; i < 4; i += 1) box(g, glow(i % 2 ? 0x8fe0c0 : 0xe3b765), wide * (0.3 + (i % 3) * 0.12), 0.014, 0.004, x - wide * 0.12 + (i % 3) * 0.03, y + 0.16 + i * 0.05, z + 0.022);
  box(g, dark, 0.06, 0.12, 0.05, x, y + 0.06, z - 0.02);
  box(g, dark, 0.22, 0.012, 0.16, x, y + 0.006, z - 0.01);
  box(g, dark, 0.4, 0.018, 0.13, x, y + 0.01, z + 0.27);
  box(g, dark, 0.06, 0.022, 0.1, x + 0.3, y + 0.01, z + 0.27);
}
const escritorio: Draw = (g, mats, { w, d }, tint) => {
  const wood = mats.timber(tint);
  box(g, wood, w, 0.04, d, 0, 0.74, 0);
  for (const s of [-1, 1]) box(g, wood, 0.04, 0.72, d - 0.06, s * (w / 2 - 0.05), 0.36, 0);
  box(g, wood, w - 0.12, 0.3, 0.02, 0, 0.55, -d / 2 + 0.06);
  drawers(g, mats, mats.timber(tint, 0.5), 0.36, 0.4, 0.71, d / 2 - 0.05, 2, 1);
  for (const o of g.children.slice(-4)) o.position.x += w / 2 - 0.26;
  computer(g, mats, -0.08, 0.76, -d / 2 + 0.16);
};
const despacho: Draw = (g, mats, { w, d }, tint) => {
  const wood = mats.timber(tint, 0.35);
  box(g, wood, w, 0.05, d, 0, 0.755, 0);
  box(g, mats.solid(0x23382c, 0.6), w * 0.44, 0.008, d * 0.5, 0, 0.784, 0.12);
  for (const s of [-1, 1]) {
    box(g, wood, 0.46, 0.72, d - 0.08, s * (w / 2 - 0.26), 0.36, 0);
    drawers(g, mats, mats.timber(tint, 0.3), 0.42, 0.06, 0.72, d / 2 - 0.035, 3, 1);
    for (const o of g.children.slice(-6)) o.position.x += s * (w / 2 - 0.26);
  }
  box(g, wood, w - 0.9, 0.5, 0.03, 0, 0.47, -d / 2 + 0.08);
  computer(g, mats, -0.3, 0.78, -d / 2 + 0.18, 0.66);
  lathe(g, mats.solid(0xb08d3c, 0.3, 0.8), [[0, 0], [0.08, 0], [0.07, 0.02], [0.012, 0.03], [0.012, 0.26], [0, 0.26]], w / 2 - 0.28, 0.78, -0.1);
  tube(g, mats.solid(0x2f6a4a, 0.25), 0.055, 0.24, w / 2 - 0.28, 1.06, -0.06, 'x');
};

// ------------------------------------------------------------------- camas

const cama = (pillows: number, head: 'plain' | 'walnut' | 'padded'): Draw => (g, mats, { w, d, h }, tint) => {
  const wood = mats.timber(head === 'walnut' ? 0x4a2f20 : 0xa8794a);
  const [inner, top] = [w - (head === 'padded' ? 0.14 : 0.06), head === 'padded' ? 0.6 : 0.54];
  box(g, head === 'padded' ? mats.cloth(darker(tint, 0.6)) : wood, w, 0.24, d - 0.04, 0, 0.24, 0.02);
  legs(g, wood, w - 0.1, d - 0.2, 0.13, 0.07);
  if (head === 'padded') for (let i = 0; i < 4; i += 1) cushion(g, mats.cloth(darker(tint, 0.6)), w / 4 - 0.01, h - 0.2, 0.12, -w / 2 + (i + 0.5) * (w / 4), 0.18 + (h - 0.2) / 2, -d / 2 + 0.07);
  else {
    box(g, wood, w, h - 0.14, 0.06, 0, 0.14 + (h - 0.14) / 2, -d / 2 + 0.035);
    if (head === 'walnut') {
      for (const s of [-1, 1]) lathe(g, wood, [[0, 0], [0.05, 0], [0.05, h - 0.1], [0.07, h - 0.06], [0.03, h], [0, h]], s * (w / 2 - 0.07), 0, -d / 2 + 0.07);
      box(g, mats.timber(0x6e4b30), w - 0.3, h - 0.78, 0.02, 0, h - 0.32, -d / 2 + 0.075);
      box(g, wood, w, 0.34, 0.05, 0, 0.3, d / 2 - 0.025);
    }
  }
  cushion(g, mats.cloth(0xf0eadc), inner, 0.22, d - 0.16, 0, top - 0.12, 0.03);
  // Colcha con embozo vuelto.
  cushion(g, mats.cloth(tint), inner + 0.05, 0.16, d * 0.62, 0, top - 0.04, d * 0.165);
  cushion(g, mats.cloth(0xf6f2e8), inner + 0.03, 0.17, 0.3, 0, top - 0.035, -d * 0.14);
  const pw = Math.min(0.72, (inner - 0.08) / pillows);
  for (let i = 0; i < pillows; i += 1) cushion(g, mats.cloth(0xffffff), pw - 0.04, 0.16, 0.42, (i - (pillows - 1) / 2) * pw, top + 0.08, -d / 2 + 0.36).rotation.x = -0.18;
  if (head !== 'plain') {
    for (let i = 0; i < pillows; i += 1) cushion(g, mats.cloth(darker(tint, 0.8)), 0.42, 0.36, 0.13, (i - (pillows - 1) / 2) * pw, top + 0.17, -d / 2 + 0.6).rotation.x = -0.5;
    cushion(g, mats.cloth(darker(tint, 0.55)), inner + 0.07, 0.05, 0.5, 0, top + 0.045, d / 2 - 0.45);
  }
};

// ------------------------------------------------------------------ guardar

const armario: Draw = (g, mats, { w, d, h }, tint) => {
  const wood = mats.timber(tint);
  box(g, wood, w - 0.04, h - 0.1, d - 0.05, 0, 0.06 + (h - 0.1) / 2, -0.02);
  box(g, wood, w, 0.05, d, 0, h - 0.025, 0);
  box(g, wood, w - 0.06, 0.06, d - 0.1, 0, 0.03, -0.02);
  for (const s of [-1, 1]) {
    const x = (s * (w - 0.06)) / 4;
    box(g, mats.timber(tint, 0.5), (w - 0.07) / 2, h - 0.48, 0.025, x, 0.4 + (h - 0.48) / 2, d / 2 - 0.035);
    box(g, wood, (w - 0.07) / 2 - 0.14, h - 0.66, 0.012, x, 0.4 + (h - 0.48) / 2, d / 2 - 0.02);
    tube(g, mats.solid(0xb08d3c, 0.3, 0.7), 0.009, 0.16, s * 0.04, h * 0.52, d / 2 - 0.01);
  }
  drawers(g, mats, mats.timber(tint, 0.5), w - 0.06, 0.07, 0.38, d / 2 - 0.035, 1, 2);
};
const corredera: Draw = (g, mats, { w, d, h }, tint) => {
  box(g, mats.solid(0xdad6cc, 0.6), w, h, d - 0.06, 0, h / 2, -0.03);
  const face = tint === 0xa8794a ? mats.timber(tint) : mats.solid(tint, 0.35);
  const rail = mats.solid(0xb9bdbf, 0.25, 0.8);
  for (const [i, x] of [-w / 3, 0, w / 3].entries()) {
    const z = d / 2 - (i === 1 ? 0.045 : 0.02);
    box(g, i === 1 ? mats.solid(0xa9c0c6, 0.06, 0.55) : face, w / 3 - 0.01, h - 0.08, 0.02, x, h / 2, z);
    for (const s of [-1, 1]) box(g, rail, 0.014, h - 0.08, 0.026, x + s * (w / 6 - 0.01), h / 2, z);
  }
  for (const y of [0.02, h - 0.02]) box(g, rail, w, 0.035, 0.07, 0, y, d / 2 - 0.035);
};
const GARMENTS = [0x31485c, 0xd8cdb8, 0x6b2f38, 0x2b2d30, 0x4f6152, 0xe9e4d8, 0x8a5a34] as const;
const vestidor: Draw = (g, mats, { w, d, h }, tint) => {
  const metal = mats.solid(tint, 0.35, 0.6);
  for (const x of [-1, 1]) for (const z of [-1, 1]) tube(g, metal, 0.016, h, x * (w / 2 - 0.02), h / 2, z * (d / 2 - 0.03));
  for (const y of [0.14, h - 0.06]) box(g, mats.timber(0xa8794a), w - 0.02, 0.025, d - 0.04, 0, y, 0);
  tube(g, metal, 0.014, w - 0.04, 0, h - 0.3, 0, 'x');
  for (let i = 0; i < 14; i += 1) {
    const x = -w / 2 + 0.14 + i * ((w - 0.28) / 13);
    const long = 0.62 + ((i * 5) % 4) * 0.13;
    cushion(g, mats.cloth(GARMENTS[i % GARMENTS.length]!), 0.06, long, 0.38, x, h - 0.36 - long / 2, 0);
  }
  for (let i = 0; i < 4; i += 1) for (const s of [-1, 1]) cushion(g, mats.solid(GARMENTS[(i * 3) % 7]!, 0.5), 0.09, 0.09, 0.26, -w / 2 + 0.24 + i * 0.36 + s * 0.055, 0.2, 0.02);
  for (let i = 0; i < 3; i += 1) box(g, mats.solid([0xb98a52, 0xe9e4d8, 0x4c5d6b][i]!, 0.9), 0.32, 0.16, 0.34, -w / 2 + 0.3 + i * 0.48, h - 0.01 - 0.0, 0).scale.y = 0.05;
};
/** Una hilera de libros con sus tamaños y alguno caído. */
function books(g: THREE.Group, mats: Materials, from: number, to: number, y: number, z: number, seed: number, tall = 0.27): void {
  const rnd = mulberry32(seed);
  const tones = [0x8b4c3d, 0x45637a, 0x5c7055, 0xa88a4c, 0x6a4a5c, 0xd4c6a4, 0x37474a, 0x9a3f34];
  for (let x = from; ;) {
    const w = 0.022 + rnd() * 0.03;
    if (x + w > to) return;
    const h = tall * (0.72 + rnd() * 0.28);
    box(g, mats.solid(tones[Math.floor(rnd() * tones.length)]!, 0.75), w, h, 0.17, x + w / 2, y + h / 2, z).rotation.z = rnd() > 0.93 ? 0.14 : 0;
    x += w + 0.003;
  }
}
const estanteria: Draw = (g, mats, { w, d, h }, tint) => {
  const wood = mats.timber(tint);
  box(g, wood, w, h, 0.018, 0, h / 2, -d / 2 + 0.01);
  for (const s of [-1, 1]) box(g, wood, 0.03, h, d, s * (w / 2 - 0.015), h / 2, 0);
  for (let i = 0; i <= 5; i += 1) {
    const y = 0.04 + i * ((h - 0.06) / 5);
    box(g, wood, w - 0.04, 0.026, d, 0, y, 0);
    if (i < 5) books(g, mats, -w / 2 + 0.05, i === 2 ? 0.08 : w / 2 - 0.08 - (i % 2) * 0.16, y + 0.014, 0.01, i * 31 + 7);
  }
  lathe(g, mats.solid(0x4f7f86, 0.3), [[0, 0], [0.05, 0], [0.085, 0.1], [0.04, 0.19], [0.05, 0.23], [0, 0.22]], w / 2 - 0.2, 0.05 + 2 * ((h - 0.06) / 5), 0.02);
};
const tubo: Draw = (g, mats, { w, d, h }, tint) => {
  const metal = mats.solid(tint, 0.35, 0.6);
  for (const x of [-1, 1]) for (const z of [-1, 1]) box(g, metal, 0.025, h, 0.025, x * (w / 2 - 0.0125), h / 2, z * (d / 2 - 0.0125));
  for (let i = 0; i < 5; i += 1) {
    const y = 0.12 + i * ((h - 0.16) / 4);
    box(g, mats.timber(0x8a6238), w - 0.01, 0.03, d - 0.01, 0, y, 0);
    if (i === 4) continue;
    if (i % 2) books(g, mats, -w / 2 + 0.05, 0.05, y + 0.015, 0, i * 17 + 3, 0.25);
    else {
      box(g, mats.solid(0x2b2d30, 0.6), 0.34, 0.24, 0.27, -w / 2 + 0.26, y + 0.135, 0);
      lathe(g, mats.solid(0xb0532f, 0.5), [[0, 0], [0.07, 0], [0.1, 0.1], [0.05, 0.2], [0.06, 0.24], [0, 0.23]], 0.12, y + 0.015, 0);
    }
    if (i === 1) lathe(g, mats.solid(0xe9e4d8, 0.4), [[0, 0], [0.06, 0], [0.08, 0.12], [0, 0.13]], 0.34, y + 0.015, 0);
    if (i === 2) box(g, mats.solid(0xd8cdb8, 0.9), 0.3, 0.16, 0.26, 0.42, y + 0.095, 0);
  }
};
const aparador: Draw = (g, mats, { w, d, h }, tint) => {
  const wood = mats.timber(tint);
  box(g, wood, w, h - 0.2, d, 0, 0.2 + (h - 0.2) / 2, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) lathe(g, mats.timber(0x3a2a20), [[0, 0], [0.014, 0], [0.026, 0.2], [0, 0.2]], x * (w / 2 - 0.12), 0, z * (d / 2 - 0.09));
  for (let i = 0; i < 3; i += 1) {
    const x = (i - 1) * (w / 3 - 0.01);
    box(g, mats.timber(tint, 0.5), w / 3 - 0.03, h - 0.27, 0.016, x, 0.2 + (h - 0.2) / 2, d / 2 - 0.004);
    if (i !== 1) for (let k = 0; k < 12; k += 1) box(g, mats.timber(darker(tint, 0.8)), 0.012, h - 0.3, 0.008, x - (w / 3 - 0.08) / 2 + k * ((w / 3 - 0.08) / 11), 0.2 + (h - 0.2) / 2, d / 2 - 0.0005);
  }
};
const vitrina: Draw = (g, mats, { w, d, h }, tint) => {
  const wood = mats.timber(tint, 0.45);
  box(g, wood, w, 0.62, d, 0, 0.37, 0);
  box(g, wood, w, 0.06, d, 0, 0.03, 0);
  drawers(g, mats, wood, w - 0.06, 0.1, 0.66, d / 2 - 0.006, 1, 2);
  box(g, wood, w, h - 0.68, 0.02, 0, 0.68 + (h - 0.68) / 2, -d / 2 + 0.04);
  for (const s of [-1, 1]) for (const z of [-d / 2 + 0.05, d / 2 - 0.05]) box(g, wood, 0.04, h - 0.68, 0.04, s * (w / 2 - 0.02), 0.68 + (h - 0.68) / 2, z);
  box(g, wood, w, 0.05, d, 0, h - 0.025, 0);
  box(g, wood, 0.03, h - 0.7, 0.03, 0, 0.68 + (h - 0.7) / 2, d / 2 - 0.05);
  const china = mats.solid(0xf3efe5, 0.25);
  for (let i = 0; i < 3; i += 1) {
    const y = 0.7 + i * ((h - 0.76) / 3);
    box(g, mats.timber(tint), w - 0.06, 0.018, d - 0.1, 0, y, 0);
    for (let k = 0; k < 4; k += 1) {
      if ((i + k) % 2) lathe(g, china, [[0, 0], [0.03, 0], [0.05, 0.06], [0.045, 0.06], [0, 0.02]], -w / 2 + 0.16 + k * 0.21, y + 0.01, 0.02);
      else lathe(g, mats.solid(0x8fb0c0, 0.1, 0.2), [[0, 0], [0.03, 0], [0.006, 0.01], [0.006, 0.07], [0.032, 0.1], [0.03, 0.16], [0, 0.1]], -w / 2 + 0.16 + k * 0.21, y + 0.01, 0.02);
    }
  }
};

// ----------------------------------------------------------------- aparatos

const tele = (big: boolean): Draw => (g, mats, { w, d, h }, tint) => {
  const wood = mats.timber(tint);
  const dark = mats.solid(0x141619, 0.3, 0.1);
  const base = big ? 0.36 : 0.46;
  box(g, wood, w, base - (big ? 0.1 : 0.08), d, 0, base - (base - (big ? 0.1 : 0.08)) / 2, 0);
  legs(g, mats.solid(0x24262a, 0.5), w - 0.1, d - 0.08, big ? 0.1 : 0.08, 0.05);
  const cells = big ? 3 : 2;
  for (let i = 0; i < cells; i += 1) box(g, mats.timber(tint, 0.5), w / cells - 0.03, base - 0.18, 0.014, -w / 2 + (i + 0.5) * (w / cells), base - (base - 0.08) / 2, d / 2 - 0.003);
  const [sw, sh] = big ? [1.68, 0.96] : [1.04, 0.6];
  const y = Math.min(h - sh / 2, base + 0.06 + sh / 2);
  box(g, dark, sw, sh, 0.045, 0, y, -0.06);
  box(g, glow(0x22384a), sw - 0.03, sh - 0.03, 0.006, 0, y, -0.034);
  // Un partido: césped, líneas y marcador.
  box(g, glow(0x3c7a4a), sw - 0.03, sh * 0.6, 0.004, 0, y - sh * 0.18, -0.03);
  box(g, glow(0xdfe8dc), 0.008, sh * 0.6, 0.004, 0, y - sh * 0.18, -0.027);
  box(g, glow(0xe3b765), sw * 0.2, sh * 0.07, 0.004, -sw * 0.34, y + sh * 0.4, -0.029);
  for (const [u, v, c] of [[-0.3, -0.1, 0xf0f0f0], [-0.12, -0.26, 0xb0382c], [0.1, -0.05, 0xf0f0f0], [0.24, -0.3, 0xb0382c], [0.34, -0.12, 0xf0f0f0]] as const) box(g, glow(c), sw * 0.012, sh * 0.06, 0.004, u * sw, y + v * sh, -0.025);
  for (const s of [-1, 1]) box(g, dark, 0.05, 0.07, 0.2, s * sw * 0.3, base + 0.03, -0.06);
  box(g, dark, big ? 0.9 : 0.3, 0.05, 0.1, big ? 0 : 0.36, base + 0.026, 0.09);
};
const equipo: Draw = (g, mats, { w, d, h }, tint) => {
  const [body, dark, metal] = [mats.timber(tint), mats.solid(0x17181a, 0.5), mats.solid(0xb9bdbf, 0.25, 0.8)];
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.15);
    box(g, body, 0.3, h, d - 0.02, x, h / 2, 0);
    for (const [y, r] of [[0.28, 0.11], [0.56, 0.11], [0.8, 0.045]] as const) {
      const cone = lathe(g, dark, [[0, 0.005], [r * 0.3, 0.012], [r, 0.03], [r + 0.012, 0.03], [r + 0.012, 0], [0, 0]], x, y * (h / 0.98), d / 2 - 0.02);
      cone.rotation.x = Math.PI / 2;
    }
  }
  box(g, dark, w - 0.66, 0.5, d - 0.06, 0, 0.25, 0);
  for (let i = 0; i < 3; i += 1) {
    box(g, metal, w - 0.7, 0.12, 0.012, 0, 0.1 + i * 0.15, d / 2 - 0.028);
    box(g, glow(0x6fe0a0), 0.16, 0.03, 0.004, -0.06, 0.12 + i * 0.15, d / 2 - 0.02);
    tube(g, dark, 0.022, 0.02, 0.15, 0.1 + i * 0.15, d / 2 - 0.016, 'z');
  }
};
const tocadiscos: Draw = (g, mats, { w, d }, tint) => {
  const wood = mats.timber(tint);
  const dark = mats.solid(0x17181a, 0.3);
  for (const y of [0.1, 0.4, 0.68]) box(g, wood, w, 0.025, d, 0, y, 0);
  for (const x of [-w / 2 + 0.013, 0, w / 2 - 0.013]) box(g, wood, 0.025, 0.58, d, x, 0.39, 0);
  legs(g, wood, w - 0.08, d - 0.05, 0.1, 0.04);
  const rnd = mulberry32(11);
  for (const y of [0.115, 0.415]) for (const s of [-1, 0]) for (let i = 0; i < 26; i += 1) box(g, mats.solid([0xc8553a, 0xe9e4d8, 0x3d5f86, 0x2b2d30, 0xd3a640, 0x2f6f5c][Math.floor(rnd() * 6)]!, 0.7), 0.011, 0.245, 0.3, s * (w / 2) + 0.04 + i * 0.0145, y + 0.125, 0.02);
  box(g, wood, 0.48, 0.09, 0.36, -0.12, 0.74, 0);
  tube(g, dark, 0.15, 0.012, -0.17, 0.795, 0, '', 32);
  tube(g, mats.solid(0xc8553a, 0.6), 0.045, 0.014, -0.17, 0.797, 0, '', 20);
  box(g, mats.solid(0xb9bdbf, 0.25, 0.8), 0.01, 0.012, 0.22, 0.03, 0.82, 0.02).rotation.y = 0.35;
};
const billar: Draw = (g, mats, { w, d, h }, tint) => {
  const wood = mats.timber(0x4a2f20, 0.35);
  box(g, mats.cloth(tint), w - 0.22, 0.05, d - 0.22, 0, h - 0.065, 0);
  for (const s of [-1, 1]) {
    box(g, wood, w, 0.14, 0.11, 0, h - 0.07, s * (d / 2 - 0.055));
    box(g, wood, 0.11, 0.14, d, s * (w / 2 - 0.055), h - 0.07, 0);
    box(g, mats.cloth(tint), w - 0.26, 0.035, 0.03, 0, h - 0.03, s * (d / 2 - 0.125));
  }
  for (const x of [-1, 0, 1]) for (const s of [-1, 1]) tube(g, mats.solid(0x101214, 0.8), 0.058, 0.01, x * (w / 2 - 0.12), h - 0.002, s * (d / 2 - 0.115), '', 18);
  box(g, wood, w - 0.3, 0.16, d - 0.3, 0, h - 0.2, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) lathe(g, wood, [[0, 0], [0.07, 0], [0.05, 0.12], [0.09, 0.32], [0.06, h - 0.22], [0, h - 0.22]], x * (w / 2 - 0.3), 0, z * (d / 2 - 0.24));
  const ball = new THREE.SphereGeometry(0.029, 12, 9);
  const tones = [0xf4f0e2, 0xd3a640, 0x2f4f86, 0xb0382c, 0x5a3a6a, 0xd0702c, 0x2f6f4c, 0x7a2f38, 0x17181a];
  tones.forEach((c, i) => {
    const mesh = new THREE.Mesh(ball, mats.solid(c, 0.12));
    const [x, z] = i === 0 ? [-0.55, 0.06] : [0.4 + Math.floor((i - 1) / 3) * 0.06 + ((i * 7) % 3) * 0.1, -0.14 + ((i - 1) % 3) * 0.13];
    mesh.position.set(x, h - 0.011, z);
    g.add(mesh);
  });
  const cue = tube(g, mats.timber(0xd6b88a), 0.011, 1.3, -0.3, h + 0.012, 0.36, 'x');
  cue.rotation.y = 0.14;
};
const cinta: Draw = (g, mats, { w, d, h }) => {
  const [dark, steel, rubber] = [mats.solid(0x2b2d30, 0.5), mats.solid(0xb9bdbf, 0.3, 0.7), mats.solid(0x15161a, 0.95)];
  box(g, dark, w, 0.15, d, 0, 0.1, 0);
  box(g, rubber, w - 0.24, 0.02, d - 0.24, 0, 0.18, 0.06);
  for (const s of [-1, 1]) {
    box(g, steel, w * 0.06, 0.02, d - 0.3, s * (w / 2 - 0.07), 0.185, 0);
    box(g, steel, 0.05, h - 0.2, 0.06, s * (w / 2 - 0.05), h / 2, -d / 2 + 0.16).rotation.x = -0.06;
    tube(g, rubber, 0.02, 0.5, s * (w / 2 - 0.05), 0.98, -d / 2 + 0.42, 'z');
  }
  box(g, dark, w - 0.02, 0.26, 0.05, 0, h - 0.15, -d / 2 + 0.12).rotation.x = -0.3;
  box(g, glow(0x45d0ff), 0.3, 0.1, 0.01, 0, h - 0.12, -d / 2 + 0.16).rotation.x = -0.3;
};
const pesas: Draw = (g, mats, { w, d, h }, tint) => {
  const [iron, pad, steel] = [mats.solid(0x24262a, 0.45, 0.5), mats.solid(tint, 0.5), mats.solid(0xb9bdbf, 0.25, 0.8)];
  cushion(g, pad, 0.28, 0.08, d - 0.1, 0, 0.44, 0.03);
  for (const z of [-0.35, 0.45]) {
    box(g, iron, 0.06, 0.4, 0.06, 0, 0.2, z);
    box(g, iron, 0.5, 0.05, 0.06, 0, 0.025, z);
  }
  for (const s of [-1, 1]) {
    box(g, iron, 0.05, h - 0.14, 0.05, s * 0.34, (h - 0.14) / 2, -0.42);
    box(g, iron, 0.05, 0.05, 0.5, s * 0.34, 0.025, -0.36);
  }
  tube(g, steel, 0.014, w, 0, h - 0.16, -0.4, 'x');
  for (const s of [-1, 1]) for (const [k, r] of [0.16, 0.16, 0.11].entries()) tube(g, iron, r, 0.035, s * (w / 2 - 0.2 + k * 0.045), h - 0.16, -0.4, 'x', 24);
  for (let i = 0; i < 3; i += 1) {
    tube(g, steel, 0.014, 0.18, -w / 2 + 0.2, 0.09, 0.1 + i * 0.2, 'x');
    for (const s of [-1, 1]) tube(g, iron, 0.05 + i * 0.012, 0.06, -w / 2 + 0.2 + s * 0.1, 0.09, 0.1 + i * 0.2, 'x', 16);
  }
};
const arcade: Draw = (g, mats, { w, d, h }, tint) => {
  const body = mats.solid(tint, 0.45);
  const dark = mats.solid(0x17181a, 0.5);
  box(g, body, w, 0.9, d - 0.14, 0, 0.45, -0.07);
  box(g, body, w, h - 0.9, d - 0.4, 0, 0.9 + (h - 0.9) / 2, -0.2);
  box(g, dark, w - 0.08, 0.05, 0.34, 0, 0.94, d / 2 - 0.18).rotation.x = 0.16;
  for (const [i, c] of [0xb0382c, 0xd3a640, 0x2f6f5c, 0xf0f0f0].entries()) tube(g, mats.solid(c, 0.3), 0.022, 0.03, 0.02 + i * 0.07, 0.975, d / 2 - 0.16 + (i % 2) * 0.04, '', 14);
  tube(g, mats.solid(0xb9bdbf, 0.3, 0.7), 0.01, 0.1, -0.2, 1, d / 2 - 0.16);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 9), mats.solid(0xb0382c, 0.25));
  knob.position.set(-0.2, 1.05, d / 2 - 0.16);
  g.add(knob);
  box(g, dark, w - 0.08, 0.5, 0.03, 0, 1.25, 0.02).rotation.x = -0.16;
  box(g, glow(0x1a2450), w - 0.18, 0.4, 0.01, 0, 1.25, 0.042).rotation.x = -0.16;
  for (let i = 0; i < 9; i += 1) box(g, glow([0x6dff9a, 0xff4f8a, 0xffd23f][Math.floor(i / 3)]!), 0.04, 0.03, 0.006, -0.16 + (i % 3) * 0.12, 1.37 - Math.floor(i / 3) * 0.07, 0.068 - Math.floor(i / 3) * 0.011);
  box(g, glow(0xffffff), 0.05, 0.02, 0.006, 0.04, 1.11, 0.028);
  box(g, glow(0xffd23f), w - 0.06, 0.16, 0.02, 0, h - 0.12, 0.012);
  box(g, glow(0xff4f8a), w - 0.24, 0.05, 0.008, 0, h - 0.12, 0.026);
  for (const s of [-1, 1]) box(g, dark, 0.02, h, d - 0.4, s * (w / 2 - 0.01), h / 2, -0.2);
};
const piano: Draw = (g, mats, { w, d, h }, tint) => {
  const lacquer = mats.solid(tint, 0.18);
  box(g, lacquer, w, h - 0.03, 0.32, 0, (h - 0.03) / 2, -d / 2 + 0.16);
  box(g, lacquer, w, 0.03, 0.36, 0, h - 0.015, -d / 2 + 0.18);
  box(g, lacquer, w, 0.1, d - 0.1, 0, 0.62, 0.05);
  for (const s of [-1, 1]) {
    box(g, lacquer, 0.06, 0.22, 0.3, s * (w / 2 - 0.03), 0.7, d / 2 - 0.15);
    box(g, lacquer, 0.05, 0.6, 0.05, s * (w / 2 - 0.05), 0.3, d / 2 - 0.05);
  }
  box(g, mats.solid(0xf4f0e2, 0.2), w - 0.16, 0.02, 0.15, 0, 0.685, d / 2 - 0.1);
  const n = Math.floor((w - 0.16) / 0.036);
  for (let i = 0; i < n; i += 1) if (![2, 6].includes(i % 7)) box(g, mats.solid(0x17181a, 0.3), 0.014, 0.02, 0.09, -(w - 0.16) / 2 + (i + 1) * 0.036, 0.702, d / 2 - 0.13);
  box(g, mats.solid(0xf0ead8, 0.9), 0.36, 0.26, 0.01, 0, 0.94, -d / 2 + 0.345).rotation.x = -0.15;
  for (const x of [-0.06, 0.06]) box(g, mats.solid(0xb08d3c, 0.3, 0.8), 0.05, 0.015, 0.1, x, 0.06, -d / 2 + 0.37);
};

// ------------------------------------------------------------------- luces

const shade = (g: THREE.Group, mats: Materials, tint: number, r0: number, r1: number, high: number, x: number, y: number, z: number): void => {
  lathe(g, mats.cloth(tint), [[r0, 0], [r1, high], [r1 - 0.01, high], [r0 - 0.012, 0], [r0, 0]], x, y, z);
  // Por dentro se ve encendida.
  lathe(g, glow(WARM), [[0, 0.02], [r0 - 0.016, 0.02], [r0 - 0.016, 0.024], [0, 0.024]], x, y, z);
};
const pie: Draw = (g, mats, { h }, tint) => {
  const iron = mats.solid(0x2b2d30, 0.4, 0.6);
  lathe(g, iron, [[0, 0], [0.14, 0], [0.13, 0.02], [0, 0.03]], 0, 0, 0);
  tube(g, iron, 0.012, h - 0.2, 0, (h - 0.2) / 2, 0);
  shade(g, mats, tint, 0.2, 0.13, 0.28, 0, h - 0.28, 0);
};
const arco: Draw = (g, mats, { w, h }, tint) => {
  const metal = mats.solid(tint, 0.25, 0.75);
  lathe(g, mats.flooring('stone', 0xefece6), [[0, 0], [0.16, 0], [0.16, 0.08], [0, 0.08]], -w / 2 + 0.18, 0, 0);
  const path = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-w / 2 + 0.18, 0.06, 0), new THREE.Vector3(-w / 2 + 0.1, h + 0.5, 0), new THREE.Vector3(w / 2 - 0.2, h - 0.42, 0));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(path, 28, 0.013, 8), metal));
  lathe(g, metal, [[0.18, 0], [0.16, 0.08], [0.08, 0.15], [0.02, 0.17], [0.02, 0.16], [0.07, 0.14], [0.15, 0.07], [0.17, 0]], w / 2 - 0.2, h - 0.58, 0);
  lathe(g, glow(WARM), [[0, 0.02], [0.05, 0.03], [0.05, 0.06], [0, 0.08]], w / 2 - 0.2, h - 0.58, 0);
};
const tripode: Draw = (g, mats, { w, h }, tint) => {
  for (let k = 0; k < 3; k += 1) {
    const a = k * 2.094;
    const leg = tube(g, mats.timber(0xa8794a), 0.014, h - 0.3, Math.cos(a) * w * 0.22, (h - 0.3) / 2, Math.sin(a) * w * 0.22);
    leg.rotation.set(Math.sin(a) * -0.2, 0, Math.cos(a) * 0.2);
  }
  shade(g, mats, tint, 0.24, 0.2, 0.3, 0, h - 0.31, 0);
};
const mesaLuz: Draw = (g, mats, { w, h }, tint) => {
  lathe(g, mats.solid(darker(tint), 0.25), [[0, 0], [0.06, 0], [0.075, 0.07], [0.03, 0.16], [0.012, 0.2], [0, 0.2]], 0, 0, 0);
  shade(g, mats, tint, w / 2, w / 2 - 0.045, 0.19, 0, h - 0.2, 0);
};
const flexo: Draw = (g, mats, { h }, tint) => {
  const paint = mats.solid(tint, 0.35, 0.2);
  lathe(g, paint, [[0, 0], [0.085, 0], [0.08, 0.02], [0, 0.03]], 0, 0, -0.03);
  box(g, paint, 0.014, 0.24, 0.014, 0, 0.14, -0.06).rotation.x = -0.25;
  box(g, paint, 0.014, 0.22, 0.014, 0, h - 0.11, -0.03).rotation.x = 0.7;
  const head = lathe(g, paint, [[0.065, 0], [0.05, 0.06], [0.02, 0.09], [0, 0.09]], 0, h - 0.13, 0.05);
  head.rotation.x = -0.3;
  box(g, glow(WARM), 0.06, 0.006, 0.06, 0, h - 0.13, 0.05).rotation.x = -0.3;
};
const colgante: Draw = (g, mats, { w, h }, tint) => {
  tube(g, mats.solid(0x17181a, 0.6), 0.006, h - 0.24, 0, h - (h - 0.24) / 2, 0);
  lathe(g, mats.solid(tint, 0.4), [[w / 2, 0], [w / 2 - 0.03, 0.12], [0.06, 0.24], [0.02, 0.26], [0, 0.26], [0.05, 0.23], [w / 2 - 0.045, 0.115], [w / 2 - 0.01, 0]], 0, 0, 0);
  lathe(g, glow(WARM), [[0, 0.03], [0.06, 0.06], [0.05, 0.12], [0, 0.14]], 0, 0, 0);
  lathe(g, mats.solid(0x17181a, 0.6), [[0, 0], [0.05, 0], [0.05, 0.03], [0, 0.03]], 0, h - 0.03, 0);
};
const bombillas: Draw = (g, mats, { w, h }, tint) => {
  const metal = mats.solid(tint, 0.35, 0.6);
  box(g, metal, w, 0.04, 0.05, 0, h - 0.02, 0);
  for (let i = -1; i <= 1; i += 1) {
    const [x, drop] = [i * (w / 2 - 0.1), 0.02 + Math.abs(i) * 0.14];
    tube(g, mats.solid(0x17181a, 0.6), 0.005, h - drop - 0.22, x, h - (h - drop - 0.22) / 2, 0);
    tube(g, metal, 0.022, 0.08, x, drop + 0.2, 0);
    lathe(g, glow(WARM), [[0, 0], [0.05, 0.03], [0.055, 0.09], [0.02, 0.16], [0, 0.16]], x, drop, 0);
  }
};
const arana: Draw = (g, mats, { w, h }, tint) => {
  const gold = mats.solid(tint, 0.25, 0.8);
  const crystal = mats.solid(0xe4f0f2, 0.05, 0.3);
  tube(g, gold, 0.01, h - 0.4, 0, h - (h - 0.4) / 2, 0);
  lathe(g, gold, [[0, 0.1], [0.05, 0.14], [0.03, 0.22], [0.08, 0.3], [0.03, 0.42], [0, 0.44]], 0, 0, 0);
  for (let k = 0; k < 8; k += 1) {
    const a = (k * Math.PI) / 4;
    const [cx, cz] = [Math.cos(a), Math.sin(a)];
    const r = w / 2 - 0.05;
    const arm = new THREE.QuadraticBezierCurve3(new THREE.Vector3(cx * 0.04, 0.26, cz * 0.04), new THREE.Vector3(cx * r * 0.7, 0.02, cz * r * 0.7), new THREE.Vector3(cx * r, 0.24, cz * r));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(arm, 10, 0.009, 6), gold));
    lathe(g, gold, [[0, 0], [0.035, 0.01], [0.02, 0.02], [0, 0.02]], cx * r, 0.24, cz * r);
    tube(g, mats.solid(0xf4f0e2, 0.5), 0.011, 0.07, cx * r, 0.29, cz * r, '', 8);
    lathe(g, glow(WARM), [[0, 0], [0.014, 0.015], [0.008, 0.04], [0, 0.055]], cx * r, 0.325, cz * r);
    for (const [q, y] of [[1, 0.17], [0.6, 0.06]] as const) lathe(g, crystal, [[0, 0], [0.014, 0.025], [0, 0.055]], cx * r * q, y, cz * r * q);
  }
  lathe(g, crystal, [[0, 0], [0.03, 0.04], [0, 0.1]], 0, 0.01, 0);
};
const plafon: Draw = (g, mats, { w, h }) => {
  lathe(g, mats.solid(0xb9bdbf, 0.3, 0.7), [[0, h], [w / 2, h], [w / 2, h - 0.03], [0, h - 0.03]], 0, 0, 0);
  lathe(g, glow(0xfff3da), [[0, 0], [w / 2 - 0.06, 0.02], [w / 2 - 0.02, h - 0.03], [0, h - 0.03]], 0, 0, 0);
};

// ------------------------------------------------------------------- pared

function frame(g: THREE.Group, mats: Materials, w: number, h: number, d: number, tint: number, x = 0, y = h / 2, rim = 0.035): THREE.Material {
  const wood = tint === 0xb08d3c ? mats.solid(tint, 0.3, 0.75) : mats.timber(tint);
  for (const s of [-1, 1]) {
    box(g, wood, w, rim, d, x, y + s * (h / 2 - rim / 2), 0);
    box(g, wood, rim, h, d, x + s * (w / 2 - rim / 2), y, 0);
  }
  return wood;
}
const campo: Draw = (g, mats, { w, h, d }, tint) => {
  frame(g, mats, w, h, d, tint);
  const flat = (c: number, x0: number, x1: number, y0: number, y1: number, z: number): THREE.Mesh => box(g, mats.solid(c, 0.9), x1 - x0, y1 - y0, 0.006, (x0 + x1) / 2, (y0 + y1) / 2, z);
  const e = w / 2 - 0.03;
  flat(0xe8b878, -e, e, h * 0.42, h - 0.03, 0);
  flat(0xf0d8a0, -e, e, h * 0.42, h * 0.56, 0.003);
  flat(0xb98a3e, -e, e, 0.03, h * 0.42, 0.003);
  flat(0x8f7a3a, -e, e, h * 0.3, h * 0.42, 0.006);
  // Encinas.
  for (const [x, s] of [[-0.28, 1], [0.02, 0.7], [0.14, 0.55], [0.3, 0.9]] as const) {
    box(g, mats.solid(0x4a3524, 0.9), 0.014 * s, 0.1 * s, 0.005, x, h * 0.32 + 0.04 * s, 0.011);
    for (const [u, v, r] of [[0, 0, 0.055], [-0.05, -0.012, 0.04], [0.05, -0.01, 0.042]] as const) tube(g, mats.solid(0x3f5a34, 0.9), r * s, 0.004, x + u * s, h * 0.32 + 0.12 * s + v * s, 0.013, 'z', 14);
  }
  tube(g, mats.solid(0xf6e6b8, 0.9), 0.04, 0.004, w * 0.24, h * 0.72, 0.006, 'z', 20);
};
const abstracto: Draw = (g, mats, { w, h, d }, tint) => {
  frame(g, mats, w, h, d, tint, 0, h / 2, 0.02);
  box(g, mats.solid(0xefe8d8, 0.9), w - 0.03, h - 0.03, 0.01, 0, h / 2, -0.008);
  for (const [x, y, a, b, c] of [[-0.3, 0.55, 0.4, 0.5, 0xb0532f], [0.1, 0.3, 0.5, 0.26, 0x2c3a4f], [0.3, 0.64, 0.34, 0.3, 0xd3a640], [-0.12, 0.2, 0.3, 0.16, 0x9aa88c], [0.42, 0.28, 0.12, 0.4, 0x17181a]] as const) box(g, mats.solid(c, 0.9), a, b, 0.006, x, y * (h / 0.9), 0.002 + Math.abs(x) * 0.01);
  tube(g, mats.solid(0xb0382c, 0.9), 0.1, 0.005, 0.12, h * 0.66, 0.01, 'z', 24);
};
const torre: Draw = (g, mats, { w, h, d }, tint) => {
  frame(g, mats, w, h, d, tint, 0, h / 2, 0.025);
  const s = (c: number, x: number, y: number, a: number, b: number, z: number): THREE.Mesh => box(g, mats.solid(c, 0.9), a, b, 0.005, x, y, z);
  s(0x2c3a5a, 0, h / 2, w - 0.05, h - 0.05, -0.004);
  s(0xd88a5a, 0, h * 0.3, w - 0.05, h * 0.2, 0);
  s(0x1c2030, 0, h * 0.14, w - 0.05, h * 0.22, 0.004);
  s(0x1c2030, -0.03, h * 0.4, 0.14, h * 0.44, 0.004);
  for (let i = 0; i < 4; i += 1) s(0x1c2030, -0.085 + i * 0.037, h * 0.635, 0.02, 0.03, 0.004);
  s(0xe3b765, -0.03, h * 0.5, 0.022, 0.05, 0.008);
  tube(g, mats.solid(0xf0ead0, 0.9), 0.035, 0.004, w * 0.27, h * 0.82, 0.002, 'z', 18);
};
const fotos: Draw = (g, mats, { w, h, d }, tint) => {
  for (const [x, y, a, b, sky, coat] of [[-0.36, 0.42, 0.26, 0.34, 0xbcd0d8, 0xb0532f], [-0.05, 0.46, 0.3, 0.24, 0xe0cfa8, 0x3d5f86], [0.3, 0.38, 0.34, 0.44, 0xc8b8a0, 0x4f6152], [-0.28, 0.12, 0.36, 0.22, 0xa8b89a, 0x8c3f5a], [0.08, 0.16, 0.22, 0.28, 0xd8c8c0, 0x2b2d30]] as const) {
    if (Math.abs(x) + a / 2 > w / 2 || y + b / 2 > h + 0.01) continue;
    frame(g, mats, a, b, d, tint, x, y, 0.018);
    box(g, mats.solid(0xf4f0e6, 0.9), a - 0.02, b - 0.02, 0.006, x, y, -0.008);
    box(g, mats.solid(sky, 0.9), a - 0.07, b - 0.07, 0.006, x, y, -0.003);
    for (const s of a > 0.3 ? [-0.055, 0.055] : [0]) {
      box(g, mats.solid(coat, 0.9), 0.07, 0.07, 0.005, x + s, y - b / 2 + 0.072, 0.002);
      tube(g, mats.solid(0xd6a27a, 0.9), 0.024, 0.005, x + s, y - b / 2 + 0.13, 0.003, 'z', 14);
    }
  }
};
const fotoCoche: Draw = (g, mats, { w, h, d }, tint) => {
  frame(g, mats, w, h, d, tint, 0, h / 2, 0.022);
  box(g, mats.solid(0xf4f0e6, 0.9), w - 0.03, h - 0.03, 0.006, 0, h / 2, -0.006);
  box(g, mats.solid(0xb8c8c8, 0.9), w - 0.1, h - 0.1, 0.005, 0, h / 2, -0.002);
  box(g, mats.solid(0x6a6862, 0.9), w - 0.1, 0.09, 0.005, 0, 0.095, 0.001);
  box(g, mats.solid(0x2f5668, 0.6), 0.28, 0.06, 0.005, 0, 0.16, 0.004);
  box(g, mats.solid(0x2f5668, 0.6), 0.16, 0.05, 0.005, -0.01, 0.21, 0.004);
  for (const s of [-1, 1]) tube(g, mats.solid(0x17181a, 0.8), 0.026, 0.005, s * 0.085, 0.13, 0.007, 'z', 16);
};
const espejo: Draw = (g, mats, { w }, tint) => {
  tube(g, mats.solid(tint, 0.3, 0.7), w / 2, 0.024, 0, w / 2, -0.006, 'z', 40);
  tube(g, mats.solid(0xa9c0c6, 0.05, 0.6), w / 2 - 0.025, 0.026, 0, w / 2, 0.002, 'z', 40);
};
const reloj: Draw = (g, mats, { w }, tint) => {
  const dark = mats.solid(0x17181a, 0.5);
  tube(g, mats.solid(tint, 0.4), w / 2, 0.04, 0, w / 2, 0, 'z', 32);
  tube(g, mats.solid(0xf4f0e6, 0.5), w / 2 - 0.02, 0.042, 0, w / 2, 0.002, 'z', 32);
  for (let k = 0; k < 12; k += 1) box(g, dark, 0.006, 0.02, 0.004, Math.sin((k * Math.PI) / 6) * (w / 2 - 0.04), w / 2 + Math.cos((k * Math.PI) / 6) * (w / 2 - 0.04), 0.024).rotation.z = (-k * Math.PI) / 6;
  box(g, dark, 0.008, 0.08, 0.004, 0.022, w / 2 + 0.03, 0.026).rotation.z = -0.64;
  box(g, dark, 0.006, 0.11, 0.004, -0.045, w / 2 + 0.03, 0.027).rotation.z = 1;
};
const neon: Draw = (g, mats, { w, h }, tint) => {
  const light = glow(tint);
  box(g, mats.solid(0x17181a, 0.5), w, h, 0.016, 0, h / 2, -0.018);
  // Un rayo entre dos barras.
  const bolt = new THREE.CatmullRomCurve3([[0.1, h - 0.05], [-0.08, h * 0.52], [0.06, h * 0.52], [-0.1, 0.05]].map(([x, y]) => new THREE.Vector3(x, y, 0.012)), false, 'catmullrom', 0);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(bolt, 40, 0.011, 8), light));
  for (const s of [-1, 1]) for (const y of [0.1, h / 2, h - 0.1]) tube(g, light, 0.009, w * 0.24, s * w * 0.31, y, 0.012, 'x', 8);
};
const balda: Draw = (g, mats, { w, d }, tint) => {
  box(g, mats.timber(tint), w, 0.03, d, 0, 0.015, 0);
  for (const s of [-1, 1]) box(g, mats.solid(0x24262a, 0.5), 0.02, 0.03, d - 0.02, s * (w / 2 - 0.1), 0.0, 0);
  books(g, mats, -w / 2 + 0.04, w * 0.14, 0.03, 0, 91, 0.25);
  lathe(g, mats.solid(0xb0643f, 0.8), [[0, 0], [0.045, 0], [0.06, 0.09], [0, 0.09]], w * 0.32, 0.03, 0);
  const leaf = mats.solid(0x4f7a3c, 0.6);
  for (let i = 0; i < 9; i += 1) box(g, leaf, 0.02, 0.12, 0.004, w * 0.32 + Math.cos(i * 2.4) * 0.035, 0.17, Math.sin(i * 2.4) * 0.035).rotation.set(Math.sin(i * 2.4) * 0.5, i, -Math.cos(i * 2.4) * 0.5);
};
const guitarra: Draw = (g, mats, { h }, tint) => {
  const body = mats.solid(tint, 0.25);
  const dark = mats.solid(0x17181a, 0.5);
  for (const [y, r] of [[0.19, 0.19], [0.42, 0.145]] as const) tube(g, body, r, 0.075, 0, y, 0, 'z', 32);
  box(g, body, 0.2, 0.2, 0.074, 0, 0.31, 0);
  tube(g, dark, 0.048, 0.078, 0, 0.36, 0, 'z', 24);
  box(g, mats.timber(0x3a2a20), 0.05, h - 0.6, 0.03, 0, 0.5 + (h - 0.6) / 2, 0.03);
  box(g, mats.timber(0x3a2a20), 0.075, 0.13, 0.02, 0, h - 0.065, 0.022);
  box(g, dark, 0.13, 0.02, 0.01, 0, 0.13, 0.042);
  for (let i = 0; i < 4; i += 1) box(g, mats.solid(0xd8dadb, 0.3, 0.8), 0.002, h - 0.22, 0.002, -0.015 + i * 0.01, 0.13 + (h - 0.22) / 2, 0.052);
};

// ------------------------------------------------------------------- suelo

const alfombra = (kind: 'plain' | 'bands' | 'persian' | 'round' | 'mat'): Draw => (g, mats, { w, d }, tint) => {
  const cloth = (c: number): THREE.Material => mats.cloth(c);
  const layer = (c: number, a: number, b: number, k: number, x = 0, z = 0): THREE.Mesh => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(a, 0.006, b), cloth(c));
    mesh.position.set(x, 0.005 + k * 0.0025, z);
    g.add(mesh);
    return mesh;
  };
  if (kind === 'round') {
    for (const [i, r] of [1, 0.86, 0.8, 0.5].entries()) tube(g, cloth(i % 2 ? 0xe9dfca : tint), (w / 2) * r, 0.006, 0, 0.005 + i * 0.0025, 0, '', 48);
    return;
  }
  layer(tint, w, d, 0);
  if (kind === 'mat') return void layer(darker(tint, 0.7), w - 0.08, d - 0.08, 1);
  if (kind === 'plain') {
    layer(0xe9dfca, w - 0.14, d - 0.14, 1);
    layer(tint, w - 0.18, d - 0.18, 2);
  } else if (kind === 'bands') for (let i = 0; i < 7; i += 1) layer(i % 2 ? 0xe9dfca : darker(tint, 0.7), w - 0.1, i % 2 ? 0.05 : 0.11, 1, 0, -d / 2 + 0.2 + i * ((d - 0.4) / 6));
  else {
    layer(0xd8b47a, w - 0.2, d - 0.2, 1);
    layer(darker(tint, 0.6), w - 0.26, d - 0.26, 2);
    layer(0xd8b47a, w - 0.56, d - 0.56, 3);
    layer(tint, w - 0.6, d - 0.6, 4);
    for (const [s, c] of [[0.62, 0xd8b47a], [0.5, 0x2c3a4f], [0.32, 0xe9dfca], [0.18, tint]] as const) layer(c, d * s, d * s, 5 + (0.62 - s) * 6).rotation.y = Math.PI / 4;
    for (const x of [-1, 1]) for (const z of [-1, 1]) layer(0xd8b47a, 0.2, 0.2, 5, x * (w / 2 - 0.5), z * (d / 2 - 0.5)).rotation.y = Math.PI / 4;
    for (let i = 0; i < 18; i += 1) for (const z of [-1, 1]) layer(i % 2 ? 0xe9dfca : 0x2c3a4f, 0.05, 0.05, 3, -w / 2 + 0.24 + i * ((w - 0.48) / 17), z * (d / 2 - 0.2)).rotation.y = Math.PI / 4;
  }
  for (let i = 0; i < Math.floor(d / 0.06); i += 1) for (const s of [-1, 1]) layer(0xe9dfca, 0.03, 0.012, 0, s * (w / 2 - 0.006), -d / 2 + 0.03 + i * 0.06);
};

// ------------------------------------------------------------------ plantas

const pot = (g: THREE.Group, mats: Materials, tint: number, r: number, h: number): void => {
  lathe(g, mats.solid(tint, 0.8), [[0, 0], [r * 0.7, 0], [r, h - 0.03], [r + 0.012, h - 0.03], [r + 0.012, h], [r - 0.02, h], [r - 0.03, h - 0.04], [0, h - 0.04]], 0, 0, 0);
  tube(g, mats.solid(0x3f2f22, 0.95), r - 0.03, 0.01, 0, h - 0.04, 0, '', 16);
};
/** Copa de hojas sueltas repartidas en una bola. */
function crown(g: THREE.Group, mats: Materials, color: number, x: number, y: number, z: number, r: number, count: number, leaf: number, seed: number): void {
  const rnd = mulberry32(seed);
  const shape = new THREE.PlaneGeometry(leaf * 0.5, leaf, 1, 2);
  const p = shape.getAttribute('position');
  for (let k = 0; k < p.count; k += 1) p.setX(k, p.getX(k) * (Math.abs(p.getY(k)) > leaf * 0.4 ? 0.15 : 1));
  shape.computeVertexNormals();
  const back = shape.clone();
  back.index!.array.reverse();
  back.computeVertexNormals();
  const tones = [color, darker(color, 0.82), darker(color, 1.15)].map((c) => mats.solid(c, 0.6));
  for (let i = 0; i < count; i += 1) {
    const [u, a, q] = [rnd() * 2 - 1, rnd() * 6.283, r * (0.55 + 0.45 * Math.cbrt(rnd()))];
    const flat = Math.sqrt(1 - u * u);
    for (const geometry of [shape, back]) {
      const mesh = new THREE.Mesh(geometry, tones[i % 3]!);
      mesh.position.set(x + Math.cos(a) * flat * q, y + u * q, z + Math.sin(a) * flat * q);
      mesh.rotation.set(rnd() * 0.01 + u * -1.1, Math.PI / 2 - a, (i % 7) * 0.25 - 0.75);
      g.add(mesh);
    }
  }
}
const ficus: Draw = (g, mats, { w, h }, tint) => {
  pot(g, mats, tint, 0.17, 0.34);
  const bark = mats.solid(0x6a4f38, 0.9);
  for (let i = 0; i < 3; i += 1) tube(g, bark, 0.014, h * 0.5, Math.cos(i * 2.1) * 0.03, 0.3 + h * 0.25, Math.sin(i * 2.1) * 0.03).rotation.set(Math.sin(i * 2.1) * 0.06, 0, -Math.cos(i * 2.1) * 0.06);
  crown(g, mats, 0x3f6a38, 0, h - w / 2 - 0.02, 0, w / 2 - 0.04, 130, 0.13, 5);
};
const olivo: Draw = (g, mats, { w, h }, tint) => {
  pot(g, mats, tint, 0.25, 0.42);
  const bark = mats.solid(0x7a6a58, 0.95);
  tube(g, bark, 0.04, h * 0.42, 0, 0.38 + h * 0.2, 0).rotation.z = 0.09;
  for (const s of [-1, 1]) tube(g, bark, 0.022, 0.4, s * 0.1 - 0.05, h * 0.68, 0).rotation.z = s * -0.55;
  for (const [x, y, z, r] of [[-0.14, h - 0.36, 0.05, 0.22], [0.14, h - 0.42, -0.08, 0.2], [0, h - 0.24, 0, 0.2]] as const) crown(g, mats, 0x7c8c68, x, y, z, Math.min(r, w / 2 - Math.abs(x) - 0.02), 90, 0.09, Math.round(x * 100) + 40);
};
const jardinera: Draw = (g, mats, { w, d }, tint) => {
  box(g, mats.solid(tint, 0.7), w, 0.4, d, 0, 0.2, 0);
  box(g, mats.solid(0x3f2f22, 0.95), w - 0.06, 0.02, d - 0.06, 0, 0.395, 0);
  for (let i = 0; i < 4; i += 1) crown(g, mats, i % 2 ? 0x6f8f4a : 0x4f7a3c, -w / 2 + 0.2 + i * ((w - 0.4) / 3), 0.58, 0, 0.17, 70, 0.14, i + 60);
  for (let i = 0; i < 12; i += 1) tube(g, mats.solid(i % 2 ? 0xb06aa0 : 0xe9e4d8, 0.7), 0.018, 0.02, -w / 2 + 0.12 + i * ((w - 0.24) / 11), 0.74 + (i % 3) * 0.02, ((i * 5) % 7) * 0.03 - 0.09, '', 8);
};
const cactus: Draw = (g, mats, { h }, tint) => {
  pot(g, mats, tint, 0.066, 0.1);
  const green = mats.solid(0x4f7a4a, 0.7);
  lathe(g, green, [[0, 0.06], [0.032, 0.08], [0.036, 0.16], [0.026, h - 0.02], [0, h]], 0, 0, 0);
  lathe(g, green, [[0, 0], [0.016, 0.01], [0.016, 0.06], [0, 0.07]], 0.045, 0.15, 0);
  tube(g, green, 0.011, 0.04, 0.03, 0.155, 0, 'x', 8);
};
const flores: Draw = (g, mats, { h }, tint) => {
  lathe(g, mats.solid(tint, 0.2), [[0, 0], [0.045, 0], [0.07, 0.08], [0.03, 0.19], [0.04, 0.22], [0.032, 0.22], [0, 0.18]], 0, 0, 0);
  for (let i = 0; i < 9; i += 1) {
    const a = i * 2.4;
    const r = 0.02 + (i % 3) * 0.03;
    const [x, z, y] = [Math.cos(a) * r, Math.sin(a) * r, h - 0.06 - (i % 3) * 0.035];
    tube(g, mats.solid(0x4f7a3c, 0.7), 0.004, y - 0.16, x * 0.7, (y + 0.16) / 2, z * 0.7, '', 5);
    const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.028, 9, 7), mats.solid([0xd86f8a, 0xf0c650, 0xf6f2e8][i % 3]!, 0.7));
    bloom.position.set(x, y, z);
    bloom.scale.y = 0.75;
    g.add(bloom);
  }
};

// ------------------------------------------------------------------ objetos

const plinth = (g: THREE.Group, mats: Materials, w: number, h: number): void => { box(g, mats.solid(0xe4dfd4, 0.6), w, h, w, 0, h / 2, 0); };
const bronce: Draw = (g, mats, { w, h }, tint) => {
  plinth(g, mats, w - 0.02, 0.72);
  const metal = mats.solid(tint, 0.32, 0.75);
  // Una figura que se estira: torso, brazos en arco y cabeza.
  lathe(g, metal, [[0, 0], [0.1, 0], [0.07, 0.06], [0.045, 0.2], [0.075, 0.42], [0.09, 0.56], [0.03, 0.66], [0, 0.68]], 0, 0.72, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), metal);
  head.position.set(0.01, 1.43, 0.02);
  g.add(head);
  for (const s of [-1, 1]) g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(s * 0.06, 1.28, 0), new THREE.Vector3(s * 0.26, 1.45, 0), new THREE.Vector3(s * 0.04, h - 0.04, 0)), 14, 0.02, 8), metal));
};
const aros: Draw = (g, mats, { w, h }, tint) => {
  plinth(g, mats, w - 0.16, 0.5);
  const metal = mats.solid(tint, 0.2, 0.8);
  for (const [r, y, a, b] of [[0.26, h - 0.3, 0.2, 0.3], [0.19, h - 0.56, 1.3, 0.1], [0.14, h - 0.78, 0.5, 0.9]] as const) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.024, 12, 40), metal);
    ring.position.set(0, y, 0);
    ring.rotation.set(b, a, 0);
    g.add(ring);
  }
  tube(g, metal, 0.014, 0.26, 0, 0.62, 0);
};
const caja: Draw = (g, mats, { w, d, h }, tint) => {
  const [body, brass] = [mats.solid(tint, 0.4, 0.3), mats.solid(0xb08d3c, 0.3, 0.8)];
  box(g, body, w, h - 0.06, d - 0.03, 0, 0.06 + (h - 0.06) / 2, -0.015);
  for (const x of [-1, 1]) for (const z of [-1, 1]) tube(g, mats.solid(0x24262a, 0.5), 0.04, 0.06, x * (w / 2 - 0.08), 0.03, z * (d / 2 - 0.1));
  box(g, body, w - 0.1, h - 0.2, 0.03, 0, h / 2 + 0.02, d / 2 - 0.02);
  box(g, brass, w - 0.16, 0.008, 0.032, 0, h - 0.14, d / 2 - 0.018);
  const dial = tube(g, brass, 0.05, 0.03, 0.06, h * 0.58, d / 2 - 0.016, 'z', 24);
  dial.scale.y = 0.9;
  for (let k = 0; k < 3; k += 1) box(g, brass, 0.16, 0.014, 0.014, -0.12, h * 0.44, d / 2 - 0.008).rotation.z = (k * Math.PI) / 3;
  for (const y of [h * 0.3, h * 0.78]) tube(g, brass, 0.014, 0.1, w / 2 - 0.05, y, d / 2 - 0.014);
};
const cesta: Draw = (g, mats, { w, h }, tint) => {
  const straw = mats.solid(0xb98a52, 0.95);
  for (let i = 0; i < 7; i += 1) tube(g, i % 2 ? straw : mats.solid(0xa3763f, 0.95), w / 2 - 0.05 + Math.sin(i * 0.5) * 0.04, 0.052, 0, 0.026 + i * 0.05, 0, '', 24);
  for (let i = 0; i < 3; i += 1) cushion(g, mats.cloth(i === 1 ? 0xe9dfca : darker(tint, 1 - i * 0.12)), 0.3, 0.12, 0.28, (i - 1) * 0.03, h - 0.15 + i * 0.03, (i - 1) * 0.03).rotation.y = i * 0.5;
};
const libros: Draw = (g, mats, { w, d }, tint) => {
  for (let i = 0; i < 4; i += 1) box(g, mats.solid(i === 3 ? tint : [0x8b4c3d, 0x45637a, 0xd4c6a4][i]!, 0.75), w - 0.02 - i * 0.02, 0.036, d - 0.02, 0, 0.018 + i * 0.038, 0).rotation.y = ((i * 7) % 3) * 0.05 - 0.05;
};
const busto: Draw = (g, mats, { h }, tint) => {
  const stone = mats.solid(tint, tint === 0x7a5a34 ? 0.35 : 0.6, tint === 0x7a5a34 ? 0.7 : 0);
  lathe(g, stone, [[0, 0], [0.065, 0], [0.06, 0.025], [0.035, 0.05], [0.04, 0.08], [0, 0.08]], 0, 0, 0);
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.6), stone);
  chest.position.set(0, 0.11, 0);
  chest.scale.set(1, 0.8, 0.62);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.06, 20, 16), stone);
  head.position.set(0, h - 0.085, 0.008);
  head.scale.set(0.85, 1.2, 1);
  g.add(chest, head);
  tube(g, stone, 0.03, 0.08, 0, h - 0.17, 0);
  box(g, stone, 0.016, 0.03, 0.03, 0, h - 0.09, 0.07);
  for (let i = 0; i < 9; i += 1) {
    const curl = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), stone);
    curl.position.set(Math.cos(i * 0.7) * 0.045, h - 0.035 - (i % 2) * 0.02, -0.012 - Math.sin(i * 0.7) * 0.035);
    g.add(curl);
  }
};
const marco: Draw = (g, mats, { w, h }, tint) => {
  const inner = new THREE.Group();
  inner.rotation.x = -0.18;
  inner.position.set(0, 0.004, 0.012);
  g.add(inner);
  frame(inner, mats, w, h - 0.01, 0.016, tint, 0, (h - 0.01) / 2, 0.018);
  box(inner, mats.solid(0xbcd0d8, 0.9), w - 0.03, h - 0.04, 0.004, 0, h / 2, 0);
  for (const s of [-0.03, 0.035]) {
    box(inner, mats.solid(s < 0 ? 0xb0532f : 0x3d5f86, 0.9), 0.05, 0.08, 0.004, s, 0.06, 0.003);
    tube(inner, mats.solid(0xd6a27a, 0.9), 0.017, 0.004, s, 0.115, 0.004, 'z', 12);
  }
};
const trofeo: Draw = (g, mats, { h }, tint) => {
  const metal = mats.solid(tint, 0.2, 0.85);
  box(g, mats.solid(0x2b2018, 0.5), 0.13, 0.06, 0.13, 0, 0.03, 0);
  lathe(g, metal, [[0, 0.06], [0.045, 0.06], [0.014, 0.09], [0.014, 0.15], [0.05, 0.2], [0.07, h], [0.062, h], [0.04, 0.21], [0, 0.19]], 0, 0, 0);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 8, 16), metal);
    ear.position.set(s * 0.062, h - 0.07, 0);
    g.add(ear);
  }
};
const radio: Draw = (g, mats, { w, d, h }, tint) => {
  box(g, mats.timber(tint, 0.35), w, h - 0.02, d, 0, h / 2, 0);
  box(g, mats.cloth(0xc8ac7a), w * 0.5, h * 0.56, 0.006, -w * 0.18, h * 0.52, d / 2 - 0.001);
  box(g, glow(0xffdf9a), w * 0.3, h * 0.24, 0.005, w * 0.27, h * 0.66, d / 2 - 0.001);
  for (const s of [-1, 1]) tube(g, mats.solid(0xb08d3c, 0.3, 0.7), 0.018, 0.016, w * 0.27 + s * 0.035, h * 0.3, d / 2 - 0.006, 'z', 16);
};
const frutero: Draw = (g, mats, { w }, tint) => {
  lathe(g, mats.solid(tint, 0.25), [[0, 0], [0.06, 0], [0.05, 0.015], [w / 2 - 0.02, 0.07], [w / 2 - 0.005, 0.085], [w / 2 - 0.03, 0.075], [0, 0.025]], 0, 0, 0);
  for (const [i, c] of [0xe0832a, 0xb0382c, 0x8faa3a, 0xe0832a, 0xd3a640].entries()) {
    const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.04, 14, 10), mats.solid(c, 0.5));
    fruit.position.set(i === 4 ? 0 : Math.cos(i * 1.57) * 0.058, i === 4 ? 0.118 : 0.075, i === 4 ? 0 : Math.sin(i * 1.57) * 0.058);
    g.add(fruit);
  }
};
const vela: Draw = (g, mats, { h }, tint) => {
  box(g, mats.timber(0x8a6238), 0.21, 0.015, 0.11, 0, 0.008, 0);
  for (const [x, t] of [[-0.065, h - 0.04], [0, h * 0.5], [0.065, h * 0.7]] as const) {
    tube(g, mats.solid(tint, 0.6), 0.024, t - 0.015, x, 0.015 + (t - 0.015) / 2, 0, '', 16);
    lathe(g, glow(0xffc060), [[0, 0], [0.006, 0.008], [0, 0.03]], x, t + 0.003, 0);
  }
};
const ciguena: Draw = (g, mats, { h }, tint) => {
  const [clay, dark, red] = [mats.solid(tint, 0.8), mats.solid(0x2b2d30, 0.8), mats.solid(0xb0532f, 0.7)];
  lathe(g, clay, [[0, 0], [0.055, 0], [0.045, 0.02], [0, 0.025]], 0, 0, 0);
  for (const s of [-1, 1]) tube(g, red, 0.005, 0.15, s * 0.012, 0.09, 0, '', 6);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), clay);
  body.position.set(-0.01, 0.19, 0);
  body.scale.set(1.35, 0.8, 0.8);
  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 9), dark);
  tail.position.set(-0.06, 0.185, 0);
  tail.scale.set(1.2, 0.5, 0.9);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 9), clay);
  head.position.set(0.055, h - 0.03, 0);
  g.add(body, tail, head);
  tube(g, clay, 0.011, 0.13, 0.045, 0.265, 0, '', 8).rotation.z = -0.12;
  tube(g, red, 0.005, 0.05, 0.08, h - 0.04, 0, 'x', 6).rotation.z = 1.35;
};

// ------------------------------------------------------ lo que viene puesto

const TILES: Readonly<Record<number, number>> = { 0xe6e1d3: 0x9fb8b8, 0x8fa08a: 0xe6dfcc, 0x55708a: 0xd8d2c0, 0x2b2d30: 0xb9b5ac, 0x9a6a3f: 0xd8d2c0 };
const cocina: Draw = (g, mats, { w, d, h }, tint) => {
  const front = tint === 0x9a6a3f ? mats.timber(tint) : mats.solid(tint, 0.45);
  const [top, dark, metal] = [mats.flooring('stone', tint === 0x2b2d30 ? 0xefece6 : 0x6a655e), mats.solid(0x17181a, 0.2, 0.2), mats.solid(0xb9bdbf, 0.25, 0.8)];
  box(g, dark, w - 0.02, 0.1, d - 0.1, 0, 0.05, -0.04);
  box(g, front, w, h - 0.14, d - 0.06, 0, 0.1 + (h - 0.14) / 2, -0.02);
  box(g, top, w, 0.04, d, 0, h - 0.02, 0);
  const n = Math.round(w / 0.5);
  for (let i = 0; i < n; i += 1) {
    const x = -w / 2 + (i + 0.5) * (w / n);
    if (i === 1) {
      box(g, dark, w / n - 0.02, h - 0.32, 0.02, x, 0.44, d / 2 - 0.045);
      box(g, metal, w / n - 0.1, 0.016, 0.03, x, h - 0.2, d / 2 - 0.03);
      box(g, glow(0xffb060), w / n - 0.16, 0.2, 0.004, x, 0.42, d / 2 - 0.034);
    } else {
      box(g, front, w / n - 0.012, h - 0.17, 0.018, x, 0.1 + (h - 0.16) / 2, d / 2 - 0.046);
      box(g, metal, 0.14, 0.012, 0.016, x, h - 0.12, d / 2 - 0.03);
    }
  }
  // Placa, fregadero con grifo y peto alicatado.
  const hob = -w / 2 + 1.5 * (w / n);
  box(g, dark, 0.5, 0.008, 0.42, hob, h + 0.004, 0);
  for (const s of [-1, 1]) for (const t of [-1, 1]) tube(g, mats.solid(0x4a2a24, 0.4), 0.06 + (s + t) * 0.008, 0.004, hob + s * 0.12, h + 0.009, t * 0.1, '', 24);
  const sink = w / 2 - 0.55;
  box(g, metal, 0.5, 0.012, 0.38, sink, h + 0.002, 0);
  box(g, mats.solid(0x7d8285, 0.3, 0.7), 0.42, 0.004, 0.3, sink, h + 0.009, 0.01);
  tube(g, metal, 0.011, 0.24, sink, h + 0.12, -0.2);
  tube(g, metal, 0.009, 0.16, sink, h + 0.24, -0.13, 'z');
  // Cacharros.
  lathe(g, mats.solid(0xb0382c, 0.3), [[0, 0], [0.09, 0], [0.095, 0.1], [0.085, 0.1], [0, 0.09]], hob + 0.12, h + 0.01, -0.1);
  for (const [i, c] of [0xd8cdb8, 0x8fa08a, 0xb98a52].entries()) lathe(g, mats.solid(c, 0.4), [[0, 0], [0.045, 0], [0.045, 0.13 - i * 0.02], [0.02, 0.15 - i * 0.02], [0, 0.15 - i * 0.02]], (hob + sink) / 2 - 0.1 + i * 0.1, h, -d / 2 + 0.09);
};
/** Lo que cuelga del muro con la cocina: se quita con él. */
export const cocinaAlta: Draw = (g, mats, { w, h }, tint) => {
  const front = tint === 0x9a6a3f ? mats.timber(tint) : mats.solid(tint, 0.45);
  box(g, mats.solid(TILES[tint] ?? 0xd8d2c0, 0.25), w, 0.56, 0.012, 0, h + 0.28, -0.3);
  const n = Math.round(w / 0.5);
  for (let i = 0; i < n; i += 1) {
    const x = -w / 2 + (i + 0.5) * (w / n);
    if (i === 1) {
      box(g, mats.solid(0xb9bdbf, 0.25, 0.8), 0.46, 0.06, 0.4, x, 1.5, -0.1);
      box(g, mats.solid(0xb9bdbf, 0.25, 0.8), 0.22, 0.66, 0.22, x, 1.86, -0.18);
      continue;
    }
    box(g, front, w / n - 0.008, 0.66, 0.32, x, 1.86, -0.15);
    box(g, mats.solid(0xb9bdbf, 0.25, 0.8), 0.1, 0.012, 0.014, x, 1.57, 0.018);
  }
};
const nevera: Draw = (g, mats, { w, d, h }, tint) => {
  const steel = mats.solid(tint, 0.3, tint === 0xb9bdbf ? 0.6 : 0.1);
  box(g, steel, w, h - 0.04, d - 0.06, 0, 0.04 + (h - 0.04) / 2, -0.03);
  for (const [y, t] of [[0.04 + 0.33, 0.64], [0.72 + (h - 0.74) / 2, h - 0.76]] as const) {
    box(g, steel, w - 0.01, t, 0.05, 0, y, d / 2 - 0.035);
    tube(g, mats.solid(0x8d9296, 0.25, 0.8), 0.011, Math.min(0.46, t * 0.6), -w / 2 + 0.06, y, d / 2 - 0.0, '', 10).position.z = d / 2 - 0.006;
  }
  for (const [x, y, c] of [[0.1, 1.5, 0xb0382c], [0.18, 1.38, 0xd3a640], [0.02, 1.34, 0x3d5f86]] as const) box(g, mats.solid(c, 0.6), 0.05, 0.05, 0.004, x, y, d / 2 - 0.008);
};
const isla: Draw = (g, mats, { w, d, h }, tint) => {
  box(g, tint === 0x9a6a3f ? mats.timber(tint) : mats.solid(tint, 0.45), w - 0.12, h - 0.06, d - 0.3, 0, (h - 0.06) / 2, -0.09);
  box(g, mats.flooring('stone', 0xefece6), w, 0.06, d, 0, h - 0.03, 0);
  drawers(g, mats, tint === 0x9a6a3f ? mats.timber(tint) : mats.solid(tint, 0.4), w - 0.16, 0.08, h - 0.08, d / 2 - 0.235, 2, 4);
};
const retrete: Draw = (g, mats, { d, h }) => {
  const china = mats.solid(0xf5f3ec, 0.16);
  box(g, china, 0.38, 0.38, 0.18, 0, h - 0.21, -d / 2 + 0.09);
  box(g, china, 0.4, 0.03, 0.2, 0, h - 0.015, -d / 2 + 0.1);
  box(g, mats.solid(0xb9bdbf, 0.22, 0.85), 0.05, 0.012, 0.05, 0, h + 0.002, -d / 2 + 0.1);
  lathe(g, china, [[0, 0], [0.12, 0], [0.1, 0.14], [0.19, 0.38], [0.19, 0.41], [0, 0.41]], 0, 0, 0.1).scale.z = 1.15;
  lathe(g, mats.solid(0xe4dfd2, 0.35), [[0, 0.41], [0.195, 0.41], [0.195, 0.44], [0, 0.445]], 0, 0, 0.1).scale.z = 1.15;
};
const lavabo = (cols: number): Draw => (g, mats, { w, d, h }, tint) => {
  const china = mats.solid(0xf5f3ec, 0.16);
  const metal = mats.solid(0xb9bdbf, 0.22, 0.85);
  const wood = mats.timber(tint);
  box(g, wood, w, h - 0.36, d - 0.03, 0, 0.3 + (h - 0.36) / 2, -0.015);
  drawers(g, mats, mats.timber(tint, 0.5), w - 0.03, 0.32, h - 0.1, d / 2 - 0.025, 2, cols, 0xb9bdbf);
  box(g, china, w, 0.06, d, 0, h - 0.04, 0);
  for (let i = 0; i < cols; i += 1) {
    const x = (i - (cols - 1) / 2) * (w / cols);
    lathe(g, china, [[0, 0.01], [0.12, 0.02], [0.19, 0.06], [0.2, 0.06], [0.17, 0], [0, 0]], x, h - 0.01, 0.03);
    tube(g, metal, 0.012, 0.16, x, h + 0.07, -d / 2 + 0.07);
    tube(g, metal, 0.01, 0.12, x, h + 0.145, -d / 2 + 0.12, 'z');
  }
  tube(g, mats.solid(0x86b0a0, 0.3), 0.025, 0.1, w / 2 - 0.07, h + 0.04, -d / 2 + 0.1);
};
export const espejoBano: Draw = (g, mats, { w, d }) => {
  box(g, mats.solid(0xa9c0c6, 0.05, 0.6), w - 0.08, 0.8, 0.02, 0, 1.55, -d / 2 + 0.012);
  box(g, glow(0xfff3da), w - 0.2, 0.03, 0.05, 0, 2.02, -d / 2 + 0.03);
};
const banera: Draw = (g, mats, { w, d, h }, tint) => {
  const enamel = mats.solid(0xf3f1ea, 0.18);
  const metal = mats.solid(0xb9bdbf, 0.22, 0.85);
  box(g, enamel, w, 0.12, d, 0, 0.1, 0);
  for (const s of [-1, 1]) {
    box(g, enamel, w, h - 0.04, 0.08, 0, (h - 0.04) / 2 + 0.04, s * (d / 2 - 0.04));
    box(g, enamel, 0.1, h - 0.04, d, s * (w / 2 - 0.05), (h - 0.04) / 2 + 0.04, 0);
  }
  box(g, metal, 0.05, 0.05, 0.12, -w / 2 + 0.1, h + 0.06, 0);
  box(g, mats.cloth(tint), 0.42, 0.24, 0.02, 0.28, h - 0.12, d / 2 + 0.0);
};
const exenta: Draw = (g, mats, { w, d, h }, tint) => {
  const shell = lathe(g, mats.solid(tint, 0.2), [[0, 0], [0.28, 0], [0.34, 0.1], [0.4, h], [0.375, h], [0.31, 0.14], [0, 0.12]], 0, 0, 0);
  shell.scale.set(w / 0.8, 1, d / 0.8);
  lathe(g, mats.solid(0xbcd8dc, 0.05), [[0, h - 0.14], [0.35, h - 0.14], [0.35, h - 0.135], [0, h - 0.135]], 0, 0, 0).scale.set(w / 0.8, 1, d / 0.8);
  const metal = mats.solid(0xb08d3c, 0.22, 0.85);
  tube(g, metal, 0.014, 0.9, -w / 2 + 0.12, 0.45, -d / 2 + 0.05);
  tube(g, metal, 0.012, 0.2, -w / 2 + 0.12, 0.9, -d / 2 + 0.14, 'z');
};
const ducha: Draw = (g, mats, { w, d, h }, tint) => {
  const metal = mats.solid(tint, 0.25, 0.8);
  box(g, mats.solid(0xf0eee8, 0.3), w, 0.06, d, 0, 0.03, 0);
  tube(g, mats.solid(0x8d9296, 0.3, 0.8), 0.05, 0.006, 0, 0.063, 0, '', 20);
  for (const x of [-1, 1]) box(g, metal, 0.025, h, 0.025, x * (w / 2 - 0.0125), h / 2, d / 2 - 0.0125);
  box(g, metal, w, 0.025, 0.025, 0, h - 0.0125, d / 2 - 0.0125);
  box(g, mats.pane, w / 2, h - 0.1, 0.008, -w / 4, h / 2, d / 2 - 0.013);
  tube(g, metal, 0.011, 1.2, w / 2 - 0.2, 1.4, -d / 2 + 0.04);
  tube(g, metal, 0.009, 0.24, w / 2 - 0.2, 2, -d / 2 + 0.15, 'z');
  tube(g, metal, 0.09, 0.015, w / 2 - 0.2, 1.98, -d / 2 + 0.27, '', 24);
  box(g, metal, 0.24, 0.015, 0.1, -0.1, 1.15, -d / 2 + 0.06);
  for (const [x, c] of [[-0.17, 0x86b0a0], [-0.1, 0xd86f5a], [-0.03, 0xe5d9a4]] as const) tube(g, mats.solid(c, 0.35), 0.024, 0.15, x, 1.235, -d / 2 + 0.06);
};

const DRAW: Readonly<Record<string, Draw>> = {
  'sofa-dos': sofa(2, 'soft'), 'sofa-tres': sofa(3, 'soft'), 'sofa-chester': sofa(3, 'tufted'), 'sofa-modular': sofa(4, 'low'), butaca: armchair('plain'), 'butaca-lectura': armchair('wing'), 'butaca-club': armchair('club'),
  silla, 'silla-acolchada': acolchada, taburete, banco, tumbona,
  'mesa-baja': mesa(), 'mesa-redonda': mesa(true), 'mesa-marmol': marmol, 'mesa-comer': mesa(), 'mesa-grande': mesa(), 'mesa-banquete': banquete, 'mesa-auxiliar': auxiliar, mesilla: cajonera(2, 1, 0.14), consola, escritorio, despacho,
  'cama-sola': cama(1, 'plain'), 'cama-doble': cama(2, 'plain'), 'cama-clasica': cama(2, 'walnut'), 'cama-suite': cama(2, 'padded'),
  armario, 'armario-corredera': corredera, vestidor, comoda: cajonera(4, 2), estanteria, 'estanteria-tubo': tubo, aparador, vitrina,
  tele: tele(false), 'tele-grande': tele(true), equipo, tocadiscos, billar, cinta, pesas, arcade, piano,
  'lampara-pie': pie, 'lampara-arco': arco, 'lampara-tripode': tripode, 'lampara-mesa': mesaLuz, flexo, colgante, 'colgante-tres': bombillas, arana, plafon,
  'cuadro-campo': campo, 'cuadro-abstracto': abstracto, 'cuadro-torre': torre, fotos, 'foto-coche': fotoCoche, espejo, reloj, neon, balda, guitarra,
  alfombra: alfombra('plain'), 'alfombra-salon': alfombra('bands'), 'alfombra-persa': alfombra('persian'), 'alfombra-redonda': alfombra('round'), felpudo: alfombra('mat'),
  planta: (g, mats, _piece, tint) => { buildPlant(g, mats); const old = g.children[0] as THREE.Mesh; old.material = mats.solid(tint, 0.9); g.scale.set(0.46, 0.92, 0.46); }, ficus, olivo, jardinera, cactus, flores,
  escultura: bronce, 'escultura-aro': aros, 'caja-fuerte': caja, cesta, libros, busto, marco, trofeo, radio, frutero, vela, ciguena,
  'cocina-2': cocina, 'cocina-3': cocina, nevera, isla, retrete, lavabo: lavabo(1), 'lavabo-doble': lavabo(2), banera, 'banera-exenta': exenta, ducha,
};
export const drawn = (id: string): boolean => id in DRAW;

/** Un mueble en el origen y sin girar, pieza a pieza: se funde una sola vez, cuando ya está en su sitio. */
export function buildPiece(mats: Materials, id: string, tint: number, draw: Draw | undefined = DRAW[id]): THREE.Group {
  const root = new THREE.Group();
  const piece = pieceOf(id);
  if (!piece || !draw) return root;
  const inner = new THREE.Group();
  draw(inner, mats, piece, piece.tints[tint] ?? piece.tints[0]!);
  root.add(inner);
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const shines = o.material instanceof THREE.MeshBasicMaterial || o.material === mats.pane;
    o.castShadow = !shines && piece.rest !== 'rug';
    o.receiveShadow = !shines;
  });
  bakeMetricUv(root);
  return root;
}
