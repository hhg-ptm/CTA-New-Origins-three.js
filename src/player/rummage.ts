import * as THREE from 'three';
import type { Pose } from '../core/ride';
import { DIG_S, dig, rummagePose } from '../core/trunkWork';

type Hands = { Left: number; Right: number };
type Points = { Left: THREE.Vector3; Right: THREE.Vector3 };
const SIDES = ['Left', 'Right'] as const;

/** Algo que pasa de las manos al maletero (`store`) o al revés (`take`). */
interface Errand {
  way: 'store' | 'take';
  thing: THREE.Object3D;
  /** Al tocar el fondo: aparece o desaparece lo de dentro. */
  landed: () => void;
  back: boolean;
}

/**
 * Las manos del jugador en un maletero. Suaviza el paso de un gesto a otro y lleva lo que se mete o se saca;
 * si se pide otra cosa a medio camino, sigue desde donde tenga las manos.
 */
export class Rummage {
  readonly grips: Points = { Left: new THREE.Vector3(), Right: new THREE.Vector3() };
  readonly weight: Hands = { Left: 0, Right: 0 };
  readonly pose: Pose = {};
  near = 0;
  /** Cuánto se arrima para llegar al borde de este coche. */
  close = 1;
  sink = 0;
  private fresh = true;
  private u = 0;
  private time = 0;
  private job: Errand | null = null;
  private readonly chest: Points = { Left: new THREE.Vector3(), Right: new THREE.Vector3() };

  constructor(private readonly scene: THREE.Object3D) {}

  /** Empieza de cero: viene de andar. */
  reset(): void {
    this.settle();
    this.fresh = true;
    this.u = 0;
    this.weight.Left = this.weight.Right = 0;
  }

  /** Mide, con la tapa cerrada, lo que le falta desde `from` para tener el borde a mano. */
  measure(from: THREE.Vector3): void {
    const { Left, Right } = this.grips;
    const gap = Math.hypot((Left.x + Right.x) / 2 - from.x, (Left.z + Right.z) / 2 - from.z);
    this.close = Math.min(3, Math.max(0.6, (gap - 0.5) / 0.2));
  }

  get busy(): boolean {
    return this.job !== null;
  }

  /** Da por hecho lo que estuviera a medias. */
  settle(): void {
    const { job } = this;
    this.job = null;
    if (!job) return;
    job.thing.removeFromParent();
    if (!job.back) job.landed();
  }

  carry(way: Errand['way'], thing: THREE.Object3D, landed: () => void): void {
    this.settle();
    thing.visible = false;
    this.scene.add(thing);
    this.job = { way, thing, landed, back: false };
  }

  /** Un paso hacia ese gesto. Los puntos de agarre se siguen al momento: la tapa no espera a la mano. */
  ease(pose: Pose, near: number, sink: number, hands: Hands, dt: number): void {
    const k = this.fresh ? 1 : 1 - Math.exp(-18 * dt);
    this.fresh = false;
    for (const key of Object.keys(pose) as (keyof Pose)[]) {
      const to = pose[key]!;
      const now = this.pose[key] ??= [to[0], to[1], to[2]];
      for (let i = 0; i < 3; i += 1) now[i]! += (to[i]! - now[i]!) * k;
    }
    this.near += (near - this.near) * k;
    this.sink += (sink - this.sink) * k;
    for (const side of SIDES) this.weight[side] += (hands[side] - this.weight[side]) * k;
  }

  /** Con la tapa abierta. `stand` y `heading` dicen dónde están los pies; `bottom`, dónde caen las manos al fondo. */
  step(dt: number, stand: THREE.Vector3, heading: number, bottom: Points): void {
    this.time += dt;
    const { job } = this;
    if (job && !job.back) {
      this.u = Math.min(1, this.u + dt / DIG_S);
      if (this.u >= 1) {
        job.back = true;
        job.landed();
        if (job.way === 'store') job.thing.removeFromParent();
      }
    } else if (this.u > 0) {
      this.u = Math.max(0, this.u - dt / DIG_S);
      if (job && this.u < 0.12) {
        job.thing.removeFromParent();
        this.job = null;
      }
    }
    const deep = dig(this.u);
    const { pose, near, sink } = rummagePose(deep, this.time, this.close);
    const holding = job && job.thing.parent && (job.way === 'store') === !job.back;
    const busy = holding ? 1 : deep;
    this.ease(pose, near, sink, { Left: busy, Right: busy }, dt);
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    for (const side of SIDES) {
      const s = side === 'Left' ? -1 : 1;
      // Delante del pecho, a una cuarta una de otra; suben en arco, para librar el borde de carga.
      const at = this.chest[side].set(stand.x + cos * s * 0.15 - sin * 0.36, stand.y + 1.06, stand.z - sin * s * 0.15 - cos * 0.36);
      this.grips[side].lerpVectors(at, bottom[side], deep).y += 0.16 * Math.sin(Math.PI * deep);
    }
    if (job) {
      job.thing.visible = holding === true;
      job.thing.position.addVectors(this.grips.Left, this.grips.Right).multiplyScalar(0.5);
      job.thing.rotation.set(0, heading + 0.05, 0);
    }
  }
}
