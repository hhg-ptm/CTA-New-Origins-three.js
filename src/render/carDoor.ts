import * as THREE from 'three';
import type { CarModel } from '../game/carModels';

const PARS = `
varying vec3 vDoorAt;
uniform vec2 uDoors;
uniform float uDoorPart;
uniform vec4 uDoorShape;
uniform vec3 uDoorEdge;
uniform vec3 uBack;
uniform vec2 uBackDoors;
bool inBack(vec3 p) {
  float y = p.y - uDoorShape.x;
  return uBack.x < 0.0 && y > 0.545 && y < uDoorShape.y - 0.1 && abs(p.x) < 0.565 && p.z < uBack.y + (y > 0.78 ? 0.24 : 0.075);
}
bool inDoor(vec3 p) {
  float ax = abs(p.x);
  float y = p.y - uDoorShape.x;
  if (y < 0.3 || y > uBack.z || p.z < -0.3) return false;
  float belt = uDoorEdge.x;
  float front = uDoorEdge.y;
  if (belt > 0.91) front = mix(front - 0.1, front, clamp((y - 0.31) / 0.31, 0.0, 1.0));
  else if (y < 0.46) front = mix(front - 0.08, front, (y - 0.3) / 0.16);
  if (y > belt) front = min(front, mix(uDoorShape.z, uDoorShape.w, (y - belt) / (uDoorShape.y - 0.055 - belt)) - uDoorEdge.z + 0.035);
  // El salpicadero y el asiento se quedan en el coche.
  float inner = p.z > 0.5 && y < belt + 0.045 ? 0.705 : y < belt ? 0.6 : 0.5;
  return p.z < front && ax > inner;
}`;
const CUT = `
if (uDoorPart == 0.0) {
  if (uBackDoors.x > 0.5 && inBack(vDoorAt)) discard;
  if (uBackDoors.y > 0.5 && vDoorAt.z < -0.8 && vDoorAt.y - uDoorShape.x > uDoorEdge.x + 0.215) discard;
  if ((vDoorAt.x > 0.0 ? uDoors.x : uDoors.y) > 0.5 && inDoor(vDoorAt)) discard;
} else if (abs(uDoorPart) > 1.5) {
  if (vDoorAt.x * uDoorPart <= 0.0 || !inBack(vDoorAt)) discard;
} else if (vDoorAt.x * uDoorPart <= 0.0 || !inDoor(vDoorAt)) discard;`;

type Compile = THREE.Material['onBeforeCompile'];

/** Cuánto se abre, en radianes, y dónde están las bisagras. */
const SWING = 1.05;
const HINGE = { x: 0.78, back: 0.02 };
/** Cintura, canto de delante y distancia del parabrisas a la luna de la puerta de un turismo. */
const CAR_EDGE = [0.905, 0.8, 0.22] as const;
/** Los portones de una furgoneta se abren de par en par. */
const BACK_SWING = 1.95;
const BACK_X = 0.575;

function discard(leaf: THREE.Group): void {
  leaf.removeFromParent();
  leaf.traverse((node) => { if (node instanceof THREE.Mesh) (node.material as THREE.Material).dispose(); });
}

/**
 * Puertas delanteras y portones de las furgonetas. El modelo no las trae sueltas: al abrir una, el coche deja
 * de dibujar ese trozo y la misma malla se dibuja otra vez, solo con la puerta,
 * girada en su bisagra. Vale también para la chapa abollada y las lunas rajadas.
 */
export class CarDoors {
  /** Apertura de la izquierda (conductor) y la derecha, 0..1. */
  readonly level: [number, number] = [0, 0];
  private readonly left: [number, number] = [0, 0];
  /** Apertura de los portones y segundos que les quedan abiertos. */
  backLevel = 0;
  private backLeft = 0;
  private backLeaves: [THREE.Group, THREE.Group] | null = null;
  /** Portones abiertos, y techo de la caja quitado para verla desde arriba. */
  private readonly back = { value: new THREE.Vector2() };
  private readonly hold: { value: THREE.Vector3 };
  private readonly open = { value: new THREE.Vector2() };
  private readonly shape: { value: THREE.Vector4 };
  private readonly edge: { value: THREE.Vector3 };
  private readonly base = new WeakMap<THREE.Material, { compile: Compile; key: string }>();
  private readonly leaves: [THREE.Group | null, THREE.Group | null] = [null, null];

  constructor(private readonly body: THREE.Object3D, model: CarModel) {
    const [foot, head] = model.windscreen;
    this.shape = { value: new THREE.Vector4(model.lift, model.cabin.top - model.lift, foot, head) };
    this.hold = { value: new THREE.Vector3(model.hold?.rear ?? 0, model.hold?.back ?? 0, model.doorTop ?? model.cabin.top - model.lift - 0.07) };
    this.edge = { value: new THREE.Vector3(...(model.doorEdge ?? CAR_EDGE)) };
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
      Object.assign(shader.uniforms, { uDoors: this.open, uDoorPart: { value: part }, uDoorShape: this.shape, uDoorEdge: this.edge, uBack: this.hold, uBackDoors: this.back });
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

  /** Abre los portones durante esos segundos. */
  swingBack(seconds: number): void {
    if (this.hold.value.x < 0) this.backLeft = Math.max(this.backLeft, seconds);
  }

  /** Quita de la vista el techo de la caja. */
  bare(on: boolean): void {
    this.back.value.y = on ? 1 : 0;
  }

  private updateBack(dt: number): void {
    if (this.backLeft <= 0 && this.backLevel === 0) return;
    this.backLeft = Math.max(0, this.backLeft - dt);
    const step = dt / 0.38;
    this.backLevel = this.backLeft > 0 ? Math.min(1, this.backLevel + step) : Math.max(0, this.backLevel - step);
    const level = this.backLevel;
    if (level > 0) this.backLeaves ??= [this.build(2, BACK_X, this.hold.value.x), this.build(-2, -BACK_X, this.hold.value.x)];
    const eased = level * level * (3 - 2 * level);
    this.backLeaves?.forEach((leaf, i) => { leaf.rotation.y = (i === 0 ? -1 : 1) * BACK_SWING * eased; });
    if (level === 0) this.closeBack();
    this.back.value.x = this.backLeaves ? 1 : 0;
  }

  private closeBack(): void {
    this.backLeaves?.forEach(discard);
    this.backLeaves = null;
  }

  update(dt: number): void {
    this.updateBack(dt);
    for (const i of [0, 1] as const) {
      if (this.left[i] <= 0 && this.level[i] === 0) continue;
      this.left[i] = Math.max(0, this.left[i] - dt);
      const step = dt / 0.3;
      this.level[i] = this.left[i] > 0 ? Math.min(1, this.level[i] + step) : Math.max(0, this.level[i] - step);
      const level = this.level[i];
      if (level > 0 && !this.leaves[i]) this.leaves[i] = this.build(i === 0 ? 1 : -1, i === 0 ? HINGE.x : -HINGE.x, this.edge.value.y - HINGE.back);
      const leaf = this.leaves[i];
      if (!leaf) continue;
      const eased = level * level * (3 - 2 * level);
      leaf.rotation.y = (i === 0 ? -1 : 1) * SWING * eased;
      if (level === 0) this.close(i);
    }
    this.open.value.set(this.leaves[0] ? 1 : 0, this.leaves[1] ? 1 : 0);
  }

  /** Cerradas de golpe. */
  shut(): void {
    this.left.fill(0);
    for (const i of [0, 1] as const) {
      this.level[i] = 0;
      this.close(i);
    }
    this.open.value.set(0, 0);
    this.backLeft = 0;
    this.backLevel = 0;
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
  private build(part: number, x: number, z: number): THREE.Group {
    const leaf = new THREE.Group();
    leaf.position.set(x, 0, z);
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
      copy.matrix.multiplyMatrices(inverse, node.matrixWorld).premultiply(new THREE.Matrix4().makeTranslation(-x, 0, -z));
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
