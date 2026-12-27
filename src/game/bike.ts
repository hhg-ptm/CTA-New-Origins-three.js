import * as THREE from 'three';
import { mountPlace, mountPose, type Place, type Pose } from '../core/ride';
import type { CollisionWorld } from '../player/player';
import { CAR_MODELS, isBike, type BikeKind, type CarKind } from './carModels';
import { Vehicle, type Struck, type VehicleInput } from './vehicle';

/** Lo que se tumba apoyada en la pata de cabra y caída en el suelo (radianes). */
const PROPPED = 0.17;
const FLAT = 1.22;
/** Lo más que se tumba en una curva. */
const MOST = 0.75;
/** Golpe (m/s) a partir del cual quien va encima sale por los aires. */
export const SPILL_MS = 4.2;

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const roll = new THREE.Quaternion();
const turn = new THREE.Quaternion();

/**
 * Moto: se conduce como los coches, pero se tumba en las curvas, se apoya en la
 * pata de cabra al dejarla y se cae si choca.
 */
export class Bike extends Vehicle {
  /** Hacia dónde se inclina ahora; positivo, a su izquierda. */
  lean = PROPPED;
  /** Tirada en el suelo: hacia la izquierda (1), la derecha (−1) o de pie (0). */
  fallen: -1 | 0 | 1 = 0;
  /** 1 parada con el pie en el suelo. */
  halt = 1;
  private spin = 0;
  private stand: THREE.Object3D | null = null;
  private readonly rake: number;
  private readonly tilt: THREE.Quaternion;

  constructor(at: { x: number; z: number; heading: number } | undefined, kind: BikeKind) {
    super(at, kind);
    const { seat, rake } = CAR_MODELS[kind].bike!;
    this.seat.set(0, seat[0], seat[1]);
    this.rake = rake;
    this.tilt = new THREE.Quaternion().setFromAxisAngle(X, -rake);
    this.syncTransform();
  }

  override attachModel(...args: Parameters<Vehicle['attachModel']>): void {
    super.attachModel(...args);
    this.stand = this.body.getObjectByName('Stand') ?? null;
    this.prop(0, true);
  }

  override ridePlace(p: number): Place {
    return mountPlace(p);
  }

  override ridePose(p: number, steer = 0, hauled = 0): Pose {
    return mountPose(this.kind as BikeKind, p, steer, this.halt, hauled);
  }

  /** Por el suelo. */
  topple(side: 1 | -1): void {
    this.fallen = side;
    this.speed = 0;
    this.steerAngle = side * 0.4;
  }

  /** La levanta quien va a subirse. */
  raise(): void {
    this.fallen = 0;
  }

  override renew(at: { x: number; z: number; heading: number }): void {
    super.renew(at);
    Object.assign(this, { fallen: 0, lean: PROPPED, halt: 1 });
    this.prop(0, true);
  }

  // Se sube y se baja pegado a ella.
  override sideOf(x: number, z: number): 'left' | 'right' | null {
    const across = (x - this.x) * Math.cos(this.heading) - (z - this.z) * Math.sin(this.heading);
    return Math.abs(across) < 0.4 ? null : across > 0 ? 'left' : 'right';
  }

  override canEnter(x: number, z: number): boolean {
    return super.canEnter(x, z) && Math.hypot(this.x - x, this.z - z) <= 3.2;
  }

  override doorway(world: CollisionWorld, right = false): { x: number; z: number } | null {
    const s = right ? -1 : 1;
    const [sin, cos] = [Math.sin(this.heading), Math.cos(this.heading)];
    const out = this.bulk.half + 0.32;
    const spots = [[s * out, -0.2], [-s * out, -0.2], [s * out, -0.8], [-s * out, -0.8], [0, -this.bulk.nose - 0.5], [0, this.bulk.nose + 0.5]] as const;
    return spots.map(([side, along]) => ({ x: this.x + cos * side + sin * along, z: this.z - sin * side + cos * along })).find((p) => !world.collide(p.x, p.z, 0.24, 0)) ?? null;
  }

  override update<T extends { x: number; z: number; active: boolean; alive?: boolean; down?: number }>(dt: number, input: VehicleInput, world: CollisionWorld, pedestrians: readonly T[] = []): Struck<T>[] {
    this.raise();
    const struck = super.update(dt, input, world, pedestrians);
    this.halt += ((Math.abs(this.speed) < 0.7 ? 1 : 0) - this.halt) * (1 - Math.exp(-9 * dt));
    return struck;
  }

  override glide(...args: Parameters<Vehicle['glide']>): void {
    this.raise();
    super.glide(...args);
    this.halt += ((Math.abs(this.speed) < 0.3 ? 1 : 0) - this.halt) * (1 - Math.exp(-9 * args[0]));
    this.prop(args[0], false);
  }

  override rest(dt: number): void {
    super.rest(dt);
    this.halt = 1;
    this.prop(dt, true);
    const want = this.fallen ? this.fallen * FLAT : PROPPED;
    this.lean += (want - this.lean) * (1 - Math.exp(-(this.fallen ? 9 : 5) * dt));
    this.syncTransform();
  }

  protected override moveParts(dt: number, accel: number, lateral: number, steps: boolean): void {
    super.moveParts(dt, accel, lateral, steps);
    this.spin += (this.speed * dt) / this.model.wheel;
    // La rueda y el manillar giran sobre la horquilla, que va tumbada hacia atrás.
    turn.setFromAxisAngle(Y, this.steerAngle);
    this.steering?.quaternion.copy(this.tilt).multiply(turn);
    const [front, rear] = this.wheels;
    front?.quaternion.copy(this.tilt).multiply(turn).multiply(roll.setFromAxisAngle(X, this.rake + this.spin));
    rear?.quaternion.setFromAxisAngle(X, this.spin);
    this.body.rotation.z = 0;
    const want = Math.max(-MOST, Math.min(MOST, Math.atan(lateral / 9.81) * 1.15 + 0.07 * this.halt));
    if (dt > 0 && !this.fallen) this.lean += (want - this.lean) * (1 - Math.exp(-6 * dt));
    this.prop(dt, false);
  }

  /** Saca o recoge la pata de cabra. */
  private prop(dt: number, out: boolean): void {
    if (!this.stand) return;
    const want = out && !this.fallen ? 0 : 1.35;
    this.stand.rotation.x = dt > 0 ? this.stand.rotation.x + (want - this.stand.rotation.x) * (1 - Math.exp(-8 * dt)) : want;
  }

  /** El terreno no la ladea: va siempre en equilibrio. */
  protected override syncTransform(): void {
    super.syncTransform();
    this.root.rotation.z = -(this.lean ?? PROPPED);
    // Tirada, apoya en el manillar y en la estribera.
    this.root.position.y = this.y + Math.max(0, Math.sin(Math.abs(this.lean ?? 0)) - 0.6) * 0.34;
  }
}

/** Coche o moto, según el modelo. */
export function createVehicle(at: { x: number; z: number; heading: number } | undefined, kind: CarKind): Vehicle {
  return isBike(kind) ? new Bike(at, kind as BikeKind) : new Vehicle(at, kind);
}
