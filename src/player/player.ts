import * as THREE from 'three';
import { FLOOR_M, PLAYER } from '../config';
import { approach, bodyPose, gaitStep, type BoneName } from '../core/gait';
import type { Materials } from '../render/materials';
import { dressFigure, PLAYER_OUTFIT } from '../render/outfit';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

export interface MoveInput {
  x: number;
  z: number;
  run: boolean;
  /** Multiplicador opcional de velocidad (p. ej. 0.6 al apuntar). */
  speedScale?: number;
}

export interface MoveBasis {
  forward: THREE.Vector3;
  right: THREE.Vector3;
}

export interface CollisionWorld {
  collide(x: number, z: number, radius: number, floor: number): boolean;
  stairHeightAt(x: number, z: number, y: number): number | null;
  contains(x: number, z: number): boolean;
  maxFloorAt(x: number, z: number): number;
  /** Cota del suelo en planta baja: terreno en la calle, solería dentro. */
  groundAt(x: number, z: number): number;
  /** Zonas por las que no pasan coches (escalinatas). */
  blocksVehicle?(x: number, z: number, radius: number): boolean;
}

/** Desnivel máximo que se salva andando de un paso. */
export const MAX_STEP = 0.45;

/**
 * Personaje del jugador. Mientras no carga `person.glb` se ve una figura simple.
 */
/** Centro de la mano derecha en la pose de reposo del GLB. */
const HAND_REST = new THREE.Vector3(0.25, 0.785, -0.035);

const HALF_TURN = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);

export class Player {
  /** Mezclas suaves: 0..1 de carrera y de movimiento. */
  private runBlend = 0;
  private moveBlend = 0;
  private model: THREE.Object3D | null = null;
  private readonly handLocal = new THREE.Vector3();
  readonly root = new THREE.Group();
  readonly position = new THREE.Vector3();
  readonly silhouette: THREE.Object3D;
  floor = 0;

  private readonly torso = new THREE.Group();
  private readonly head = new THREE.Group();
  private legL = new THREE.Group();
  private legR = new THREE.Group();
  private armL = new THREE.Group();
  private armR = new THREE.Group();
  private phase = 0;
  private time = 0;
  /** Giro de las piernas hacia donde se camina al apuntar a otro lado. */
  private stride = 0;
  private bank = 0;
  private lastYaw = 0;
  private yaw = 0;
  private readonly velocity = new THREE.Vector2();
  private attackTime = 0;
  private aimLock = 0;
  private aiming = false;
  private aimDirX = 0;
  private aimDirZ = -1;
  private jumpHeight = 0;
  private jumpV = 0;
  private hasWeapon = false;
  private readonly weaponHolder = new THREE.Group();
  private readonly muzzleOffset = new THREE.Vector3(0, 0.25, 0.03);
  private readonly handWorld = new THREE.Vector3();
  private importedSilhouette: THREE.Object3D | null = null;
  private readonly rigRestRotations = new Map<string, THREE.Quaternion>();
  private readonly rigEuler = new THREE.Euler();
  private readonly rigDelta = new THREE.Quaternion();
  private rig: Partial<Record<
    'TorsoPivot' | 'HeadPivot' | 'ArmLeft' | 'ArmRight' | 'LegLeft' | 'LegRight'
    | 'ElbowLeft' | 'ElbowRight' | 'KneeLeft' | 'KneeRight'
    | 'FootLeft' | 'FootRight' | 'Hips', THREE.Object3D
  >> = {};

  constructor(mats: Materials) {
    this.root.name = 'player';

    const jacket = new THREE.MeshStandardMaterial({ color: 0x2f4457, roughness: 0.85 });
    const jacketDark = new THREE.MeshStandardMaterial({ color: 0x243544, roughness: 0.9 });
    const pants = new THREE.MeshStandardMaterial({ color: 0x2c3138, roughness: 0.95 });
    const boots = new THREE.MeshStandardMaterial({ color: 0x191a1c, roughness: 0.7 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xc39a72, roughness: 0.75 });
    const hair = new THREE.MeshStandardMaterial({ color: 0x241c16, roughness: 0.95 });
    const pack = new THREE.MeshStandardMaterial({ color: 0x4b4535, roughness: 0.95 });

    const capsule = (
      parent: THREE.Object3D,
      radius: number,
      length: number,
      x: number,
      y: number,
      z: number,
      material: THREE.Material,
    ): THREE.Mesh => {
      const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 4, 8), material);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };
    const sphere = (
      parent: THREE.Object3D, radius: number, x: number, y: number, z: number,
      material: THREE.Material, scale = new THREE.Vector3(1, 1, 1),
    ): THREE.Mesh => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 10, 7), material);
      mesh.position.set(x, y, z);
      mesh.scale.copy(scale);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };

    // Piernas articuladas con muslo, pantorrilla y zapatos redondeados.
    this.legL.position.set(-0.11, 0.74, 0);
    this.legR.position.set(0.11, 0.74, 0);
    for (const leg of [this.legL, this.legR]) {
      capsule(leg, 0.092, 0.24, 0, -0.22, 0, pants);
      capsule(leg, 0.07, 0.25, 0, -0.52, 0, pants);
      sphere(leg, 0.105, 0, -0.68, 0.055, boots, new THREE.Vector3(0.95, 0.62, 1.45));
    }
    this.root.add(this.legL, this.legR);

    // Cadera, pecho y mochila con volúmenes suaves.
    this.torso.position.set(0, 0.74, 0);
    sphere(this.torso, 0.22, 0, 0.08, 0, pants, new THREE.Vector3(1, 0.62, 0.78));
    capsule(this.torso, 0.21, 0.28, 0, 0.34, 0, jacket);
    sphere(this.torso, 0.13, 0, 0.57, 0, jacketDark, new THREE.Vector3(1.05, 0.45, 0.85));
    capsule(this.torso, 0.13, 0.28, 0, 0.34, -0.22, pack);
    capsule(this.torso, 0.035, 0.22, 0, 0.32, -0.345, jacketDark);
    this.root.add(this.torso);

    // Brazos con hombros, antebrazos y manos visibles.
    this.armL.position.set(-0.245, 1.17, 0);
    this.armR.position.set(0.245, 1.17, 0);
    for (const arm of [this.armL, this.armR]) {
      capsule(arm, 0.075, 0.19, 0, -0.14, 0, jacket);
      capsule(arm, 0.058, 0.19, 0, -0.36, -0.015, jacketDark);
      sphere(arm, 0.06, 0, -0.49, -0.025, skin);
    }
    this.root.add(this.armL, this.armR);

    // Arma en la mano derecha. Antes de cargar el GLB cuelga del brazo
    // procedural; al cargarlo se recoloca en la mano del rig (ver `syncWeapon`).
    this.weaponHolder.name = 'weapon-holder';
    this.weaponHolder.position.set(0, -0.5, -0.07);
    this.weaponHolder.rotation.x = -Math.PI / 2;
    this.weaponHolder.visible = false;
    this.armR.add(this.weaponHolder);

    // Cabeza ovalada, orejas, nariz, ojos y pelo a facetas.
    this.head.position.set(0, 1.36, 0);
    sphere(this.head, 0.145, 0, 0.14, 0, skin, new THREE.Vector3(0.88, 1.12, 0.9));
    sphere(this.head, 0.045, 0, 0.13, -0.13, skin, new THREE.Vector3(0.7, 0.72, 0.85));
    for (const side of [-1, 1]) {
      sphere(this.head, 0.035, side * 0.14, 0.13, 0, skin, new THREE.Vector3(0.7, 1, 0.65));
      sphere(this.head, 0.018, side * 0.055, 0.18, -0.116, hair, new THREE.Vector3(0.8, 0.65, 0.5));
    }
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), hair,
    );
    hairCap.position.set(0, 0.22, 0.005);
    hairCap.castShadow = true;
    this.head.add(hairCap);
    this.root.add(this.head);

    // Silueta para cuando la casa tapa al personaje desde fuera: copia del
    // cuerpo con material plano, siempre por encima de la escena.
    const ghost = new THREE.Group();
    for (const child of this.root.children) ghost.add(child.clone(true));
    ghost.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        node.material = mats.silhouette;
        node.castShadow = false;
        node.receiveShadow = false;
        node.renderOrder = 999;
      }
    });
    ghost.visible = false;
    this.silhouette = ghost;
    this.root.add(ghost);
  }

  reset(x: number, z: number, y = 0): void {
    this.position.set(x, y, z);
    this.floor = 0;
    this.phase = 0;
    this.velocity.set(0, 0);
    this.attackTime = 0;
    this.aimLock = 0;
    this.aiming = false;
    this.jumpHeight = 0;
    this.jumpV = 0;
    this.root.position.copy(this.position);
    this.weaponHolder.visible = this.hasWeapon;
  }

  setSilhouette(visible: boolean): void {
    this.silhouette.visible = visible;
    if (this.importedSilhouette) this.importedSilhouette.visible = visible;
  }

  attachModel(model: THREE.Group, mats: Materials): void {
    for (const child of this.root.children) child.visible = false;
    model.name = 'person';
    dressFigure(model, PLAYER_OUTFIT);
    this.model = model;
    model.traverse((node) => {
      if ([
        'TorsoPivot', 'HeadPivot', 'ArmLeft', 'ArmRight', 'LegLeft', 'LegRight',
        'ElbowLeft', 'ElbowRight', 'KneeLeft', 'KneeRight', 'FootLeft', 'FootRight', 'Hips',
      ].includes(node.name)) {
        this.rig[node.name as keyof typeof this.rig] = node;
        this.rigRestRotations.set(node.name, node.quaternion.clone());
      }
    });
    this.root.add(model);
    // La mano es piel del antebrazo: se guarda su posición respecto a ese hueso.
    model.updateWorldMatrix(true, true);
    const forearm = this.rig.ElbowRight;
    if (forearm) forearm.worldToLocal(model.localToWorld(this.handLocal.copy(HAND_REST)));
    // El arma ya puede seguir al hueso del codo en espacio del jugador.
    this.root.add(this.weaponHolder);

    const silhouette = cloneSkinned(model);
    silhouette.name = 'person-silhouette';
    silhouette.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        node.material = mats.silhouette;
        node.castShadow = false;
        node.receiveShadow = false;
        node.renderOrder = 999;
      }
    });
    silhouette.visible = false;
    this.importedSilhouette = silhouette;
    this.root.add(silhouette);
  }

  attack(): void {
    this.attackTime = 0.28;
    this.aimLock = 0.32;
  }

  /** Dirección hacia la que mira el modelo (frente local −Z girado por `yaw`). */
  get facingX(): number {
    return -Math.sin(this.yaw);
  }

  get facingZ(): number {
    return -Math.cos(this.yaw);
  }

  get isAiming(): boolean {
    return this.aiming;
  }

  /**
   * Cuelga el modelo del arma equipada (o `null` para guardarla). `muzzleY` y
   * `muzzleZ` son la boca del cañón en coordenadas locales del modelo.
   */
  setWeapon(model: THREE.Group | null, muzzleY = 0.25, muzzleZ = 0.03): void {
    for (const child of [...this.weaponHolder.children]) this.weaponHolder.remove(child);
    if (model) {
      this.weaponHolder.add(model);
      this.muzzleOffset.set(0, muzzleY, muzzleZ);
    }
    this.hasWeapon = model !== null;
    this.weaponHolder.visible = this.hasWeapon;
    if (this.hasWeapon) this.syncWeaponHolder();
  }

  /** Posición de la boca del cañón en coordenadas de mundo. */
  muzzleWorld(out: THREE.Vector3): THREE.Vector3 {
    out.copy(this.muzzleOffset);
    this.weaponHolder.updateWorldMatrix(true, false);
    return this.weaponHolder.localToWorld(out);
  }

  /** Fija la dirección de apuntado (hacia el cursor) y si se mantiene click derecho. */
  setAim(dx: number, dz: number, aiming: boolean): void {
    const len = Math.hypot(dx, dz);
    if (len > 1e-4) {
      this.aimDirX = dx / len;
      this.aimDirZ = dz / len;
    }
    this.aiming = aiming;
  }

  /** Salto corto en el sitio (a pie). Devuelve false si ya está en el aire. */
  jump(): boolean {
    if (this.jumpHeight > 0.001 || this.jumpV !== 0) return false;
    this.jumpV = 4.4;
    return true;
  }

  get jumpHeightNow(): number {
    return this.jumpHeight;
  }

  /** Coloca el arma en la mano derecha del rig y la orienta hacia delante. */
  private syncWeaponHolder(): void {
    if (!this.hasWeapon) return;
    const elbow = this.rig.ElbowRight;
    if (!elbow) return;
    this.root.updateWorldMatrix(true, false);
    elbow.updateWorldMatrix(true, false);
    elbow.localToWorld(this.handWorld.copy(this.handLocal));
    this.root.worldToLocal(this.handWorld);
    this.weaponHolder.position.copy(this.handWorld);
    // El modelo apunta a +Y y el frente es −Z. Inclinación positiva = hacia abajo.
    const melee = /knife|bat|crowbar/.test(this.weaponHolder.children[0]?.name ?? '');
    const progress = this.attackProgress;
    let pitch = this.aiming || progress > 0 ? 0 : 0.22;
    if (melee) pitch = progress > 0 ? -1.3 + progress * 2 : -0.8;
    this.weaponHolder.rotation.set(-Math.PI / 2 - pitch, 0, 0);
  }

  /** 0 en reposo; de 0 a 1 mientras dura un golpe o disparo. */
  get attackProgress(): number {
    return this.attackTime > 0 ? 1 - this.attackTime / 0.28 : 0;
  }

  get stepPhase(): number {
    return this.phase;
  }

  /** Sentado al volante: sigue a la carrocería, con piernas y brazos doblados. */
  sit(car: THREE.Object3D, seat: THREE.Vector3): void {
    car.updateWorldMatrix(true, false);
    car.localToWorld(this.root.position.copy(seat));
    // El modelo mira a −Z y el coche a +Z.
    this.root.quaternion.copy(car.quaternion).multiply(HALF_TURN);
    this.yaw = car.rotation.y + Math.PI;
    if (this.model) this.model.position.set(0, 0, 0);
    this.weaponHolder.visible = false;
    this.poseRig('Hips');
    this.poseRig('TorsoPivot', 0.12);
    this.poseRig('HeadPivot', -0.1);
    for (const side of ['Left', 'Right'] as const) {
      const s = side === 'Left' ? 1 : -1;
      this.poseRig(`Leg${side}`, 1.42);
      this.poseRig(`Knee${side}`, -1.05);
      this.poseRig(`Foot${side}`);
      this.poseRig(`Arm${side}`, 0.72, 0, s * 0.05);
      this.poseRig(`Elbow${side}`, 0.75);
    }
  }

  /** Diagnóstico de la sujeción del arma (posición, jerarquía y caja en mundo). */
  debugWeapon(): Record<string, unknown> {
    this.root.updateWorldMatrix(true, true);
    const holderWorld = new THREE.Vector3();
    const elbowWorld = new THREE.Vector3();
    this.weaponHolder.getWorldPosition(holderWorld);
    this.rig.ElbowRight?.getWorldPosition(elbowWorld);
    const box = new THREE.Box3().setFromObject(this.weaponHolder);
    const round = (v: number): number => Number(v.toFixed(3));
    return {
      hasWeapon: this.hasWeapon,
      holderVisible: this.weaponHolder.visible,
      holderChildren: this.weaponHolder.children.length,
      holderWorld: holderWorld.toArray().map(round),
      holderLocal: this.weaponHolder.position.toArray().map(round),
      elbowWorld: elbowWorld.toArray().map(round),
      boxMin: box.min.toArray().map(round),
      boxMax: box.max.toArray().map(round),
      rootPos: this.root.position.toArray().map(round),
      muzzleWorld: this.muzzleWorld(new THREE.Vector3()).toArray().map(round),
    };
  }

  /** Andar, correr y estar quieto; el arma se superpone después. */
  private poseBody(speed: number, run: number, move: number, strafing: boolean, dt: number): void {
    const pose = bodyPose(this.phase, speed, run, move, this.time);
    let stride = 0;
    if (strafing) {
      const angle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
      stride = angle(Math.atan2(-this.velocity.x, -this.velocity.y) - this.yaw);
      if (Math.abs(stride) > 1.82) stride = angle(stride + Math.PI);
    }
    this.stride = approach(this.stride, stride, 12, dt);
    // Se inclina hacia dentro de la curva, más cuanto más corre.
    const turn = dt > 0 ? Math.atan2(Math.sin(this.yaw - this.lastYaw), Math.cos(this.yaw - this.lastYaw)) / dt : 0;
    this.lastYaw = this.yaw;
    const bank = THREE.MathUtils.clamp(turn * speed * 0.008, -0.16, 0.16) * (strafing ? 0 : 1);
    this.bank = approach(this.bank, bank, 7, dt);
    for (const name of Object.keys(pose.bones) as BoneName[]) {
      const [x, y, z] = pose.bones[name];
      this.poseRig(name, x, y, z);
    }
    const [, hipYaw, hipRoll] = pose.bones.Hips;
    const [lean, chestYaw, chestRoll] = pose.bones.TorsoPivot;
    this.poseRig('Hips', 0, hipYaw + this.stride, hipRoll + this.bank * 0.4);
    // Al apuntar, el pecho no se balancea: mira al objetivo.
    this.poseRig('TorsoPivot', lean, (this.aiming ? -hipYaw : chestYaw) - this.stride, chestRoll + this.bank * 0.6);
    if (this.aiming) this.poseRig('HeadPivot', -lean * 0.75);
    if (this.model) this.model.position.set(pose.sway, -pose.drop, 0);
  }

  private poseRig(name: keyof typeof this.rig, x = 0, y = 0, z = 0): void {
    const node = this.rig[name];
    if (!node) return;
    this.rigEuler.set(x, y, z);
    this.rigDelta.setFromEuler(this.rigEuler);
    node.quaternion.copy(this.rigRestRotations.get(name) ?? new THREE.Quaternion()).multiply(this.rigDelta);
  }

  /**
   * Altura de rampa pisable en la posición actual, o `null`. Se descartan las
   * rampas que quedan muy por encima de la cabeza (pasar por debajo de un tramo
   * alto de escalera es legal).
   */
  private rampAt(world: CollisionWorld): number | null {
    const ramp = world.stairHeightAt(this.position.x, this.position.z, this.position.y);
    if (ramp === null) return null;
    if (ramp > this.position.y + PLAYER.height - 0.15) return null;
    return ramp;
  }

  update(dt: number, input: MoveInput, basis: MoveBasis, world: CollisionWorld): void {
    const frameDt = Math.min(Math.max(dt, 0), 0.05);
    this.attackTime = Math.max(0, this.attackTime - frameDt);
    this.aimLock = Math.max(0, this.aimLock - frameDt);
    const speed = (input.run ? PLAYER.run : PLAYER.walk) * (input.speedScale ?? 1);
    const dir = new THREE.Vector3()
      .addScaledVector(basis.forward, input.z)
      .addScaledVector(basis.right, input.x);
    if (dir.lengthSq() > 1) dir.normalize();
    const targetX = dir.x * speed;
    const targetZ = dir.z * speed;
    const changeX = targetX - this.velocity.x;
    const changeZ = targetZ - this.velocity.y;
    const changeLength = Math.hypot(changeX, changeZ);
    const maxChange = PLAYER.accel * frameDt;
    const scale = changeLength > maxChange && changeLength > 0 ? maxChange / changeLength : 1;
    this.velocity.x += changeX * scale;
    this.velocity.y += changeZ * scale;
    if (dir.lengthSq() === 0 && this.velocity.length() < 0.025) this.velocity.set(0, 0);
    const velocitySq = this.velocity.lengthSq();
    const moving = velocitySq > 0.01;

    if (moving) {
      const px = this.position.x;
      const pz = this.position.z;
      const nx = px + this.velocity.x * frameDt;
      const nz = pz + this.velocity.y * frameDt;
      if (!world.collide(nx, pz, PLAYER.radius, this.floor)) this.position.x = nx;
      else this.velocity.x = 0;
      if (!world.collide(this.position.x, nz, PLAYER.radius, this.floor)) this.position.z = nz;
      else this.velocity.y = 0;

      // La escalera es una rampa: si el escalón que pisarías está demasiado
      // alto (o el hueco cae demasiado bajo), el movimiento se cancela.
      // Así el hueco del forjado no se cruza andando, solo por la rampa.
      const stepRamp = this.rampAt(world);
      if (stepRamp !== null && Math.abs(stepRamp - this.position.y) > 0.4) {
        this.position.x = px;
        this.position.z = pz;
        this.velocity.set(0, 0);
      }

      // En planta baja tampoco se suben ni se bajan cortes del terreno.
      if (
        this.floor === 0 && stepRamp === null &&
        Math.abs(world.groundAt(this.position.x, this.position.z) - world.groundAt(px, pz)) > MAX_STEP
      ) {
        this.position.x = px;
        this.position.z = pz;
        this.velocity.set(0, 0);
      }

      // Un paso (media fase) avanza lo mismo que abren las piernas: así no patinan.
      const pace = this.velocity.length();
      // Marcha atrás: al apuntar hacia el lado contrario al que se camina.
      const back = -this.velocity.x * Math.sin(this.yaw) - this.velocity.y * Math.cos(this.yaw) < -0.25 * pace;
      this.phase += ((back ? -1 : 1) * frameDt * pace * Math.PI) / gaitStep(pace, this.runBlend);
    }
    this.time += frameDt;

    // Orientación: al apuntar o atacar manda el cursor; si no, la velocidad.
    const facingAim = this.aiming || this.attackTime > 0 || this.aimLock > 0;
    const targetYaw = facingAim
      ? Math.atan2(-this.aimDirX, -this.aimDirZ)
      : moving
        ? Math.atan2(-this.velocity.x, -this.velocity.y)
        : null;
    if (targetYaw !== null) {
      let delta = targetYaw - this.yaw;
      while (delta > Math.PI) delta -= Math.PI * 2;
      while (delta < -Math.PI) delta += Math.PI * 2;
      this.yaw += delta * Math.min(1, dt * (facingAim ? 22 : 14));
      this.root.rotation.y = this.yaw;
    }

    // Altura: rampa de escalera, forjado de la planta o terreno.
    const ramp = this.rampAt(world);
    const inside = world.contains(this.position.x, this.position.z);
    const ground = world.groundAt(this.position.x, this.position.z);
    const floorY = ground + this.floor * FLOOR_M + (this.floor > 0 ? 0.04 : 0);
    const target = ramp !== null ? ramp : inside ? floorY : ground;
    this.position.y += (target - this.position.y) * (1 - Math.exp(-20 * dt));
    if (Math.abs(target - this.position.y) < 0.002) this.position.y = target;
    // La planta sale de la altura de los pies sobre la solería del edificio.
    this.floor = inside ? Math.max(0, Math.floor((this.position.y - ground + 0.35) / FLOOR_M)) : 0;

    // Salto a pie: arco vertical solo visual; la colisión sigue siendo 2D.
    if (this.jumpV !== 0 || this.jumpHeight > 0) {
      this.jumpHeight += this.jumpV * frameDt;
      this.jumpV -= 13.5 * frameDt;
      if (this.jumpHeight <= 0) {
        this.jumpHeight = 0;
        this.jumpV = 0;
      }
    }

    this.root.position.copy(this.position);
    this.root.position.y += this.jumpHeight;
    this.root.rotation.set(0, this.yaw, 0);

    const speedNow = this.velocity.length();
    const running = THREE.MathUtils.smoothstep(speedNow, PLAYER.walk * 1.15, PLAYER.run * 0.9);
    this.runBlend = approach(this.runBlend, running, 6, frameDt);
    this.moveBlend = approach(this.moveBlend, moving ? 1 : 0, 12, frameDt);
    const run = this.runBlend;
    const move = this.moveBlend;
    const swing = 0.5 * move;
    this.legL.rotation.x = Math.sin(this.phase) * swing;
    this.legR.rotation.x = -Math.sin(this.phase) * swing;
    this.armL.rotation.x = -Math.sin(this.phase) * swing * 0.8;
    this.armR.rotation.x = Math.sin(this.phase) * swing * 0.8;
    if (this.attackTime > 0) {
      const progress = 1 - this.attackTime / 0.28;
      this.armR.rotation.x -= Math.sin(progress * Math.PI) * 1.25;
      this.armR.rotation.z = -Math.sin(progress * Math.PI) * 0.32;
    } else {
      this.armR.rotation.z = 0;
    }
    this.torso.position.y = 0.74 + Math.abs(Math.sin(this.phase)) * (moving ? 0.018 : 0.004);
    this.torso.rotation.x = moving ? -0.06 : 0;
    this.head.position.y = this.torso.position.y + 0.58;
    this.poseBody(speedNow, run, move, facingAim && moving, frameDt);

    // Pose del arma equipada: apuntar, listo, disparo o golpe cuerpo a cuerpo.
    if (this.hasWeapon) {
      if (this.attackTime > 0) {
        const progress = 1 - this.attackTime / 0.28;
        const arc = Math.sin(progress * Math.PI);
        if (this.aiming) {
          // Disparo: retroceso corto del brazo hacia arriba.
          this.poseRig('ArmRight', 1.32 + arc * 0.22, 0, 0.26);
          this.poseRig('ElbowRight', 0.2 + arc * 0.2, 0, 0);
          this.poseRig('ArmLeft', 1.25, 0, -0.42);
          this.poseRig('ElbowLeft', 0.3, 0, 0);
        } else {
          // Golpe cuerpo a cuerpo: barrido amplio de arriba abajo.
          this.poseRig('ArmRight', 0.25 + arc * 1.45, 0, -0.15 + arc * 0.35);
          this.poseRig('ElbowRight', 0.45 + (1 - arc) * 0.55, 0, 0);
        }
      } else if (this.aiming) {
        this.poseRig('ArmRight', 1.32, 0, 0.26);
        this.poseRig('ElbowRight', 0.2, 0, 0);
        this.poseRig('ArmLeft', 1.25, 0, -0.42);
        this.poseRig('ElbowLeft', 0.3, 0, 0);
      } else {
        // Postura de listo: arma adelantada y algo baja.
        this.poseRig('ArmRight', 0.26 + Math.sin(this.phase) * swing * 0.3, 0, -0.08);
        this.poseRig('ElbowRight', 0.55, 0, 0);
      }
      // Avatar procedural (sin GLB): el brazo se levanta hacia delante.
      if (!this.rig.ElbowRight) {
        this.armR.rotation.x = this.attackTime > 0
          ? 0.35 + Math.sin((1 - this.attackTime / 0.28) * Math.PI) * 1.25
          : this.aiming ? 1.3 : 0.5;
      }
    }
    this.syncWeaponHolder();
  }
}
