import * as THREE from 'three';
import type { CarModel } from '../game/carModels';

const PARS = `
varying vec3 vDoorAt;
uniform vec2 uDoors;
uniform float uDoorPart;
uniform vec4 uDoorShape;
bool inDoor(vec3 p) {
  float ax = abs(p.x);
  float y = p.y - uDoorShape.x;
  if (y < 0.3 || y > uDoorShape.y - 0.07 || p.z < -0.3) return false;
  float front = y < 0.46 ? mix(0.72, 0.8, (y - 0.3) / 0.16) : 0.8;
  if (y > 0.905) front = min(front, mix(uDoorShape.z, uDoorShape.w, (y - 0.905) / (uDoorShape.y - 0.96)) - 0.185);
  // El salpicadero y el asiento se quedan en el coche.
  float inner = p.z > 0.5 && y < 0.95 ? 0.705 : y < 0.905 ? 0.6 : 0.5;
  return p.z < front && ax > inner;
}`;
const CUT = `
if (uDoorPart == 0.0) {
  if ((vDoorAt.x > 0.0 ? uDoors.x : uDoors.y) > 0.5 && inDoor(vDoorAt)) discard;
} else if (vDoorAt.x * uDoorPart <= 0.0 || !inDoor(vDoorAt)) discard;`;

type Compile = THREE.Material['onBeforeCompile'];

/** Cuánto se abre, en radianes, y dónde están las bisagras. */
const SWING = 1.05;
const HINGE = { x: 0.78, z: 0.78 };

/**
 * Puertas delanteras. El modelo no las trae sueltas: al abrir una, el coche deja
 * de dibujar ese trozo y la misma malla se dibuja otra vez, solo con la puerta,
 * girada en su bisagra. Vale también para la chapa abollada y las lunas rajadas.
 */
export class CarDoors {
  /** Apertura de la izquierda (conductor) y la derecha, 0..1. */
  readonly level: [number, number] = [0, 0];
  private readonly left: [number, number] = [0, 0];
  private readonly open = { value: new THREE.Vector2() };
  private readonly shape: { value: THREE.Vector4 };
  private readonly base = new WeakMap<THREE.Material, { compile: Compile; key: string }>();
  private readonly leaves: [THREE.Group | null, THREE.Group | null] = [null, null];

  constructor(private readonly body: THREE.Object3D, model: CarModel) {
    const [foot, head] = model.windscreen;
    this.shape = { value: new THREE.Vector4(model.lift, model.cabin.top - model.lift, foot, head) };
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
      Object.assign(shader.uniforms, { uDoors: this.open, uDoorPart: { value: part }, uDoorShape: this.shape });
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

  update(dt: number): void {
    for (const i of [0, 1] as const) {
      if (this.left[i] <= 0 && this.level[i] === 0) continue;
      this.left[i] = Math.max(0, this.left[i] - dt);
      const step = dt / 0.3;
      this.level[i] = this.left[i] > 0 ? Math.min(1, this.level[i] + step) : Math.max(0, this.level[i] - step);
      const level = this.level[i];
      if (level > 0 && !this.leaves[i]) this.leaves[i] = this.build(i);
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
  }

  private close(i: 0 | 1): void {
    const leaf = this.leaves[i];
    if (!leaf) return;
    leaf.removeFromParent();
    leaf.traverse((node) => { if (node instanceof THREE.Mesh) (node.material as THREE.Material).dispose(); });
    this.leaves[i] = null;
  }

  private build(i: 0 | 1): THREE.Group {
    const side = i === 0 ? 1 : -1;
    const leaf = new THREE.Group();
    leaf.position.set(HINGE.x * side, 0, HINGE.z);
    this.body.updateWorldMatrix(true, true);
    const inverse = this.body.matrixWorld.clone().invert();
    const copies: THREE.Mesh[] = [];
    this.body.traverseVisible((node) => {
      if (!(node instanceof THREE.Mesh) || Array.isArray(node.material)) return;
      const from = this.base.get(node.material as THREE.Material);
      if (!from) return;
      const material = (node.material as THREE.Material).clone();
      this.apply(material, from, side);
      const copy = new THREE.Mesh(node.geometry as THREE.BufferGeometry, material);
      copy.matrixAutoUpdate = false;
      copy.matrix.multiplyMatrices(inverse, node.matrixWorld).premultiply(new THREE.Matrix4().makeTranslation(-HINGE.x * side, 0, -HINGE.z));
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
