import * as THREE from 'three';
import { girthOf } from './slingPose';
import { createSlungModel } from './weaponView';

/** Coche en el que se viaja, en lo que toca al asiento de al lado. */
interface Ride {
  root: THREE.Object3D;
  /** Pies de quien conduce, en ejes del coche. */
  seat: THREE.Vector3;
}

/** La culata, en el cojín; el cañón, arriba y apoyado en el respaldo. */
const BUTT = { y: 0.74, z: 0.07 };
const BARREL = new THREE.Vector3(0, 0.95, -0.3).normalize();
const TOP = new THREE.Vector3(0, 1, 0).addScaledVector(BARREL, -BARREL.y).normalize();
const TURN = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(BARREL, TOP), BARREL, TOP));

/** Las armas largas de quien conduce, apoyadas en el asiento del copiloto: a la espalda no caben. */
export class SeatGuns {
  private readonly made = new Map<string, THREE.Group>();
  private shown: THREE.Group[] = [];
  private car: Ride | null = null;
  private key = '';

  /** `car`, o `null` si va a pie, en moto o en autobús. Se puede llamar en cada fotograma. */
  show(car: Ride | null, long: readonly (string | null)[]): void {
    const key = car ? `${long[0] ?? ''}|${long[1] ?? ''}` : '';
    if (car === this.car && key === this.key) return;
    this.car = car;
    this.key = key;
    for (const gun of this.shown) gun.removeFromParent();
    this.shown = [];
    if (!car) return;
    long.forEach((id, slot) => {
      if (!id) return;
      let gun = this.made.get(id);
      if (!gun) this.made.set(id, gun = createSlungModel(id).clone());
      gun.visible = true;
      gun.quaternion.copy(TURN);
      gun.position.set(-car.seat.x + (slot === 0 ? 0.06 : -0.06), car.seat.y + BUTT.y, BUTT.z).addScaledVector(BARREL, girthOf(id).down);
      car.root.add(gun);
      this.shown.push(gun);
    });
  }
}
