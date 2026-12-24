import * as THREE from 'three';
import { boardTexture } from '../render/board';
import type { Corners } from './corners';

const BANNER_W = 2.75;
const BANNER_H = 0.72;

/** Lo que se ve de los rincones y no es de nadie: la pancarta y la marca del encargo. */
export class CornerView {
  readonly root = new THREE.Group();
  private readonly banners = new Map<number, THREE.Group>();
  private readonly mark = new THREE.Group();
  private readonly ring: THREE.Mesh;
  private readonly fill: THREE.Mesh;
  private readonly arrow: THREE.Mesh;
  private time = 0;
  private readonly palm = new THREE.Vector3();
  private readonly ends = [new THREE.Vector3(), new THREE.Vector3()] as const;
  private readonly axis = new THREE.Vector3();

  constructor(private readonly palmPoint: (id: number, hand: 0 | 1, out: THREE.Vector3) => boolean, private readonly ground: (x: number, z: number) => number) {
    const amber = new THREE.MeshBasicMaterial({ color: 0xf2ab3c, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false, fog: false });
    const wash = amber.clone();
    wash.opacity = 0.28;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.84, 48).rotateX(-Math.PI / 2), amber);
    this.fill = new THREE.Mesh(new THREE.CircleGeometry(0.7, 40).rotateX(-Math.PI / 2), wash);
    this.arrow = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.34, 4).rotateX(Math.PI), amber);
    this.mark.add(this.ring, this.fill, this.arrow);
    this.mark.visible = false;
    this.root.add(this.mark);
  }

  private banner(index: number, text: string): THREE.Group {
    let group = this.banners.get(index);
    if (group) return group;
    group = new THREE.Group();
    const sheet = new THREE.PlaneGeometry(BANNER_W, BANNER_H, 14, 2);
    const at = sheet.attributes.position!;
    // Tela floja: cae en el centro y hace bolsas.
    for (let i = 0; i < at.count; i += 1) {
      const [x, y] = [at.getX(i), at.getY(i)];
      const u = (x / BANNER_W) * 2;
      at.setXYZ(i, x, y - 0.07 * (1 - u * u), Math.sin(x * 4.1) * 0.035 + Math.sin(x * 9 + y * 3) * 0.012);
    }
    sheet.computeVertexNormals();
    const cloth = new THREE.MeshStandardMaterial({ map: boardTexture(text, { ratio: BANNER_W / BANNER_H, back: '#f1ebdc', ink: '#8d2f24' }), roughness: 0.95 });
    const front = new THREE.Mesh(sheet, cloth);
    const back = new THREE.Mesh(sheet, cloth);
    back.rotation.y = Math.PI;
    front.castShadow = true;
    group.add(front, back);
    this.banners.set(index, group);
    this.root.add(group);
    return group;
  }

  /** Entre las dos manos de quien la lleva. */
  private grip(id: number, out: THREE.Vector3): boolean {
    if (!this.palmPoint(id, 0, out)) return false;
    if (!this.palmPoint(id, 1, this.palm)) return false;
    out.add(this.palm).multiplyScalar(0.5);
    return true;
  }

  update(corners: Corners, dt: number): void {
    this.time += dt;
    for (const site of corners.sites) {
      const { banner } = site.def;
      if (!banner) continue;
      const [a, b] = [corners.holder(site, banner.left), corners.holder(site, banner.right)];
      const [from, to] = this.ends;
      const shown = a !== null && b !== null && Math.hypot(a.x - b.x, a.z - b.z) < 3.4 && this.grip(a.id, from) && this.grip(b.id, to);
      if (!shown) {
        const old = this.banners.get(site.index);
        if (old) old.visible = false;
        continue;
      }
      const group = this.banner(site.index, banner.text);
      group.visible = true;
      this.axis.subVectors(to, from);
      group.scale.x = Math.min(1.1, (this.axis.length() + 0.5) / BANNER_W);
      group.position.addVectors(from, to).multiplyScalar(0.5);
      group.position.y -= BANNER_H * 0.36;
      group.rotation.set(0, Math.atan2(-this.axis.z, this.axis.x), Math.atan2(this.axis.y, Math.hypot(this.axis.x, this.axis.z)));
    }
    const { goal } = corners;
    this.mark.visible = goal !== null;
    if (!goal) return;
    this.mark.position.set(goal.x, this.ground(goal.x, goal.z) + 0.05, goal.z);
    this.ring.scale.setScalar(1 + Math.sin(this.time * 3.4) * 0.06);
    this.fill.scale.setScalar(goal.hold ? Math.max(0.05, goal.held / goal.hold) : 1);
    this.arrow.position.y = 2.35 + Math.sin(this.time * 3.4) * 0.12;
    this.arrow.rotation.y = this.time * 1.4;
  }
}
