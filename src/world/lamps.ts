import * as THREE from 'three';
import { rectPolygon } from '../core/geom';
import type { Materials } from '../render/materials';
import type { Solid } from './structures';
import type { LampDef } from './zone';

/** Luz de las farolas: se enciende al caer la noche. */
export const lampGlow = new THREE.MeshStandardMaterial({ color: 0xffe2a0, emissive: 0xffb347, emissiveIntensity: 2 });

type Point = readonly [number, number, number];

/** Dónde queda el foco de cada modelo: vuelo hacia donde mira y altura. */
const HEADS: Record<NonNullable<LampDef['kind']>, { out: number; up: number }> = {
  farol: { out: 0, up: 3.3 }, doble: { out: 0, up: 3.45 }, mural: { out: 0.62, up: 3.05 }, globo: { out: 0, up: 3.3 }, moderna: { out: 0.78, up: 4.7 }, avenida: { out: 1.75, up: 7.3 },
};

/** Foco de una farola respecto a su pie. */
export function lampHead({ kind = 'farol', angle = 0 }: LampDef): THREE.Vector3 {
  const { out, up } = HEADS[kind];
  return new THREE.Vector3(Math.sin(angle) * out, up, Math.cos(angle) * out);
}

export function lampSolids(def: LampDef, y: number): Solid[] {
  // El farol de pared no estorba a nadie.
  return def.kind === 'mural' ? [] : [{ poly: rectPolygon(def.x, def.z, 0.26, 0.26), top: y + HEADS[def.kind ?? 'farol'].up }];
}

class Maker {
  readonly group = new THREE.Group();

  add(geometry: THREE.BufferGeometry, material: THREE.Material, at: Point = [0, 0, 0], turn: Point = [0, 0, 0]): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...at);
    mesh.rotation.set(...turn);
    mesh.castShadow = material !== lampGlow;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    return mesh;
  }

  post(material: THREE.Material, profile: readonly (readonly [number, number])[], sides = 12): void {
    this.add(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), sides), material);
  }

  pipe(material: THREE.Material, points: readonly Point[], r: number): void {
    this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 10, r, 6), material);
  }

  /** Farol fernandino: tronco de pirámide invertido, cuatro montantes y copete. */
  lantern(iron: THREE.Material, x: number, y: number, z: number, k = 1): void {
    const quarter = Math.PI / 4;
    this.add(new THREE.CylinderGeometry(0.17 * k, 0.11 * k, 0.36 * k, 4, 1), lampGlow, [x, y, z], [0, quarter, 0]);
    for (let i = 0; i < 4; i += 1) {
      const a = i * 2 * quarter + quarter;
      this.add(new THREE.BoxGeometry(0.018, 0.4 * k, 0.018), iron, [x + Math.cos(a) * 0.145 * k, y, z + Math.sin(a) * 0.145 * k], [Math.sin(a) * 0.16, 0, -Math.cos(a) * 0.16]);
    }
    this.add(new THREE.CylinderGeometry(0.04 * k, 0.24 * k, 0.16 * k, 4, 1), iron, [x, y + 0.26 * k, z], [0, quarter, 0]);
    this.add(new THREE.SphereGeometry(0.035 * k, 8, 6), iron, [x, y + 0.37 * k, z]);
    this.add(new THREE.CylinderGeometry(0.12 * k, 0.05 * k, 0.05 * k, 4, 1), iron, [x, y - 0.2 * k, z], [0, quarter, 0]);
  }
}

/** Pie de fundición con basa y anillo, hasta `top`. */
const foundry = (top: number): [number, number][] => [
  [0.2, 0], [0.2, 0.08], [0.15, 0.12], [0.13, 0.42], [0.09, 0.5], [0.1, 0.56], [0.055, 0.66], [0.045, 1.7], [0.07, 1.75], [0.045, 1.8], [0.036, top - 0.06], [0.075, top], [0.03, top + 0.06], [0.03, top + 0.16],
];

const MODELS: Record<NonNullable<LampDef['kind']>, (m: Maker, mats: Materials) => void> = {
  /** La de siempre en plazas y calles del centro. */
  farol(m, mats) {
    const iron = mats.solid(0x2a2d2c, 0.5, 0.55);
    m.post(iron, foundry(2.94));
    m.lantern(iron, 0, HEADS.farol.up, 0);
  },
  /** Candelabro del paseo de Cánovas: dos faroles en brazos de roleo y remate en piña. */
  doble(m, mats) {
    const iron = mats.solid(0x25312c, 0.5, 0.5);
    m.post(iron, [[0.26, 0], [0.26, 0.12], [0.2, 0.18], [0.17, 0.6], [0.11, 0.7], [0.13, 0.78], [0.075, 0.9], [0.06, 2.3], [0.1, 2.38], [0.06, 2.46], [0.05, 3.5], [0.09, 3.56], [0.05, 3.66], [0.075, 3.78], [0, 3.95]]);
    for (const s of [-1, 1]) {
      m.pipe(iron, [[0, 2.55, 0], [s * 0.3, 2.62, 0], [s * 0.6, 2.95, 0], [s * 0.6, 3.22, 0]], 0.024);
      m.pipe(iron, [[s * 0.06, 3.12, 0], [s * 0.26, 3.1, 0], [s * 0.34, 2.92, 0], [s * 0.2, 2.82, 0], [s * 0.14, 2.94, 0]], 0.014);
      m.lantern(iron, s * 0.6, HEADS.doble.up, 0, 0.95);
    }
  },
  /** Farol de forja colgado de la fachada, en las calles estrechas de intramuros. */
  mural(m, mats) {
    const iron = mats.solid(0x1d2021, 0.55, 0.5);
    const { out, up } = HEADS.mural;
    m.add(new THREE.BoxGeometry(0.09, 0.62, 0.03), iron, [0, up + 0.28, 0.015]);
    m.pipe(iron, [[0, up + 0.5, 0.02], [0, up + 0.56, out * 0.5], [0, up + 0.5, out]], 0.017);
    // Roleo que apea el brazo.
    m.pipe(iron, [[0, up + 0.04, 0.02], [0, up + 0.12, out * 0.42], [0, up + 0.38, out * 0.6], [0, up + 0.42, out * 0.34], [0, up + 0.3, out * 0.3]], 0.012);
    m.add(new THREE.CylinderGeometry(0.01, 0.01, 0.16, 5), iron, [0, up + 0.44, out]);
    m.lantern(iron, 0, up, out);
  },
  /** Bola blanca sobre poste liso: la de los parques. */
  globo(m, mats) {
    const paint = mats.solid(0x2f3a36, 0.55, 0.35);
    m.post(paint, [[0.11, 0], [0.11, 0.5], [0.05, 0.56], [0.045, 2.98], [0.1, 3.02], [0.12, 3.1], [0.06, 3.12]], 10);
    m.add(new THREE.SphereGeometry(0.22, 14, 10), lampGlow, [0, HEADS.globo.up, 0]);
    m.add(new THREE.CylinderGeometry(0.05, 0.14, 0.06, 10), paint, [0, HEADS.globo.up + 0.21, 0]);
  },
  /** Columna recta con luminaria plana: calles residenciales reformadas. */
  moderna(m, mats) {
    const grey = mats.solid(0x596066, 0.5, 0.5);
    const { out, up } = HEADS.moderna;
    m.post(grey, [[0.085, 0], [0.085, 1.1], [0.055, 1.14], [0.045, up + 0.08], [0, up + 0.1]], 10);
    m.add(new THREE.BoxGeometry(0.05, 0.05, out), grey, [0, up + 0.05, out / 2]);
    m.add(new THREE.BoxGeometry(0.26, 0.055, 0.56), grey, [0, up + 0.06, out]);
    m.add(new THREE.BoxGeometry(0.2, 0.02, 0.46), lampGlow, [0, up + 0.025, out]);
  },
  /** Báculo alto de avenida, con el brazo sobre la calzada. */
  avenida(m, mats) {
    const steel = mats.solid(0x868d90, 0.55, 0.4);
    const head = mats.solid(0xb9bcbb, 0.45, 0.3);
    const { out, up } = HEADS.avenida;
    m.post(steel, [[0.16, 0], [0.16, 0.9], [0.1, 0.98], [0.055, up - 0.7]], 10);
    m.pipe(steel, [[0, up - 0.75, 0], [0, up - 0.2, 0.12], [0, up + 0.04, 0.6], [0, up + 0.08, out - 0.25]], 0.045);
    m.add(new THREE.SphereGeometry(0.2, 12, 8), head, [0, up + 0.05, out]).scale.set(0.85, 0.45, 1.9);
    m.add(new THREE.SphereGeometry(0.16, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lampGlow, [0, up + 0.01, out]).scale.set(0.85, 0.5, 1.7);
  },
};

export function addLamp(parent: THREE.Object3D, mats: Materials, def: LampDef, y: number): void {
  const maker = new Maker();
  maker.group.position.set(def.x, y, def.z);
  maker.group.rotation.y = def.angle ?? 0;
  MODELS[def.kind ?? 'farol'](maker, mats);
  parent.add(maker.group);
}
