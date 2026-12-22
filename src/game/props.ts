import * as THREE from 'three';
import type { Gesture } from '../core/gesture';
import type { Materials } from '../render/materials';

export type PropName = 'phone' | 'paper' | 'cup' | 'broom' | 'bag' | 'cane' | 'guitar' | 'umbrella' | 'cloth';

/** Objeto que pide cada gesto. */
export const GESTURE_PROP: Partial<Record<Gesture, PropName>> = {
  phone: 'phone', call: 'phone', film: 'phone', read: 'paper', drink: 'cup', sweep: 'broom', cane: 'cane',
  guitar: 'guitar', umbrella: 'umbrella', wipe: 'cloth',
};
/** Objetos que aparecen y desaparecen con el gesto. */
export const GESTURE_PROPS: readonly PropName[] = ['phone', 'paper', 'cup', 'broom', 'guitar', 'cloth'];

interface PropDef {
  bone: string;
  /** Sitio en el modelo en reposo, que mira a −Z. */
  at: readonly [number, number, number];
  turn?: readonly [number, number, number];
  build(mats: Materials): THREE.Object3D;
}

const PHONE = new THREE.BoxGeometry(0.082, 0.17, 0.014);
const PAGE = new THREE.BoxGeometry(0.25, 0.33, 0.004);
const CUP = new THREE.CylinderGeometry(0.036, 0.028, 0.1, 10);
const STICK = new THREE.CylinderGeometry(0.013, 0.013, 1.25, 6);
const BRISTLES = new THREE.BoxGeometry(0.3, 0.16, 0.07);
const BAG = new THREE.BoxGeometry(0.13, 0.3, 0.26);
const HANDLE = new THREE.TorusGeometry(0.07, 0.008, 5, 10, Math.PI);

const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
};

const CANE = new THREE.CylinderGeometry(0.011, 0.009, 0.84, 7);
const CROOK = new THREE.TorusGeometry(0.036, 0.011, 6, 10, Math.PI);

const BOUT = new THREE.CylinderGeometry(0.175, 0.175, 0.085, 22);
const WAIST = new THREE.CylinderGeometry(0.135, 0.135, 0.085, 20);
const NECK = new THREE.BoxGeometry(0.045, 0.5, 0.025);
const PEGS = new THREE.BoxGeometry(0.07, 0.13, 0.022);
const HOLE = new THREE.CylinderGeometry(0.045, 0.045, 0.088, 16);
const CANOPY = new THREE.ConeGeometry(0.09, 0.62, 9);
const RAG = new THREE.BoxGeometry(0.15, 0.03, 0.12);

const PROPS: Record<PropName, PropDef> = {
  phone: { bone: 'ElbowRight', at: [0.222, 0.725, -0.045], build: (mats) => mesh(PHONE, mats.solid(0x16181c, 0.35)) },
  cup: { bone: 'ElbowRight', at: [0.222, 0.75, -0.06], turn: [-1.4, 0, 0], build: (mats) => mesh(CUP, mats.solid(0xe9e2d2, 0.7)) },
  paper: {
    bone: 'TorsoPivot', at: [0, 1.17, -0.37], turn: [-0.5, 0, 0],
    build(mats) {
      const group = new THREE.Group();
      for (const side of [-1, 1]) {
        const page = mesh(PAGE, mats.solid(side < 0 ? 0xd9d5c8 : 0xcfcabb, 0.95), side * 0.12, 0, 0.03);
        page.rotation.y = side * 0.3;
        group.add(page);
      }
      return group;
    },
  },
  broom: {
    bone: 'TorsoPivot', at: [-0.03, 0.66, -0.4], turn: [0.3, 0, 0],
    build(mats) {
      const group = new THREE.Group();
      group.add(mesh(STICK, mats.solid(0x9a7443, 0.8)), mesh(BRISTLES, mats.solid(0xb08a3c, 1), 0, -0.66, 0));
      return group;
    },
  },
  cloth: { bone: 'ElbowRight', at: [0.222, 0.71, -0.03], build: (mats) => mesh(RAG, mats.cloth(0xd9a441)) },
  umbrella: {
    // Cerrado y en alto, para que el grupo no se pierda.
    bone: 'ElbowRight', at: [0.222, 0.7, -0.03], turn: [-Math.PI / 2, 0, 0],
    build(mats) {
      const group = new THREE.Group();
      group.add(mesh(CANE, mats.solid(0x2a2d2c, 0.5), 0, 0.1, 0), mesh(CANOPY, mats.cloth(0xc0392b), 0, 0.32, 0));
      return group;
    },
  },
  guitar: {
    bone: 'TorsoPivot', at: [0.09, 1.04, -0.2], turn: [Math.PI / 2 - 0.12, 0, 0.08],
    build(mats) {
      const group = new THREE.Group();
      const lie = new THREE.Group();
      const wood = mats.solid(0xb4733a, 0.35);
      const dark = mats.solid(0x3a2416, 0.5);
      // Tapa hacia delante y mástil hacia la izquierda.
      lie.add(mesh(BOUT, wood, 0, 0, 0), mesh(WAIST, wood, -0.2, 0, 0), mesh(HOLE, dark, -0.09, -0.002, 0));
      const neck = mesh(NECK, dark, -0.53, -0.045, 0);
      neck.rotation.set(Math.PI / 2, 0, Math.PI / 2);
      const pegs = mesh(PEGS, wood, -0.82, -0.045, 0);
      pegs.rotation.copy(neck.rotation);
      lie.add(neck, pegs);
      lie.rotation.y = -0.32;
      group.add(lie);
      return group;
    },
  },
  cane: {
    // Vertical con el brazo ya colocado para apoyarse en él.
    bone: 'ElbowRight', at: [0.228, 0.47, 0.235], turn: [-0.72, 0, 0],
    build(mats) {
      const group = new THREE.Group();
      const crook = mesh(CROOK, mats.solid(0x5a3a20, 0.6), 0, 0.42, 0.036);
      crook.rotation.y = Math.PI / 2;
      group.add(mesh(CANE, mats.solid(0x5a3a20, 0.6)), crook);
      return group;
    },
  },
  bag: {
    bone: 'ElbowLeft', at: [-0.235, 0.56, -0.02],
    build(mats) {
      const group = new THREE.Group();
      const handle = mesh(HANDLE, mats.solid(0x6b4a2b, 0.9), 0, 0.14, 0);
      handle.rotation.y = Math.PI / 2;
      group.add(mesh(BAG, mats.solid(0xc9b48c, 0.95)), handle);
      return group;
    },
  },
};

/** Objetos que lleva una persona; cada uno se crea la primera vez que hace falta. */
export class Carried {
  private readonly made = new Map<PropName, THREE.Object3D>();

  constructor(private readonly body: THREE.Object3D, private readonly mats: Materials) {}

  show(name: PropName, visible: boolean): void {
    let prop = this.made.get(name);
    if (!prop) {
      if (!visible) return;
      const made = this.create(name);
      if (!made) return;
      prop = made;
      this.made.set(name, prop);
    }
    prop.visible = visible;
  }

  /** Cuelga el objeto del hueso como si la persona estuviera en reposo. */
  private create(name: PropName): THREE.Object3D | null {
    const def = PROPS[name];
    const bone = this.body.getObjectByName(def.bone);
    const anchor = this.anchors.get(def.bone);
    if (!bone || !anchor) return null;
    const prop = def.build(this.mats);
    const place = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...(def.turn ?? [0, 0, 0]))).setPosition(...def.at);
    place.premultiply(anchor);
    place.decompose(prop.position, prop.quaternion, prop.scale);
    bone.add(prop);
    return prop;
  }

  /** De coordenadas del modelo a las de cada hueso, en reposo. */
  private readonly anchors = new Map<string, THREE.Matrix4>();

  /** Se llama con el cuerpo recién clonado, aún sin animar. */
  measure(): this {
    this.body.updateWorldMatrix(true, true);
    for (const bone of new Set(Object.values(PROPS).map((p) => p.bone))) {
      const node = this.body.getObjectByName(bone);
      if (node) this.anchors.set(bone, node.matrixWorld.clone().invert().multiply(this.body.matrixWorld));
    }
    return this;
  }
}
