import * as THREE from 'three';

/** Mano y arma que se ven en primera persona, colgadas de la cámara. */
export class Viewmodel {
  readonly root = new THREE.Group();
  private readonly arm = new THREE.Group();
  private readonly holder = new THREE.Group();
  private melee = false;

  constructor() {
    const part = (color: number, w: number, h: number, d: number, x: number, y: number, z: number): void => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshStandardMaterial({ color, roughness: 0.85, emissive: color, emissiveIntensity: 0.15 }),
      );
      mesh.position.set(x, y, z);
      this.arm.add(mesh);
    };
    part(0xd9a78a, 0.075, 0.085, 0.09, 0, -0.02, 0.01); // mano
    part(0x1c1d21, 0.095, 0.1, 0.34, 0.015, -0.05, 0.22); // manga
    this.arm.add(this.holder);
    this.root.add(this.arm);
    this.root.visible = false;
  }

  setWeapon(model: THREE.Group | null): void {
    this.holder.clear();
    this.melee = model !== null && /knife|bat|crowbar/.test(model.name);
    if (model) this.holder.add(model);
  }

  /** `attack` va de 0 a 1 durante el golpe o disparo; 0 en reposo. */
  update(attack: number, aiming: boolean, bob: number): void {
    const arc = Math.sin(attack * Math.PI);
    const x = aiming && !this.melee ? 0.04 : 0.2;
    const y = (aiming && !this.melee ? -0.13 : -0.19) + Math.sin(bob) * 0.008;
    if (this.melee) {
      this.arm.position.set(x - arc * 0.2, y + arc * 0.04, -0.42 - arc * 0.15);
      this.holder.rotation.x = -0.45 - arc * 1.5;
    } else {
      // Retroceso: el arma sube y vuelve hacia atrás.
      this.arm.position.set(x, y + arc * 0.025, -0.42 + arc * (this.holder.children.length ? 0.06 : -0.2));
      this.holder.rotation.x = -Math.PI / 2 + arc * 0.2;
    }
  }
}
