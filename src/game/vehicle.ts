import * as THREE from 'three';
import { MAX_STEP, type CollisionWorld } from '../player/player';

/** Peatón alcanzado por el coche en este fotograma. */
export interface Struck<T> {
  who: T;
  /** Velocidad que se le transmite. */
  vx: number;
  vz: number;
  /** Velocidad del golpe (m/s); por debajo de `NUDGE` solo lo aparta. */
  impact: number;
}
/** Hasta esta velocidad el coche empuja sin hacer daño. */
export const NUDGE = 1.6;

export interface VehicleInput { throttle: number; steer: number; boost: boolean; brake: boolean }

/** Huella del coche: tres círculos alineados con la carrocería (largo 4,1 m, ancho 1,9 m). */
const FOOTPRINT_OFFSETS = [-1.1, 0, 1.1] as const;
const FOOTPRINT_RADIUS = 0.95;

/** Distancia entre ejes y radio de rueda del modelo, en metros. */
const WHEELBASE = 2.5;
const WHEEL_RADIUS = 0.31;
/** Giro máximo de las ruedas delanteras a poca velocidad (radianes). */
const MAX_STEER = 0.6;
/** Agarre: aceleración lateral que admiten los neumáticos (m/s²). */
const GRIP = 5.5;

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
/** Acerca `value` a `target` como mucho `step`. */
const toward = (value: number, target: number, step: number): number => value + clamp(target - value, -step, step);

/** Giro que admite la dirección a esa velocidad sin pasarse de agarre. */
export function steerLimit(speed: number): number {
  return Math.min(MAX_STEER, Math.atan((GRIP * WHEELBASE) / Math.max(speed * speed, 0.01)));
}

/** Dónde quedan los pies del modelo, en ejes del coche, con el conductor sentado. */
export const DRIVER_SEAT = new THREE.Vector3(0.34, -0.47, -0.16);

/** Primer coche conducible del escenario de pruebas, con controles arcade. */
export class Vehicle {
  readonly root = new THREE.Group();
  x: number;
  z: number;
  y = 0;
  heading: number;
  /** Inclinación de la carrocería sobre el terreno (radianes). */
  pitch = 0;
  roll = 0;
  speed = 0;
  occupied = false;
  /** Velocidad del choque contra un obstáculo en este fotograma (0 si no hay). */
  crash = 0;
  /** Pedal y deslizamiento de los neumáticos, 0..1: los usa el sonido. */
  throttle = 0;
  slip = 0;
  /** Ángulo de las ruedas delanteras; positivo gira hacia +rumbo (izquierda). */
  steerAngle = 0;
  /** Vaivén de la carrocería sobre las ruedas. */
  private leanPitch = 0;
  private leanRoll = 0;
  private readonly body = new THREE.Group();
  private readonly wheels: THREE.Object3D[] = [];

  constructor(at = { x: 12.425, z: -0.5, heading: 0 }) {
    this.x = at.x;
    this.z = at.z;
    this.heading = at.heading;
    this.root.name = 'compact-car';
    this.root.rotation.order = 'YXZ';
    this.syncTransform();
  }

  /** Carrocería y ruedas de `compact-car.glb` (tools/create_car.py). */
  attachModel(source: THREE.Object3D, paint: number): void {
    const model = source.clone(true);
    const own = new Map<string, THREE.Material>();
    model.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const original = node.material as THREE.MeshStandardMaterial;
      let material = own.get(original.name) as THREE.MeshStandardMaterial | undefined;
      if (!material) {
        material = original.clone();
        if (original.name === 'Paint') material.color.set(paint);
        material.envMapIntensity = original.name === 'Glass' ? 2.4 : 1.5;
        own.set(original.name, material);
      }
      node.material = material;
      const glass = original.name === 'Glass';
      node.castShadow = !glass;
      node.receiveShadow = !glass;
    });
    for (const name of ['WheelFL', 'WheelFR', 'WheelRL', 'WheelRR']) {
      const wheel = model.getObjectByName(name);
      if (wheel) this.wheels.push(wheel);
    }
    // La carrocería se balancea aparte: las ruedas siguen pegadas al suelo.
    for (const child of [...model.children]) if (!this.wheels.includes(child)) this.body.add(child);
    for (const wheel of this.wheels) wheel.rotation.order = 'YXZ';
    model.add(this.body);
    this.root.add(model);
  }

  enter(x: number, z: number): boolean {
    if (this.occupied || !this.canEnter(x, z)) return false;
    this.occupied = true;
    return true;
  }

  canEnter(x: number, z: number): boolean {
    return Math.hypot(this.x - x, this.z - z) <= 4.2;
  }

  /** True si un círculo (x, z, radius) toca la carrocería en su pose actual. */
  collides(x: number, z: number, radius: number): boolean {
    const sin = Math.sin(this.heading);
    const cos = Math.cos(this.heading);
    for (const offset of FOOTPRINT_OFFSETS) {
      const cx = this.x + sin * offset;
      const cz = this.z + cos * offset;
      if (Math.hypot(x - cx, z - cz) < radius + FOOTPRINT_RADIUS) return true;
    }
    return false;
  }

  /** True si la huella del coche choca con el mundo en la pose candidata. */
  private blocked(x: number, z: number, heading: number, world: CollisionWorld): boolean {
    const sin = Math.sin(heading);
    const cos = Math.cos(heading);
    for (const offset of FOOTPRINT_OFFSETS) {
      const cx = x + sin * offset;
      const cz = z + cos * offset;
      if (world.collide(cx, cz, FOOTPRINT_RADIUS, 0)) return true;
      // Un corte del terreno (bordillo alto, muro) también para el coche.
      const before = world.groundAt(this.x + Math.sin(this.heading) * offset, this.z + Math.cos(this.heading) * offset);
      if (Math.abs(world.groundAt(cx, cz) - before) > MAX_STEP) return true;
    }
    return false;
  }

  exit(world: CollisionWorld): { x: number; z: number } | null {
    if (!this.occupied || Math.abs(this.speed) > 0.35) return null;
    const sideX = Math.cos(this.heading) * 1.7;
    const sideZ = -Math.sin(this.heading) * 1.7;
    const candidates = [
      { x: this.x + sideX, z: this.z + sideZ },
      { x: this.x - sideX, z: this.z - sideZ },
      { x: this.x - Math.sin(this.heading) * 2.4, z: this.z + Math.cos(this.heading) * 2.4 },
      { x: this.x + Math.sin(this.heading) * 2.4, z: this.z - Math.cos(this.heading) * 2.4 },
    ];
    const exit = candidates.find((candidate) => !world.collide(candidate.x, candidate.z, 0.24, 0));
    if (!exit) return null;
    this.occupied = false;
    return exit;
  }

  update<T extends { x: number; z: number; active: boolean; alive?: boolean; down?: number }>(
    dt: number,
    input: VehicleInput,
    world: CollisionWorld,
    pedestrians: readonly T[] = [],
  ): Struck<T>[] {
    const stepDt = Math.min(Math.max(dt, 0), 0.05);
    const before = this.speed;
    this.crash = 0;
    const steps = world.stepsAt?.(this.x, this.z) ?? false;
    const maxSpeed = steps ? 3.2 : input.throttle < 0 ? 4 : input.boost ? 11 : 7;
    // Cuesta: positiva si el morro sube. Frena al subir y empuja al bajar.
    const grade = Math.tan(this.pitch);
    const climb = clamp(grade * Math.sign(input.throttle) * 1.6, -0.25, 0.6);
    const targetSpeed = input.brake ? 0 : input.throttle * maxSpeed * (1 - climb);
    // Frenar (o cambiar de sentido) agarra más que acelerar; soltar solo retiene.
    const braking = input.brake || (input.throttle !== 0 && this.speed * input.throttle < -0.05);
    const push = braking ? 9 : input.throttle === 0 ? 1.8 : 4.6;
    const eased = Math.min(push, Math.abs(targetSpeed - this.speed) * 3.5 + 0.4);
    this.speed = toward(this.speed, targetSpeed, eased * stepDt);
    // En punto muerto la gravedad manda mientras rueda; parado, queda retenido.
    if (input.throttle === 0 && !input.brake && Math.abs(this.speed) > 0.4) this.speed -= grade * 9.81 * stepDt;
    // Por la escalinata va siempre retenido.
    if (steps) this.speed = toward(this.speed, clamp(this.speed, -maxSpeed, maxSpeed), 14 * stepDt);
    if (Math.abs(this.speed) < (Math.abs(grade) > 0.03 ? 0.4 : 0.05) && input.throttle === 0) this.speed = 0;

    // El volante tarda en girar y vuelve solo; a más velocidad, menos ángulo.
    const wanted = -input.steer * steerLimit(this.speed);
    const returning = Math.abs(wanted) < Math.abs(this.steerAngle) || wanted * this.steerAngle < 0;
    this.steerAngle = toward(this.steerAngle, wanted, (returning ? 2.4 : 1.3) * stepDt);

    // Modelo de bicicleta: el eje trasero sigue al coche y el morro va donde
    // apuntan las ruedas delanteras. Parado no gira.
    const turn = (this.speed * Math.tan(this.steerAngle)) / WHEELBASE;
    const middle = this.heading + (turn * stepDt) / 2;
    const heading = this.heading + turn * stepDt;
    const travel = this.speed * stepDt;
    const half = WHEELBASE / 2;
    const nx = this.x - Math.sin(this.heading) * half + Math.sin(middle) * travel + Math.sin(heading) * half;
    const nz = this.z - Math.cos(this.heading) * half + Math.cos(middle) * travel + Math.cos(heading) * half;
    const cos = Math.cos(heading);
    const sin = Math.sin(heading);
    if (!this.blocked(nx, nz, heading, world)) {
      this.heading = heading;
      this.x = nx;
      this.z = nz;
    } else {
      this.crash = Math.abs(this.speed);
      this.speed = 0;
    }
    const struck: Struck<T>[] = [];
    for (const who of pedestrians) {
      // A los que ya están en el suelo no se les vuelve a dar.
      if (!who.active || who.alive === false || (who.down ?? 0) > 0) continue;
      const dx = who.x - this.x;
      const dz = who.z - this.z;
      const side = cos * dx - sin * dz;
      const along = sin * dx + cos * dz;
      if (Math.abs(side) > 1.17 || Math.abs(along) > 2.27) continue;
      const impact = Math.abs(this.speed);
      // El golpe sale hacia delante y algo hacia el lado por el que lo pilla.
      const push = side >= 0 ? 1 : -1;
      const forward = this.speed * 0.85;
      const aside = push * (0.5 + impact * 0.16);
      struck.push({ who, impact, vx: sin * forward + cos * aside, vz: cos * forward - sin * aside });
      if (impact > NUDGE) this.speed *= 0.86;
    }
    this.throttle = Math.abs(input.throttle);
    // Chirrían al frenar fuerte o al apurar la curva.
    const lock = braking && Math.abs(before) > 2.5 ? Math.min(1, Math.abs(before) / 7) : 0;
    const corner = clamp((Math.abs(turn * this.speed) / GRIP - 0.78) / 0.3, 0, 1) * 0.7;
    this.slip = Math.max(lock, corner);
    this.settle(world, stepDt);
    this.moveParts(stepDt, stepDt > 0 ? (this.speed - before) / stepDt : 0, turn * this.speed, steps);
    return struck;
  }

  /** Ruedas que ruedan y giran, y carrocería que cabecea y se inclina. */
  private moveParts(dt: number, accel: number, lateral: number, steps: boolean): void {
    this.wheels.forEach((wheel, i) => {
      wheel.rotation.x += (this.speed * dt) / WHEEL_RADIUS;
      if (i < 2) wheel.rotation.y = this.steerAngle;
    });
    const t = 1 - Math.exp(-7 * dt);
    this.leanPitch += (clamp(-accel * 0.006, -0.045, 0.045) - this.leanPitch) * t;
    this.leanRoll += (clamp(lateral * 0.009, -0.05, 0.05) - this.leanRoll) * t;
    // Traqueteo de los peldaños, según lo recorrido.
    const shake = steps ? Math.min(1, Math.abs(this.speed)) : 0;
    const roll = this.wheels[0]?.rotation.x ?? 0;
    this.body.rotation.set(this.leanPitch + Math.sin(roll * 6.5) * 0.008 * shake, 0, this.leanRoll);
    this.body.position.y = Math.abs(Math.sin(roll * 3.25)) * 0.018 * shake;
  }

  /** Apoya el coche en el terreno; sin `dt` lo hace de golpe. */
  settle(world: Pick<CollisionWorld, 'groundAt'>, dt = 1): void {
    const sin = Math.sin(this.heading);
    const cos = Math.cos(this.heading);
    const front = world.groundAt(this.x + sin * 1.25, this.z + cos * 1.25);
    const back = world.groundAt(this.x - sin * 1.25, this.z - cos * 1.25);
    const right = world.groundAt(this.x + cos * 0.85, this.z - sin * 0.85);
    const left = world.groundAt(this.x - cos * 0.85, this.z + sin * 0.85);
    const t = 1 - Math.exp(-16 * dt);
    this.y += ((front + back + left + right) / 4 - this.y) * t;
    this.pitch += (Math.atan2(front - back, 2.5) - this.pitch) * t;
    this.roll += (Math.atan2(right - left, 1.7) - this.roll) * t;
    this.syncTransform();
  }

  private syncTransform(): void {
    this.root.position.set(this.x, this.y, this.z);
    this.root.rotation.set(-this.pitch, this.heading, this.roll);
  }
}

/**
 * Mundo de colisión para el jugador a pie: el mundo más la carrocería del
 * coche aparcado (cuando no lo está conduciendo el propio jugador).
 */
export function footCollisionWorld(world: CollisionWorld, vehicle: Vehicle): CollisionWorld {
  return {
    collide: (x, z, radius, floor) =>
      world.collide(x, z, radius, floor) || (floor === 0 && !vehicle.occupied && vehicle.collides(x, z, radius)),
    stairHeightAt: (x, z, y) => world.stairHeightAt(x, z, y),
    contains: (x, z) => world.contains(x, z),
    maxFloorAt: (x, z) => world.maxFloorAt(x, z),
    groundAt: (x, z) => world.groundAt(x, z),
    stepsAt: (x, z) => world.stepsAt?.(x, z) ?? false,
    nearStairs: (x, z) => world.nearStairs?.(x, z) ?? false,
    treadAt: (x, z, y) => world.treadAt?.(x, z, y) ?? world.groundAt(x, z),
  };
}
