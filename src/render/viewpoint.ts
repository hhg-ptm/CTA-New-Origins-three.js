import * as THREE from 'three';
import { MIST_END_M } from './mist';

export type ViewMode = 'iso' | 'third' | 'first';
export const VIEW_MODES: readonly ViewMode[] = ['iso', 'third', 'first'];

/** Con qué topa la cámara: paredes, puertas y suelo. */
export interface Surroundings {
  blocks(x: number, z: number, radius: number, floor: number, y: number): boolean;
  groundAt(x: number, z: number): number;
}

/** Vehículo en el que se va: rumbo, cuesta (+ sube) y media eslora. */
export interface Carriage {
  heading: number;
  slope: number;
  nose: number;
  speed: number;
  /** En moto se baja algo más la vista, a los mandos. */
  bike?: boolean;
}

export interface ViewTarget {
  /** Pies de quien juega. */
  position: THREE.Vector3;
  /** Sus ojos, en la cabeza del personaje. */
  eyes: THREE.Vector3;
  floor: number;
  indoors: boolean;
  aiming: boolean;
  /** Derribado o esposado: desde los ojos no se entendería nada. */
  down: boolean;
  carriage: Carriage | null;
}

/** Más allá la calima ya lo ha borrado todo. */
export const FAR_M = MIST_END_M + 100;
/** Alto libre bajo el techo de una planta. */
const HEADROOM_M = 2.45;
const PITCH_MIN = -1.15;
const PITCH_MAX = 1.05;
/** Paso al buscar paredes entre quien juega y la cámara. */
const PROBE_M = 0.28;
const PROBE_R = 0.17;
/** Segundos sin tocar el ratón tras los que, conduciendo, se vuelve a mirar al frente. */
const RECENTRE_MS = 1200;

const angle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Cámaras a ras de suelo: detrás del personaje y en sus ojos. `yaw` usa el mismo
 * convenio que el coche: delante = (sin yaw, cos yaw).
 */
export class Viewpoint {
  mode: ViewMode = 'iso';
  yaw = -3 * Math.PI / 4; // mismo frente que la vista isométrica
  pitch = -0.12;
  distance = 3.4;
  readonly camera = new THREE.PerspectiveCamera(70, 1, 0.05, FAR_M);
  readonly forward = new THREE.Vector3(0, 0, 1);
  readonly right = new THREE.Vector3(-1, 0, 0);
  /** Cámara clavada a la altura de los ojos, para comparar una calle con la de verdad. */
  pinned: THREE.Vector3 | null = null;
  /** Se está mirando desde los ojos. */
  close = false;
  /** Lo que se separa ahora la cámara del personaje. */
  boom = 0;
  private lastLook = -Infinity;
  private lastHeading: number | null = null;
  private settling = false;
  private slope = 0;
  private fov = 70;
  private rise = 0;
  private shoulder = 0.4;
  private recoil = 0;
  private readonly dir = new THREE.Vector3();
  private readonly eye = new THREE.Vector3();
  private readonly spot = new THREE.Vector3();

  /** La que viene después de esta. */
  get next(): ViewMode {
    return VIEW_MODES[(VIEW_MODES.indexOf(this.mode) + 1) % VIEW_MODES.length]!;
  }

  /** Empieza mirando hacia un rumbo y sin arrastrar nada de antes. */
  face(yaw: number): void {
    this.yaw = yaw;
    this.pitch = -0.12;
    this.boom = 0;
    this.lastHeading = null;
    this.turn();
  }

  resize(width: number, height: number): void {
    this.camera.aspect = width / Math.max(height, 1);
    this.camera.updateProjectionMatrix();
  }

  /** Movimiento del ratón, en píxeles. Con la mira puesta, más fino. */
  look(dx: number, dy: number): void {
    const fine = this.fov / 70;
    this.yaw -= dx * 0.0025 * fine;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.0022 * fine, PITCH_MIN, PITCH_MAX);
    this.lastLook = performance.now();
    this.turn();
  }

  /** Ejes de suelo de la mirada: por ellos se anda y se apunta. */
  private turn(): void {
    this.forward.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    this.right.set(-this.forward.z, 0, this.forward.x);
  }

  zoomBy(delta: number): void {
    this.distance = THREE.MathUtils.clamp(this.distance + delta * 0.004, 1.8, 8);
  }

  /** Coz del arma: la mira sube y casi toda vuelve sola. */
  kick(power: number): void {
    this.recoil += power * 0.02;
    this.pitch = Math.min(PITCH_MAX, this.pitch + power * 0.003);
  }

  /** Por dónde sale la mirada, desde la altura de quien juega y no desde detrás. */
  ray(out: THREE.Ray, from: THREE.Vector3): THREE.Ray {
    this.camera.getWorldDirection(out.direction);
    out.origin.copy(this.camera.position);
    const ahead = this.spot.subVectors(from, out.origin).dot(out.direction);
    if (!this.close && ahead > 0) out.origin.addScaledVector(out.direction, ahead);
    return out;
  }

  update(dt: number, target: ViewTarget, around: Surroundings): void {
    const { carriage } = target;
    this.close = this.mode === 'first' && !target.down && !this.pinned;
    this.steer(dt, carriage);
    this.recoil *= Math.exp(-11 * dt);
    const pitch = THREE.MathUtils.clamp(this.pitch + this.recoil + this.slope * Math.cos(angle((carriage?.heading ?? this.yaw) - this.yaw)), -1.4, 1.3);
    this.turn();
    const cos = Math.cos(pitch);
    this.dir.set(this.forward.x * cos, Math.sin(pitch), this.forward.z * cos);

    const fast = carriage ? Math.min(12, Math.abs(carriage.speed) * 0.35) : 0;
    this.fov += ((this.pinned ? 75 : this.close ? (target.aiming ? 52 : 74 + fast * 0.5) : target.aiming ? 48 : 66 + fast) - this.fov) * (1 - Math.exp(-(this.pinned ? 1e3 : 12) * dt));
    if (Math.abs(this.camera.fov - this.fov) > 0.02) {
      this.camera.fov = this.fov;
      this.camera.updateProjectionMatrix();
    }

    if (this.pinned) this.eye.copy(this.pinned);
    else if (this.close) this.inside(dt, target);
    else this.behind(dt, target, around);
    this.camera.position.copy(this.eye);
    this.camera.lookAt(this.spot.copy(this.eye).add(this.dir));
    this.camera.updateMatrixWorld();
  }

  /** En marcha la mirada gira con el vehículo y, con el ratón quieto, vuelve al frente. */
  private steer(dt: number, carriage: Carriage | null): void {
    if (!carriage) {
      this.lastHeading = null;
      this.slope *= Math.exp(-6 * dt);
      return;
    }
    // Desde los ojos, la cabeza va fija al coche; por detrás, la cámara lo sigue con pereza.
    if (this.close && this.lastHeading !== null) this.yaw += angle(carriage.heading - this.lastHeading);
    else if (this.lastHeading === null) this.settling = true;
    this.lastHeading = carriage.heading;
    this.slope += (carriage.slope - this.slope) * (1 - Math.exp(-(this.close ? 14 : 5) * dt));
    if (performance.now() - this.lastLook < RECENTRE_MS || (!this.close && !this.settling && Math.abs(carriage.speed) < 0.6)) return;
    const back = !this.close && carriage.speed < -1.5 ? Math.PI : 0;
    // Recién subido, la cámara se pone detrás aunque no se arranque.
    if (Math.abs(angle(carriage.heading - this.yaw)) < 0.05) this.settling = false;
    this.yaw += angle(carriage.heading + back - this.yaw) * (1 - Math.exp(-4 * dt));
    this.pitch += ((this.close ? (carriage.bike ? -0.24 : -0.06) : -0.14) - this.pitch) * (1 - Math.exp(-2 * dt));
  }

  /** En los ojos: el cabeceo del paso se nota a medias, que entero marea. */
  private inside(dt: number, { position, eyes, carriage }: ViewTarget): void {
    const wanted = eyes.y - position.y;
    // Al volante se acomoda deprisa, que ahí la cabeza va más alta; de un tirón daría un salto.
    this.rise = this.boom > 0 ? wanted : this.rise + (wanted - this.rise) * (1 - Math.exp(-(carriage ? 16 : 9) * dt));
    this.boom = 0;
    this.eye.set(eyes.x, position.y + this.rise, eyes.z);
    // Al mirar al suelo la cabeza se adelanta: si no, el pecho taparía los brazos.
    const lean = Math.max(0, Math.sin(-this.pitch) - 0.25) * 0.2;
    if (!carriage && lean > 0) {
      const flat = Math.hypot(this.dir.x, this.dir.z) || 1;
      this.eye.x += (this.dir.x / flat) * lean;
      this.eye.z += (this.dir.z / flat) * lean;
    }
  }

  /** Detrás, sobre el hombro, y siempre por delante de la primera pared. */
  private behind(dt: number, target: ViewTarget, around: Surroundings): void {
    const { position, carriage, aiming, floor } = target;
    const wanted = carriage ? this.distance + carriage.nose * 1.4 : aiming ? Math.min(1.9, this.distance * 0.55) : this.distance;
    this.shoulder += ((carriage ? 0 : aiming ? 0.5 : 0.38) - this.shoulder) * (1 - Math.exp(-10 * dt));
    this.eye.copy(position);
    this.eye.y += carriage ? 1.25 + carriage.nose * 0.27 : target.down ? 0.9 : 1.56;
    const steps = Math.ceil(wanted / PROBE_M);
    let free = 0;
    for (let i = 1; i <= steps; i += 1) {
      const reach = (wanted * i) / steps;
      this.along(this.spot, reach, wanted);
      if (around.blocks(this.spot.x, this.spot.z, PROBE_R, floor, this.spot.y - 0.1)) break;
      free = reach;
    }
    // Se acerca de golpe, que si no se vería la pared por dentro, y se aleja sin prisa.
    this.boom = free < this.boom || this.boom === 0 ? free : this.boom + (free - this.boom) * (1 - Math.exp(-5 * dt));
    this.along(this.spot, this.boom, wanted);
    if (floor === 0 && !target.indoors) this.spot.y = Math.max(this.spot.y, around.groundAt(this.spot.x, this.spot.z) + 0.3);
    else this.spot.y = THREE.MathUtils.clamp(this.spot.y, position.y + 0.25, position.y + HEADROOM_M);
    this.eye.copy(this.spot);
  }

  private along(out: THREE.Vector3, reach: number, wanted: number): THREE.Vector3 {
    return out.copy(this.eye).addScaledVector(this.dir, -reach).addScaledVector(this.right, this.shoulder * Math.min(1, (reach / wanted) * 2.5));
  }
}
