import * as THREE from 'three';
import type { Materials } from '../render/materials';
import { BOARD_RATIO, signPanel, type SignKind } from '../render/signs';

/** Color del canto y de la moldura del rótulo de cada local. */
const FRAMES: Record<SignKind, readonly [board: number, trim: number]> = {
  gunshop: [0x18261f, 0xb98f3f],
  store: [0x23563c, 0xe0d2ab],
  bar: [0x521817, 0xc79a45],
  clothes: [0x5a3f6b, 0xe8e0d4],
  barber: [0x1f3a68, 0xd8d4ca],
  garage: [0x1f2a33, 0xe0a021],
  dealer: [0x7c2a20, 0xf0e7d4],
};

function box(parent: THREE.Object3D, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Letrero de fachada de `w` metros centrado en el origen, con el muro en z = 0 y la calle en +Z. */
export function facadeSign(mats: Materials, kind: SignKind, w: number): THREE.Group {
  const g = new THREE.Group();
  const h = w / BOARD_RATIO;
  const [board, trim] = FRAMES[kind];
  const wood = mats.solid(board, 0.6);
  const edge = mats.solid(trim, 0.45, 0.3);
  box(g, wood, w + 0.1, h + 0.1, 0.1, 0, 0, 0.05);
  for (const s of [-1, 1]) {
    box(g, edge, w + 0.18, 0.045, 0.15, 0, s * (h / 2 + 0.055), 0.075);
    box(g, edge, 0.045, h + 0.1, 0.15, s * (w / 2 + 0.065), 0, 0.075);
  }
  const face = signPanel(kind, 'board', w, h);
  if (face) {
    face.position.z = 0.104;
    g.add(face);
  }
  return g;
}

/** Banderola: placa de canto a la fachada, colgada de un brazo de forja; se lee calle abajo. */
export function bladeSign(mats: Materials, kind: SignKind, size = 0.62, colors = FRAMES[kind]): THREE.Group {
  const g = new THREE.Group();
  const iron = mats.solid(0x25272a, 0.55, 0.6);
  const [board, trim] = colors;
  const out = 0.2 + size / 2;
  box(g, iron, 0.05, 0.34, 0.03, 0, size / 2 + 0.02, 0.015);
  box(g, iron, 0.03, 0.03, out + size / 2, 0, size / 2 + 0.12, (out + size / 2) / 2);
  const brace = box(g, iron, 0.022, 0.022, 0.4, 0, size / 2 + 0.01, 0.17);
  brace.rotation.x = -0.62;
  for (const s of [-1, 1]) box(g, iron, 0.015, 0.12, 0.015, 0, size / 2 + 0.07, out + s * size * 0.36);
  box(g, mats.solid(trim, 0.45, 0.3), 0.05, size + 0.06, size + 0.06, 0, 0, out);
  box(g, mats.solid(board, 0.6), 0.07, size, size, 0, 0, out);
  for (const s of [-1, 1]) {
    const face = signPanel(kind, 'icon', size - 0.02, size - 0.02);
    if (!face) break;
    face.position.set(s * 0.037, 0, out);
    face.rotation.y = (s * Math.PI) / 2;
    g.add(face);
  }
  return g;
}
