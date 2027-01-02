import * as THREE from 'three';
import type { Gesture } from '../core/gesture';
import type { Materials } from '../render/materials';
import { mist } from '../render/mist';
import { boardTexture } from '../render/board';
import { guitarBody, guitarStrap } from '../render/sewn';

export type PropName = 'phone' | 'paper' | 'cup' | 'broom' | 'bag' | 'cane' | 'guitar' | 'umbrella' | 'brolly' | 'cloth' | 'sign' | 'megaphone' | 'camera' | 'mic' | 'sack' | 'beer' | 'wine' | 'tumbler' | 'shot';

/** Objeto que pide cada gesto. */
export const GESTURE_PROP: Partial<Record<Gesture, PropName>> = {
  phone: 'phone', call: 'phone', film: 'phone', read: 'paper', drink: 'cup', sweep: 'broom', cane: 'cane',
  guitar: 'guitar', umbrella: 'umbrella', brolly: 'brolly', wipe: 'cloth',
  sign: 'sign', megaphone: 'megaphone', camera: 'camera', mic: 'mic', haul: 'sack',
};
/** Objetos que aparecen y desaparecen con el gesto. */
export const GESTURE_PROPS: readonly PropName[] = ['phone', 'paper', 'cup', 'broom', 'guitar', 'cloth', 'sign', 'megaphone', 'camera', 'mic', 'sack'];

interface PropDef {
  bone: string;
  /** Sitio en el modelo en reposo, que mira a −Z. */
  at: readonly [number, number, number];
  turn?: readonly [number, number, number];
  /** `text` es lo que lleva escrito, si lleva algo. */
  build(mats: Materials, text?: string, whose?: number): THREE.Object3D;
}

const PHONE = new THREE.BoxGeometry(0.082, 0.17, 0.014);
/** Metros entre las dos manos con las hojas a su tamaño. */
const SHEET_GRIP = 0.45;
const [HAND_A, HAND_B, ACROSS, SIDE] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const PAGE = new THREE.BoxGeometry(0.25, 0.33, 0.004);
/** Vidrio de los vasos. */
export const GLASSWARE = new THREE.MeshStandardMaterial({ color: 0xdfeef0, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.34, depthWrite: false });
GLASSWARE.onBeforeCompile = mist;
GLASSWARE.customProgramCacheKey = () => 'glassware';
/** Un vaso recto: el vidrio y lo que lleva dentro, con su espuma si la tiene. `lift`, lo que lo sube el pie. */
function tumbler(mats: Materials, r: number, h: number, full: number, color: number, foam = 0, lift = 0): THREE.Group {
  const group = new THREE.Group();
  const base = lift - h / 2;
  group.add(mesh(new THREE.CylinderGeometry(r, r * 0.82, h, 14), GLASSWARE, 0, lift, 0));
  group.add(mesh(new THREE.CylinderGeometry(r * 0.9, r * 0.76, h * full, 12), mats.solid(color, 0.25), 0, base + 0.006 + (h * full) / 2, 0));
  if (foam > 0) group.add(mesh(new THREE.CylinderGeometry(r * 0.92, r * 0.9, foam, 12), mats.solid(0xf6f1e2, 0.9), 0, base + 0.006 + h * full + foam / 2, 0));
  return group;
}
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

const GUITAR = guitarBody(0.085);
const SOUNDBOARD = guitarBody(0.012).scale(0.955, 0.945, 1);
const HOLE = new THREE.CircleGeometry(0.04, 20);
const ROSETTE = new THREE.RingGeometry(0.042, 0.052, 24);
const NECK = new THREE.BoxGeometry(0.33, 0.042, 0.022);
const FRETBOARD = new THREE.BoxGeometry(0.4, 0.044, 0.006);
const HEADSTOCK = new THREE.BoxGeometry(0.12, 0.062, 0.016);
const PEG = new THREE.CylinderGeometry(0.007, 0.007, 0.088, 6);
const BRIDGE = new THREE.BoxGeometry(0.022, 0.1, 0.01);
const STRINGS = new THREE.BoxGeometry(0.62, 0.0016, 0.0016);
const STRAP = guitarStrap();
const CANOPY = new THREE.ConeGeometry(0.09, 0.62, 9);
/** Paraguas abierto: ocho gajos con la punta de cada varilla caída. */
const DOME = new THREE.ConeGeometry(0.56, 0.24, 8, 2, true);
(() => {
  const p = DOME.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) if (Math.abs(p.getY(i)) < 0.01) p.setXYZ(i, p.getX(i) * 1.28, 0.035, p.getZ(i) * 1.28);
  DOME.computeVertexNormals();
})();
const SHAFT = new THREE.CylinderGeometry(0.009, 0.009, 0.86, 6);
const cloths = new Map<number, THREE.Material>();
const BROLLIES = [0x20252c, 0x20252c, 0x2b3a5c, 0x7c2430, 0x2f5a46, 0x8a6a34, 0x54406e, 0xb8b2a4];
const RAG = new THREE.BoxGeometry(0.15, 0.03, 0.12);

const POLE = new THREE.CylinderGeometry(0.014, 0.014, 1.5, 6);
const PLACARD = new THREE.BoxGeometry(0.72, 0.5, 0.012);
const HORN = new THREE.CylinderGeometry(0.035, 0.11, 0.26, 16, 1, true).rotateX(-Math.PI / 2);
const MOUTHPIECE = new THREE.CylinderGeometry(0.04, 0.04, 0.09, 12).rotateX(Math.PI / 2);
const RIG = new THREE.BoxGeometry(0.13, 0.17, 0.36);
const LENS = new THREE.CylinderGeometry(0.05, 0.045, 0.16, 14).rotateX(Math.PI / 2);
const GRIP = new THREE.BoxGeometry(0.03, 0.05, 0.2);
const WAND = new THREE.CylinderGeometry(0.013, 0.011, 0.19, 8);
const BALL = new THREE.SphereGeometry(0.03, 12, 9);
const CUBE = new THREE.BoxGeometry(0.055, 0.045, 0.055);
const SACK = new THREE.CapsuleGeometry(0.15, 0.42, 5, 12).rotateX(Math.PI / 2).scale(1.05, 0.72, 1);

/** Objetos que lleva también el jugador. */
export const sackOf = (mats: Materials): THREE.Mesh => mesh(SACK, mats.cloth(0xb9a98a));

const FACING = new THREE.Quaternion();
const BONE = new THREE.Quaternion();
/** Hacia la cabeza, que queda a la izquierda de la mano, y un dedo hacia atrás. */
const LEAN = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.05, 0, 0.12));

const PROPS: Record<PropName, PropDef> = {
  sign: {
    bone: 'TorsoPivot', at: [0, 1.52, -0.34], turn: [0.06, 0, 0],
    build(mats, text = '¡BASTA YA!') {
      const group = new THREE.Group();
      const board = new THREE.MeshStandardMaterial({ map: boardTexture(text), color: 0xffffff, roughness: 0.9 });
      const card = mats.solid(0xe9e4d6, 0.95);
      const face = new THREE.Mesh(PLACARD, [card, card, card, card, board, board]);
      face.position.y = 0.72;
      face.castShadow = true;
      // La figura mira a −Z: el cartel se lee de frente y por detrás.
      group.add(mesh(POLE, mats.solid(0xa07c4a, 0.8), 0, 0, 0.014), face);
      return group;
    },
  },
  megaphone: {
    bone: 'HeadPivot', at: [0.03, 1.555, -0.2],
    build(mats) {
      const group = new THREE.Group();
      const red = mats.solid(0xc8402f, 0.45).clone();
      red.side = THREE.DoubleSide;
      group.add(mesh(HORN, red, 0, 0, -0.17), mesh(MOUTHPIECE, mats.solid(0xe9e6dc, 0.5)));
      return group;
    },
  },
  camera: {
    bone: 'TorsoPivot', at: [0.17, 1.63, -0.1],
    build(mats) {
      const group = new THREE.Group();
      const dark = mats.solid(0x1d1f23, 0.45);
      group.add(mesh(RIG, dark), mesh(LENS, dark, 0, 0.01, -0.25), mesh(GRIP, mats.solid(0x3a3d42, 0.6), 0, 0.12, -0.04), mesh(CUBE, mats.solid(0xb7362b, 0.4), 0.05, 0.1, 0.12));
      return group;
    },
  },
  mic: {
    bone: 'ElbowRight', at: [0.222, 0.71, -0.06], turn: [-Math.PI / 2 + 0.2, 0, 0],
    build(mats) {
      const group = new THREE.Group();
      group.add(mesh(WAND, mats.solid(0x202226, 0.4)), mesh(BALL, mats.solid(0x2c2f35, 0.95), 0, 0.12, 0), mesh(CUBE, mats.solid(0x2f7fae, 0.5), 0, 0.065, 0));
      return group;
    },
  },
  sack: { bone: 'TorsoPivot', at: [0.28, 1.58, 0.04], turn: [0.1, 0.05, 0], build: sackOf },
  phone: { bone: 'ElbowRight', at: [0.222, 0.725, -0.045], build: (mats) => mesh(PHONE, mats.solid(0x16181c, 0.35)) },
  cup: { bone: 'ElbowRight', at: [0.222, 0.75, -0.06], turn: [-1.4, 0, 0], build: (mats) => mesh(CUP, mats.solid(0xe9e2d2, 0.7)) },
  beer: { bone: 'ElbowRight', at: [0.222, 0.75, -0.066], turn: [-1.4, 0, 0], build: (mats) => tumbler(mats, 0.036, 0.14, 0.72, 0xd99a22, 0.016) },
  tumbler: {
    bone: 'ElbowRight', at: [0.222, 0.75, -0.066], turn: [-1.4, 0, 0],
    build(mats) {
      const group = tumbler(mats, 0.039, 0.13, 0.7, 0x4a2412);
      for (const [x, y, z, t] of [[0.01, 0.03, 0.012, 0.4], [-0.012, 0.036, -0.008, 1.1]] as const) {
        const ice = mesh(CUBE, mats.solid(0xe4f0f2, 0.15), x, y, z);
        ice.scale.setScalar(0.3);
        ice.rotation.set(t, t, 0);
        group.add(ice);
      }
      return group;
    },
  },
  shot: { bone: 'ElbowRight', at: [0.222, 0.745, -0.066], turn: [-1.4, 0, 0], build: (mats) => tumbler(mats, 0.023, 0.062, 0.78, 0xa8692a) },
  wine: {
    bone: 'ElbowRight', at: [0.222, 0.75, -0.06], turn: [-1.4, 0, 0],
    build(mats) {
      const group = tumbler(mats, 0.038, 0.075, 0.5, 0x5a1024, 0, 0.075);
      group.add(mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.09, 6), GLASSWARE, 0, -0.006, 0), mesh(new THREE.CylinderGeometry(0.032, 0.034, 0.004, 14), GLASSWARE, 0, -0.052, 0));
      return group;
    },
  },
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
  brolly: {
    // Abierto sobre la cabeza, un poco echado hacia atrás.
    bone: 'ElbowRight', at: [0.222, 0.71, -0.03], turn: [-2.02, 0, 0.2],
    build(mats, _text, whose = 0) {
      const group = new THREE.Group();
      const color = BROLLIES[whose % BROLLIES.length]!;
      let cloth = cloths.get(color);
      if (!cloth) {
        cloth = mats.cloth(color).clone();
        cloth.side = THREE.DoubleSide;
        cloths.set(color, cloth);
      }
      group.add(mesh(SHAFT, mats.solid(0x2a2d2c, 0.5), 0, 0.37, 0), mesh(DOME, cloth, 0, 0.74, 0));
      return group;
    },
  },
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
    // La correa va en coordenadas del modelo y la guitarra, contra la barriga con el mástil en alto.
    bone: 'TorsoPivot', at: [0, 0, 0],
    build(mats) {
      const wood = mats.solid(0x9a5a2a, 0.35);
      const top = mats.solid(0xd9a259, 0.35);
      const dark = mats.solid(0x2c1b12, 0.5);
      const steel = mats.solid(0xc9c4b4, 0.35);
      const body = new THREE.Group();
      // De frente a la persona, +Z es la tapa.
      body.add(mesh(GUITAR, wood), mesh(SOUNDBOARD, top, 0, 0, 0.0375), mesh(ROSETTE, dark, -0.045, 0, 0.0442), mesh(HOLE, dark, -0.045, 0, 0.0441));
      body.add(mesh(NECK, wood, -0.35, 0, 0.026), mesh(FRETBOARD, dark, -0.305, 0, 0.04), mesh(BRIDGE, dark, 0.095, 0, 0.046));
      const head = mesh(HEADSTOCK, wood, -0.565, 0, 0.022);
      head.rotation.y = -0.2;
      body.add(head, ...[-0.53, -0.565, -0.6].map((x) => mesh(PEG, steel, x, 0, 0.02 - (x + 0.53) * -0.2)));
      body.add(...[-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((i) => mesh(STRINGS, steel, -0.21, i * 0.0062, 0.0485)));
      const along = new THREE.Vector3(Math.cos(0.33), -Math.sin(0.33), 0.16).normalize();
      const face = new THREE.Vector3(0, 0.12, -1);
      face.addScaledVector(along, -face.dot(along)).normalize();
      body.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(along, face.clone().cross(along), face));
      body.position.set(0.07, 1.03, -0.185);
      const group = new THREE.Group();
      group.add(body, mesh(STRAP, mats.solid(0x5a2f22, 0.8)));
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

  constructor(private readonly body: THREE.Object3D, private readonly mats: Materials, private readonly text?: string, private readonly whose = 0) {}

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

  /** ¿Lleva algo a la vista? */
  get busy(): boolean {
    for (const prop of this.made.values()) if (prop.visible) return true;
    return false;
  }

  /** Cuelga el objeto del hueso como si la persona estuviera en reposo. */
  private create(name: PropName): THREE.Object3D | null {
    const def = PROPS[name];
    const bone = this.body.getObjectByName(def.bone);
    const anchor = this.anchors.get(def.bone);
    if (!bone || !anchor) return null;
    const prop = def.build(this.mats, this.text, this.whose);
    const place = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...(def.turn ?? [0, 0, 0]))).setPosition(...def.at);
    place.premultiply(anchor);
    place.decompose(prop.position, prop.quaternion, prop.scale);
    bone.add(prop);
    return prop;
  }

  /** Lleva el periódico o el plano a donde están las manos, para que lo cojan por los bordes sea cual sea la talla. */
  grip(left: THREE.Vector3, right: THREE.Vector3): void {
    const prop = this.made.get('paper');
    if (!prop?.visible || !prop.parent) return;
    const [a, b] = [prop.parent.worldToLocal(HAND_A.copy(left)), prop.parent.worldToLocal(HAND_B.copy(right))];
    const rest = (prop.userData.rest ??= prop.quaternion.clone()) as THREE.Quaternion;
    const span = ACROSS.subVectors(b, a);
    const wide = span.length();
    if (wide < 0.05) return;
    span.divideScalar(wide);
    const side = SIDE.set(1, 0, 0).applyQuaternion(rest);
    prop.quaternion.setFromUnitVectors(side, span).multiply(rest);
    prop.scale.x = wide / SHEET_GRIP;
    // Se coge por el tercio de abajo.
    prop.position.addVectors(a, b).multiplyScalar(0.5).add(SIDE.set(0, 0.075, -0.012).applyQuaternion(prop.quaternion));
  }

  /** El paraguas abierto va derecho aunque el brazo se balancee al andar: solo se inclina un poco hacia la cabeza. */
  upright(): void {
    const prop = this.made.get('brolly');
    if (!prop?.visible || !prop.parent) return;
    this.body.getWorldQuaternion(FACING);
    prop.parent.getWorldQuaternion(BONE).invert();
    prop.quaternion.copy(BONE).multiply(FACING).multiply(LEAN);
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
