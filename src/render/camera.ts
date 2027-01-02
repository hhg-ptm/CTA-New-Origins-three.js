import * as THREE from 'three';
import { CAMERA } from '../config';

const rad = THREE.MathUtils.degToRad;

/**
 * Cámara elevada en perspectiva: sigue al jugador, gira a su alrededor con el
 * botón central y hace zoom con la rueda. Todo se suaviza hacia un objetivo.
 */
export class IsoCamera {
  readonly camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 0.5, 400);
  /** Base de movimiento en el suelo, según el giro actual. */
  readonly basis = { forward: new THREE.Vector3(), right: new THREE.Vector3() };
  yaw = rad(CAMERA.azimuthDeg);
  pitch = rad(CAMERA.elevationDeg);
  distance: number = CAMERA.distance;

  private wantedYaw = this.yaw;
  private wantedPitch = this.pitch;
  private wantedDistance = this.distance;
  /** Inclinación extra para asomarse por encima de muros y taludes. */
  private lift = 0;
  private readonly smooth = new THREE.Vector3();
  private readonly probe = new THREE.Vector3();
  private initialised = false;
  /** Encuadre de probador: lo que había antes, para volver. */
  private kept: { yaw: number; pitch: number; distance: number } | null = null;
  private shift = 0;

  constructor() {
    this.apply();
  }

  resize(width: number, height: number): void {
    this.camera.aspect = width / Math.max(height, 1);
    this.camera.updateProjectionMatrix();
  }

  /** Se acerca a algo dejando libre la parte derecha de la pantalla (`covered`, 0..1). */
  stage(distance: number, pitchDeg: number, covered: number, yaw?: number): void {
    this.kept ??= { yaw: this.wantedYaw, pitch: this.wantedPitch, distance: this.wantedDistance };
    this.wantedDistance = distance;
    this.wantedPitch = rad(pitchDeg);
    // Por el lado más corto.
    if (yaw !== undefined) this.wantedYaw += Math.atan2(Math.sin(yaw - this.wantedYaw), Math.cos(yaw - this.wantedYaw));
    this.shift = covered;
  }

  /** Vuelve al encuadre de juego. */
  unstage(): void {
    if (!this.kept) return;
    this.wantedYaw = this.kept.yaw;
    this.wantedPitch = this.kept.pitch;
    this.wantedDistance = this.kept.distance;
    this.kept = null;
    this.shift = 0;
  }

  /** Arrastre del botón central, en píxeles. */
  rotateBy(dx: number, dy: number): void {
    this.wantedYaw += dx * CAMERA.rotateSpeed;
    this.wantedPitch = THREE.MathUtils.clamp(
      this.wantedPitch + dy * CAMERA.rotateSpeed * 0.6,
      this.kept ? rad(6) : rad(CAMERA.elevationMin),
      rad(CAMERA.elevationMax),
    );
  }

  zoomBy(delta: number): void {
    this.setZoom(this.wantedDistance * Math.exp(delta * 0.0014));
  }

  setZoom(distance: number): void {
    this.wantedDistance = THREE.MathUtils.clamp(distance, CAMERA.distanceMin, CAMERA.distanceMax);
  }

  /** Lo cerca que se ha pedido la cámara, en metros. */
  get zoom(): number {
    return this.wantedDistance;
  }

  /** Coloca la cámara de golpe (inicio, teletransporte y capturas). */
  look(yawDeg: number, pitchDeg: number, distance: number): void {
    this.yaw = this.wantedYaw = rad(yawDeg);
    this.pitch = this.wantedPitch = rad(pitchDeg);
    this.setZoom(distance);
    this.distance = this.wantedDistance;
    this.apply();
  }

  snapTo(point: THREE.Vector3): void {
    this.smooth.copy(point);
    this.lift = 0;
    this.initialised = true;
    this.apply();
  }

  /** `hides` indica si el terreno tapa el punto visto desde una posición. */
  follow(point: THREE.Vector3, dt: number, hides?: (from: THREE.Vector3) => boolean): void {
    if (!this.initialised) this.snapTo(point);
    this.smooth.lerp(point, 1 - Math.exp(-CAMERA.follow * dt));
    const ease = 1 - Math.exp(-CAMERA.ease * dt);
    this.yaw += (this.wantedYaw - this.yaw) * ease;
    this.pitch += (this.wantedPitch - this.pitch) * ease;
    this.distance += (this.wantedDistance - this.distance) * ease;

    // Desplaza la imagen media franja tapada: el sujeto queda centrado en lo que se ve.
    const film = this.camera.getFilmWidth() * this.camera.aspect * Math.tan(rad(this.camera.fov / 2)) * this.shift;
    if (Math.abs(this.camera.filmOffset - film) > 1e-3) {
      this.camera.filmOffset += (film - this.camera.filmOffset) * ease;
      this.camera.updateProjectionMatrix();
    }

    let lift = 0;
    if (hides && !this.kept) {
      const max = rad(CAMERA.liftMax) - this.pitch;
      while (lift < max && hides(this.place(this.probe, point, this.pitch + lift))) lift += rad(4);
      lift = Math.min(lift, Math.max(0, max));
    }
    this.lift += (lift - this.lift) * (1 - Math.exp(-5 * dt));
    this.apply();
  }

  private place(out: THREE.Vector3, around: THREE.Vector3, pitch: number): THREE.Vector3 {
    const flat = Math.cos(pitch) * this.distance;
    return out.set(
      around.x + Math.cos(this.yaw) * flat,
      around.y + Math.sin(pitch) * this.distance,
      around.z + Math.sin(this.yaw) * flat,
    );
  }

  private apply(): void {
    this.place(this.camera.position, this.smooth, this.pitch + this.lift);
    this.camera.lookAt(this.smooth);
    this.camera.updateMatrixWorld();
    this.basis.forward.set(-Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    this.basis.right.set(Math.sin(this.yaw), 0, -Math.cos(this.yaw));
  }
}
