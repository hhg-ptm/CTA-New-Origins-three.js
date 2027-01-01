import * as THREE from 'three';
import { roundedBox } from '../render/roundedBox';
import type { Materials } from '../render/materials';
import type { TableStyle } from './shopPlan';

/** Piezas básicas con las que se montan los muebles de casas y tiendas. */

export function box(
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
  // En lo pequeño el canto no se aprecia y sale carísimo: una tienda tiene cientos de botes.
  const size = Math.max(w, h, d);
  const geometry = Math.min(w, h, d) < 0.03 || size < 0.3 ? new THREE.BoxGeometry(w, h, d) : roundedBox(w, h, d, size < 0.9 ? 1 : 2, radius);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

/** Objeto torneado: `profile` son pares radio, altura. */
export function lathe(g: THREE.Group, mat: THREE.Material, profile: [number, number][], x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), Math.max(...profile.map(([r]) => r)) < 0.09 ? 8 : 16), mat);
  mesh.position.set(x, y, z);
  g.add(mesh);
  return mesh;
}

/** Pieza blanda: caja muy redondeada. */
export function cushion(g: THREE.Group, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(roundedBox(w, h, d, 2, Math.min(w, h, d) * 0.42), mat);
  mesh.position.set(x, y, z);
  g.add(mesh);
  return mesh;
}

export function buildRug(g: THREE.Group, mats: Materials, w: number, d: number, color: number): void {
  // Alfombra con cenefa y flecos.
  box(g, w, 0.016, d, 0, 0.012, 0, mats.cloth(color));
  box(g, w - 0.24, 0.018, d - 0.24, 0, 0.014, 0, mats.cloth(0xcdb58c));
  box(g, w - 0.36, 0.02, d - 0.36, 0, 0.016, 0, mats.cloth(color));
  for (let k = -1; k <= 1; k += 1) box(g, w * 0.3, 0.022, d * 0.16, 0, 0.017, k * d * 0.27, mats.cloth(0xb98a52));
  for (const s of [-1, 1]) box(g, w - 0.04, 0.008, 0.08, 0, 0.008, s * (d / 2 + 0.02), mats.cloth(0xdccdae));
}

export function buildPlant(g: THREE.Group, mats: Materials): void {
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

export function buildArmchair(g: THREE.Group, mats: Materials, fabricColor: number, woodColor: number): void {
  const fabric = mats.cloth(fabricColor);
  const wood = mats.timber(woodColor);
  for (const x of [-0.27, 0.27]) for (const z of [-0.27, 0.27]) box(g, 0.05, 0.16, 0.05, x, 0.08, z, wood);
  cushion(g, fabric, 0.7, 0.2, 0.68, 0, 0.24, 0);
  cushion(g, fabric, 0.48, 0.16, 0.54, 0, 0.4, -0.06);
  cushion(g, fabric, 0.68, 0.62, 0.18, 0, 0.56, 0.26).rotation.x = 0.12;
  for (const x of [-0.29, 0.29]) cushion(g, fabric, 0.15, 0.36, 0.64, x, 0.42, 0);
}

export function buildBookshelf(g: THREE.Group, mats: Materials, woodColor: number): void {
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

export function buildDesk(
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

/** Mesa cuadrada con dos sillas enfrentadas y lo que se está tomando. */
export function dinnerTable(g: THREE.Group, mats: Materials, { top, chair, cloth, food }: TableStyle, seed: number): void {
  const metal = mats.solid(0x3a3c40, 0.45, 0.5);
  const seat = mats.solid(chair, 0.6);
  box(g, 0.07, 0.7, 0.07, 0, 0.36, 0, metal);
  box(g, 0.42, 0.03, 0.42, 0, 0.02, 0, metal);
  box(g, 0.72, 0.04, 0.72, 0, 0.74, 0, cloth ? mats.cloth(top) : mats.solid(top, 0.4));
  if (cloth) for (const [w, d, x, z] of [[0.73, 0.012, 0, 0.36], [0.73, 0.012, 0, -0.36], [0.012, 0.73, 0.36, 0], [0.012, 0.73, -0.36, 0]] as const) box(g, w, 0.24, d, x, 0.63, z, mats.cloth(top));
  for (const s of [-1, 1]) {
    const x = s * 0.62;
    box(g, 0.4, 0.05, 0.4, x, 0.44, 0, seat);
    box(g, 0.04, 0.4, 0.4, x + s * 0.2, 0.72, 0, seat);
    for (const dx of [-0.17, 0.17]) for (const z of [-0.17, 0.17]) box(g, 0.03, 0.43, 0.03, x + dx, 0.22, z, metal);
    const at = s * 0.2;
    const white = mats.solid(0xf4f1ea, 0.3);
    if (food === 'burger') {
      box(g, 0.24, 0.015, 0.34, at, 0.77, 0, mats.solid(0x8a4a2a, 0.5));
      for (const [r, y, color] of [[0.05, 0.79, 0xd08a3a], [0.054, 0.81, 0x5a2c18], [0.056, 0.825, 0x5f9a3a], [0.05, 0.84, 0xd99546]] as const) lathe(g, mats.solid(color, 0.6), [[0, 0], [r, 0], [r * 0.85, 0.022], [0, 0.026]], at, y - 0.01, -0.07);
      box(g, 0.07, 0.07, 0.05, at, 0.81, 0.05, mats.solid(0xb8281e, 0.6));
      for (let i = 0; i < 4; i += 1) box(g, 0.01, 0.07, 0.01, at - 0.022 + i * 0.015, 0.86, 0.05, mats.solid(0xf0c650, 0.6));
      lathe(g, white, [[0, 0], [0.028, 0], [0.036, 0.13], [0, 0.13]], at, 0.77, 0.13);
      box(g, 0.006, 0.1, 0.006, at, 0.93, 0.13, mats.solid(0xb8281e, 0.5));
    } else if (food === 'coffee') {
      lathe(g, white, [[0, 0], [0.065, 0.005], [0.07, 0.015], [0, 0.012]], at, 0.76, 0.04);
      lathe(g, white, [[0, 0], [0.025, 0], [0.036, 0.05], [0, 0.045]], at, 0.77, 0.04);
      if ((seed + s) % 2) lathe(g, mats.solid(0xc88a48, 0.8), [[0, 0], [0.06, 0], [0.05, 0.04], [0, 0.05]], at, 0.765, -0.14);
    } else if (food === 'pint') {
      lathe(g, mats.solid(0xe0a232, 0.25), [[0, 0], [0.03, 0], [0.038, 0.13], [0, 0.13]], at, 0.76, 0.06);
      lathe(g, mats.solid(0xfdf7ea, 0.7), [[0, 0], [0.038, 0], [0.04, 0.025], [0, 0.03]], at, 0.89, 0.06);
    } else {
      lathe(g, white, [[0, 0], [0.08, 0], [0.12, 0.018], [0, 0.012]], at, 0.76, 0);
      lathe(g, mats.solid([0x8a4a2a, 0x6f8a3a, 0xc9793c][(seed + s + 3) % 3]!, 0.7), [[0, 0], [0.07, 0], [0.045, 0.03], [0, 0.035]], at, 0.772, 0);
      lathe(g, mats.solid(0x7a1f2a, 0.25), [[0, 0], [0.026, 0], [0.03, 0.08], [0, 0.08]], at * 0.8, 0.79, 0.19);
    }
  }
  if (food === 'plate') lathe(g, mats.solid(0x2c3b22, 0.22), [[0, 0], [0.036, 0], [0.038, 0.18], [0.013, 0.24], [0.013, 0.31], [0, 0.31]], 0, 0.76, -0.2);
}

/** Maniquí con su ropa; mira a +X. */
export function buildMannequin(g: THREE.Group, mats: Materials, top: number, bottom: number): void {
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
