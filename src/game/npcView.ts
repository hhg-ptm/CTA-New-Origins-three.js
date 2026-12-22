import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Materials } from '../render/materials';
import { approach, gaitPose, gaitStep } from '../core/gait';
import { dressFigure, type Outfit } from '../render/outfit';
import type { NpcAgent } from './npc';

const JACKET_COLORS = [0x594238, 0x3b4d3e, 0x4b4259, 0x5c5338] as const;
const CLERK_JACKET = 0x6b4a2b;

interface Look extends Outfit {
  longHair?: boolean;
  cap?: number;
  apron?: boolean;
  width: number;
  height: number;
}

/** Aspectos fijos, todos distintos del jugador (castaño, barba, sobrecamisa verde y vaqueros). */
const CIVILIANS: readonly Look[] = [
  { top: 0x9a3a30, shirt: 0xf0e8d8, pants: 0x3a3a40, hair: 0x14100e, skin: 0x8d6a55, width: 1.08, height: 1.02 },
  { top: 0x5b7f62, shirt: 0xd8d2c0, pants: 0xb59a6a, hair: 0xd9b15a, skin: 0xffffff, longHair: true, width: 0.9, height: 0.94 },
  { top: 0xc49b45, shirt: 0x444444, pants: 0x55606e, hair: 0xb9b9b4, skin: 0xf0d8c8, beard: true, width: 1.14, height: 0.96 },
  { top: 0x75567f, shirt: 0xf2f2f2, pants: 0x22242a, hair: 0x8a2f1c, skin: 0xffe8dc, longHair: true, width: 0.88, height: 0.98 },
  { top: 0xe9e6dc, shirt: 0x6aa0c8, pants: 0x6b4a32, hair: 0x2a1c14, skin: 0xc49a7c, width: 0.95, height: 1.06 },
];
const POLICE: Look = { top: 0x34486e, shirt: 0xa9bcd8, pants: 0x2a3350, hair: 0x14100e, skin: 0xe0c0a8, cap: 0x172a63, width: 1.06, height: 1.04 };
const CLERK: Look = { top: 0x8a6a48, shirt: 0xc8b890, pants: 0x34302c, hair: 0x6f6a64, skin: 0xf4dccc, beard: true, apron: true, width: 1.16, height: 0.99 };
const BONES = ['LegLeft', 'LegRight', 'KneeLeft', 'KneeRight', 'FootLeft', 'FootRight', 'ArmLeft', 'ArmRight', 'ElbowLeft', 'ElbowRight', 'TorsoPivot'] as const;

interface NpcVisual {
  root: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  /** Figura de cajas, visible solo mientras no haya modelo. */
  boxes: THREE.Object3D[];
  body?: THREE.Object3D;
  bones: Map<string, { node: THREE.Object3D; rest: THREE.Quaternion }>;
  healthBar: THREE.Group;
  healthFill: THREE.Mesh;
  lastX: number;
  lastZ: number;
  phase: number;
  run: number;
}

/**
 * Representación de los NPCs en escena, sincronizada con `NpcManager`.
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
    const look = agent.role === 'police' ? POLICE : agent.role === 'clerk' ? CLERK : CIVILIANS[agent.id % CIVILIANS.length]!;
    dressFigure(body, look);
    body.traverse((node) => {
      if ((BONES as readonly string[]).includes(node.name)) {
        visual.bones.set(node.name, { node, rest: node.quaternion.clone() });
      }
    });
    // Complementos, colgados del hueso que los mueve.
    body.updateMatrixWorld(true);
    const wear = (bone: string, geometry: THREE.BufferGeometry, color: number, x: number, y: number, z: number, rx = 0): void => {
      const mesh = new THREE.Mesh(geometry, this.mats.solid(color, 0.85));
      mesh.position.set(x, y, z);
      mesh.rotation.x = rx;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      body.add(mesh);
      mesh.updateMatrixWorld(true);
      body.getObjectByName(bone)?.attach(mesh);
    };
    if (look.longHair) {
      // Melena en mechones que rodean la nuca.
      for (let i = 0; i < 7; i += 1) {
        const a = ((i - 3) / 3) * 1.35;
        const lock = new THREE.CapsuleGeometry(0.03, 0.17 + 0.03 * Math.cos(a), 4, 10);
        wear('HeadPivot', lock, look.hair, Math.sin(a) * 0.066, 1.585 - (i % 2) * 0.012, 0.018 + Math.cos(a) * 0.062, 0.06);
      }
    }
    if (look.cap !== undefined) {
      const crown = [[0, 0.1], [0.1, 0.098], [0.142, 0.075], [0.146, 0.062], [0.1, 0.036], [0.098, 0]] as const;
      wear('HeadPivot', new THREE.LatheGeometry(crown.map(([r, h]) => new THREE.Vector2(r, h)).reverse(), 28), look.cap, 0, 1.742, 0.012, -0.08);
      const visor = new THREE.CylinderGeometry(0.098, 0.098, 0.008, 24, 1, false, Math.PI * 0.62, Math.PI * 0.76);
      visor.scale(1, 1, 1.55);
      wear('HeadPivot', visor, 0x101318, 0, 1.748, 0.012, -0.12);
    }
    if (look.apron) {
      wear('TorsoPivot', new RoundedBoxGeometry(0.29, 0.52, 0.02, 3, 0.009), 0x2b3a33, 0, 1.06, -0.142);
      wear('Hips', new RoundedBoxGeometry(0.33, 0.3, 0.02, 3, 0.009), 0x2b3a33, 0, 0.74, -0.15);
    }
    // El modelo mira hacia -Z; el grupo del NPC avanza hacia +Z.
    body.rotation.y = Math.PI;
    body.scale.set(look.width * 0.98, look.height, look.width * 0.98);
    visual.body = body;
    visual.root.add(body);
  }

  private pose(visual: NpcVisual, swing: number): void {
    // Parado: piernas rectas.
    const amp = swing === 0 ? 0 : 0.45;
    const run = visual.run;
    const move = amp === 0 ? 0 : 1;
    const left = gaitPose(visual.phase, 0.45, run, move);
    const right = gaitPose(visual.phase + Math.PI, 0.45, run, move);
    const set = (name: string, x: number): void => {
      const bone = visual.bones.get(name);
      if (bone) bone.node.quaternion.copy(bone.rest).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), x));
    };
    set('LegLeft', left.hip);
    set('LegRight', right.hip);
    set('KneeLeft', left.knee);
    set('KneeRight', right.knee);
    set('FootLeft', left.foot);
    set('FootRight', right.foot);
    const body = visual.body;
    if (body) body.position.y = -left.drop * body.scale.y;
    set('ArmLeft', -swing * (0.8 + run * 1.3));
    set('ArmRight', swing * (0.8 + run * 1.3));
    set('ElbowLeft', 0.2 + 1.3 * run * move);
    set('ElbowRight', 0.2 + 1.3 * run * move);
    set('TorsoPivot', -0.24 * run * move);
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

      visual.root.position.set(agent.x, agent.y, agent.z);
      if (!agent.alive) {
        visual.root.rotation.x = Math.PI / 2;
        visual.root.position.y = agent.y + 0.1;
        continue;
      }
      if (dist > 1e-4) {
        visual.root.rotation.y = Math.atan2(dx, dz);
        // Fase según la distancia recorrida (paso de ~0,65 m) para que no patinen.
        visual.run = approach(visual.run, agent.behavior === 'flee' ? 1 : 0, 6, dt);
        visual.phase += (dist * Math.PI) / gaitStep(0.45, visual.run);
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

    group.position.set(agent.x, agent.y, agent.z);
    const boxes = group.children.filter((child) => child !== healthBar);
    return { root: group, boxes, bones: new Map(), legL, legR, healthBar, healthFill, lastX: agent.x, lastZ: agent.z, phase: 0, run: 0 };
  }
}
