import * as THREE from 'three';
import { FLOOR_M, PLAYER } from '../config';
import type { Materials } from '../render/materials';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

export interface MoveInput {
  x: number;
  z: number;
  run: boolean;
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
}

/**
 * Superviviente low-poly original, con volúmenes orgánicos y silueta articulada.
 */
export class Player {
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
  private yaw = 0;
  private readonly velocity = new THREE.Vector2();
  private attackTime = 0;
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

  reset(x: number, z: number): void {
    this.position.set(x, 0, z);
    this.floor = 0;
    this.phase = 0;
    this.velocity.set(0, 0);
    this.attackTime = 0;
    this.root.position.copy(this.position);
  }

  setSilhouette(visible: boolean): void {
    this.silhouette.visible = visible;
    if (this.importedSilhouette) this.importedSilhouette.visible = visible;
  }

  attachModel(model: THREE.Group, mats: Materials): void {
    for (const child of this.root.children) child.visible = false;
    model.name = 'blender-survivor';
    model.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        node.castShadow = true;
        node.receiveShadow = true;
        const materials = Array.isArray(node.material) ? node.material : [node.material];
        for (const material of materials) {
          const texturedMaterial = material as THREE.Material & { map?: THREE.Texture | null };
          const texture = texturedMaterial.map;
          if (!texture) continue;
          texture.magFilter = THREE.NearestFilter;
          texture.minFilter = THREE.NearestFilter;
          texture.generateMipmaps = false;
          texture.anisotropy = 1;
          texture.needsUpdate = true;
        }
      }
      if ([
        'TorsoPivot', 'HeadPivot', 'ArmLeft', 'ArmRight', 'LegLeft', 'LegRight',
        'ElbowLeft', 'ElbowRight', 'KneeLeft', 'KneeRight', 'FootLeft', 'FootRight', 'Hips',
      ].includes(node.name)) {
        this.rig[node.name as keyof typeof this.rig] = node;
        this.rigRestRotations.set(node.name, node.quaternion.clone());
      }
    });
    this.root.add(model);

    const silhouette = cloneSkinned(model);
    silhouette.name = 'blender-survivor-silhouette';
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
    const speed = input.run ? PLAYER.run : PLAYER.walk;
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

      // El modelo de Blender mira hacia -Z en local.
      const targetYaw = Math.atan2(-this.velocity.x, -this.velocity.y);
      let delta = targetYaw - this.yaw;
      while (delta > Math.PI) delta -= Math.PI * 2;
      while (delta < -Math.PI) delta += Math.PI * 2;
      this.yaw += delta * Math.min(1, dt * 14);
      this.root.rotation.y = this.yaw;
      this.phase += frameDt * this.velocity.length() * 2.6;
    } else {
      this.phase += frameDt * 1.4;
    }

    // Altura: rampa de escalera, forjado de la planta o calle.
    const ramp = this.rampAt(world);
    const floorY = this.floor * FLOOR_M + (this.floor > 0 ? 0.04 : 0);
    const target = ramp !== null ? ramp : world.contains(this.position.x, this.position.z) ? floorY : 0;
    this.position.y += (target - this.position.y) * (1 - Math.exp(-16 * dt));
    if (Math.abs(target - this.position.y) < 0.002) this.position.y = target;
    // La planta sale de la altura de los pies: 0 en la calle, 1 sobre el primer
    // forjado, 2 sobre el segundo. Vale para edificios de cualquier altura.
    this.floor = Math.max(0, Math.floor((this.position.y + 0.35) / FLOOR_M));

    this.root.position.copy(this.position);
    this.root.rotation.y = this.yaw;

    const pace = Math.min(1, this.velocity.length() / PLAYER.run);
    const swing = moving ? 0.16 + pace * 0.42 : 0;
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
    this.torso.rotation.x = moving ? -pace * 0.1 : 0;
    this.head.position.y = this.torso.position.y + 0.58;
    this.poseRig('TorsoPivot', moving ? -pace * 0.08 : 0);
    this.poseRig('HeadPivot',
      moving ? pace * 0.035 - Math.abs(Math.sin(this.phase)) * 0.015 : 0,
      0,
      moving ? Math.sin(this.phase * 0.5) * 0.025 : 0,
    );
    this.poseRig('LegLeft', Math.sin(this.phase) * swing);
    this.poseRig('LegRight', -Math.sin(this.phase) * swing);
    this.poseRig('ArmLeft', -Math.sin(this.phase) * swing * 0.9);
    const attackSwing = this.attackTime > 0 ? Math.sin((1 - this.attackTime / 0.28) * Math.PI) * 1.1 : 0;
    this.poseRig('ArmRight', Math.sin(this.phase) * swing * 0.9 - attackSwing);
    this.poseRig('ElbowLeft', 0.12 + Math.max(0, -Math.sin(this.phase)) * (0.18 + pace * 0.3));
    this.poseRig('ElbowRight', 0.12 + Math.max(0, Math.sin(this.phase)) * (0.18 + pace * 0.3));
    this.poseRig('KneeLeft', Math.max(0, Math.sin(this.phase)) * (0.18 + pace * 0.46));
    this.poseRig('KneeRight', Math.max(0, -Math.sin(this.phase)) * (0.18 + pace * 0.46));
    this.poseRig('FootLeft', -Math.max(0, Math.sin(this.phase)) * 0.12);
    this.poseRig('FootRight', -Math.max(0, -Math.sin(this.phase)) * 0.12);
    this.poseRig('Hips', 0, 0, moving ? Math.sin(this.phase * 0.5) * 0.018 : 0);
  }
}
