import * as THREE from 'three';
import { FLOOR_M } from '../config';

export type ViewMode = 'iso' | 'third' | 'first';

interface Blocker {
  collide(x: number, z: number, radius: number, floor: number): boolean;
}

export interface ViewTarget {
  position: THREE.Vector3;
  floor: number;
  indoors: boolean;
  aiming: boolean;
  /** Rumbo del coche si se conduce; null a pie. */
  heading: number | null;
}

/**
 * Cámara al estilo Project Viewpoint. `yaw` usa el mismo convenio que el coche:
 * delante = (sin yaw, cos yaw).
 */
export class Viewpoint {
  mode: ViewMode = 'iso';
  yaw = -3 * Math.PI / 4; // mismo frente que la vista isométrica
  pitch = -0.12;
  distance = 3.6;
  readonly camera = new THREE.PerspectiveCamera(70, 1, 0.05, 200);
  readonly forward = new THREE.Vector3();
  readonly right = new THREE.Vector3();
  /** Cámara clavada a la altura de los ojos, para comparar una calle con la de verdad. */
  pinned: THREE.Vector3 | null = null;
  private lastLook = 0;

  cycle(): ViewMode {
    this.mode = this.mode === 'iso' ? 'third' : this.mode === 'third' ? 'first' : 'iso';
    return this.mode;
  }

  resize(width: number, height: number): void {
    this.camera.aspect = width / Math.max(height, 1);
    this.camera.updateProjectionMatrix();
  }

  look(dx: number, dy: number): void {
    this.yaw -= dx * 0.0025;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.0022, -1.1, 0.9);
    this.lastLook = performance.now();
  }

  zoomBy(delta: number): void {
    this.distance = THREE.MathUtils.clamp(this.distance + delta * 0.004, 1.6, 8);
  }

  update(dt: number, target: ViewTarget, world: Blocker): void {
    const driving = target.heading !== null;
    // En coche la cámara vuelve sola detrás si el ratón lleva un rato quieto.
    if (target.heading !== null && performance.now() - this.lastLook > 1200) {
      const diff = Math.atan2(Math.sin(target.heading - this.yaw), Math.cos(target.heading - this.yaw));
      this.yaw += diff * (1 - Math.exp(-4 * dt));
    }
    this.forward.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    this.right.set(-this.forward.z, 0, this.forward.x);

    // Al volante siempre tercera persona: el coche aún no tiene interior.
    const first = this.mode === 'first' && !driving;
    const cos = Math.cos(this.pitch);
    const dir = new THREE.Vector3(this.forward.x * cos, Math.sin(this.pitch), this.forward.z * cos);
    if (this.pinned) {
      this.camera.fov = 75;
      this.camera.updateProjectionMatrix();
      this.camera.position.copy(this.pinned);
      this.camera.lookAt(this.pinned.clone().add(dir));
      return;
    }
    const eye = target.position.clone();
    eye.y += first ? 1.62 : driving ? 1.9 : 1.55;

    if (!first) {
      const shoulder = driving ? 0 : target.aiming ? 0.55 : 0.4;
      const wanted = driving ? this.distance + 2.8 : target.aiming ? this.distance * 0.55 : this.distance;
      const pivot = eye.clone();
      // Avanza desde el personaje y se detiene antes del primer obstáculo.
      for (let i = 1; i <= 40; i += 1) {
        const t = i / 40;
        const p = pivot.clone().addScaledVector(dir, -wanted * t).addScaledVector(this.right, shoulder * t);
        if (!driving && world.collide(p.x, p.z, 0.12, target.floor)) break;
        eye.copy(p);
      }
      const floorY = target.floor * FLOOR_M;
      eye.y = Math.max(eye.y, floorY + 0.25);
      if (target.indoors) eye.y = Math.min(eye.y, floorY + FLOOR_M - 0.25);
    }

    this.camera.fov = first ? 80 : target.aiming ? 55 : 70;
    this.camera.updateProjectionMatrix();
    this.camera.position.copy(eye);
    this.camera.lookAt(eye.clone().add(dir));
  }
}
