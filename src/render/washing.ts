import * as THREE from 'three';

const DROPS = 110;
const HEAD_M = 2.02;
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

/** Una ducha en marcha: la mampara esmerilada cerrada, el agua y el vapor. Hay una sola, donde se esté duchando. */
export class Washing {
  readonly root = new THREE.Group();
  /** Cristal al ácido: detrás solo se adivina un bulto. */
  readonly frosted = new THREE.MeshStandardMaterial({ color: 0x8fa5a8, roughness: 0.75, metalness: 0, transparent: true, opacity: 0.8, side: THREE.DoubleSide });
  readonly water = new THREE.MeshBasicMaterial({ color: 0xdff2f8, transparent: true, opacity: 0.5, depthWrite: false });
  private readonly drops: THREE.InstancedMesh;
  private readonly fall = Float32Array.from({ length: DROPS }, (_, i) => (i * 0.618) % 1);
  private readonly m = new THREE.Matrix4();
  private readonly at = new THREE.Vector3();
  private puff = 0;
  on = false;

  /** `w`, `d` y `h`: la cabina, abierta hacia +Z. */
  constructor(private readonly w: number, private readonly d: number, private readonly h: number, private readonly steam: (at: THREE.Vector3) => void) {
    const pane = (wide: number, x: number, z: number, turn: number): void => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, h - 0.08), this.frosted);
      mesh.position.set(x, h / 2 + 0.02, z);
      mesh.rotation.y = turn;
      this.root.add(mesh);
    };
    pane(w - 0.04, 0, d / 2 - 0.05, 0);
    for (const s of [-1, 1]) pane(d - 0.08, s * (w / 2 - 0.04), 0, Math.PI / 2);
    this.drops = new THREE.InstancedMesh(new THREE.BoxGeometry(0.005, 0.11, 0.005), this.water, DROPS);
    this.drops.frustumCulled = false;
    this.root.add(this.drops);
    this.root.visible = false;
    for (let i = 0; i < DROPS; i += 1) this.drops.setMatrixAt(i, HIDDEN);
  }

  /** `face`, hacia dónde da la boca de la cabina, y `size`, sus medidas si es otra. */
  show(at: { x: number; y: number; z: number }, face: number, size?: { w: number; h: number; d: number }): void {
    this.root.scale.set(size ? size.w / this.w : 1, size ? size.h / this.h : 1, size ? size.d / this.d : 1);
    this.root.position.set(at.x, at.y, at.z);
    this.root.rotation.y = face;
    this.root.updateMatrixWorld(true);
    this.root.visible = this.on = true;
    this.puff = 0;
  }

  hide(): void {
    this.root.visible = this.on = false;
  }

  update(dt: number): void {
    if (!this.on) return;
    for (let i = 0; i < DROPS; i += 1) {
      const k = this.fall[i] = (this.fall[i]! + dt * 2.1) % 1;
      // Salen de la alcachofa y se abren en abanico.
      const [a, r] = [i * 2.4, 0.12 * Math.sqrt((i % 17) / 17) * (1 + k * 1.1)];
      this.m.makeTranslation(Math.cos(a) * r, HEAD_M - k * (HEAD_M - 0.1), -this.d / 2 + 0.46 + Math.sin(a) * r);
      this.drops.setMatrixAt(i, this.m);
    }
    this.drops.instanceMatrix.needsUpdate = true;
    this.puff -= dt;
    if (this.puff > 0) return;
    this.puff = 0.07;
    this.at.set((Math.random() - 0.5) * (this.w - 0.3), 0.5 + Math.random() * 1.1, (Math.random() - 0.5) * (this.d - 0.3));
    this.steam(this.root.localToWorld(this.at));
  }
}
