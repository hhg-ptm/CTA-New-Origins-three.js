import * as THREE from 'three';
import type { Materials } from './materials';

/** El agua de una bañera mientras alguien se baña: la lámina, si el mueble no la trae puesta, y algo de vapor. */
export class Soaking {
  readonly root = new THREE.Group();
  private readonly sheet: THREE.Mesh;
  private readonly at = new THREE.Vector3();
  private puff = 0;
  private t = 0;
  on = false;

  constructor(mats: Materials, private readonly steam: (at: THREE.Vector3) => void) {
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mats.solid(0xbcd8dc, 0.05));
    this.sheet.receiveShadow = true;
    this.root.add(this.sheet);
    this.root.visible = false;
  }

  /** `face`, hacia dónde van los pies; `size`, largo (`d`), ancho (`w`) y altura del agua sobre el fondo. Con `w` a 0, el mueble ya trae su agua. */
  show(at: { x: number; y: number; z: number }, face: number, size: { w: number; h: number; d: number }): void {
    this.root.position.set(at.x, at.y + size.h, at.z);
    this.root.rotation.y = face;
    this.root.updateMatrixWorld(true);
    this.sheet.visible = size.w > 0;
    this.sheet.scale.set(Math.max(0.01, size.w), 1, size.d);
    this.root.visible = this.on = true;
    this.puff = this.t = 0;
  }

  hide(): void {
    this.root.visible = this.on = false;
  }

  update(dt: number): void {
    if (!this.on) return;
    this.t += dt;
    this.sheet.position.y = Math.sin(this.t * 1.5) * 0.004;
    this.puff -= dt;
    if (this.puff > 0) return;
    this.puff = 0.35;
    this.at.set((Math.random() - 0.5) * 0.4, 0.05, (Math.random() - 0.3) * 0.9);
    this.steam(this.root.localToWorld(this.at));
  }
}
