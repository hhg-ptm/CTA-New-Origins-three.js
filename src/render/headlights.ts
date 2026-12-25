import * as THREE from 'three';
import { BEAMS, mistUniforms } from './mist';

const MOST = 40;
/** Largo y ancho de la mancha de luz que echan los faros. */
const LONG = 11;
const WIDE = 6.4;

/** Un coche con las luces puestas. */
export interface Lit {
  readonly root: THREE.Object3D;
  /** Morro, en metros por delante del centro. */
  readonly nose: number;
  readonly single?: boolean;
  /** Metros que recorre la luz hasta dar con algo. */
  readonly stop?: number;
}

/** Hasta dónde llega un haz: metros desde el morro y medio ancho de lo que lo corta. */
export interface Stop {
  at: number;
  half: number;
}

const REACH = 17;
const STEP = 0.5;
const FREE: Stop = { at: 99, half: 0 };

interface Beamer {
  x: number;
  z: number;
  y: number;
  heading: number;
  bulk: { nose: number };
}

/** Con qué topan los faros de cada coche. Se mira unas pocas veces por segundo, no en cada fotograma. */
export class BeamStops<T extends Beamer> {
  private readonly seen = new WeakMap<T, Stop & { left: number }>();

  of(car: T): Stop {
    return this.seen.get(car) ?? FREE;
  }

  update(cars: readonly T[], dt: number, hits: (car: T, x: number, z: number, y: number) => 'car' | 'wall' | null): void {
    // El primero de cada tanda se mira siempre; los demás, repartidos.
    let budget = 4;
    for (const car of cars) {
      const s = this.seen.get(car);
      if (s && (s.left -= dt) > 0) continue;
      if (budget <= 0) break;
      budget -= 1;
      this.seen.set(car, { ...beamStop(car, (x, z, y) => hits(car, x, z, y)), left: 0.15 });
    }
  }
}

/** Primer estorbo de verdad delante de unos faros. Un poste estrecho no cuenta. */
export function beamStop(car: Beamer, hits: (x: number, z: number, y: number) => 'car' | 'wall' | null): Stop {
  const [sin, cos] = [Math.sin(car.heading), Math.cos(car.heading)];
  const probe = (along: number, side: number): 'car' | 'wall' | null => hits(car.x + sin * (car.bulk.nose + along) + cos * side, car.z + cos * (car.bulk.nose + along) - sin * side, car.y + 0.7);
  for (let along = STEP; along <= REACH; along += STEP) {
    const middle = probe(along, 0);
    if (!middle) continue;
    if (middle === 'car') return { at: along, half: 0.95 };
    if (probe(along, 0.6) || probe(along, -0.6) || probe(along + STEP, 0.6) || probe(along + STEP, -0.6)) return { at: along, half: 6 };
  }
  return FREE;
}

const spot = new THREE.Vector3();

/** Elige los coches más cercanos a la vista: sus faros alumbran a la gente, los coches y las paredes de delante. */
export function shineOn<T extends Beamer & { root: THREE.Object3D }>(cars: readonly T[], eye: { x: number; z: number }, power: number, stops: BeamStops<T>): void {
  const near = power > 0.02 ? cars.map((car) => ({ car, far: Math.hypot(car.x - eye.x, car.z - eye.z) })).filter((c) => c.far < 45).sort((a, b) => a.far - b.far).slice(0, BEAMS) : [];
  mistUniforms.uBeams.value = near.length;
  near.forEach(({ car }, i) => {
    spot.set(0, 0.68, car.bulk.nose - 0.1).applyMatrix4(car.root.matrixWorld);
    mistUniforms.uBeamAt.value[i]!.set(spot.x, spot.y, spot.z, power * 1.5);
    const { at, half } = stops.of(car);
    mistUniforms.uBeamCut.value[i]!.set(at, half);
    mistUniforms.uBeamWay.value[i]!.set(Math.sin(car.heading), Math.cos(car.heading));
  });
}

/** Luz de los faros en la calzada: una lámina por coche, todas en una sola llamada de dibujo y sin ninguna luz de verdad. */
export class Headlights {
  readonly mesh: THREE.InstancedMesh;
  private readonly local = new THREE.Matrix4();
  private readonly world = new THREE.Matrix4();
  private readonly tint = new THREE.Color();

  constructor() {
    const size = 64;
    const data = new Uint8Array(size * size * 4);
    for (let i = 0; i < size * size; i += 1) {
      const [u, v] = [((i % size) + 0.5) / size, (Math.floor(i / size) + 0.5) / size];
      const x = (u - 0.5) * WIDE;
      // Dos conos que se abren y se juntan.
      const cone = [-0.55, 0.55].reduce((n, at) => n + Math.exp(-(((x - at * (1 - v * 0.4)) / (0.2 + v * 1.25)) ** 2)), 0);
      const edge = Math.min(1, Math.min(u, 1 - u) * 6);
      const k = 150 * Math.min(1, cone * 0.72) * edge * Math.min(1, v * 9) * (1 - v) ** 1.35;
      data.set([k, k, k, 255], i * 4);
    }
    const map = new THREE.DataTexture(data, size, size);
    map.magFilter = map.minFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    const plane = new THREE.PlaneGeometry(WIDE, LONG).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0, LONG / 2);
    const material = new THREE.MeshBasicMaterial({ color: 0xffe2b0, map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
    this.mesh = new THREE.InstancedMesh(plane, material, MOST);
    this.mesh.setColorAt(0, this.tint.set(0xffffff));
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  /** `power` de 0 a 1: de noche alumbran, con lluvia de día apenas. */
  update(cars: readonly Lit[], power: number): void {
    const n = power > 0.02 ? Math.min(MOST, cars.length) : 0;
    for (let i = 0; i < n; i += 1) {
      const { root, nose, single, stop = LONG } = cars[i]!;
      const reach = Math.min(1, (stop + 0.4) / LONG);
      this.local.makeScale(single ? 0.6 : 1, 1, (single ? 0.85 : 1) * reach).setPosition(0, 0.07, nose - 0.15);
      this.mesh.setMatrixAt(i, this.world.multiplyMatrices(root.matrixWorld, this.local));
      this.mesh.setColorAt(i, this.tint.setScalar(power));
    }
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
