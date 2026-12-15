import * as THREE from 'three';
import { FLOOR_M, PLAYER } from '../config';
import type { Materials } from '../render/materials';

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

const OUTFITS = [
  { name: 'Superviviente', jacket: 0x2f4457, pants: 0x2c3138, pack: 0x4b4535 },
  { name: 'Urbano', jacket: 0x6a493c, pants: 0x35312d, pack: 0x514b3d },
  { name: 'Guardia', jacket: 0x465b42, pants: 0x303832, pack: 0x3f4937 },
] as const;

/**
 * Superviviente low-poly original. Todo el arte se construye con cajas y
 * esferas de pocos segmentos: nada de assets de terceros.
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
  private yaw = Math.PI;
  private readonly velocity = new THREE.Vector2();
  private attackTime = 0;
  private outfitIndex = 0;
  private readonly jacketMaterial: THREE.MeshStandardMaterial;
  private readonly pantsMaterial: THREE.MeshStandardMaterial;
  private readonly packMaterial: THREE.MeshStandardMaterial;

  constructor(mats: Materials) {
    this.root.name = 'player';

    this.jacketMaterial = new THREE.MeshStandardMaterial({ color: OUTFITS[0].jacket, roughness: 0.85 });
    const jacketDark = new THREE.MeshStandardMaterial({ color: 0x243544, roughness: 0.9 });
    this.pantsMaterial = new THREE.MeshStandardMaterial({ color: OUTFITS[0].pants, roughness: 0.95 });
    const boots = new THREE.MeshStandardMaterial({ color: 0x191a1c, roughness: 0.7 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xc39a72, roughness: 0.75 });
    const hair = new THREE.MeshStandardMaterial({ color: 0x241c16, roughness: 0.95 });
    this.packMaterial = new THREE.MeshStandardMaterial({ color: OUTFITS[0].pack, roughness: 0.95 });

    const box = (
      parent: THREE.Object3D,
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      material: THREE.Material,
    ): THREE.Mesh => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };

    // Piernas con pivote en la cadera.
    this.legL.position.set(-0.11, 0.74, 0);
    this.legR.position.set(0.11, 0.74, 0);
    for (const leg of [this.legL, this.legR]) {
      box(leg, 0.16, 0.56, 0.18, 0, -0.28, 0, this.pantsMaterial);
      box(leg, 0.17, 0.18, 0.26, 0, -0.64, 0.03, boots);
    }
    this.root.add(this.legL, this.legR);

    // Torso y cadera.
    this.torso.position.set(0, 0.74, 0);
    box(this.torso, 0.44, 0.58, 0.26, 0, 0.29, 0, this.jacketMaterial);
    box(this.torso, 0.46, 0.14, 0.28, 0, 0.02, 0, jacketDark);
    box(this.torso, 0.3, 0.4, 0.16, 0, 0.3, -0.2, this.packMaterial);
    this.root.add(this.torso);

    // Brazos con pivote en el hombro.
    this.armL.position.set(-0.28, 1.24, 0);
    this.armR.position.set(0.28, 1.24, 0);
    for (const arm of [this.armL, this.armR]) {
      box(arm, 0.13, 0.44, 0.16, 0, -0.2, 0, this.jacketMaterial);
      box(arm, 0.12, 0.14, 0.14, 0, -0.47, 0, skin);
    }
    const baton = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.055, 0.62, 6),
      mats.solid(0x604426, 0.88),
    );
    baton.position.set(0, -0.55, 0.06);
    baton.rotation.z = -0.18;
    baton.castShadow = true;
    this.armR.add(baton);
    this.root.add(this.armL, this.armR);

    // Cabeza y pelo.
    this.head.position.set(0, 1.32, 0);
    box(this.head, 0.24, 0.26, 0.24, 0, 0.15, 0, skin);
    box(this.head, 0.26, 0.09, 0.26, 0, 0.3, 0, hair);
    box(this.head, 0.26, 0.12, 0.07, 0, 0.21, -0.1, hair);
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
  }

  attack(): void {
    this.attackTime = 0.28;
  }

  cycleOutfit(): string {
    this.outfitIndex = (this.outfitIndex + 1) % OUTFITS.length;
    const outfit = OUTFITS[this.outfitIndex]!;
    this.jacketMaterial.color.setHex(outfit.jacket);
    this.pantsMaterial.color.setHex(outfit.pants);
    this.packMaterial.color.setHex(outfit.pack);
    return outfit.name;
  }

  get outfitName(): string {
    return OUTFITS[this.outfitIndex]!.name;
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

      const targetYaw = Math.atan2(this.velocity.x, this.velocity.y);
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

    const pace = Math.min(1, this.velocity.length() / PLAYER.run);
    const swing = moving ? 0.12 + pace * 0.5 : 0.06;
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
  }
}
