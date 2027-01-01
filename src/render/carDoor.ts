import * as THREE from 'three';
import type { CarModel } from '../game/carModels';
import type { Lid } from '../game/trunkShape';
import { fillTrunk, hingeAt, LID_PARS, lidGrip, lidUniforms, swingLid } from './trunkLid';

const PARS = `
varying vec3 vDoorAt;
uniform vec2 uDoors;
uniform float uDoorPart;
uniform vec4 uDoorShape;
uniform vec4 uDoorEdge;
uniform vec3 uBack;
uniform vec2 uBackDoors;
bool inBack(vec3 p) {
  float y = p.y - uDoorShape.x;
  return uBack.x < 0.0 && y > 0.545 && y < uDoorShape.y - 0.1 && abs(p.x) < 0.565 && p.z < uBack.y + (y > 0.78 ? 0.24 : 0.075);
}
bool inDoor(vec3 p) {
  float ax = abs(p.x);
  float y = p.y - uDoorShape.x;
  if (y < 0.3 || y > uBack.z || p.z < uDoorEdge.w) return false;
  float belt = uDoorEdge.x;
  float front = uDoorEdge.y;
  if (belt > 0.91) front = mix(front - 0.1, front, clamp((y - 0.31) / 0.31, 0.0, 1.0));
  else if (y < 0.46) front = mix(front - 0.08, front, (y - 0.3) / 0.16);
  if (y > belt) front = min(front, mix(uDoorShape.z, uDoorShape.w, (y - belt) / (uDoorShape.y - 0.055 - belt)) - uDoorEdge.z + 0.035);
  // El salpicadero y el asiento se quedan en el coche.
  float inner = p.z > 0.5 && y < belt + 0.045 ? 0.705 : y < belt ? 0.6 : 0.5;
  return p.z < front && ax > inner;
}${LID_PARS}`;
const CUT = `
if (uDoorPart == 0.0) {
  if (uLidOpen > 0.5 && (inLid(vDoorAt) || inTrunk(vDoorAt))) discard;
  if (uBackDoors.x > 0.5 && inBack(vDoorAt)) discard;
  if (uBackDoors.y > 0.5 && vDoorAt.z < -0.8 && vDoorAt.y - uDoorShape.x > uDoorEdge.x + 0.215) discard;
  if ((vDoorAt.x > 0.0 ? uDoors.x : uDoors.y) > 0.5 && inDoor(vDoorAt)) discard;
} else if (uDoorPart > 2.5) {
  if (!inLid(vDoorAt)) discard;
} else if (abs(uDoorPart) > 1.5) {
  if (vDoorAt.x * uDoorPart <= 0.0 || !inBack(vDoorAt)) discard;
} else if (vDoorAt.x * uDoorPart <= 0.0 || !inDoor(vDoorAt)) discard;`;

type Compile = THREE.Material['onBeforeCompile'];

/** Cuánto se abre, en radianes, y dónde están las bisagras. */
const SWING = 1.05;
const HINGE = { x: 0.78, back: 0.02 };
/** Tirador de fuera, asa de dentro y manilla de los portones, sobre el suelo de un turismo sin alzar. */
const HANDLE = { x: 0.825, below: 0.115, z: -0.18 };
const PULL = { x: 0.67, below: 0.13, z: 0.12 };
const BACK_HANDLE = { x: 0.06, y: 0.8 };
/**
 * Una puerta pesa: arranca despacio, rebota un poco en el tope y, al cerrarla, va
 * cogiendo velocidad hasta el portazo.
 */
const STIFF = 34;
const DAMP = 6.6;
const SLAM = 13;
/** Cintura, canto de delante, distancia del parabrisas a la luna y canto de atrás de la puerta de un turismo. */
const CAR_EDGE = [0.905, 0.8, 0.22] as const;
const CAR_REAR = -0.3;
/** Los portones de una furgoneta se abren de par en par. */
const BACK_SWING = 1.95;
const BACK_X = 0.575;

const UP = new THREE.Vector3(0, 1, 0);
const CORNER = new THREE.Vector3();

/** Un paso de la hoja: apertura y velocidad. */
export function swung(level: number, pace: number, open: boolean, dt: number): [number, number] {
  for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 120) {
    const h = Math.min(left, 1 / 120);
    // Al cambiar de idea a medio camino no se arrastra la inercia contraria.
    pace += (open ? STIFF * (1 - level) - DAMP * pace : -SLAM - (pace > 0 ? pace * 12 : 0)) * h;
    level += pace * h;
    if (level <= 0) return [0, 0];
  }
  return [level, pace];
}

function discard(leaf: THREE.Group): void {
  leaf.removeFromParent();
  leaf.traverse((node) => { if (node instanceof THREE.Mesh) (node.material as THREE.Material).dispose(); });
}

/**
 * Puertas delanteras, portones de las furgonetas y maletero de los demás. El modelo no las trae sueltas: al abrir una, el coche deja
 * de dibujar ese trozo y la misma malla se dibuja otra vez, solo con la puerta,
 * girada en su bisagra. Vale también para la chapa abollada y las lunas rajadas.
 */
export class CarDoors {
  /** Apertura de la izquierda (conductor) y la derecha: 1 es el tope, que cede algo. */
  readonly level: [number, number] = [0, 0];
  private readonly pace: [number, number] = [0, 0];
  /** Lo que acaba de cerrarse de golpe, para que suene y se note; lo recoge quien lo mira. */
  slammed: 'left' | 'right' | 'back' | null = null;
  private readonly left: [number, number] = [0, 0];
  /** Apertura de los portones y segundos que les quedan abiertos. */
  backLevel = 0;
  private backPace = 0;
  private backLeft = 0;
  private backLeaves: [THREE.Group, THREE.Group] | null = null;
  /** Portones abiertos, y techo de la caja quitado para verla desde arriba. */
  private readonly back = { value: new THREE.Vector2() };
  private readonly hold: { value: THREE.Vector3 };
  private readonly open = { value: new THREE.Vector2() };
  private readonly shape: { value: THREE.Vector4 };
  private readonly edge: { value: THREE.Vector4 };
  /** Bisagra y tirador de este modelo: en uno ancho van más afuera. */
  private readonly hinge: number;
  private readonly handle: { x: number; below: number; z: number };
  private readonly base = new WeakMap<THREE.Material, { compile: Compile; key: string }>();
  private readonly leaves: [THREE.Group | null, THREE.Group | null] = [null, null];
  /** El maletero de un turismo, abierto o no, y lo que hay dentro. */
  private readonly lidOpen = { value: 0 };
  private readonly lidShape: ReturnType<typeof lidUniforms>;
  private lidLeaf: THREE.Group | null = null;
  private inside: THREE.Group | null = null;
  private stock: { guns: readonly string[]; boxes: number } = { guns: [], boxes: 0 };
  /** Alerón puesto en el taller: si va sobre la tapa, sube con ella. */
  tail: THREE.Object3D | null = null;

  constructor(private readonly body: THREE.Object3D, model: CarModel, readonly lid: Lid | null = null) {
    const [foot, head] = model.windscreen;
    this.shape = { value: new THREE.Vector4(model.lift, model.cabin.top - model.lift, foot, head) };
    this.hold = { value: new THREE.Vector3(model.hold?.rear ?? 0, model.hold?.back ?? 0, model.doorTop ?? model.cabin.top - model.lift - 0.07) };
    this.edge = { value: new THREE.Vector4(...(model.doorEdge ?? CAR_EDGE), model.doorRear ?? CAR_REAR) };
    this.handle = model.doorPull ? { ...HANDLE, x: model.doorPull[0], z: model.doorPull[1] } : HANDLE;
    this.hinge = HINGE.x + this.handle.x - HANDLE.x;
    this.lidShape = lidUniforms(lid);
    body.userData.doors = this;
  }

  /** Prepara un material de la carrocería para poder recortarle las puertas. */
  cut(material: THREE.Material): void {
    if (this.base.has(material)) return;
    const from = { compile: material.onBeforeCompile, key: material.customProgramCacheKey() };
    this.base.set(material, from);
    this.apply(material, from, 0);
  }

  private apply(material: THREE.Material, from: { compile: Compile; key: string }, part: number): void {
    material.customProgramCacheKey = () => `door:${from.key}`;
    material.onBeforeCompile = (shader, renderer) => {
      from.compile.call(material, shader, renderer);
      Object.assign(shader.uniforms, { uDoors: this.open, uDoorPart: { value: part }, uDoorShape: this.shape, uDoorEdge: this.edge, uBack: this.hold, uBackDoors: this.back, uLidOpen: this.lidOpen, ...this.lidShape });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vDoorAt;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDoorAt = position;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>${PARS}`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>${CUT}`);
    };
  }

  /** Abre una puerta y la deja así esos segundos; luego se cierra sola. */
  swing(right: boolean, seconds: number): void {
    const i = right ? 1 : 0;
    this.left[i] = Math.max(this.left[i], seconds);
  }

  /** Abre los portones, o el maletero, durante esos segundos. */
  swingBack(seconds: number): void {
    if (this.hold.value.x < 0 || this.lid) this.backLeft = Math.max(this.backLeft, seconds);
  }

  /** Lo lleva una mano: este fotograma va a esa apertura. */
  leadBack(level: number): void {
    this.backHeld = level;
  }
  private backHeld: number | null = null;

  /** Suelta los portones: se cierran ya. */
  shutBack(): void {
    this.backLeft = 0;
  }

  /** Dónde está ahora el tirador de una puerta, o su asa de dentro, en el mundo. */
  grip(right: boolean, inner: boolean, out: THREE.Vector3): THREE.Vector3 {
    const s = right ? -1 : 1;
    const { x, below, z } = inner ? PULL : this.handle;
    const hinge = this.edge.value.y - HINGE.back;
    out.set(s * (x - this.hinge), this.shape.value.x + this.edge.value.x - below, z - hinge).applyAxisAngle(UP, -s * SWING * this.level[right ? 1 : 0]);
    return this.body.localToWorld(out.add(CORNER.set(s * this.hinge, 0, hinge)));
  }

  /** Lo que se ve dentro del maletero la próxima vez que esté abierto, o ya si lo está. */
  load(guns: readonly string[], boxes: number): void {
    this.stock = { guns, boxes };
    if (!this.lidLeaf) return;
    this.inside?.removeFromParent();
    this.body.add(this.inside = fillTrunk(this.lid!, guns, boxes));
  }

  /** Por donde se agarra cada portón, o el borde del maletero, en el mundo. */
  backGrip(right: boolean, out: THREE.Vector3): THREE.Vector3 {
    if (this.lid) {
      lidGrip(this.lid, right, out);
      if (this.lidLeaf) this.lidLeaf.updateMatrix(), out.sub(hingeAt(this.lid)).applyMatrix4(this.lidLeaf.matrix);
      return this.body.localToWorld(out);
    }
    const s = right ? -1 : 1;
    const { x: rear } = this.hold.value;
    out.set(s * (BACK_HANDLE.x - BACK_X), this.shape.value.x + BACK_HANDLE.y, 0).applyAxisAngle(UP, s * -BACK_SWING * this.backLevel);
    return this.body.localToWorld(out.add(CORNER.set(s * BACK_X, 0, rear)));
  }

  /** Quita de la vista el techo de la caja. */
  bare(on: boolean): void {
    this.back.value.y = on ? 1 : 0;
  }

  private updateBack(dt: number): void {
    if (this.backLeft <= 0 && this.backLevel === 0 && !this.backHeld) return;
    this.backLeft = Math.max(0, this.backLeft - dt);
    // Con la mano puesta va donde vaya la mano; suelta, sigue sola.
    if (this.backHeld !== null) [this.backLevel, this.backPace, this.backHeld] = [this.backHeld, 0, null];
    else [this.backLevel, this.backPace] = swung(this.backLevel, this.backPace, this.backLeft > 0, dt);
    const level = this.backLevel;
    if (this.lid) {
      this.updateLid(this.lid, level);
      return;
    }
    if (level > 0) this.backLeaves ??= [this.build(2, BACK_X, this.hold.value.x), this.build(-2, -BACK_X, this.hold.value.x)];
    this.backLeaves?.forEach((leaf, i) => { leaf.rotation.y = (i === 0 ? -1 : 1) * BACK_SWING * level; });
    if (level === 0) {
      this.closeBack();
      this.slammed = 'back';
    }
    this.back.value.x = this.backLeaves ? 1 : 0;
  }

  private closeBack(): void {
    this.backLeaves?.forEach(discard);
    this.backLeaves = null;
    if (this.tail?.parent === this.lidLeaf && this.tail && this.lid) {
      this.tail.position.add(hingeAt(this.lid));
      this.body.add(this.tail);
    }
    if (this.lidLeaf) discard(this.lidLeaf);
    this.lidLeaf = null;
    this.inside?.removeFromParent();
    this.inside = null;
    this.lidOpen.value = 0;
  }

  private updateLid(lid: Lid, level: number): void {
    if (level > 0 && !this.lidLeaf) {
      const hinge = hingeAt(lid);
      this.lidLeaf = this.build(3, hinge.x, hinge.z, hinge.y);
      if (this.tail && (lid.style === 'deck' || lid.style === 'winged')) {
        this.tail.position.sub(hinge);
        this.lidLeaf.add(this.tail);
      }
      this.lidOpen.value = 1;
      this.load(this.stock.guns, this.stock.boxes);
    }
    if (this.lidLeaf) swingLid(this.lidLeaf, lid, level);
    if (level === 0) {
      this.closeBack();
      this.slammed = 'back';
    }
  }

  update(dt: number): void {
    this.updateBack(dt);
    for (const i of [0, 1] as const) {
      if (this.left[i] <= 0 && this.level[i] === 0) continue;
      this.left[i] = Math.max(0, this.left[i] - dt);
      [this.level[i], this.pace[i]] = swung(this.level[i], this.pace[i], this.left[i] > 0, dt);
      const level = this.level[i];
      if (level > 0 && !this.leaves[i]) this.leaves[i] = this.build(i === 0 ? 1 : -1, i === 0 ? this.hinge : -this.hinge, this.edge.value.y - HINGE.back);
      const leaf = this.leaves[i];
      if (!leaf) continue;
      leaf.rotation.y = (i === 0 ? -1 : 1) * SWING * level;
      if (level === 0) {
        this.close(i);
        this.slammed = i === 0 ? 'left' : 'right';
      }
    }
    this.open.value.set(this.leaves[0] ? 1 : 0, this.leaves[1] ? 1 : 0);
  }

  /** Cerradas de golpe. */
  shut(): void {
    this.left.fill(0);
    for (const i of [0, 1] as const) {
      this.level[i] = 0;
      this.pace[i] = 0;
      this.close(i);
    }
    this.open.value.set(0, 0);
    this.backLeft = 0;
    this.backLevel = 0;
    this.backPace = 0;
    this.closeBack();
    this.back.value.set(0, 0);
  }

  private close(i: 0 | 1): void {
    const leaf = this.leaves[i];
    if (!leaf) return;
    discard(leaf);
    this.leaves[i] = null;
  }

  /** Copia del coche recortada a una hoja, con el origen en su bisagra. */
  private build(part: number, x: number, z: number, y = 0): THREE.Group {
    const leaf = new THREE.Group();
    leaf.position.set(x, y, z);
    this.body.updateWorldMatrix(true, true);
    const inverse = this.body.matrixWorld.clone().invert();
    const copies: THREE.Mesh[] = [];
    this.body.traverseVisible((node) => {
      if (!(node instanceof THREE.Mesh) || Array.isArray(node.material)) return;
      const from = this.base.get(node.material as THREE.Material);
      if (!from) return;
      const material = (node.material as THREE.Material).clone();
      this.apply(material, from, part);
      const copy = new THREE.Mesh(node.geometry as THREE.BufferGeometry, material);
      copy.matrixAutoUpdate = false;
      copy.matrix.multiplyMatrices(inverse, node.matrixWorld).premultiply(new THREE.Matrix4().makeTranslation(-x, -y, -z));
      copy.receiveShadow = node.receiveShadow;
      // Ni se abolla ni cuenta como pieza del coche.
      copy.userData.lite = true;
      copy.raycast = () => {};
      copies.push(copy);
    });
    leaf.add(...copies);
    this.body.add(leaf);
    return leaf;
  }
}
