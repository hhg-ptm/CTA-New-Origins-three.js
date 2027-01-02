import * as THREE from 'three';
import { rectPolygon, type Vec2 } from '../../core/geom';
import type { Materials } from '../../render/materials';
import { box, buildPlant, cushion, lathe } from '../kit';
import type { Solid } from '../structures';

/** Lo que hay en el jardín de una casa de lujo. */
export type YardKind = 'lounger' | 'parasol' | 'table' | 'sofa' | 'grill' | 'planter' | 'light' | 'shower' | 'firepit';
export interface YardDef extends Vec2 {
  kind: YardKind;
  /** Hacia dónde mira, desde +Z. */
  angle: number;
}

type Make = (g: THREE.Group, mats: Materials) => void;
const teak = (mats: Materials): THREE.Material => mats.timber(0x8a6442, 0.55);
const linen = (mats: Materials): THREE.Material => mats.cloth(0xe9e4d8);
const dark = (mats: Materials): THREE.Material => mats.solid(0x24282b, 0.42, 0.45);

/** Ancho, fondo y alto de lo que estorba. */
const SIZES: Readonly<Record<YardKind, readonly [number, number, number] | null>> = {
  lounger: [0.7, 1.95, 0.45], parasol: [0.5, 0.5, 2.3], table: [2.3, 2, 0.76], sofa: [2.2, 0.85, 0.7], grill: [1.3, 0.65, 1.05], planter: [0.55, 0.55, 1], light: null, shower: [0.3, 0.3, 2.2], firepit: [1, 1, 0.4],
};

const MAKE: Readonly<Record<YardKind, Make>> = {
  lounger(g, mats) {
    box(g, 0.68, 0.05, 1.25, 0, 0.28, 0.32, teak(mats));
    for (const x of [-0.3, 0.3]) for (const z of [-0.85, 0.85]) box(g, 0.05, 0.28, 0.05, x, 0.14, z, teak(mats));
    cushion(g, linen(mats), 0.64, 0.1, 1.25, 0, 0.35, 0.32);
    const back = new THREE.Group();
    back.position.set(0, 0.29, -0.3);
    back.rotation.x = 0.55;
    box(back, 0.68, 0.05, 0.72, 0, 0, -0.34, teak(mats));
    cushion(back, linen(mats), 0.64, 0.1, 0.72, 0, 0.07, -0.34);
    cushion(back, mats.cloth(0x5d8790), 0.46, 0.1, 0.24, 0, 0.15, -0.5);
    g.add(back);
  },
  parasol(g, mats) {
    lathe(g, mats.solid(0x8f9496, 0.6), [[0, 0], [0.26, 0], [0.26, 0.07], [0, 0.07]], 0, 0, 0);
    box(g, 0.05, 2.5, 0.05, 0, 1.25, 0, teak(mats));
    const top = new THREE.Mesh(new THREE.ConeGeometry(1.45, 0.5, 8), linen(mats));
    top.position.y = 2.42;
    g.add(top);
  },
  table(g, mats) {
    box(g, 2.2, 0.06, 0.95, 0, 0.73, 0, teak(mats));
    for (const x of [-0.9, 0.9]) box(g, 0.07, 0.7, 0.8, x, 0.35, 0, dark(mats));
    for (const s of [-1, 1]) for (const x of [-0.72, 0, 0.72]) {
      cushion(g, linen(mats), 0.48, 0.08, 0.46, x, 0.45, s * 0.66);
      box(g, 0.48, 0.42, 0.04, x, 0.66, s * 0.9, teak(mats));
      for (const u of [-0.2, 0.2]) for (const v of [-0.18, 0.2]) box(g, 0.03, 0.42, 0.03, x + u, 0.21, s * 0.66 + s * v, dark(mats));
    }
    lathe(g, mats.solid(0x5d8790, 0.35), [[0, 0], [0.09, 0], [0.16, 0.09], [0.145, 0.09], [0.07, 0.015], [0, 0.015]], 0, 0.76, 0);
  },
  sofa(g, mats) {
    box(g, 2.2, 0.16, 0.82, 0, 0.18, 0, teak(mats));
    for (const s of [-1, 1]) box(g, 0.1, 0.5, 0.82, s * 1.05, 0.35, 0, teak(mats));
    box(g, 2.2, 0.4, 0.06, 0, 0.5, -0.38, teak(mats));
    for (const x of [-0.5, 0.5]) {
      cushion(g, linen(mats), 0.98, 0.16, 0.74, x, 0.34, 0.03);
      cushion(g, linen(mats), 0.96, 0.38, 0.16, x, 0.6, -0.26).rotation.x = -0.16;
    }
    cushion(g, mats.cloth(0xb56a3f), 0.4, 0.34, 0.12, 0.76, 0.6, -0.1).rotation.x = -0.3;
  },
  grill(g, mats) {
    box(g, 1.25, 0.86, 0.6, 0, 0.43, 0, mats.solid(0x8b8579, 0.7));
    box(g, 1.3, 0.05, 0.65, 0, 0.885, 0, mats.solid(0xd8d4ca, 0.3));
    box(g, 0.62, 0.05, 0.42, -0.22, 0.92, 0, dark(mats));
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.6, 14, 1, false, 0, Math.PI), mats.solid(0x3a3f42, 0.3, 0.6));
    lid.rotation.set(0, 0, Math.PI / 2);
    lid.position.set(-0.22, 0.94, 0);
    g.add(lid);
    box(g, 0.3, 0.02, 0.03, -0.22, 1.08, 0.2, mats.solid(0xc9ced1, 0.22, 0.85));
    for (const x of [-0.42, -0.22, -0.02]) lathe(g, mats.solid(0xc9ced1, 0.22, 0.85), [[0, 0], [0.025, 0], [0.025, 0.03], [0, 0.03]], x, 0.76, 0.31).rotation.x = Math.PI / 2;
  },
  planter(g, mats) {
    lathe(g, mats.solid(0x6d7276, 0.7), [[0, 0], [0.2, 0], [0.27, 0.5], [0.24, 0.5], [0.22, 0.42], [0, 0.42]], 0, 0, 0);
    const pot = new THREE.Group();
    buildPlant(pot, mats);
    pot.position.y = 0.16;
    pot.scale.setScalar(1.15);
    g.add(pot);
  },
  light(g, mats) {
    box(g, 0.1, 0.5, 0.1, 0, 0.25, 0, dark(mats));
    box(g, 0.07, 0.1, 0.105, 0, 0.42, 0, mats.curtain);
  },
  shower(g, mats) {
    const steel = mats.solid(0xc9ced1, 0.22, 0.85);
    box(g, 0.9, 0.05, 0.9, 0, 0.025, 0.32, teak(mats));
    box(g, 0.08, 2.2, 0.08, 0, 1.1, 0, steel);
    box(g, 0.04, 0.04, 0.4, 0, 2.15, 0.2, steel);
    lathe(g, steel, [[0, 0], [0.12, 0], [0.12, 0.015], [0, 0.03]], 0, 2.1, 0.38);
  },
  firepit(g, mats) {
    lathe(g, mats.solid(0x6b6a66, 0.8), [[0, 0], [0.48, 0], [0.5, 0.34], [0.4, 0.34], [0.38, 0.22], [0, 0.22]], 0, 0, 0);
    for (let i = 0; i < 5; i += 1) lathe(g, mats.timber(0x4a3424, 0.9), [[0, 0], [0.05, 0], [0.05, 0.5], [0, 0.5]], Math.cos(i * 1.26) * 0.18, 0.24, Math.sin(i * 1.26) * 0.18).rotation.set(Math.cos(i * 1.26 + 1.57) * 0.9, 0, -Math.sin(i * 1.26 + 1.57) * 0.9);
  },
};

/** Lo mismo, para una terraza. */
export const yardPiece = (kind: YardKind): { size: readonly [number, number, number] | null; make: Make } => ({ size: SIZES[kind], make: MAKE[kind] });

/** Lo monta en el trozo de mapa y devuelve lo que estorba. */
export function addYard(parent: THREE.Object3D, mats: Materials, def: YardDef, y: number): Solid[] {
  const g = new THREE.Group();
  MAKE[def.kind](g, mats);
  g.position.set(def.x, y, def.z);
  g.rotation.y = def.angle;
  g.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true; });
  parent.add(g);
  const size = SIZES[def.kind];
  return size ? [{ poly: rectPolygon(def.x, def.z, size[0], size[1], def.angle), top: y + size[2] }] : [];
}
