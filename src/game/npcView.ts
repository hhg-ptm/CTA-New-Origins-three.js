import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import type { World } from '../world/world';
import type { Materials } from '../render/materials';
import { Footing } from '../core/footing';
import { fallPose } from '../core/fall';
import { approach, bodyPose, footfalls, gaitStep, type BoneName } from '../core/gait';
import { attachArms, curlHands, Hold } from './hold';
import { createWeaponModel, weaponHold } from './weaponView';
import { dressFigure, type Outfit } from '../render/outfit';
import type { NpcAgent } from './npc';

const JACKET_COLORS = [0x594238, 0x3b4d3e, 0x4b4259, 0x5c5338] as const;
const CLERK_JACKET = 0x6b4a2b;

interface Look extends Outfit {
  width: number;
  height: number;
}

/** Vestuarios fijos, todos distintos del jugador. */
const CIVILIANS: readonly Look[] = [
  { jacket: 0x7a4632, pants: 0x4a5a72, hair: 0x1d1713, skin: 0x9a7660, width: 1.02, height: 1.01 },
  {
    female: true, shirt: 0x9a4a3c, pattern: { kind: 'plaid', b: 0x2f2b30, c: 0xd8c7a0 }, pants: 0x55606e, hair: 0xb98a48, skin: 0xffffff,
    longHair: true, boots: 0xc8a890, width: 0.97, height: 0.95,
  },
  { vest: 0x8d8256, shirt: 0xcfd3cf, pants: 0x575048, hair: 0xb9b5ac, skin: 0xf4ddcc, beard: true, hat: 0xa58a62, width: 1.08, height: 0.96 },
  { female: true, jacket: 0x5d5474, pants: 0x2f3138, hair: 0x7a3320, skin: 0xffeadd, longHair: true, width: 0.96, height: 0.97 },
  { shirt: 0x6f8a8c, pants: 0x5a4632, hair: 0x35241a, skin: 0xd2a98c, beanie: 0x8a5a34, width: 0.97, height: 1.03 },
];
const POLICE: Look = {
  vest: 0x343c52, reflective: true, shirt: 0x4a5f86, pants: 0x2e374e, hair: 0x1d1713, skin: 0xe6c8b2, cap: 0x3a4666,
  gloves: true, width: 1.03, height: 1.02,
};
const CLERK: Look = {
  shirt: 0xb8a27a, pattern: { kind: 'plaid', b: 0x5c3a2a, c: 0xe4d8ba }, pants: 0x3c3733, hair: 0x837b72, skin: 0xf4dccc, beard: true,
  apron: 0x46574a, width: 1.08, height: 0.98,
};
const BONES = ['LegLeft', 'LegRight', 'KneeLeft', 'KneeRight', 'FootLeft', 'FootRight', 'ArmLeft', 'ArmRight', 'ElbowLeft', 'ElbowRight', 'TorsoPivot', 'HeadPivot', 'Hips'] as const;
const EULER = new THREE.Euler();
const TURN = new THREE.Quaternion();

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
  /** 0 quieto, 1 en marcha; `speed` va suavizada. */
  move: number;
  speed: number;
  time: number;
  /** Impactos ya vistos, sacudida actual y tiempo desde la caída. */
  hits: number;
  flinch: number;
  pushX: number;
  pushZ: number;
  fall: number;
  footing?: Footing;
  /** Brazos y pistola de los agentes. */
  armed?: { hold: Hold; holder: THREE.Group; shots: number; reloads: number; hand: THREE.SkinnedMesh | null; open: THREE.BufferGeometry | null };
}

/** Lo que tarda en caer al suelo y en levantarse. */
const FALL_S = 0.62;
const RISE_S = 1.1;

/**
 * Representación de los NPCs en escena, sincronizada con `NpcManager`.
 */
export class NpcView {
  readonly root = new THREE.Group();
  private readonly visuals = new Map<number, NpcVisual>();
  private readonly mats: Materials;

  /** Aviso de cada pisada. */
  onStep: ((agent: NpcAgent, force: number) => void) | null = null;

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
    // El modelo mira hacia -Z; el grupo del NPC avanza hacia +Z.
    body.rotation.y = Math.PI;
    body.scale.set(look.width * 0.98, look.height, look.width * 0.98);
    visual.body = body;
    visual.root.add(body);
    if (agent.role === 'police') this.arm(visual, body);
  }

  private bone(visual: NpcVisual, name: string, x: number, y = 0, z = 0): void {
    const bone = visual.bones.get(name);
    if (bone) bone.node.quaternion.copy(bone.rest).multiply(TURN.setFromEuler(EULER.set(x, y, z)));
  }

  private fists: THREE.BufferGeometry | null = null;

  /** Pistola de servicio y brazos que la llevan. */
  private arm(visual: NpcVisual, body: THREE.Object3D): void {
    const hold = new Hold();
    attachArms(hold, body);
    const holder = new THREE.Group();
    const model = createWeaponModel('pistol');
    holder.add(model);
    holder.visible = false;
    body.add(holder);
    hold.equip(weaponHold('pistol'), model);
    const found = body.getObjectByName('Hand');
    const hand = found instanceof THREE.SkinnedMesh ? found : null;
    if (hand && !this.fists) this.fists = curlHands(hand.geometry, hand.skeleton.bones.map((bone) => bone.name), ['Left', 'Right']);
    visual.armed = { hold, holder, shots: 0, reloads: 0, hand, open: hand?.geometry ?? null };
  }

  /** Boca (o ventana de expulsión) de la pistola de un agente, en el mundo. */
  gunPoint(id: number, part: 'muzzle' | 'eject', out: THREE.Vector3): boolean {
    const armed = this.visuals.get(id)?.armed;
    if (!armed) return false;
    const [y, z] = weaponHold('pistol')[part];
    armed.holder.updateWorldMatrix(true, false);
    armed.holder.localToWorld(out.set(0, y, z));
    return true;
  }

  private holdGun(visual: NpcVisual, agent: NpcAgent, dt: number): void {
    const armed = visual.armed;
    const chest = visual.bones.get('TorsoPivot')?.node;
    const body = visual.body;
    if (!armed || !chest || !body) return;
    const { gun } = agent;
    armed.holder.visible = gun !== undefined;
    if (armed.hand && armed.open) armed.hand.geometry = gun && this.fists ? this.fists : armed.open;
    if (!gun) return;
    if (gun.shots > armed.shots) armed.hold.fire();
    if (gun.reloads > armed.reloads) armed.hold.reload(1.8);
    armed.shots = gun.shots;
    armed.reloads = gun.reloads;
    const frame = { dt, aiming: gun.aiming, swing: Math.sin(visual.phase), move: visual.move };
    armed.hold.advance(frame);
    armed.hold.apply(body, chest, armed.holder, frame);
  }

  /** Cae en la dirección del golpe; `fall` baja de 1 a 0 al levantarse. */
  private fall(visual: NpcVisual, dt: number, hit: NpcAgent['hit'], rising: boolean): void {
    visual.fall = THREE.MathUtils.clamp(visual.fall + (rising ? -dt / RISE_S : dt / FALL_S), 0, 1);
    const back = visual.pushZ < 0 ? -1 : 1;
    // Gira lo justo para caer en la dirección del golpe.
    if (!rising && hit && Math.hypot(hit.dx, hit.dz) > 0.1) {
      const turn = Math.atan2(hit.dx * back, hit.dz * back) - visual.root.rotation.y;
      visual.root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-9 * dt));
    }
    const pose = fallPose(visual.fall, back, visual.pushX > 0 ? 1 : -1);
    const body = visual.body;
    if (!body) {
      visual.root.rotation.x = pose.lean;
      return;
    }
    // El cuerpo va girado media vuelta dentro del grupo.
    body.rotation.set(-pose.lean, Math.PI, 0, 'YXZ');
    body.position.set(0, pose.y, 0);
    for (const name of Object.keys(pose.bones) as BoneName[]) this.bone(visual, name, ...pose.bones[name]!);
    if (visual.armed) visual.armed.holder.visible = false;
    visual.move = 0;
  }

  private stairFooting(visual: NpcVisual, dt: number): Footing | null {
    const { x, y, z } = visual.root.position;
    if (!visual.body || !this.ground?.nearStairs(x, z)) {
      visual.footing?.reset();
      return null;
    }
    const { ground } = this;
    visual.footing ??= new Footing((px, pz, py) => ground.treadAt(px, pz, py));
    const yaw = visual.root.rotation.y;
    return visual.footing.place(x, y, z, Math.sin(yaw), Math.cos(yaw), dt, ground.stepsAt(x, z), visual.body.scale.y);
  }

  private pose(visual: NpcVisual, speed: number, dt: number): void {
    const pose = bodyPose(visual.phase, speed, visual.run, visual.move, visual.time, this.stairFooting(visual, dt));
    for (const name of BONES) {
      const bone = visual.bones.get(name);
      if (bone) bone.node.quaternion.copy(bone.rest).multiply(TURN.setFromEuler(EULER.set(...pose.bones[name])));
    }
    // Sacudida al recibir un impacto.
    const f = visual.flinch;
    if (f > 0.02) {
      const [x, y, z] = pose.bones.TorsoPivot;
      this.bone(visual, 'TorsoPivot', x + f * 0.55 * visual.pushZ, y + f * 0.5 * visual.pushX, z - f * 0.3 * visual.pushX);
      const [hx, hy, hz] = pose.bones.HeadPivot;
      this.bone(visual, 'HeadPivot', hx - f * 0.4, hy, hz);
      this.bone(visual, 'ArmLeft', f * 0.5, 0, -f * 0.5);
      this.bone(visual, 'ArmRight', f * 0.6, 0, f * 0.4);
      this.bone(visual, 'ElbowLeft', f * 1.2);
      this.bone(visual, 'ElbowRight', f * 1.3);
    }
    const body = visual.body;
    // El modelo va girado media vuelta dentro del grupo.
    if (body) body.rotation.set(0, Math.PI, 0);
    if (body) body.position.set(-pose.sway * body.scale.x, -pose.drop * body.scale.y, 0);
  }

  constructor(mats: Materials, private readonly ground?: Pick<World, 'nearStairs' | 'treadAt' | 'stepsAt'>) {
    this.mats = mats;
    this.root.name = 'npcs';
  }

  sync(agents: readonly NpcAgent[], dt: number, view?: THREE.Quaternion): void {
    // Los refuerzos que se retiran dejan de existir.
    for (const [id, visual] of this.visuals) {
      if (agents.some((agent) => agent.id === id)) continue;
      this.root.remove(visual.root);
      this.visuals.delete(id);
    }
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
      visual.healthBar.visible = agent.alive && agent.health < 100 && agent.down <= 0 && !agent.fling;
      // Siempre de cara a la cámara.
      if (view) visual.healthBar.quaternion.copy(visual.root.quaternion).invert().multiply(view);
      const healthRatio = agent.health / 100;
      visual.healthFill.scale.x = healthRatio;
      visual.healthFill.position.x = -(1 - healthRatio) * 0.22;

      const dx = agent.x - visual.lastX;
      const dz = agent.z - visual.lastZ;
      const dist = Math.hypot(dx, dz);
      visual.lastX = agent.x;
      visual.lastZ = agent.z;

      visual.root.position.set(agent.x, agent.y, agent.z);
      if (agent.hit && agent.hit.count !== visual.hits) {
        visual.hits = agent.hit.count;
        visual.flinch = 0.6 + agent.hit.force * 0.6;
        // Dirección del golpe en ejes del cuerpo.
        const yaw = visual.root.rotation.y;
        visual.pushX = agent.hit.dx * Math.cos(yaw) - agent.hit.dz * Math.sin(yaw);
        visual.pushZ = agent.hit.dx * Math.sin(yaw) + agent.hit.dz * Math.cos(yaw);
      }
      visual.flinch *= Math.exp(-6 * dt);
      if (!agent.hit) visual.hits = 0;
      const lying = !agent.alive || agent.down > RISE_S || agent.fling !== undefined;
      if (lying || visual.fall > 0) {
        // Repuesto en su ruta: aparece ya de pie.
        if (!lying && dist > 3) visual.fall = 0;
        else {
          // Despedido por un coche pierde pie al instante.
          this.fall(visual, agent.fling ? dt * 1.9 : dt, agent.hit, !lying);
          continue;
        }
      }
      const going = dist > 1e-4;
      if (going || agent.face !== undefined) {
        const heading = (agent.face ?? Math.atan2(dx, dz)) - visual.root.rotation.y;
        visual.root.rotation.y += Math.atan2(Math.sin(heading), Math.cos(heading)) * (1 - Math.exp(-9 * dt));
      }
      if (going) {
        // Fase según la distancia recorrida, para que no patinen.
        visual.run = approach(visual.run, visual.speed > 2.6 ? 1 : 0, 6, dt);
        const steps = footfalls(visual.phase);
        visual.phase += (dist * Math.PI) / (gaitStep(visual.speed, visual.run) * (visual.footing?.shrink ?? 1));
        if (footfalls(visual.phase) !== steps) this.onStep?.(agent, 0.35 + 0.4 * visual.run);
      }
      if (dt > 0) visual.speed = approach(visual.speed, going ? Math.min(6, dist / dt) : visual.speed, 8, dt);
      visual.move = approach(visual.move, going ? 1 : 0, 9, dt);
      visual.time += dt;
      const swing = Math.sin(visual.phase) * 0.45 * visual.move;
      visual.legL.rotation.x = swing;
      visual.legR.rotation.x = -swing;
      this.pose(visual, visual.speed, dt);
      this.holdGun(visual, agent, dt);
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
    return { root: group, boxes, bones: new Map(), legL, legR, healthBar, healthFill, lastX: agent.x, lastZ: agent.z, phase: agent.id * 1.7, run: 0, move: 0, speed: 1.4, time: agent.id * 3.1, hits: agent.hit?.count ?? 0, flinch: 0, pushX: 0, pushZ: 1, fall: 0 };
  }
}
