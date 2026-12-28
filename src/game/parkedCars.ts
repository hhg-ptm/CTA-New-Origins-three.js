import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import type { Vec2 } from '../core/geom';
import { mist } from '../render/mist';
import type { CarKind } from './carModels';
import { shapeTop } from './carShape';
import { farCar, farPaint } from './farCars';

/** Coche aparcado de adorno: el sitio, el modelo y el color, siempre los mismos en cada plaza. */
export interface ParkedCar extends Vec2 {
  readonly index: number;
  readonly heading: number;
  readonly kind: CarKind;
  readonly paint: number;
}

type Bay = Vec2 & { readonly heading: number };

/** Lo que se ve aparcado en una calle cualquiera, sin rarezas ni motos. */
const KINDS: readonly CarKind[] = ['compact-car', 'hatch', 'micro', 'suv', 'estate', 'coria', 'van', 'hatch', 'sedan', 'classic', 'compact-car', 'offroad', 'hurdes', 'plasencia', 'arroyo', 'plasencia', 'coria', 'tajo', 'sora', 'encina', 'sora', 'nami', 'yama'];
/** Blancos, grises y negros sobre todo, como en la calle. */
const PAINTS = [0xe4e2dc, 0xb9bcbe, 0x26282b, 0xe4e2dc, 0x6d7278, 0x2b3f66, 0x8c2f2a, 0xc9c4b6, 0x4a4f58, 0x7a8fa3, 0xe4e2dc, 0x3d5a3f] as const;
/** Parte de las plazas ocupadas: junto a las casas casi todas; en un aparcamiento, algo más de la mitad. */
const FULL = 0.86;
const LOT = 0.55;
/** Hasta dónde se dibujan, cuántos como mucho y a qué distancia uno pasa a ser de verdad. */
const REACH = 78;
const MOST = 170;
/** Más allá, y hasta aquí, van como bultos con su color, todos en una llamada de dibujo. */
const VISTA = 420;
const CROWD = 3200;
export const NEAR_M = 13;
const CELL = 16;
const TRIANGLES = 3200;

/** Azar propio de cada plaza. */
const chance = (index: number, salt: number): number => {
  const v = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Un modelo en una sola malla ligera, con la pintura marcada para teñirla por coche. */
function slim(source: THREE.Object3D): THREE.BufferGeometry {
  source.updateWorldMatrix(true, true);
  const inverse = source.matrixWorld.clone().invert();
  const parts: THREE.BufferGeometry[] = [];
  source.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const { name, color, roughness, metalness } = node.material as THREE.MeshStandardMaterial;
    // Con las lunas opacas, lo de dentro no se ve.
    if (/^(Interior|Seat|Dial)$/.test(name) || node.name === 'Steering' || node.parent?.name === 'Steering') return;
    const g = new THREE.BufferGeometry();
    g.setIndex(node.geometry.index!.clone());
    for (const key of ['position', 'normal']) g.setAttribute(key, node.geometry.attributes[key]!.clone());
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, node.matrixWorld));
    const count = g.attributes.position!.count;
    const tint = new Float32Array(count * 3);
    const coat = new Float32Array(count * 3);
    const glass = name === 'Glass';
    for (let i = 0; i < count; i += 1) {
      if (name === 'Paint') tint.fill(1, i * 3, i * 3 + 3);
      else if (glass) tint.set([0.018, 0.024, 0.028], i * 3);
      else color.toArray(tint, i * 3);
      coat.set(glass ? [0.12, 0.3, 0] : [roughness, metalness, name === 'Paint' ? 1 : 0], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(tint, 3));
    g.setAttribute('aCoat', new THREE.BufferAttribute(coat, 3));
    parts.push(g);
  });
  const whole = mergeGeometries(parts);
  const index = Uint32Array.from(whole.index!.array);
  const [thin] = MeshoptSimplifier.simplify(index, whole.attributes.position!.array as Float32Array, 3, TRIANGLES * 3, 0.02);
  whole.setIndex(new THREE.BufferAttribute(thin, 1));
  return whole;
}

/**
 * Las filas de coches aparcados. Son de adorno y se dibujan a la vez por modelos; el
 * que se tiene cerca lo sustituye uno de verdad, que se puede forzar, conducir y abollar.
 */
export class ParkedCars {
  readonly root = new THREE.Group();
  private readonly cells = new Map<string, ParkedCar[]>();
  private readonly rows = new Map<CarKind, THREE.InstancedMesh>();
  private readonly shown = new Map<number, ParkedCar>();
  /** Los que no se dibujan porque tienen un coche de verdad encima: tampoco estorban. */
  private readonly hidden = new Map<number, ParkedCar>();
  /** Plazas que ocupa un coche de verdad, o que alguien vació. */
  private readonly gone = new Set<number>();
  private readonly material: THREE.MeshStandardMaterial;
  private at: Vec2 = { x: Infinity, z: Infinity };
  private stale = true;
  private readonly distant = new THREE.InstancedMesh(farCar(), farPaint(), CROWD);
  /** Cómo está puesto cada coche: el suelo no cambia. */
  private readonly poses = new Map<number, THREE.Matrix4>();

  constructor(bays: readonly Bay[], private readonly ground: (x: number, z: number) => number) {
    this.root.name = 'parked-cars';
    this.distant.count = 0;
    this.distant.frustumCulled = false;
    this.root.add(this.distant);
    bays.forEach((bay, index) => {
      const beside = bays[index + 1];
      const lot = beside !== undefined && Math.hypot(beside.x - bay.x, beside.z - bay.z) < 3.2;
      if (chance(index, 1) > (lot ? LOT : FULL)) return;
      const kind = KINDS[Math.floor(chance(index, 2) * KINDS.length)]!;
      const paint = PAINTS[Math.floor(chance(index, 3) * PAINTS.length)]!;
      // En batería se entra de morro o marcha atrás; en línea, siempre con el tráfico.
      const heading = bay.heading + (lot && chance(index, 4) < 0.3 ? Math.PI : 0);
      const car = { index, x: bay.x, z: bay.z, heading, kind, paint };
      const key = this.key(bay.x, bay.z);
      const list = this.cells.get(key);
      if (list) list.push(car);
      else this.cells.set(key, [car]);
    });
    this.material = new THREE.MeshStandardMaterial({ name: 'Parked', vertexColors: true, side: THREE.DoubleSide, envMapIntensity: 1.3 });
    this.material.customProgramCacheKey = () => 'parked-car';
    this.material.onBeforeCompile = (shader) => {
      mist(shader);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 aCoat;\nattribute vec3 aPaint;\nvarying vec3 vCoat;\nvarying vec3 vPaint;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCoat = aCoat;\nvPaint = aPaint;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vCoat;\nvarying vec3 vPaint;')
        .replace('#include <color_fragment>', '#include <color_fragment>\nif (vCoat.z > 0.5) diffuseColor.rgb *= vPaint;')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vCoat.x;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vCoat.y;');
    };
  }

  private key(x: number, z: number): string {
    return `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
  }

  /** Ya está el modelo de esa clase de coche. */
  async model(kind: CarKind, source: THREE.Object3D): Promise<void> {
    if (!KINDS.includes(kind) || this.rows.has(kind)) return;
    await MeshoptSimplifier.ready;
    if (this.rows.has(kind)) return;
    const geometry = slim(source);
    geometry.setAttribute('aPaint', new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3));
    const mesh = new THREE.InstancedMesh(geometry, this.material, MOST);
    mesh.count = 0;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    // Se rehace con lo que hay alrededor del jugador: siempre está a la vista.
    mesh.frustumCulled = false;
    this.rows.set(kind, mesh);
    this.root.add(mesh);
    this.stale = true;
  }

  private *near(x: number, z: number, reach: number): Generator<ParkedCar> {
    const [i, j, n] = [Math.floor(x / CELL), Math.floor(z / CELL), Math.ceil(reach / CELL)];
    for (let a = -n; a <= n; a += 1) for (let b = -n; b <= n; b += 1) for (const car of this.cells.get(`${i + a},${j + b}`) ?? []) {
      if (!this.gone.has(car.index) && Math.hypot(car.x - x, car.z - z) < reach) yield car;
    }
  }

  /** Modelos que hacen falta para dibujar los que se ven desde ahí. */
  kinds(x: number, z: number): Set<CarKind> {
    return new Set([...this.near(x, z, REACH)].map((car) => car.kind));
  }

  /** ¿Hay uno de adorno en esa plaza? */
  holds(at: Vec2): boolean {
    for (const car of this.cells.get(this.key(at.x, at.z)) ?? []) if (!this.gone.has(car.index) && Math.abs(car.x - at.x) + Math.abs(car.z - at.z) < 0.5) return true;
    return false;
  }

  /** ¿Toca un círculo alguno de los aparcados? Con `y`, solo los que llegan a esa cota. */
  touches(x: number, z: number, radius: number, y?: number): boolean {
    if (radius > 3) return false;
    const [i, j] = [Math.floor(x / CELL), Math.floor(z / CELL)];
    for (let a = -1; a <= 1; a += 1) for (let b = -1; b <= 1; b += 1) {
      const [ex, ez] = [(i + a) * CELL, (j + b) * CELL];
      if (x < ex - 3 - radius || x > ex + CELL + 3 + radius || z < ez - 3 - radius || z > ez + CELL + 3 + radius) continue;
      for (const car of this.cells.get(`${i + a},${j + b}`) ?? []) {
        if (this.gone.has(car.index) || this.hidden.has(car.index)) continue;
        const [dx, dz] = [x - car.x, z - car.z];
        if (Math.abs(dx) > 4 || Math.abs(dz) > 4) continue;
        const [sin, cos] = [Math.sin(car.heading), Math.cos(car.heading)];
        const [ahead, side] = [dx * sin + dz * cos, dx * cos - dz * sin];
        const along = Math.max(0, Math.abs(ahead) - 2.05);
        const across = Math.max(0, Math.abs(side) - 0.9);
        if (along * along + across * across < radius * radius && (y === undefined || y < this.ground(car.x, car.z) + shapeTop(car.kind, side, ahead))) return true;
      }
    }
    return false;
  }

  /** El aparcado que hay que cambiar por uno de verdad, si alguno queda a mano. */
  wanted(x: number, z: number): ParkedCar | null {
    let best: ParkedCar | null = null;
    let least = NEAR_M;
    for (const car of this.near(x, z, NEAR_M)) {
      const d = Math.hypot(car.x - x, car.z - z);
      if (d < least) [best, least] = [car, d];
    }
    return best;
  }

  /** Deja la plaza a un coche de verdad, o se la devuelve al de adorno. */
  yield(index: number, gone: boolean): void {
    if (gone) this.gone.add(index);
    else this.gone.delete(index);
    this.stale = true;
  }

  /** Ha cambiado cuáles se ven: a la próxima se rehacen. */
  redo(): void {
    this.stale = true;
  }

  /** `near`: se vuelve a medir, porque de lejos aún no estaban los tableros de los puentes. */
  private pose(car: ParkedCar, near: boolean): THREE.Matrix4 {
    let matrix = this.poses.get(car.index);
    if (matrix && !near) return matrix;
    const [sin, cos] = [Math.sin(car.heading), Math.cos(car.heading)];
    const [front, back] = [this.ground(car.x + sin * 1.25, car.z + cos * 1.25), this.ground(car.x - sin * 1.25, car.z - cos * 1.25)];
    const [right, left] = [this.ground(car.x + cos * 0.85, car.z - sin * 0.85), this.ground(car.x - cos * 0.85, car.z + sin * 0.85)];
    matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-Math.atan2(front - back, 2.5), car.heading, Math.atan2(right - left, 1.7), 'YXZ'));
    matrix.setPosition(car.x, (front + back + left + right) / 4, car.z);
    this.poses.set(car.index, matrix);
    return matrix;
  }

  /** Rehace las filas si el jugador se ha movido, y dice si lo ha hecho. `busy` dice si en la plaza hay ya un coche. */
  update(x: number, z: number, busy: (car: ParkedCar) => boolean): boolean {
    // En cuanto se va el coche que tapaba a uno, ese vuelve a verse.
    const freed = [...this.hidden.values()].some((car) => !busy(car));
    if (!this.stale && !freed && Math.hypot(x - this.at.x, z - this.at.z) < 6) return false;
    this.stale = false;
    this.at = { x, z };
    this.shown.clear();
    this.hidden.clear();
    const list = [...this.near(x, z, REACH)].filter((car) => {
      if (busy(car)) this.hidden.set(car.index, car);
      return !this.hidden.has(car.index);
    }).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)).slice(0, MOST);
    const count = new Map<CarKind, number>();
    const color = new THREE.Color();
    for (const car of list) {
      const mesh = this.rows.get(car.kind);
      if (!mesh) continue;
      const n = count.get(car.kind) ?? 0;
      count.set(car.kind, n + 1);
      this.shown.set(car.index, car);
      mesh.setMatrixAt(n, this.pose(car, true));
      color.set(car.paint).toArray(mesh.geometry.attributes.aPaint!.array, n * 3);
    }
    for (const [kind, mesh] of this.rows) {
      mesh.count = count.get(kind) ?? 0;
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.geometry.attributes.aPaint!.needsUpdate = true;
    }
    let far = 0;
    for (const car of this.near(x, z, VISTA)) {
      // Al que le falta el modelo, o no cabe entre los detallados, se le ve como bulto: nunca se choca con nada invisible.
      if (far >= CROWD || this.shown.has(car.index) || this.hidden.has(car.index)) continue;
      this.distant.setMatrixAt(far, this.pose(car, false));
      this.distant.setColorAt(far, color.set(car.paint));
      far += 1;
    }
    this.distant.count = far;
    this.distant.instanceMatrix.needsUpdate = true;
    if (this.distant.instanceColor) this.distant.instanceColor.needsUpdate = true;
    return true;
  }

  get drawn(): number {
    return this.shown.size;
  }
}
