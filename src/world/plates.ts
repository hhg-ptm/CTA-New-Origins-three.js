import * as THREE from 'three';
import { rectPolygon } from '../core/geom';
import { PLATE_M, streetPlate, totemFace } from '../render/lettering';
import type { Materials } from '../render/materials';
import type { Solid } from './structures';
import type { PlateDef, TotemDef } from './zone';

const POST_M = 2.75;

function put(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Poste negro con remate de bola y una placa por calle, cada una a lo largo de la suya. */
export function addPlatePost(parent: THREE.Object3D, mats: Materials, [x, z, ...names]: PlateDef, y: number): void {
  const iron = mats.solid(0x1c1e21, 0.5, 0.5);
  const post = new THREE.Group();
  put(post, new THREE.CylinderGeometry(0.035, 0.04, POST_M, 8), iron, 0, POST_M / 2, 0);
  put(post, new THREE.CylinderGeometry(0.07, 0.08, 0.1, 8), iron, 0, 0.05, 0);
  put(post, new THREE.SphereGeometry(0.05, 8, 6), iron, 0, POST_M + 0.04, 0);
  for (let i = 0; i < names.length; i += 2) {
    const [name, turn] = [names[i] as string, names[i + 1] as number];
    const arm = new THREE.Group();
    // La placa sale del poste en la dirección de su calle; la segunda, un palmo más baja si van casi iguales.
    arm.rotation.y = turn - Math.PI / 2;
    const at = PLATE_M.w / 2 + 0.05;
    const high = POST_M - 0.26 - (i > 0 && Math.abs(Math.sin(turn - (names[1] as number))) < 0.35 ? PLATE_M.h + 0.04 : 0);
    put(arm, new THREE.BoxGeometry(PLATE_M.w + 0.05, PLATE_M.h + 0.05, 0.03), iron, at, high, 0);
    for (const s of [1, -1]) {
      const face = streetPlate(name);
      if (!face) break;
      face.position.set(at, high, s * 0.017);
      if (s < 0) face.rotation.y = Math.PI;
      arm.add(face);
    }
    post.add(arm);
  }
  post.position.set(x, y, z);
  parent.add(post);
}

export const plateSolids = ([x, z]: PlateDef, y: number): Solid => ({ poly: rectPolygon(x, z, 0.12, 0.12), top: y + POST_M });

const TOTEM = { w: 0.78, h: 2.35, d: 0.22 } as const;

/** Tótem verde con el número y el nombre de un edificio del campus. */
export function addTotem(parent: THREE.Object3D, mats: Materials, { x, z, angle, number, name }: TotemDef, y: number): void {
  const group = new THREE.Group();
  const green = mats.solid(0x12965f, 0.45);
  put(group, new THREE.BoxGeometry(TOTEM.w + 0.2, 0.3, TOTEM.d + 0.2), mats.surface('concrete'), 0, 0, 0);
  put(group, new THREE.BoxGeometry(TOTEM.w, TOTEM.h, TOTEM.d), green, 0, 0.15 + TOTEM.h / 2, 0);
  for (const s of [1, -1]) {
    const face = totemFace(number, name, TOTEM.w - 0.02, TOTEM.h - 0.02);
    if (!face) break;
    face.position.set(0, 0.15 + TOTEM.h / 2, s * (TOTEM.d / 2 + 0.006));
    if (s < 0) face.rotation.y = Math.PI;
    group.add(face);
  }
  group.position.set(x, y, z);
  group.rotation.y = angle;
  parent.add(group);
}

export const totemSolids = ({ x, z }: TotemDef, y: number): Solid => ({ poly: rectPolygon(x, z, 0.8, 0.8), top: y + TOTEM.h });

/** Pinta las placas al cargar, para no dar un tirón en cada cruce. */
export function preparePlates(plates: readonly PlateDef[]): void {
  if (typeof document === 'undefined') return;
  for (const [, , ...names] of plates) for (const name of names) if (typeof name === 'string') streetPlate(name)?.geometry.dispose();
}
