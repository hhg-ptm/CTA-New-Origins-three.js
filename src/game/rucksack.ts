import * as THREE from 'three';
import { PACK_S, PACK_SET, PACK_SLIP, packPose } from '../core/packing';
import { loosePack } from '../render/physique';
import { PACK_FOOT, PACK_HANDLE } from '../render/sewn';

/** Palma derecha en el modelo en reposo. */
const PALM = new THREE.Vector3(0.228, 0.775, -0.03);
/** Dónde queda en el suelo, junto al pie derecho; el modelo mira a −Z. */
const BESIDE = new THREE.Vector3(0.33, 0, -0.06);
/** Sobre las piernas, yendo sentado. */
const ON_LAP = new THREE.Vector3(0, 0.6, -0.25);
const ONE = new THREE.Vector3(1, 1, 1);
const UP = new THREE.Vector3(0, 1, 0);
const smooth = (t: number, a: number, b: number): number => {
  const u = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

/** Mochila de alguien: en la espalda, en la mano, en el suelo o en el regazo. */
export class Rucksack {
  private readonly loose: THREE.Mesh;
  private readonly palm: THREE.Vector3;
  /** 0 puesta, 1 en su sitio. */
  private off = 0;
  private where: 'floor' | 'lap' = 'floor';
  /** Punto del suelo donde está o va a quedar. */
  private spot: THREE.Vector3 | null = null;
  private readonly spotTurn = new THREE.Quaternion();
  private readonly at = new THREE.Vector3();
  private readonly hand = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly facing = new THREE.Quaternion();
  private readonly size = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();

  /** `body` recién clonado, en reposo; `world`, el grupo sin girar del que cuelga suelta. */
  constructor(private readonly body: THREE.Object3D, private readonly worn: THREE.Mesh, private readonly world: THREE.Object3D) {
    const elbow = body.getObjectByName('ElbowRight')!;
    body.updateWorldMatrix(true, true);
    this.palm = elbow.worldToLocal(body.localToWorld(PALM.clone()));
    this.loose = loosePack(worn);
    this.loose.visible = false;
    world.add(this.loose);
  }

  static of(body: THREE.Object3D, world: THREE.Object3D): Rucksack | undefined {
    const worn = body.getObjectByName('piece-backpack');
    return worn instanceof THREE.Mesh ? new Rucksack(body, worn, world) : undefined;
  }

  get busy(): boolean {
    return this.off > 0 && this.off < 1;
  }

  /** Avanza y devuelve la postura que pide, si pide alguna. */
  update(dt: number, wanted: 'floor' | 'lap' | null, hurry = 1): ReturnType<typeof packPose> | null {
    if (wanted && this.off === 0) this.where = wanted;
    const before = this.off;
    this.off = THREE.MathUtils.clamp(this.off + ((wanted ? 1 : -1) * dt * hurry) / PACK_S, 0, 1);
    if (this.off === 0) this.spot = null;
    if (this.off === 0 || (this.off === 1 && before === 1 && this.where === 'floor')) return null;
    return packPose(this.off, this.where);
  }

  /** Ya estaba en su sitio al aparecer en escena. */
  settle(where: 'floor' | 'lap'): void {
    this.where = where;
    this.off = 1;
  }

  /** Coloca la mochila una vez puesta la postura. `ground`, la cota del suelo. */
  place(ground: number): void {
    const { body, loose, worn, off } = this;
    worn.visible = off < PACK_SLIP;
    loose.visible = !worn.visible;
    if (worn.visible) return;
    body.updateWorldMatrix(true, true);
    body.matrixWorld.decompose(this.at, this.facing, this.size);
    // Fuera de la espalda queda de canto, con los tirantes hacia la pierna.
    const side = this.q.setFromAxisAngle(UP, Math.PI / 2);
    const lap = this.where === 'lap';
    if (lap) side.setFromAxisAngle(UP, Math.PI * smooth(off, PACK_SLIP, PACK_SET));
    else side.slerp(new THREE.Quaternion(), 1 - smooth(off, PACK_SLIP, 0.6));
    this.turn.copy(this.facing).multiply(side);
    // En la mano, colgando del asa.
    this.hand.copy(this.palm);
    body.getObjectByName('ElbowRight')!.localToWorld(this.hand);
    this.at.set(...PACK_HANDLE).applyQuaternion(this.turn);
    this.hand.sub(this.at);
    // Al soltarse sale de donde estaba en la espalda.
    const back = body.getObjectByName('TorsoPivot')!.localToWorld(this.at.copy(worn.position));
    this.hand.lerpVectors(back, this.hand, smooth(off, PACK_SLIP, 0.58));
    const set = smooth(off, 0.6, PACK_SET + 0.04);
    if (lap) {
      const foot = new THREE.Vector3(...PACK_FOOT).applyQuaternion(this.turn);
      this.hand.lerp(body.localToWorld(this.at.copy(ON_LAP)).sub(foot), set);
    } else {
      if (!this.spot) {
        const flat = Math.atan2(2 * (this.facing.w * this.facing.y), 1 - 2 * this.facing.y ** 2);
        this.spotTurn.setFromAxisAngle(UP, flat + Math.PI / 2 - 0.25);
        this.spot = body.localToWorld(BESIDE.clone()).setY(ground);
        this.spot.sub(new THREE.Vector3(...PACK_FOOT).applyQuaternion(this.spotTurn));
      }
      this.hand.lerp(this.spot, set);
      this.turn.slerp(this.spotTurn, set);
    }
    loose.position.copy(this.hand);
    loose.quaternion.copy(this.turn);
    loose.scale.copy(ONE);
    loose.updateMatrixWorld();
  }

  /** Dentro de un coche no se ve. */
  stow(): void {
    this.worn.visible = false;
    this.loose.visible = false;
  }

  /** La persona ha salido de escena. */
  hide(hidden: boolean): void {
    if (hidden) this.loose.visible = false;
  }

  dispose(): void {
    this.world.remove(this.loose);
  }
}
