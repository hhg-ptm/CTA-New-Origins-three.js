import * as THREE from 'three';
import type { Party } from './gather';

const MAX = 24;

/** Balones y bolas de petanca de los grupos, todos en una sola malla. */
export class GatherView {
  readonly mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 18, 14), new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.15 }), MAX);
  private readonly place = new THREE.Matrix4();
  private readonly color = new THREE.Color();

  constructor(private readonly ground: (x: number, z: number) => number) {
    this.mesh.name = 'balls';
    this.mesh.count = 0;
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
  }

  update(parties: readonly Pick<Party, 'balls'>[]): void {
    let n = 0;
    for (const { balls } of parties) {
      for (const b of balls) {
        if (n >= MAX) break;
        this.place.makeScale(b.size, b.size, b.size).setPosition(b.x, this.ground(b.x, b.z) + b.y, b.z);
        this.mesh.setMatrixAt(n, this.place);
        this.mesh.setColorAt(n, this.color.setHex(b.color));
        n += 1;
      }
    }
    this.mesh.count = n;
    if (n === 0) return;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
