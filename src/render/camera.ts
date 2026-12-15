import * as THREE from 'three';
import { CAMERA, PX_PER_M } from '../config';

/**
 * Cámara ortográfica con la misma proyección que el juego: acimut 45°,
 * elevación 30° y 90,51 px/m. Con 1 celda = 1 m, cada celda se ve como un
 * rombo de 128x64 px, igual que en Godot.
 */
export class IsoCamera {
  readonly camera: THREE.OrthographicCamera;
  readonly offset: THREE.Vector3;
  private target = new THREE.Vector3();
  private smooth = new THREE.Vector3();
  private initialised = false;

  constructor() {
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 260);
    // Encuadre inicial más abierto para incluir el borde del aparcamiento del
    // barrio de prueba sin alejar tanto al personaje de la lectura principal.
    this.camera.zoom = 0.68;
    const elevation = THREE.MathUtils.degToRad(CAMERA.elevationDeg);
    const azimuth = THREE.MathUtils.degToRad(CAMERA.azimuthDeg);
    this.offset = new THREE.Vector3(
      Math.cos(elevation) * Math.cos(azimuth),
      Math.sin(elevation),
      Math.cos(elevation) * Math.sin(azimuth),
    )
      .normalize()
      .multiplyScalar(CAMERA.distance);
    this.camera.position.copy(this.offset);
    this.camera.lookAt(0, 0, 0);
  }

  resize(width: number, height: number): void {
    const halfW = width / (2 * PX_PER_M);
    const halfH = height / (2 * PX_PER_M);
    this.camera.left = -halfW;
    this.camera.right = halfW;
    this.camera.top = halfH;
    this.camera.bottom = -halfH;
    this.camera.updateProjectionMatrix();
  }

  /** Dirección de vista (de la cámara hacia la escena). */
  viewDirection(out: THREE.Vector3): THREE.Vector3 {
    return this.camera.getWorldDirection(out);
  }

  zoomBy(delta: number): void {
    this.camera.zoom = THREE.MathUtils.clamp(
      this.camera.zoom * (1 - delta * 0.0018),
      CAMERA.zoomMin,
      CAMERA.zoomMax,
    );
    this.camera.updateProjectionMatrix();
  }

  setZoom(value: number): void {
    this.camera.zoom = THREE.MathUtils.clamp(value, CAMERA.zoomMin, CAMERA.zoomMax);
    this.camera.updateProjectionMatrix();
  }

  snapTo(point: THREE.Vector3): void {
    this.target.copy(point);
    this.smooth.copy(point);
    this.initialised = true;
    this.apply();
  }

  follow(point: THREE.Vector3, dt: number): void {
    this.target.copy(point);
    if (!this.initialised) {
      this.snapTo(point);
      return;
    }
    const t = 1 - Math.exp(-CAMERA.follow * dt);
    this.smooth.lerp(this.target, t);
    this.apply();
  }

  private apply(): void {
    this.camera.position.copy(this.smooth).add(this.offset);
    this.camera.lookAt(this.smooth);
  }
}
