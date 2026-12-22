import * as THREE from 'three';
import type { Materials } from '../render/materials';
import { MAX_STEP, type CollisionWorld } from '../player/player';

export interface VehicleInput { throttle: number; steer: number; boost: boolean; brake: boolean }

/** Huella del coche: tres círculos alineados con la carrocería (largo 4,1 m, ancho 1,9 m). */
const FOOTPRINT_OFFSETS = [-1.1, 0, 1.1] as const;
const FOOTPRINT_RADIUS = 0.95;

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
  private readonly wheels: THREE.Mesh[] = [];

  constructor(mats: Materials, at = { x: 12.425, z: -0.5, heading: 0 }) {
    this.x = at.x;
    this.z = at.z;
    this.heading = at.heading;
    this.root.name = 'compact-car';
    this.root.rotation.order = 'YXZ';
    const paint = mats.solid(0x687a78, 0.42, 0.18);
    const trim = mats.solid(0x252a2d, 0.72, 0.08);
    const lamp = mats.solid(0xe4d9b7, 0.3);
    const tail = mats.solid(0x8e3830, 0.4);
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material): void => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.root.add(mesh);
    };

    box(1.86, 0.48, 4.0, 0, 0.62, 0, paint);
    box(1.62, 0.52, 1.95, 0, 1.08, -0.12, paint);
    box(1.48, 0.34, 1.55, 0, 1.1, -0.1, mats.glass);
    box(1.88, 0.12, 0.14, 0, 0.49, 1.87, trim);
    box(1.88, 0.12, 0.14, 0, 0.49, -1.87, trim);
    for (const wx of [-0.94, 0.94]) for (const wz of [-1.25, 1.25]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.2, 10), trim);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.34, wz);
      wheel.castShadow = true;
      this.wheels.push(wheel);
      this.root.add(wheel);
    }
    for (const hx of [-0.62, 0.62]) {
      box(0.32, 0.15, 0.035, hx, 0.73, 2.02, lamp);
      box(0.32, 0.15, 0.035, hx, 0.73, -2.02, tail);
    }
    this.syncTransform();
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
      if (world.collide(cx, cz, FOOTPRINT_RADIUS, 0) || world.blocksVehicle?.(cx, cz, FOOTPRINT_RADIUS)) return true;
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

  update(
    dt: number,
    input: VehicleInput,
    world: CollisionWorld,
    pedestrians: readonly { x: number; z: number; active: boolean }[] = [],
  ): void {
    const stepDt = Math.min(Math.max(dt, 0), 0.05);
    const maxSpeed = input.boost ? 11 : 7;
    // Cuesta: positiva si el morro sube. Frena al subir y empuja al bajar.
    const grade = Math.tan(this.pitch);
    const climb = Math.max(-0.25, Math.min(0.6, grade * Math.sign(input.throttle) * 1.6));
    const targetSpeed = input.brake ? 0 : input.throttle * maxSpeed * (1 - climb);
    const response = input.brake ? 10 : input.throttle === 0 ? 2.8 : 4.5;
    this.speed += (targetSpeed - this.speed) * Math.min(1, response * stepDt);
    // En punto muerto la gravedad manda mientras rueda; parado, queda retenido.
    if (input.throttle === 0 && !input.brake && Math.abs(this.speed) > 0.4) this.speed -= grade * 9.81 * stepDt;
    if (Math.abs(this.speed) < (Math.abs(grade) > 0.03 ? 0.4 : 0.025) && input.throttle === 0) this.speed = 0;

    const steerFactor = Math.min(1, Math.abs(this.speed) / 2.2);
    this.heading -= input.steer * steerFactor * Math.sign(this.speed || 1) * 1.7 * stepDt;
    const nx = this.x + Math.sin(this.heading) * this.speed * stepDt;
    const nz = this.z + Math.cos(this.heading) * this.speed * stepDt;
    const cos = Math.cos(this.heading);
    const sin = Math.sin(this.heading);
    const hitsPedestrian = pedestrians.some((pedestrian) => {
      if (!pedestrian.active) return false;
      const dx = pedestrian.x - nx;
      const dz = pedestrian.z - nz;
      const localX = cos * dx - sin * dz;
      const localZ = sin * dx + cos * dz;
      return Math.abs(localX) < 1.25 && Math.abs(localZ) < 2.35;
    });
    if (!this.blocked(nx, nz, this.heading, world) && !hitsPedestrian) {
      this.x = nx;
      this.z = nz;
    } else {
      this.speed = 0;
    }
    this.settle(world, stepDt);
    for (const wheel of this.wheels) wheel.rotation.x -= this.speed * stepDt / 0.31;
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
  };
}
