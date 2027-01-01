import * as THREE from 'three';

/** Alto de la colchoneta con las patas recogidas y extendidas. */
export const LOW_M = 0.34;
export const HIGH_M = 0.86;
const LONG = 1.92;
const WIDE = 0.56;

const box = (w: number, h: number, d: number): THREE.BoxGeometry => new THREE.BoxGeometry(w, h, d);

/** Camilla de ambulancia: chasis amarillo con patas en tijera, colchoneta azul, barandillas y la manta. `z` positivo es la cabecera. */
export class Stretcher {
  readonly root = new THREE.Group();
  private readonly top = new THREE.Group();
  private readonly legs: THREE.Mesh[] = [];
  private readonly wheels: THREE.Mesh[] = [];
  private readonly blanket: THREE.Mesh;

  constructor() {
    const frame = new THREE.MeshStandardMaterial({ color: 0xe8b81f, roughness: 0.5, metalness: 0.25 });
    const pad = new THREE.MeshStandardMaterial({ color: 0x24457a, roughness: 0.7 });
    const steel = new THREE.MeshStandardMaterial({ color: 0xb4babd, roughness: 0.35, metalness: 0.7 });
    const rubber = new THREE.MeshStandardMaterial({ color: 0x1d1f21, roughness: 0.9 });
    const cloth = new THREE.MeshStandardMaterial({ color: 0xe9ecec, roughness: 0.95 });
    const add = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };
    // El origen de `top` es la cara de arriba de la colchoneta.
    add(this.top, box(WIDE - 0.06, 0.08, LONG - 0.06), pad, 0, -0.04, 0);
    add(this.top, box(0.42, 0.06, 0.3), cloth, 0, 0.02, LONG / 2 - 0.22);
    for (const s of [-1, 1]) {
      add(this.top, box(0.04, 0.05, LONG), frame, s * (WIDE / 2 - 0.01), -0.09, 0);
      add(this.top, box(0.02, 0.02, 0.78), steel, s * (WIDE / 2), 0.17, -0.05);
      for (const z of [-0.42, 0.32]) add(this.top, box(0.02, 0.24, 0.02), steel, s * (WIDE / 2), 0.05, z);
      // Manillares de los pies y de la cabecera.
      for (const e of [-1, 1]) add(this.top, box(0.03, 0.03, 0.2), rubber, s * (WIDE / 2 - 0.05), -0.05, e * (LONG / 2 + 0.08));
    }
    for (const e of [-1, 1]) add(this.top, box(WIDE, 0.05, 0.04), frame, 0, -0.09, e * (LONG / 2 - 0.02));
    this.blanket = add(this.top, box(WIDE + 0.02, 0.2, 1.12), cloth, 0, 0.12, -0.34);
    for (const strap of [-0.06, -0.62]) add(this.blanket, box(WIDE + 0.04, 0.21, 0.06), pad, 0, 0.005, strap + 0.34);
    for (const s of [-1, 1]) for (const e of [-1, 1]) {
      this.legs.push(add(this.root, box(0.035, 1, 0.045), frame, s * (WIDE / 2 - 0.03), 0, 0));
      const wheel = add(this.root, new THREE.CylinderGeometry(0.09, 0.09, 0.045, 14), rubber, s * (WIDE / 2 - 0.03), 0.09, e * 0.72);
      wheel.rotation.z = Math.PI / 2;
      this.wheels.push(wheel);
      this.legs[this.legs.length - 1]!.userData.end = e;
    }
    this.root.name = 'stretcher';
    this.root.visible = false;
  }

  /** `high`, de 0 a 1, lo que están extendidas las patas. */
  place(x: number, y: number, z: number, yaw: number, high: number, covered: boolean, pitch = 0): void {
    const tall = LOW_M + (HIGH_M - LOW_M) * high;
    this.root.visible = true;
    this.root.position.set(x, y, z);
    this.root.rotation.set(pitch, yaw, 0, 'YXZ');
    this.top.position.y = tall;
    if (!this.top.parent) this.root.add(this.top);
    this.blanket.visible = covered;
    // En tijera: cada pata va de su rueda al larguero, al otro lado.
    for (const leg of this.legs) {
      const e = leg.userData.end as number;
      const [from, to] = [0.72 * e, -0.5 * e];
      const rise = tall - 0.2;
      leg.scale.y = Math.hypot(to - from, rise);
      leg.position.z = (from + to) / 2;
      leg.position.y = 0.1 + rise / 2;
      leg.rotation.x = Math.atan2(to - from, rise);
    }
  }

  hide(): void {
    this.root.visible = false;
  }
}
