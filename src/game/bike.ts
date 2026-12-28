import * as THREE from 'three';
import { mountPlace, mountPose, type Place, type Pose } from '../core/ride';
import { apart } from '../core/level';
import { MAX_STEP, type CollisionWorld } from '../player/player';
import { CAR_MODELS, isBike, type BikeKind, type CarKind } from './carModels';
import { helmetFor } from '../render/physique';
import { Vehicle, type Struck, type VehicleInput } from './vehicle';

/** Lo que se tumba apoyada en la pata de cabra y caída en el suelo (radianes). */
const PROPPED = 0.17;
const FLAT = 1.22;
/** De pie es una lámina: solo el manillar pasa de este medio ancho. */
const SLENDER = 0.25;
/** Tumbada: de la goma al manillar, lo que asoma por detrás de las ruedas y lo que levanta del suelo. */
const LONG = 1.02;
const HEEL = 0.1;
const LOW = 0.42;
/** Lo que frena el suelo a una moto que resbala (m/s²). */
const SCRAPE = 5.5;
/** Lo más que se tumba en una curva. */
const MOST = 0.75;
/** Golpe (m/s) a partir del cual quien va encima sale por los aires. */
export const SPILL_MS = 4.2;

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
/** Los cascos miran a −Z, como las figuras, y la moto a +Z. */
const HALF = new THREE.Quaternion().setFromAxisAngle(Y, Math.PI);
const TOSSED = new THREE.Euler(1.5, 0.6, 0);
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
  /** Su casco está con ella; si no, lo lleva puesto quien la conduce. */
  spare = true;
  /** La están levantando en este instante. */
  private heaving = false;
  private readonly drift = { x: 0, z: 0, turn: 0 };
  private readonly helmet: THREE.Object3D;
  /** Color del casco, como el número de quien lo lleva. */
  readonly tone = Math.floor(Math.random() * 7);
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
    this.helmet = helmetFor(this.root, this.tone);
    // Ni se abolla ni cuenta como pieza de la moto.
    this.helmet.traverse((node) => {
      node.userData.lite = true;
      node.raycast = () => {};
    });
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

  /** Por el suelo, resbalando con la velocidad que llevara. */
  topple(side: 1 | -1, vx = 0, vz = 0): void {
    this.fallen = side;
    this.tossed = null;
    this.speed = 0;
    this.steerAngle = side * 0.4;
    this.shove(vx, vz);
  }

  /** Le dan un empujón estando tirada. */
  shove(vx: number, vz: number): void {
    const { drift } = this;
    drift.x += vx;
    drift.z += vz;
    // Por delante o por detrás del centro, el golpe además la hace girar.
    drift.turn = Math.max(-3, Math.min(3, drift.turn + (vx * Math.cos(this.heading) - vz * Math.sin(this.heading)) * 0.5));
  }

  /** Resbala tumbada hasta que el suelo la para o topa con algo. */
  skid(dt: number, world: CollisionWorld): void {
    const { drift } = this;
    const pace = Math.hypot(drift.x, drift.z);
    if (!this.fallen || pace < 0.05) {
      drift.x = drift.z = drift.turn = 0;
      return;
    }
    const step = Math.min(dt, 0.05);
    const [x, z] = [this.x + drift.x * step, this.z + drift.z * step];
    const heading = this.heading + drift.turn * step;
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    const middle = this.fallen * LONG * 0.5;
    const hits = this.bulk.spine.some((s) => world.collide(x + sin * s + cos * middle, z + cos * s - sin * middle, 0.32, 0)) || Math.abs(world.groundAt(x, z) - world.groundAt(this.x, this.z)) > MAX_STEP;
    if (hits) {
      // Rebota un poco y pierde casi todo.
      drift.x *= -0.25;
      drift.z *= -0.25;
      drift.turn *= -0.3;
      if (pace < 0.6) drift.x = drift.z = 0;
      return;
    }
    Object.assign(this, { x, z, heading });
    const left = Math.max(0, pace - SCRAPE * step) / pace;
    drift.x *= left;
    drift.z *= left;
    drift.turn *= left;
    this.settle(world, step);
  }

  /** La levanta quien va a subirse. */
  raise(): void {
    this.fallen = 0;
    this.drift.x = this.drift.z = this.drift.turn = 0;
  }

  /** A medio levantar: 0 en el suelo, 1 en la pata de cabra. */
  heave(part: number): void {
    if (!this.fallen) return;
    this.heaving = true;
    this.lean = this.fallen * FLAT + (PROPPED - this.fallen * FLAT) * part;
    this.syncTransform();
  }

  /** Por dónde la agarra quien la levanta, plantado del lado al que ha caído: un puño y el borde del asiento. */
  liftGrip(second: boolean, out: THREE.Vector3): THREE.Vector3 {
    this.root.updateWorldMatrix(true, false);
    const side = this.fallen || 1;
    return this.root.localToWorld(second ? out.set(side * 0.1, 0.74, -0.42) : out.set(side * 0.27, 0.98, 0.2));
  }

  /** Dónde y cómo queda el casco encima del asiento, en el mundo. */
  helmetRest(at: THREE.Vector3, turned: THREE.Quaternion): void {
    if (this.tossed) {
      at.copy(this.tossed);
      turned.setFromEuler(TOSSED);
      return;
    }
    this.root.updateWorldMatrix(true, false);
    this.root.localToWorld(at.set(0, this.seat.y + 0.8, this.seat.z));
    turned.copy(this.root.quaternion).multiply(HALF);
  }

  override get lying(): boolean {
    return this.fallen !== 0;
  }

  /** Dónde ha ido a parar el casco al caerse la moto; ahí sigue, aunque la levanten, hasta que alguien lo coja. */
  tossed: THREE.Vector3 | null = null;

  /** Lo que ocupa de lado a lado, en sus ejes. */
  private get across(): readonly [number, number] {
    if (!this.fallen) return [-SLENDER, SLENDER];
    return this.fallen > 0 ? [-HEEL, LONG] : [-LONG, HEEL];
  }

  /** Lo que se mete un círculo en su planta, que es alargada y no redonda. */
  override depth(x: number, z: number, radius: number): number {
    if (apart(this.y)) return -Infinity;
    const [sin, cos] = [Math.sin(this.heading), Math.cos(this.heading)];
    const [dx, dz] = [x - this.x, z - this.z];
    const [from, to] = this.across;
    const side = dx * cos - dz * sin;
    const ox = Math.max(from - side, side - to);
    const oz = Math.abs(dx * sin + dz * cos) - this.bulk.nose + 0.05;
    return radius - (ox > 0 && oz > 0 ? Math.hypot(ox, oz) : Math.max(ox, oz));
  }

  override collides(x: number, z: number, radius: number, y?: number): boolean {
    return this.depth(x, z, radius) > 0 && (y === undefined || y < this.topAt(x, z));
  }

  override topAt(x: number, z: number): number {
    return this.fallen ? this.y + LOW : super.topAt(x, z);
  }

  override renew(at: { x: number; z: number; heading: number }): void {
    super.renew(at);
    this.raise();
    Object.assign(this, { lean: PROPPED, halt: 1, spare: true, tossed: null });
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
    if (this.fallen) {
      // Tirada, se levanta desde el lado del manillar.
      const far = LONG + 0.32;
      const spots = [[this.fallen * far, 0], [this.fallen * far, -0.5], [this.fallen * far, 0.5], [-this.fallen * (HEEL + 0.34), 0], [0, -this.bulk.nose - 0.4]] as const;
      return spots.map(([side, along]) => ({ x: this.x + cos * side + sin * along, z: this.z - sin * side + cos * along })).find((p) => !world.collide(p.x, p.z, 0.24, 0)) ?? null;
    }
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
    if (this.heaving) {
      this.heaving = false;
      return;
    }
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

  /** El casco espera en el asiento o, si la moto está tirada, en el suelo a su lado. */
  private setHelmet(): void {
    const { helmet } = this;
    if (!helmet) return;
    helmet.visible = this.spare && !this.occupied;
    if (!helmet.visible) return;
    if (this.fallen && !this.heaving) {
      const [sin, cos] = [Math.sin(this.heading), Math.cos(this.heading)];
      const [side, along] = [this.fallen * 1.22, -0.55];
      this.tossed ??= new THREE.Vector3();
      this.tossed.set(this.x + side * cos + along * sin, this.y + 0.17, this.z - side * sin + along * cos);
    }
    if (this.tossed) {
      this.root.updateWorldMatrix(true, false);
      this.root.worldToLocal(helmet.position.copy(this.tossed));
      helmet.quaternion.copy(this.root.quaternion).invert().multiply(turn.setFromEuler(TOSSED));
    } else {
      helmet.position.set(0, this.seat.y + 0.8, this.seat.z);
      helmet.quaternion.copy(HALF);
    }
  }

  /** El terreno no la ladea: va siempre en equilibrio. */
  protected override syncTransform(): void {
    super.syncTransform();
    this.root.rotation.z = -(this.lean ?? PROPPED);
    // Tirada, apoya en el manillar y en la estribera.
    this.root.position.y = this.y + Math.max(0, Math.sin(Math.abs(this.lean ?? 0)) - 0.6) * 0.34;
    this.setHelmet();
  }
}

/** Coche o moto, según el modelo. */
export function createVehicle(at: { x: number; z: number; heading: number } | undefined, kind: CarKind): Vehicle {
  return isBike(kind) ? new Bike(at, kind as BikeKind) : new Vehicle(at, kind);
}
