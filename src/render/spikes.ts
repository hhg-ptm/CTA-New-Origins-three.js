import * as THREE from 'three';
import type { Strip } from '../game/patrol';
import type { Vehicle } from '../game/vehicle';

/** Media anchura de una tira, a lo largo de la calle. */
const DEEP = 0.24;

/** Tiras de pinchos de los cortes de calle: se ven en el suelo y revientan las ruedas que las pisan. */
export class SpikeStrips {
  private readonly views: THREE.Group[] = [];
  private readonly base = new THREE.MeshStandardMaterial({ color: 0x191a1d, roughness: 0.8 });
  private readonly steel = new THREE.MeshStandardMaterial({ color: 0xc9ced4, roughness: 0.35, metalness: 0.8 });

  constructor(private readonly scene: THREE.Scene, private readonly ground: (x: number, z: number) => number) {}

  private build(half: number): THREE.Group {
    const group = new THREE.Group();
    const mat = new THREE.Mesh(new THREE.BoxGeometry(half * 2, 0.025, 0.34), this.base);
    mat.position.y = 0.02;
    const count = Math.floor(half * 2 / 0.13) * 2;
    const spikes = new THREE.InstancedMesh(new THREE.ConeGeometry(0.018, 0.075, 5), this.steel, count);
    const at = new THREE.Matrix4();
    for (let i = 0; i < count; i += 1) spikes.setMatrixAt(i, at.makeTranslation(-half + 0.06 + Math.floor(i / 2) * 0.13, 0.065, i % 2 ? 0.09 : -0.09));
    group.add(mat, spikes);
    this.scene.add(group);
    return group;
  }

  /** `burst` recibe el número de cada rueda que se pincha. */
  update(strips: readonly Strip[], car: Vehicle | null, burst: (wheel: number) => void): void {
    strips.forEach((strip, i) => {
      const view = this.views[i] ??= this.build(strip.half);
      view.visible = true;
      const across = (s: number): number => this.ground(strip.x + Math.cos(strip.heading) * s, strip.z - Math.sin(strip.heading) * s);
      view.position.set(strip.x, this.ground(strip.x, strip.z) + 0.01, strip.z);
      view.rotation.set(0, strip.heading, Math.atan2(across(2) - across(-2), 4), 'YXZ');
      if (car) this.roll(strip, car, burst);
    });
    for (let i = strips.length; i < this.views.length; i += 1) this.views[i]!.visible = false;
  }

  private roll(strip: Strip, car: Vehicle, burst: (wheel: number) => void): void {
    if (Math.hypot(car.x - strip.x, car.z - strip.z) > strip.half + 4) return;
    const [sin, cos] = [Math.sin(car.heading), Math.cos(car.heading)];
    const half = car.bulk.base / 2;
    const reach = DEEP + Math.abs(car.speed) * 0.02;
    for (let wheel = 0; wheel < 4; wheel += 1) {
      if (car.flat[wheel] || (car.model.bike && wheel % 2)) continue;
      const side = car.model.bike ? 0 : wheel % 2 ? -0.74 : 0.74;
      const along = wheel < 2 ? half : -half;
      const [x, z] = [car.x + sin * along + cos * side - strip.x, car.z + cos * along - sin * side - strip.z];
      if (Math.abs(x * Math.sin(strip.heading) + z * Math.cos(strip.heading)) < reach && Math.abs(x * Math.cos(strip.heading) - z * Math.sin(strip.heading)) < strip.half) burst(wheel);
    }
  }
}
