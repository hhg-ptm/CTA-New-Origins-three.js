import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { FLOOR_M } from '../config';
import type { Materials } from '../render/materials';
import type { NpcAgent } from './npc';

const JACKET_COLORS = [0x594238, 0x3b4d3e, 0x4b4259, 0x5c5338] as const;
const CLERK_JACKET = 0x6b4a2b;

/** Multiplican la textura de la ropa; la piel y el pelo no se tiñen. */
const CIVILIAN_TINTS = [0xffffff, 0xff9a80, 0x9fc0ff, 0xd8ffa8, 0xffe08a] as const;
const POLICE_TINT = 0x5a78d8;
const CLERK_TINT = 0xd8a060;
const BARE = /^(Head|Face|Nose|Ears|Hair|Beard|Mustache|Hand|Neck)/;
const BONES = ['LegLeft', 'LegRight', 'KneeLeft', 'KneeRight', 'ArmLeft', 'ArmRight', 'ElbowLeft', 'ElbowRight'] as const;

interface NpcVisual {
  root: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  /** Figura de cajas, visible solo mientras no haya modelo. */
  boxes: THREE.Object3D[];
  bones: Map<string, { node: THREE.Object3D; rest: THREE.Quaternion }>;
  healthBar: THREE.Group;
  healthFill: THREE.Mesh;
  lastX: number;
  lastZ: number;
  phase: number;
}

/**
 * Representación low-poly de los NPCs en escena, sincronizada con `NpcManager`.
 */
export class NpcView {
  readonly root = new THREE.Group();
  private readonly visuals = new Map<number, NpcVisual>();
  private readonly mats: Materials;

  private model: THREE.Group | null = null;

  /** Usa el mismo modelo que el jugador, con la ropa teñida según el papel. */
  attachModel(model: THREE.Group): void {
    this.model = cloneSkinned(model) as THREE.Group;
    for (const [id, visual] of this.visuals) {
      this.root.remove(visual.root);
      this.visuals.delete(id);
    }
  }

  private dress(visual: NpcVisual, agent: NpcAgent): void {
    if (!this.model) return;
    for (const part of visual.boxes) part.visible = false;
    const body = cloneSkinned(this.model);
    const tint =
      agent.role === 'police' ? POLICE_TINT : agent.role === 'clerk' ? CLERK_TINT : CIVILIAN_TINTS[agent.id % CIVILIAN_TINTS.length]!;
    body.traverse((node) => {
      if ((BONES as readonly string[]).includes(node.name)) {
        visual.bones.set(node.name, { node, rest: node.quaternion.clone() });
      }
      if (/^(Beard|Mustache)/.test(node.name) && agent.id % 2 === 0) node.visible = false;
      if (node instanceof THREE.Mesh) {
        node.castShadow = true;
        node.receiveShadow = true;
        if (!BARE.test(node.name) && !Array.isArray(node.material)) {
          const material = (node.material as THREE.MeshStandardMaterial).clone();
          material.color.multiply(new THREE.Color(tint));
          node.material = material;
        }
      }
    });
    body.scale.setScalar(0.96 + (agent.id % 3) * 0.03);
    visual.root.add(body);
  }

  private pose(visual: NpcVisual, swing: number): void {
    const set = (name: string, x: number): void => {
      const bone = visual.bones.get(name);
      if (bone) bone.node.quaternion.copy(bone.rest).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), x));
    };
    set('LegLeft', swing);
    set('LegRight', -swing);
    set('KneeLeft', Math.max(0, swing) * 0.9);
    set('KneeRight', Math.max(0, -swing) * 0.9);
    set('ArmLeft', -swing * 0.8);
    set('ArmRight', swing * 0.8);
    set('ElbowLeft', 0.2);
    set('ElbowRight', 0.2);
  }

  constructor(mats: Materials) {
    this.mats = mats;
    this.root.name = 'npcs';
  }

  sync(agents: readonly NpcAgent[], dt: number): void {
    for (const agent of agents) {
      let visual = this.visuals.get(agent.id);
      if (!visual) {
        visual = this.createVisual(agent);
        this.dress(visual, agent);
        this.visuals.set(agent.id, visual);
        this.root.add(visual.root);
      }

      visual.root.visible = agent.active;
      if (!agent.active) continue;
      visual.healthBar.visible = agent.alive && agent.health < 100;
      const healthRatio = agent.health / 100;
      visual.healthFill.scale.x = healthRatio;
      visual.healthFill.position.x = -(1 - healthRatio) * 0.22;

      const dx = agent.x - visual.lastX;
      const dz = agent.z - visual.lastZ;
      const dist = Math.hypot(dx, dz);
      visual.lastX = agent.x;
      visual.lastZ = agent.z;

      visual.root.position.set(agent.x, agent.floor * FLOOR_M, agent.z);
      if (!agent.alive) {
        visual.root.rotation.x = Math.PI / 2;
        visual.root.position.y = agent.floor * FLOOR_M + 0.1;
        continue;
      }
      if (dist > 1e-4) {
        visual.root.rotation.y = Math.atan2(dx, dz);
        visual.phase += dt * (agent.behavior === 'flee' ? 14 : 8);
        const swing = Math.sin(visual.phase) * 0.45;
        visual.legL.rotation.x = swing;
        visual.legR.rotation.x = -swing;
        this.pose(visual, swing);
      } else {
        visual.legL.rotation.x = 0;
        visual.legR.rotation.x = 0;
        this.pose(visual, 0);
      }
    }
  }

  private createVisual(agent: NpcAgent): NpcVisual {
    const group = new THREE.Group();
    const jacketColor =
      agent.role === 'police'
        ? 0x1e3554
        : agent.role === 'clerk'
          ? CLERK_JACKET
          : JACKET_COLORS[agent.id % JACKET_COLORS.length]!;
    const jacket = this.mats.solid(jacketColor, 0.85);
    const apron = this.mats.solid(0x23262a, 0.9);
    const pants = this.mats.solid(0x272b30, 0.92);
    const skin = this.mats.solid(0xc9a078, 0.78);
    const hair = this.mats.solid(0x281e18, 0.94);

    const box = (
      parent: THREE.Object3D,
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      mat: THREE.Material,
    ): void => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
    };

    const legL = new THREE.Group();
    const legR = new THREE.Group();
    legL.position.set(-0.1, 0.72, 0);
    legR.position.set(0.1, 0.72, 0);
    box(legL, 0.15, 0.72, 0.17, 0, -0.36, 0, pants);
    box(legR, 0.15, 0.72, 0.17, 0, -0.36, 0, pants);
    group.add(legL, legR);

    const healthBar = new THREE.Group();
    healthBar.position.set(0, 1.82, 0);
    healthBar.visible = false;
    const healthBack = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.07, 0.045),
      this.mats.solid(0x171719, 0.95),
    );
    const healthFill = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.045, 0.05),
      this.mats.solid(0xb94f43, 0.8),
    );
    healthFill.position.z = 0.012;
    healthBar.add(healthBack, healthFill);
    group.add(healthBar);

    box(group, 0.42, 0.58, 0.24, 0, 1.01, 0, jacket);
    if (agent.role === 'clerk') {
      // Delantal del armero para distinguirlo de civiles y policías.
      box(group, 0.36, 0.5, 0.03, 0, 0.95, 0.135, apron);
    }
    box(group, 0.24, 0.25, 0.24, 0, 1.44, 0, skin);
    box(group, 0.26, 0.08, 0.26, 0, 1.59, 0, hair);
    if (agent.role === 'police') {
      // Gorra de plato.
      box(group, 0.3, 0.05, 0.32, 0, 1.62, 0.03, this.mats.solid(0x16243a, 0.8));
      box(group, 0.22, 0.03, 0.1, 0, 1.59, 0.2, this.mats.solid(0x0f1622, 0.7));
    }

    group.position.set(agent.x, agent.floor * FLOOR_M, agent.z);
    const boxes = group.children.filter((child) => child !== healthBar);
    return { root: group, boxes, bones: new Map(), legL, legR, healthBar, healthFill, lastX: agent.x, lastZ: agent.z, phase: 0 };
  }
}
