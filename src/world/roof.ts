import * as THREE from 'three';
import { pointInPolygon, type Vec2 } from '../core/geom';
import { mulberry32, pick } from '../core/rng';
import type { Materials } from '../render/materials';

/** Cubiertas de teja árabe: planos de verdad con una teja instanciada por pieza. */

const TILE_COLORS = [0xb0714f, 0xbd8058, 0xa3644a, 0xc09870, 0x94614b, 0xab7a5a, 0xa08a6c, 0xb58a68, 0x8a6a56] as const;
const ACROSS = 0.21;
const ALONG = 0.36;
/** Pendiente habitual de la teja árabe, unos 20°. */
export const ROOF_PITCH = 0.36;

let tileGeometry: THREE.BufferGeometry | null = null;

/** Media caña cónica de 48 cm con la boca ancha hacia abajo (−Y local). */
function tile(): THREE.BufferGeometry {
  if (tileGeometry) return tileGeometry;
  const g = new THREE.CylinderGeometry(0.082, 0.104, 0.48, 7, 1, true, -Math.PI / 2, Math.PI);
  tileGeometry = g;
  return g;
}

/** Cara de tejado: `points[0] → points[1]` es el alero, horizontal. */
export type RoofFace = THREE.Vector3[];

interface TileAt {
  matrix: THREE.Matrix4;
}

function fillFace(face: RoofFace, out: TileAt[], rnd: () => number): void {
  const [p0, p1] = [face[0]!, face[1]!];
  const u = new THREE.Vector3().subVectors(p1, p0);
  const length = u.length();
  u.normalize();
  const n = new THREE.Vector3().crossVectors(u, new THREE.Vector3().subVectors(face[2]!, p0)).normalize();
  if (n.y < 0) n.negate();
  const up = new THREE.Vector3().crossVectors(n, u).normalize();
  if (up.y < 0) up.negate();
  const flat: Vec2[] = face.map((p) => {
    const d = new THREE.Vector3().subVectors(p, p0);
    return { x: d.dot(u), z: d.dot(up) };
  });
  const height = Math.max(...flat.map((p) => p.z));
  const count = Math.floor(length / ACROSS);
  const first = (length - (count - 1) * ACROSS) / 2;
  // La base conserva la mano: X = Y × Z.
  const side = new THREE.Vector3().crossVectors(up, n);
  const basis = new THREE.Matrix4().makeBasis(side, up, n);
  const tweak = new THREE.Matrix4();
  for (let row = 0; row * ALONG < height; row += 1) {
    const b = row * ALONG + 0.16;
    for (let i = 0; i < count; i += 1) {
      const a = first + i * ACROSS;
      if (!pointInPolygon(a, b, flat)) continue;
      const at = new THREE.Vector3().copy(p0).addScaledVector(u, a).addScaledVector(up, b).addScaledVector(n, 0.02);
      const matrix = basis.clone().multiply(tweak.makeRotationZ((rnd() - 0.5) * 0.06)).setPosition(at);
      out.push({ matrix });
    }
  }
}

/** Hilera de tejas sobre una limatesa o cumbrera. */
function ridge(a: THREE.Vector3, b: THREE.Vector3, out: TileAt[]): void {
  const dir = new THREE.Vector3().subVectors(b, a);
  const length = dir.length();
  if (length < 0.3) return;
  dir.normalize();
  const side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
  const n = new THREE.Vector3().crossVectors(side, dir);
  if (n.y < 0) n.negate();
  const x = new THREE.Vector3().crossVectors(dir, n);
  const basis = new THREE.Matrix4().makeBasis(x, dir, n).scale(new THREE.Vector3(1.35, 1, 1.25));
  for (let d = 0.15; d < length; d += ALONG) {
    out.push({ matrix: basis.clone().setPosition(new THREE.Vector3().copy(a).addScaledVector(dir, d).addScaledVector(n, 0.03)) });
  }
}

function finish(parent: THREE.Object3D, mats: Materials, faces: RoofFace[], tiles: TileAt[], seed: number): void {
  const positions: number[] = [];
  for (const face of faces) {
    const flip = new THREE.Vector3()
      .crossVectors(new THREE.Vector3().subVectors(face[1]!, face[0]!), new THREE.Vector3().subVectors(face[2]!, face[0]!)).y < 0;
    for (let i = 1; i < face.length - 1; i += 1) {
      const tri = flip ? [face[0]!, face[i + 1]!, face[i]!] : [face[0]!, face[i]!, face[i + 1]!];
      for (const p of tri) positions.push(p.x, p.y, p.z);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  geometry.computeVertexNormals();
  const deck = new THREE.Mesh(geometry, mats.surface('roofTile'));
  deck.castShadow = true;
  deck.receiveShadow = true;
  parent.add(deck);

  const mesh = new THREE.InstancedMesh(tile(), mats.roofTiles(), tiles.length);
  const rnd = mulberry32(seed);
  const color = new THREE.Color();
  tiles.forEach((t, i) => {
    mesh.setMatrixAt(i, t.matrix);
    mesh.setColorAt(i, color.set(pick(rnd, TILE_COLORS)).multiplyScalar(0.82 + rnd() * 0.3));
  });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
}

/** Tejado a cuatro aguas sobre un cuadrilátero; `corners` en orden y a la cota del alero. */
export function hipRoof(parent: THREE.Object3D, mats: Materials, corners: readonly Vec2[], y: number, seed: number): number {
  let c = corners.map((p) => new THREE.Vector3(p.x, y, p.z));
  const len = (i: number): number => c[i]!.distanceTo(c[(i + 1) % 4]!);
  // Los lados cortos llevan los faldones triangulares.
  if (len(0) + len(2) > len(1) + len(3)) c = [c[1]!, c[2]!, c[3]!, c[0]!];
  const [c0, c1, c2, c3] = c as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  const mA = new THREE.Vector3().addVectors(c0, c1).multiplyScalar(0.5);
  const mB = new THREE.Vector3().addVectors(c2, c3).multiplyScalar(0.5);
  const dir = new THREE.Vector3().subVectors(mB, mA);
  const half = (len(0) + len(2)) / 4;
  const inset = Math.min(half, dir.length() / 2 - 0.05);
  dir.normalize();
  const rise = half * ROOF_PITCH;
  const r0 = mA.clone().addScaledVector(dir, inset);
  const r1 = mB.clone().addScaledVector(dir, -inset);
  r0.y = r1.y = y + rise;
  const faces: RoofFace[] = [[c0, c1, r0], [c1, c2, r1, r0], [c2, c3, r1], [c3, c0, r0, r1]];
  const tiles: TileAt[] = [];
  const rnd = mulberry32(seed + 5);
  for (const face of faces) fillFace(face, tiles, rnd);
  ridge(r0, r1, tiles);
  for (const [a, b] of [[c0, r0], [c1, r0], [c2, r1], [c3, r1]] as const) ridge(a, b, tiles);
  finish(parent, mats, faces, tiles, seed);
  return rise;
}

/** Un solo faldón (soportales, tejadillos). */
export function leanRoof(parent: THREE.Object3D, mats: Materials, face: RoofFace, seed: number): void {
  const tiles: TileAt[] = [];
  fillFace(face, tiles, mulberry32(seed + 5));
  finish(parent, mats, [face], tiles, seed);
}
