import * as THREE from 'three';
import { Bike } from './bike';
import type { Vehicle } from './vehicle';
import { BOARD_S, CAP_S, DON_S, helmetWork, HAUL_FROM, HAUL_S, PUSH } from '../core/ride';
import type { Trade } from '../world/zone';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import type { World } from '../world/world';
import type { Materials } from '../render/materials';
import { FLOOR_M } from '../config';
import { Footing } from '../core/footing';
import { from } from '../core/level';
import { Countenance, type Mood } from '../core/expression';
import { gesturePose, STILL_GESTURES, type Gesture } from '../core/gesture';
import { fallPose, sleepPose } from '../core/fall';
import { hopAt } from '../core/leap';
import { clearBody, clearHulk, hipShift, Lying, Ragdoll, type Hulk } from '../core/ragdoll';
import { approach, bodyPose, crouched, footfalls, gaitStep, type BoneName } from '../core/gait';
import { attachArms, curlHands, Hold } from './hold';
import { createWeaponModel, weaponHold } from './weaponView';
import { citizenLook, type Look, type Manner } from '../render/citizens';
import type { Role } from '../empire/staff';
import { crewLook } from '../render/crews';
import { dressForWork } from '../render/staffwear';
import { fuseFigure } from '../render/figure';
import { dressFigure, setExpression } from '../render/outfit';
import { carryHelmet, discard, helmetFor } from '../render/physique';
import { Carried, GESTURE_PROP, GESTURE_PROPS } from './props';
import { moodShown } from './moods';
import { equip, equipMedic, medicLook, officerLook, type OfficerLook } from '../render/officers';
import { crownOf, fitSeat } from './seating';
import { Rucksack } from './rucksack';
import type { NpcAgent } from './npc';
import { traitsOf } from './persona';
import { roleOf } from './roles';

/** Colcha que tapa a quien duerme, de los hombros a los pies, y el embozo de la sábana. */
const QUILT = quiltShape();
const HEM = new THREE.CapsuleGeometry(0.045, 0.95, 3, 8).rotateZ(Math.PI / 2);
const QUILTS = [0x7a3b3b, 0x3f5670, 0x6b7a4a, 0x8a6a3f, 0x5c4a6e, 0x46706c];
function quiltShape(): THREE.BufferGeometry {
  const shape = new THREE.PlaneGeometry(1.24, 1.36, 20, 14).rotateX(-Math.PI / 2);
  const at = shape.getAttribute('position');
  for (let i = 0; i < at.count; i += 1) {
    const [x, z] = [at.getX(i), at.getZ(i)];
    // El bulto del cuerpo, más alto en el pecho y en las puntas de los pies, y los bordes caídos.
    const body = Math.exp(-((x / 0.4) ** 4));
    const tall = 0.2 + 0.06 * Math.exp(-(((z + 0.45) / 0.35) ** 2)) + 0.13 * Math.exp(-(((z - 0.55) / 0.16) ** 2));
    const fold = 0.008 * Math.sin(x * 21 + z * 9) + 0.006 * Math.sin(z * 26 - x * 7);
    const edge = Math.max(0, (Math.abs(x) - 0.55) / 0.07);
    at.setY(i, 0.07 + body * tall + fold - edge * 0.16);
  }
  shape.computeVertexNormals();
  return shape;
}

const BAR_BACK = new THREE.BoxGeometry(0.48, 0.07, 0.045);
const BAR_FILL = new THREE.BoxGeometry(0.44, 0.045, 0.05);

const JACKET_COLORS = [0x594238, 0x3b4d3e, 0x4b4259, 0x5c5338] as const;
const CLERK_JACKET = 0x6b4a2b;

const CLERK: Look = {
  shirt: 0xb8a27a, pattern: { kind: 'plaid', b: 0x5c3a2a, c: 0xe4d8ba }, pants: 0x3c3733, hair: 0x837b72, skin: 0xf4dccc, beard: true,
  apron: 0x46574a, width: 1.08, height: 0.98,
};
/** Ropa de trabajo de cada oficio. */
const TRADES: Record<Trade, Look> = {
  tailor: { ...citizenLook(412), female: true, shirt: 0xe6dfd0, jacket: 0x5a3f6b, pants: 0x2f3138, hairStyle: 'bun', scarf: 0xc9a13f, glasses: 'clear' },
  barber: { ...citizenLook(77), female: false, shirt: 0xeef0ee, apron: 0x2f5a7a, pants: 0x2a2c30, hairStyle: 'short', beardStyle: 'moustache', shortSleeves: true },
  mechanic: { ...citizenLook(233), female: false, shirt: 0x33506e, pants: 0x33506e, vest: 0x2a4058, cap: 0xc4521f, gloves: true, boots: 0x6a5a50 },
  sales: { ...citizenLook(158), female: false, shirt: 0xe4e2da, jacket: 0x2b3f66, pants: 0x2b3448, hairStyle: 'cropped' },
};
for (const look of Object.values(TRADES)) for (const key of ['pattern', 'skirt', 'backpack', 'camera', 'satchel', 'hat', 'beanie', 'headphones', 'shorts'] as const) delete look[key];
/** Quien atiende una tienda con estilo propio: una persona cualquiera con la ropa de la casa. */
function attendant(id: number, tone: number, trade?: Trade): Look {
  const look: Look = { ...citizenLook(id * 97 + 13) };
  for (const key of ['pattern', 'skirt', 'backpack', 'camera', 'satchel', 'hat', 'beanie', 'headphones', 'shorts', 'jacket', 'scarf', 'vest', 'cap'] as const) delete look[key];
  look.pants = [0x2a2c30, 0x3c3733, 0x2b3448][id % 3]!;
  look.shirt = [0xf0ede4, 0xd8d2c2, 0x2f3136, 0xc9d2d6][id % 4]!;
  if (trade === 'tailor' || trade === 'sales') look.jacket = tone;
  else look.apron = tone;
  return look;
}
const BONES = ['LegLeft', 'LegRight', 'KneeLeft', 'KneeRight', 'FootLeft', 'FootRight', 'ArmLeft', 'ArmRight', 'ElbowLeft', 'ElbowRight', 'TorsoPivot', 'HeadPivot', 'Hips'] as const;
const EULER = new THREE.Euler();
const TURN = new THREE.Quaternion();
const HOPPED = new THREE.Quaternion();
const GOAL = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const PALMS = { Left: new THREE.Vector3(), Right: new THREE.Vector3() };
const FRONT = new THREE.Vector3();
const [LEFT, RIGHT] = [new THREE.Vector3(), new THREE.Vector3()];


/** Gestos en los que la mano de la bolsa está ocupada. */
/** Del centro de la camilla a los pies. */
const FEET_M = 0.86;
const BOTH_HANDS: ReadonlySet<Gesture> = new Set(['hug', 'read', 'sweep', 'film', 'listen', 'hips', 'handsup', 'cower', 'guard', 'stretch', 'kneel', 'pump', 'clap', 'guitar', 'throw', 'reach', 'twist', 'squat', 'till', 'mourn', 'huddle', 'sign', 'banner', 'megaphone', 'camera', 'haul', 'dance', 'groove', 'jump', 'flourish', 'drum', 'statue', 'stall', 'chin', 'cuff', 'tug', 'push']);

/** Gestos con la vista en las manos. */
const LOOKS_DOWN: ReadonlySet<Gesture> = new Set(['phone', 'read', 'watch', 'sweep', 'tile', 'pry', 'kneel', 'pump', 'till', 'wipe', 'cuff', 'tug']);

/** Gesto en curso y cuánto pesa, de 0 a 1. */
interface Layer {
  name?: Gesture | undefined;
  weight: number;
}

const eased = (w: number): number => w * w * (3 - 2 * w);

interface NpcVisual {
  /** Puesto de trabajo con cuya ropa va. Se cambia cuando no se le ve. */
  work?: Role | undefined;
  root: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  /** Figura de cajas, visible solo mientras no haya modelo. */
  boxes: THREE.Object3D[];
  body?: THREE.Object3D;
  /** Escala de pie y altura con pelo y gorra: dicen cuánto se encoge en un coche bajo. */
  size?: THREE.Vector3;
  crown?: number;
  manner?: Manner | undefined;
  /** Calvo o con gorro: no tiene qué peinarse. */
  capped?: boolean;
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
  /** Cuánto llevan las piernas los gestos, de 0 a 1. */
  legwork: number;
  /** Impactos ya vistos, sacudida actual y tiempo desde la caída. */
  hits: number;
  flinch: number;
  pushX: number;
  pushZ: number;
  fall: number;
  /** Cuerpo suelto mientras cae y, al levantarse, la postura de la que parte. */
  rag?: Ragdoll | undefined;
  /** Dónde estaban los coches y cuerpos en los que se apoya. */
  props?: number;
  /** Golpe por el que ya se ha buscado sitio en el suelo. */
  settled?: number | undefined;
  lying?: Lying | undefined;
  /** Va en una camilla. */
  strapped?: boolean;
  /** Lo que hay que girarlo sobre sí mismo para ponerlo boca arriba. */
  roll?: number;
  /** Postura de fondo y gesto encima, cada uno con su peso. */
  base: Layer;
  gesture: Layer;
  who: number;
  headTurn: number;
  face: Countenance;
  strikes: number;
  strikeAge: number;
  /** Palmas, en ejes de cada antebrazo. */
  palms?: { bone: THREE.Object3D; at: THREE.Vector3 }[];
  carried?: Carried;
  quilt?: THREE.Group;
  /** Cuerpo fundido, con la mano abierta y, la primera vez que coge algo, cerrada. */
  figure?: THREE.SkinnedMesh;
  open?: THREE.BufferGeometry;
  closed?: THREE.BufferGeometry;
  pack?: Rucksack | undefined;
  footing?: Footing;
  seated?: boolean;
  /** Muerto en el asiento: cuánto se ha vencido ya, de 0 a 1. */
  sunk?: number;
  /** Casco, que se crea la primera vez que coge una moto, y si lleva algo en la cabeza que asomaría por él. */
  helmet?: THREE.Object3D | undefined;
  /** Vestido para llevar casco. */
  rider?: boolean;
  rideYaw?: number;
  /** Subiendo (`way` 1) o bajando (−1) de un coche: desde o hacia un punto de la calle. */
  ride?: { way: 1 | -1; p: number; car: Vehicle; mate: boolean; x: number; y: number; z: number; yaw: number; don?: number } | undefined;
  /** Casco que lleva entre las manos, y los brazos que lo llevan. */
  loose?: { mesh: THREE.Object3D; tone: number };
  grasp?: Hold;
  /** Brazos y pistola de los agentes. */
  /** Luz propia de la figura. */
  lit?: { value: number } | undefined;
  armed?: { hold: Hold; holder: THREE.Group; shots: number; reloads: number; hand: THREE.SkinnedMesh | null; open: THREE.BufferGeometry | null };
}

/** Lo que tarda en caer al suelo y en levantarse. */
const FALL_S = 0.62;
const RISE_S = 1.1;
const HEAD_AT = new THREE.Vector3();
/** Cuerpos cayendo a la vez que se calculan sueltos; los demás se desploman sin más. */
const MAX_LOOSE = 12;
/** Metros por segundo que da un disparo según dónde acierta. */
const PUNCH = { head: 3.6, torso: 2.2, legs: 2.4 } as const;

/**
 * Representación de los NPCs en escena, sincronizada con `NpcManager`.
 */
export class NpcView {
  readonly root = new THREE.Group();
  private readonly visuals = new Map<number, NpcVisual>();
  private readonly mats: Materials;

  /** Aviso de cada pisada. */
  onStep: ((agent: NpcAgent, force: number) => void) | null = null;

  /** Cara impuesta a todos, para revisarlas. */
  posed: Mood | undefined;

  private model: THREE.Group | null = null;

  /** Usa el mismo modelo que el jugador, con la ropa teñida según el papel. */
  attachModel(model: THREE.Group): void {
    this.model = cloneSkinned(model) as THREE.Group;
    for (const [id, visual] of this.visuals) {
      this.root.remove(visual.root);
      this.visuals.delete(id);
    }
  }

  /** Alguien armado, para compilarlo antes de que salga el primero: lleva las manos aparte. */
  armedSample(): THREE.Object3D | null {
    if (!this.model) return null;
    const body = cloneSkinned(this.model);
    const look = { ...citizenLook(1), ...crewLook(0x808080, 1) };
    dressFigure(body, look);
    fuseFigure(body, look, new Set(['Hand']));
    return body;
  }

  /** Puesto en el que trabaja, si trabaja para el jugador. */
  private workOf({ job, who }: NpcAgent): Role | undefined {
    return job && job.who === who ? job.role : undefined;
  }

  private dress(visual: NpcVisual, agent: NpcAgent): void {
    if (!this.model) return;
    for (const part of visual.boxes) part.visible = false;
    const body = cloneSkinned(this.model);
    const look = agent.role === 'police' ? officerLook(agent.id, agent.national === true) : agent.role === 'medic' ? medicLook(agent.id) : agent.role === 'clerk' ? (agent.uniform !== undefined ? attendant(agent.id, agent.uniform, agent.trade) : agent.trade ? TRADES[agent.trade] : CLERK) : { ...citizenLook(agent.who ?? agent.id) };
    // Los de una banda se conocen por el color: la chaqueta abierta y el pañuelo.
    if (agent.crew !== undefined) Object.assign(look, crewLook(agent.crew, agent.id));
    const work = this.workOf(agent);
    if (work) dressForWork(look, work);
    visual.work = work;
    // Quien va en moto no lleva sombrero: no cabe bajo el casco.
    visual.rider = (agent.seat ?? agent.car)?.model.bike !== undefined;
    if (visual.rider) Object.assign(look, { hat: undefined, cap: undefined, beanie: undefined, helmeted: true });
    visual.manner = look.manner;
    visual.capped = look.hairStyle === 'bald' || [look.hat, look.cap, look.beanie].some((c) => c !== undefined) || look.helmeted === true || agent.role === 'police';
    dressFigure(body, look);
    if ('thigh' in look) equip(body, look as OfficerLook);
    else if (agent.role === 'medic') equipMedic(body);
    // Los agentes cierran las manos sobre la pistola: van aparte.
    // La mochila también: se la quitan para sentarse.
    const figure = fuseFigure(body, look, new Set(agent.role === 'police' || agent.crew !== undefined ? ['Hand'] : ['piece-backpack']));
    visual.lit = (figure?.material as THREE.Material | undefined)?.userData.lit as { value: number } | undefined;
    if (figure instanceof THREE.SkinnedMesh) Object.assign(visual, { figure, open: figure.geometry });
    visual.pack = Rucksack.of(body, this.root);
    if (agent.unload || agent.aboard?.sit) visual.pack?.settle(agent.aboard ? 'lap' : 'floor');
    body.traverse((node) => {
      if ((BONES as readonly string[]).includes(node.name)) {
        visual.bones.set(node.name, { node, rest: node.quaternion.clone() });
      }
    });
    body.updateWorldMatrix(true, true);
    visual.palms = ['ElbowLeft', 'ElbowRight'].flatMap((name, i) => {
      const bone = visual.bones.get(name)?.node;
      return bone ? [{ bone, at: bone.worldToLocal(body.localToWorld(new THREE.Vector3(i ? 0.228 : -0.228, 0.775, -0.03))) }] : [];
    });
    // El modelo mira hacia -Z; el grupo del NPC avanza hacia +Z.
    body.rotation.y = Math.PI;
    body.scale.set(look.width * 0.98, look.height, look.width * 0.98);
    visual.body = body;
    visual.size = body.scale.clone();
    visual.crown = crownOf(body) * look.height;
    visual.root.add(body);
    if (agent.role === 'police' || agent.crew !== undefined) this.arm(visual, body);
    else visual.carried = new Carried(body, this.mats, roleOf(agent.who ?? agent.id)?.slogan, agent.who ?? agent.id).measure();
  }

  /** Mezcla el gesto con la postura de andar o estar quieto y gira la cabeza. */
  private gestures(visual: NpcVisual, agent: NpcAgent, dt: number): void {
    if ((agent.strikes ?? 0) !== visual.strikes) {
      visual.strikes = agent.strikes ?? 0;
      visual.strikeAge = 0;
    }
    visual.strikeAge += dt;
    this.layer(visual, visual.base, agent.base ?? (agent.bag ? undefined : agent.carriage), dt);
    this.layer(visual, visual.gesture, agent.gesture === 'comb' && visual.capped ? 'neck' : agent.gesture, dt, agent.beat);
    if (visual.carried) {
      const { name, weight } = visual.gesture;
      const held = name && weight > 0.35 && !visual.pack?.busy ? GESTURE_PROP[name] : undefined;
      // Un cartel no se suelta para saludar.
      const kept = visual.base.name && visual.base.weight > 0.5 && (!held || visual.base.name === 'sign') ? GESTURE_PROP[visual.base.name] : undefined;
      for (const prop of GESTURE_PROPS) visual.carried.show(prop, held === prop || (kept === prop && (agent.alive || prop !== 'sign')));
      visual.carried.show('cane', visual.base.name === 'cane' && visual.base.weight > 0.5 && !held);
      visual.carried.show('umbrella', visual.base.name === 'umbrella' && visual.base.weight > 0.5 && !held);
      visual.carried.show('brolly', visual.base.name === 'brolly' && visual.base.weight > 0.5 && !held && visual.fall === 0);
      visual.carried.show('bag', agent.bag === true && visual.fall === 0 && !agent.base && !(name && BOTH_HANDS.has(name)));
    }
    if (visual.carried) {
      if (visual.gesture.name === 'read' && this.palmPoint(agent.id, 0, LEFT) && this.palmPoint(agent.id, 1, RIGHT)) visual.carried.grip(LEFT, RIGHT);
      this.clench(visual);
    }
    let turn = 0;
    if (agent.look) {
      turn = Math.atan2(agent.look.x - agent.x, agent.look.z - agent.z) - visual.root.rotation.y;
      turn = THREE.MathUtils.clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -1.15, 1.15);
    }
    visual.headTurn = approach(visual.headTurn, turn, 7, dt);
    const head = visual.bones.get('HeadPivot');
    if (head && Math.abs(visual.headTurn) > 0.01) head.node.quaternion.premultiply(TURN.setFromAxisAngle(UP, visual.headTurn));
    visual.carried?.upright();
  }

  /** Con algo en la mano, los dedos se cierran sobre ello. */
  private clench(visual: NpcVisual): void {
    const figure = visual.figure;
    if (!figure) return;
    const holds = visual.carried?.busy === true;
    if (holds && !visual.closed) {
      visual.closed = curlHands(visual.open!, figure.skeleton.bones.map((bone) => bone.name), ['Left', 'Right']);
      // Solo cambia la forma: lo demás se comparte.
      for (const [name, attribute] of Object.entries(visual.open!.attributes)) if (name !== 'position' && name !== 'normal') visual.closed.setAttribute(name, attribute);
    }
    figure.geometry = holds ? visual.closed! : visual.open!;
  }

  /** Quitarse la mochila antes de sentarse y ponérsela al levantarse. */
  private unpack(visual: NpcVisual, agent: NpcAgent, wanted: 'floor' | 'lap' | null, dt: number): void {
    const { pack, body } = visual;
    if (!pack || !body) return;
    const pose = pack.update(dt, wanted, visual.move > 0.5 && !wanted ? 2.2 : 1);
    if (pose && pose.weight > 0) {
      for (const [part, angles] of Object.entries(pose.bones)) {
        if (visual.move > 0.3 && /^(Leg|Knee|Foot)/.test(part)) continue;
        const bone = visual.bones.get(part);
        if (bone) bone.node.quaternion.slerp(GOAL.copy(bone.rest).multiply(TURN.setFromEuler(EULER.set(...angles))), pose.weight);
      }
      if (visual.move < 0.3) body.position.y -= pose.drop * pose.weight * body.scale.y;
    }
    pack.place(agent.y);
  }

  /** Parpadeo, mirada, labios y ánimo. */
  private express(visual: NpcVisual, agent: NpcAgent, dt: number): void {
    if (!visual.body) return;
    let look: [number, number] | undefined;
    if (agent.look && !agent.seat) {
      // Los ojos llegan antes que la cabeza, y adonde ella no alcanza.
      const turn = Math.atan2(agent.look.x - agent.x, agent.look.z - agent.z) - visual.root.rotation.y - visual.headTurn;
      look = [THREE.MathUtils.clamp(-Math.atan2(Math.sin(turn), Math.cos(turn)) * 1.4, -1, 1), 0];
    } else if (agent.gesture && LOOKS_DOWN.has(agent.gesture)) look = [0, -0.9];
    visual.face.update(dt, { mood: visual.flinch > 0.25 && agent.alive ? 'pain' : this.posed ?? moodShown(agent), text: agent.say?.text, look });
    setExpression(visual.body, visual.face);
  }

  private countenance(agent: NpcAgent): Countenance {
    const who = agent.who ?? agent.id;
    const { temper, chatty } = traitsOf(who);
    return agent.role === 'police' || agent.role === 'medic' ? new Countenance(who, 0.75, 0.4) : agent.role === 'clerk' ? new Countenance(who, 0.4, 0.8) : new Countenance(who, temper, chatty);
  }

  /** Deshace un gesto antes de empezar el siguiente y lo mezcla con la postura. */
  private layer(visual: NpcVisual, layer: Layer, asked: Gesture | undefined, dt: number, beat = visual.time): void {
    const wanted = asked && !(visual.move > 0.5 && STILL_GESTURES.has(asked) && asked !== 'guard') ? asked : undefined;
    if (layer.name !== wanted) {
      layer.weight -= dt * (wanted === 'handsup' || wanted === 'cower' ? 9 : 5);
      if (layer.weight <= 0) {
        layer.weight = 0;
        layer.name = wanted;
      }
    } else if (wanted) layer.weight = Math.min(1, layer.weight + dt * (wanted === 'sit' || wanted === 'kneel' || wanted === 'pump' || wanted === 'lean' ? 1.8 : 4));
    if (!layer.name || layer.weight <= 0) return;
    const w = eased(layer.weight);
    const pose = gesturePose(layer.name, beat, visual.strikeAge / 0.42);
    if (pose.bones.LegLeft || pose.bones.LegRight) visual.legwork = Math.max(visual.legwork, w);
    for (const [part, angles] of Object.entries(pose.bones)) {
      // Andando, las piernas siguen su paso.
      if (visual.move > 0.3 && /^(Leg|Knee|Foot)/.test(part)) continue;
      const bone = visual.bones.get(part);
      if (bone) bone.node.quaternion.slerp(GOAL.copy(bone.rest).multiply(TURN.setFromEuler(EULER.set(...angles))), w);
    }
    if (visual.body && visual.move < 0.3) visual.body.position.y -= pose.drop * w * visual.body.scale.y;
  }

  /** Palma de la mano izquierda (0) o derecha (1), en el mundo. */
  palmPoint(id: number, hand: 0 | 1, out: THREE.Vector3): boolean {
    const visual = this.visuals.get(id);
    const palm = visual?.palms?.[hand];
    if (!palm || !visual!.root.parent) return false;
    palm.bone.updateWorldMatrix(true, false);
    palm.bone.localToWorld(out.copy(palm.at));
    return true;
  }

  /** Cómo ha quedado alguien en el suelo: el pecho y hacia dónde tiene la cabeza. */
  lie(id: number): { x: number; z: number; dx: number; dz: number } | null {
    const visual = this.visuals.get(id);
    const [chest, head] = [visual?.bones.get('TorsoPivot')?.node, visual?.bones.get('HeadPivot')?.node];
    if (!chest || !head || !visual!.root.parent) return null;
    head.updateWorldMatrix(true, false);
    const [hx, , hz] = HEAD_AT.setFromMatrixPosition(head.matrixWorld).toArray();
    HEAD_AT.setFromMatrixPosition(chest.matrixWorld);
    const [dx, dz] = [hx - HEAD_AT.x, hz - HEAD_AT.z];
    const long = Math.hypot(dx, dz);
    // Encogido sobre sí mismo no hay cabeza ni pies que valgan.
    if (long < 0.15) return { x: HEAD_AT.x, z: HEAD_AT.z, dx: 0, dz: 1 };
    return { x: HEAD_AT.x + dx * 0.55, z: HEAD_AT.z + dz * 0.55, dx: dx / long, dz: dz / long };
  }

  /** Punto sobre la cabeza, para los bocadillos. */
  headPoint(id: number, out: THREE.Vector3): boolean {
    const visual = this.visuals.get(id);
    if (!visual) return false;
    out.copy(visual.root.position);
    const low = [visual.base, visual.gesture].find((l) => l.name === 'sit' || l.name === 'cower' || l.name === 'kneel' || l.name === 'pump');
    out.y += 1.98 - (low ? 0.4 * low.weight : 0);
    return true;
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
  private fall(visual: NpcVisual, agent: NpcAgent, dt: number, rising: boolean): void {
    const { hit } = agent;
    const { body, root } = visual;
    if (!rising && visual.fall === 0 && body && !visual.rag && (this.loose < MAX_LOOSE || this.uneven(agent))) visual.rag = this.release(visual, agent, body);
    visual.fall = THREE.MathUtils.clamp(visual.fall + (rising ? -dt / RISE_S : dt / FALL_S), 0, 1);
    if (visual.armed) visual.armed.holder.visible = false;
    visual.move = 0;
    const { rag } = visual;
    if (rag && !rising) {
      if (!rag.resting) this.loose += 1;
      // Ya quieto y apoyado solo en el suelo no hay nada que mirar.
      if (rag.resting && !rag.propped && !agent.fling) return;
      const [hulks, others] = this.nearby(visual, agent);
      const props = hulks.reduce((n, h) => n + h.x + h.z, others.length);
      if (rag.resting && Math.abs(props - (visual.props ?? props)) > 0.05) rag.wake();
      visual.props = props;
      from(agent.y, () => rag.update(dt, agent.x, agent.z, agent.fling !== undefined, {
        ground: (x, z, y) => this.ground?.restAt(x, z, y) ?? agent.floor * FLOOR_M,
        // Lejos de toda pared no hace falta mirarlas punto a punto.
        ...(this.ground?.walls(agent.x, agent.z, 1.9, agent.floor) ? { blocked: (x: number, z: number, y: number, thick: number) => this.ground!.collide(x, z, thick, agent.floor, y) || this.ground!.doorBlocks(x, z, thick, agent.floor) || this.ground!.railBlocks(x, z, y, thick) } : {}),
        ...(hulks.length + others.length > 0 ? { shove: (p: THREE.Vector3, thick: number) => {
          let moved = false;
          for (const hulk of hulks) moved = clearHulk(p, thick, hulk) || moved;
          for (const other of others) moved = clearBody(p, thick, other) || moved;
          return moved;
        } } : {}),
      }));
      return;
    }
    if (rag && body) {
      // Se levanta desde donde ha quedado, boca abajo o boca arriba.
      const { x, z, prone } = rag.lying();
      const back = prone ? 1 : -1;
      const yaw = Math.atan2(x * back, z * back);
      visual.lying = new Lying(body, visual.bones).turned(yaw - root.rotation.y);
      visual.pushZ = back;
      root.rotation.y = yaw;
      visual.rag = undefined;
      visual.fall = 1;
    }
    const back = visual.pushZ < 0 ? -1 : 1;
    // Gira lo justo para caer en la dirección del golpe.
    if (!rising && hit && Math.hypot(hit.dx, hit.dz) > 0.1) {
      const turn = Math.atan2(hit.dx * back, hit.dz * back) - root.rotation.y;
      root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-9 * dt));
    }
    if (!rising && visual.fall === 1) this.settle(visual, agent);
    const pose = fallPose(visual.fall, back, visual.pushX > 0 ? 1 : -1);
    if (!body) {
      root.rotation.x = pose.lean;
      return;
    }
    // El cuerpo va girado media vuelta dentro del grupo.
    body.rotation.set(-pose.lean, Math.PI, 0, 'YXZ');
    body.position.set(0, pose.y, -hipShift(pose.lean) * body.scale.y);
    for (const name of Object.keys(pose.bones) as BoneName[]) this.bone(visual, name, ...pose.bones[name]!);
    visual.lying?.blend(eased(THREE.MathUtils.clamp((visual.fall - 0.45) / 0.55, 0, 1)));
    if (visual.fall === 0) visual.lying = undefined;
  }

  /** En una escalera una postura tiesa dejaría medio cuerpo en el aire: ahí siempre se cae suelto. */
  private uneven(agent: NpcAgent): boolean {
    const { ground } = this;
    if (!ground) return false;
    return [-0.7, 0.7].some((d) => Math.abs(ground.restAt(agent.x + d, agent.z, agent.y) - agent.y) > 0.12 || Math.abs(ground.restAt(agent.x, agent.z + d, agent.y) - agent.y) > 0.12);
  }

  /** Tumbado sin cuerpo suelto: se orienta para que ni la cabeza ni los pies queden dentro de una pared. */
  private settle(visual: NpcVisual, agent: NpcAgent): void {
    const { root } = visual;
    const { ground } = this;
    if (!ground) return;
    const fits = (yaw: number): boolean => [-0.85, -0.45, 0.45, 0.85].every((d) => !ground.collide(agent.x + Math.sin(yaw) * d, agent.z + Math.cos(yaw) * d, 0.12, agent.floor));
    if (visual.settled === agent.hit?.count) return;
    visual.settled = agent.hit?.count;
    const yaw = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.57].map((turn) => root.rotation.y + turn).find(fits);
    if (yaw !== undefined) root.rotation.y = yaw;
  }

  /** Coches de la calle: los cuerpos que caen topan con ellos. */
  cars: () => readonly Vehicle[] = () => [];

  /** Coches parados y otros caídos con los que puede topar este cuerpo. */
  private nearby(visual: NpcVisual, agent: NpcAgent): [Hulk[], THREE.Vector3[][]] {
    if (agent.floor > 0) return [[], []];
    const hulks = this.cars().filter((c) => Math.abs(c.speed) < 2 && Math.hypot(c.x - agent.x, c.z - agent.z) < c.bulk.nose + 1.8 && Math.abs(c.y - agent.y) < 1.5).map((c) => {
      const { cabin, bike } = c.model;
      return { x: c.x, y: c.y, z: c.z, heading: c.heading, nose: c.bulk.nose, half: c.bulk.half - 0.06, hood: bike ? 0.75 : Math.min(0.92, cabin.top), roof: bike ? 0.75 : cabin.top, back: cabin.back, front: cabin.front };
    });
    const others: THREE.Vector3[][] = [];
    for (const other of this.visuals.values()) if (other !== visual && other.rag && Math.hypot(other.lastX - agent.x, other.lastZ - agent.z) < 2.4) others.push(other.rag.points);
    return [hulks, others];
  }

  /** Cuerpos sueltos en este fotograma. */
  private loose = 0;

  /** Suelta el cuerpo con el impulso del coche, del disparo o de la carrera que llevaba. */
  private release(visual: NpcVisual, agent: NpcAgent, body: THREE.Object3D): Ragdoll {
    const { fling, hit } = agent;
    const yaw = visual.root.rotation.y;
    const pace = visual.speed * visual.move * 0.8;
    const rag = new Ragdoll(body, visual.bones, fling ? FRONT.set(fling.vx, fling.vy, fling.vz) : FRONT.set(Math.sin(yaw) * pace, 0, Math.cos(yaw) * pace));
    if (fling) {
      // El parachoques le quita las piernas y el cuerpo vuelca hacia el coche.
      rag.push('legs', fling.vx * 0.3, 0.5, fling.vz * 0.3);
      rag.push('head', -fling.vx * 0.35, 0, -fling.vz * 0.35);
    } else if (hit) {
      const part = hit.part ?? 'torso';
      const v = PUNCH[part] * (0.5 + hit.force * 0.5);
      rag.push(part, hit.dx * v, part === 'legs' ? 0.6 : 0.2, hit.dz * v);
    }
    return rag;
  }

  /** La colcha, mientras duerme. */
  private cover(visual: NpcVisual, id: number): void {
    const group = new THREE.Group();
    const cloth = new THREE.Mesh(QUILT, this.mats.cloth(QUILTS[id % QUILTS.length]!));
    const hem = new THREE.Mesh(HEM, this.mats.cloth(0xeae3d2));
    hem.scale.set(1, 1, 1.5);
    hem.position.set(0, 0.27, -0.66);
    cloth.castShadow = cloth.receiveShadow = hem.receiveShadow = true;
    group.add(cloth, hem);
    group.position.z = -0.56;
    visual.quilt = group;
    visual.root.add(group);
  }

  /** En la cama, boca arriba y tapado. */
  private sleep(visual: NpcVisual, agent: NpcAgent): void {
    visual.root.rotation.set(0, agent.face ?? 0, 0);
    const { lean, bones } = sleepPose(performance.now() / 1000 + agent.id);
    visual.move = 0;
    if (!visual.quilt) this.cover(visual, agent.id);
    if (!visual.body) {
      visual.root.rotation.x = -lean;
      return;
    }
    visual.body.rotation.set(lean, Math.PI, 0, 'YXZ');
    visual.body.position.set(0, 0.1, 0);
    for (const name of BONES) this.bone(visual, name, ...(bones[name] ?? [0, 0, 0]));
  }

  /** Boca arriba en la camilla; `agent.y` es la cara de la colchoneta. Mientras lo suben pasa de como estaba a esa postura. */
  private strap(visual: NpcVisual, agent: NpcAgent, litter: NonNullable<NpcAgent['litter']>): void {
    const { root, body } = visual;
    const turn = litter.yaw + Math.PI;
    if (!visual.strapped) {
      visual.roll = visual.rag?.lying().prone ? Math.PI : 0;
      visual.lying = body && (visual.rag || visual.fall > 0) ? new Lying(body, visual.bones) : undefined;
    }
    // El grupo mira a los pies: la cuesta va al revés que la de la camilla.
    const pitch = litter.pitch ?? 0;
    root.quaternion.setFromEuler(EULER.set(-pitch, turn, 0, 'YXZ'));
    EULER.order = 'XYZ';
    root.position.set(agent.x - Math.sin(litter.yaw) * FEET_M, agent.y + Math.sin(pitch) * FEET_M, agent.z - Math.cos(litter.yaw) * FEET_M);
    Object.assign(visual, { strapped: true, fall: 1, rag: undefined, move: 0, run: 0 });
    visual.healthBar.visible = false;
    if (visual.armed) visual.armed.holder.visible = false;
    const { lean, bones } = sleepPose(performance.now() / 1000 + agent.id);
    if (!body) {
      root.rotation.x = -lean;
      return;
    }
    for (const name of BONES) this.bone(visual, name, ...(bones[name] ?? [0, 0, 0]));
    visual.lying?.blend(1 - litter.rest);
    // De los miembros parte de como estaba; el tronco va siempre tendido y rueda sobre su eje, sin ponerse de pie.
    body.rotation.set(lean, Math.PI, 0, 'YXZ');
    const left = Math.min(1, litter.rest * 1.9);
    const roll = (visual.roll ?? 0) * (1 - left * left * (3 - 2 * left));
    if (roll > 0) body.quaternion.premultiply(GOAL.setFromAxisAngle(FRONT.set(0, 0, 1), roll));
    body.position.set(0, 0.1 + 0.08 * Math.sin(roll), 0);
  }

  /** De pie junto a su moto, poniéndose el casco o quitándoselo; `false` cuando ya está. */
  private don(visual: NpcVisual, bike: Bike, dt: number): boolean {
    const r = visual.ride!;
    const [body, head] = [visual.body, visual.bones.get('HeadPivot')?.node];
    const wearing = visual.helmet?.visible === true;
    // Quien ya lo lleva puesto no vuelve a ponérselo.
    r.don ??= wearing ? DON_S : 0;
    const t = r.don;
    if (!body || !head || (r.way > 0 ? t >= DON_S : t <= 0)) {
      if (visual.loose) visual.loose.mesh.visible = false;
      if (r.way < 0 && visual.helmet && !visual.helmet.visible) bike.spare = true;
      return false;
    }
    r.don = Math.max(0, Math.min(DON_S, t + dt * r.way));
    bike.spare = false;
    visual.rideYaw = r.yaw;
    visual.healthBar.visible = false;
    visual.root.position.set(r.x, r.y, r.z);
    visual.root.quaternion.setFromAxisAngle(UP, Math.atan2(bike.x - r.x, bike.z - r.z));
    if (r.way < 0) visual.rideYaw = Math.atan2(bike.x - r.x, bike.z - r.z);
    body.rotation.set(0, Math.PI, 0);
    body.position.set(0, 0, 0);
    if (!visual.grasp) {
      for (const name of BONES) this.bone(visual, name, 0);
      visual.grasp = new Hold();
      attachArms(visual.grasp, body);
    }
    const work = helmetWork(r.don);
    for (const name of BONES) this.bone(visual, name, ...(work.pose[name] ?? [0, 0, 0]));
    const on = work.way >= 2.99;
    this.helm(visual, on || r.don > CAP_S, bike.tone);
    if (visual.loose?.mesh.parent !== body || visual.loose.tone !== bike.tone) {
      visual.loose?.mesh.removeFromParent();
      visual.loose = { mesh: helmetFor(body, bike.tone), tone: bike.tone };
    }
    // Hasta que encaja se ve el que lleva en las manos, y no el de la cabeza.
    if (visual.helmet) visual.helmet.visible = on;
    visual.loose.mesh.visible = !on;
    carryHelmet(visual.loose.mesh, body, head, work.way, (at, turned) => bike.helmetRest(at, turned), PALMS);
    for (const side of ['Left', 'Right'] as const) visual.grasp.touch(side, PALMS[side], work.grip);
    if (work.strap > 0) visual.grasp.touch('Right', head.localToWorld(PALMS.Right.set(0.03, 0, -0.15)), work.strap);
    return true;
  }

  /** Entrando o saliendo del coche; `false` cuando ha terminado. */
  private climb(visual: NpcVisual, hauled: number, dt: number): boolean {
    const r = visual.ride!;
    const bike = r.car instanceof Bike ? r.car : null;
    if (bike && r.way > 0 && r.p === 0 && this.don(visual, bike, dt)) return true;
    if (bike && r.way < 0 && !hauled && r.p <= 0) return this.don(visual, bike, dt);
    r.p += (r.way * dt) / (hauled ? HAUL_S / HAUL_FROM : BOARD_S);
    if (bike && !hauled && r.p <= 0) return this.don(visual, bike, dt);
    if ((r.p >= 1 && r.way > 0) || r.p <= 0) {
      visual.rideYaw = r.yaw;
      visual.ride = undefined;
      return false;
    }
    const { across, sink, turn } = r.car.ridePlace(r.p, hauled);
    visual.rideYaw = r.yaw;
    visual.healthBar.visible = false;
    r.car.root.updateWorldMatrix(true, false);
    const seat = r.car.root.localToWorld(FRONT.copy(r.car.seat).setX(r.mate ? -r.car.seat.x : r.car.seat.x));
    seat.y += this.fitIn(visual, r.car, across);
    visual.root.position.set(r.x + (seat.x - r.x) * across, r.y + (seat.y - r.y) * sink, r.z + (seat.z - r.z) * across);
    visual.root.quaternion.setFromAxisAngle(UP, r.yaw).slerp(r.car.root.quaternion, turn);
    if (visual.body) {
      visual.body.rotation.set(0, Math.PI, 0);
      visual.body.position.set(0, 0, 0);
    }
    const pose = r.car.ridePose(r.p, 0, hauled, r.car.sideOf(r.x, r.z) === 'right' ? -1 : 1);
    for (const name of BONES) this.bone(visual, name, ...(pose[name] ?? [0, 0, 0]));
    return true;
  }

  /** Centro de la cabeza tal como se ve. */
  headOf(id: number, out: THREE.Vector3): boolean {
    const visual = this.visuals.get(id);
    const head = visual?.bones.get('HeadPivot')?.node;
    if (!head || !visual!.root.visible) return false;
    head.updateWorldMatrix(true, false);
    head.localToWorld(out.set(0, 0.12, 0));
    return true;
  }

  /** Encaja a alguien bajo el techo de un coche, del todo o en parte; devuelve lo que baja o sube. */
  private fitIn(visual: NpcVisual, car: Vehicle, part = 1): number {
    if (!visual.body || !visual.size) return 0;
    const { scale, drop } = fitSeat(car.model, car.seat.y, visual.crown ?? 1.77, visual.size.y);
    visual.body.scale.copy(visual.size).multiplyScalar(1 + (scale - 1) * part);
    return drop;
  }

  /** Al volante: mismas medidas que el jugador (`Player.sit`). */
  private drive(visual: NpcVisual, agent: NpcAgent, dt: number): void {
    const car = agent.seat!;
    visual.seated = true;
    if (!car.model.bike) visual.pack?.stow();
    visual.healthBar.visible = false;
    car.root.updateWorldMatrix(true, false);
    car.root.localToWorld(visual.root.position.copy(car.seat).setX(agent.mate ? -car.seat.x : car.seat.x));
    visual.root.position.y += this.fitIn(visual, car);
    visual.root.quaternion.copy(car.root.quaternion);
    if (visual.body) {
      visual.body.rotation.set(0, Math.PI, 0);
      visual.body.position.set(0, 0, 0);
    }
    visual.lastX = agent.x;
    visual.lastZ = agent.z;
    visual.time += dt;
    if (car instanceof Bike) {
      car.spare = false;
      this.helm(visual, true, car.tone);
      const pose = car.ridePose(1, car.steerAngle);
      for (const name of BONES) this.bone(visual, name, ...(pose[name] ?? [0, 0, 0]));
      return;
    }
    for (const name of BONES) this.bone(visual, name, 0);
    this.bone(visual, 'TorsoPivot', 0.12);
    this.bone(visual, 'HeadPivot', -0.1, agent.mate ? 0 : car.steerAngle * 0.6);
    visual.sunk = agent.alive ? 0 : approach(visual.sunk ?? 0, 1, 7, dt);
    if (!agent.alive) {
      this.slump(visual, visual.sunk);
      return;
    }
    for (const side of ['Left', 'Right'] as const) {
      const s = side === 'Left' ? 1 : -1;
      const turn = agent.mate ? 0 : s * car.steerAngle * 0.3;
      this.bone(visual, `Leg${side}`, 1.72);
      this.bone(visual, `Knee${side}`, -0.55);
      this.bone(visual, `Foot${side}`, -0.75);
      this.bone(visual, `Arm${side}`, 1.12 - turn, 0, s * -0.12);
      this.bone(visual, `Elbow${side}`, 0.63 + Math.abs(turn) * 0.3);
    }
  }

  /** Muerto en su asiento: vencido hacia delante, con los brazos caídos. */
  private slump(visual: NpcVisual, part = 1): void {
    const to = (from: number, end: number): number => from + (end - from) * part;
    this.bone(visual, 'TorsoPivot', to(0.12, -0.3), 0, to(0, 0.12));
    this.bone(visual, 'HeadPivot', to(-0.1, -0.6), to(0, 0.15), to(0, 0.1));
    for (const side of ['Left', 'Right'] as const) {
      this.bone(visual, `Leg${side}`, 1.72);
      this.bone(visual, `Knee${side}`, to(-0.55, -0.9));
      this.bone(visual, `Foot${side}`, to(-0.75, 0));
      this.bone(visual, `Arm${side}`, to(1.12, 0.35));
      this.bone(visual, `Elbow${side}`, to(0.63, 0.2));
    }
  }

  private helm(visual: NpcVisual, on: boolean, tone = visual.who): void {
    const head = visual.bones.get('HeadPivot')?.node;
    if (on && head && visual.helmet?.userData.tone !== tone) {
      visual.helmet?.removeFromParent();
      visual.helmet = helmetFor(head, tone);
      visual.helmet.userData.tone = tone;
    }
    if (visual.helmet) visual.helmet.visible = on;
  }

  /** De viaje en autobús: sentado o andando por el pasillo. */
  private passenger(visual: NpcVisual, agent: NpcAgent, at: NonNullable<NpcAgent['aboard']>, dt: number): void {
    const bus = agent.seat!;
    visual.seated = true;
    visual.healthBar.visible = false;
    bus.root.updateWorldMatrix(true, false);
    bus.root.localToWorld(visual.root.position.set(at.x, at.y, at.z));
    visual.root.quaternion.copy(bus.root.quaternion).multiply(GOAL.setFromAxisAngle(UP, at.yaw));
    visual.speed = at.pace;
    visual.run = 0;
    visual.move = approach(visual.move, at.pace > 0 ? 1 : 0, 9, dt);
    visual.phase += (at.pace * dt * Math.PI) / gaitStep(Math.max(0.5, at.pace), 0);
    visual.time += dt;
    const pose = bodyPose(visual.phase, at.pace, 0, visual.move, visual.time, null);
    const bent = crouched(pose, at.stoop ?? 0);
    for (const name of BONES) this.bone(visual, name, ...bent.bones[name]);
    if (visual.body) {
      visual.body.rotation.set(0, Math.PI, 0);
      visual.body.position.set(0, -bent.drop * visual.body.scale.y, 0);
    }
    if (!agent.alive) {
      if (at.sit) this.slump(visual);
      else if (visual.body) {
        // Le alcanzó de pie: queda tendido en el pasillo.
        visual.body.rotation.set(-Math.PI / 2, Math.PI, 0, 'YXZ');
        visual.body.position.set(0, 0.14, 0.85);
      }
      return;
    }
    agent.base = at.sit ? 'sit' : undefined;
    this.gestures(visual, agent, dt);
    this.unpack(visual, agent, at.sit ? 'lap' : null, dt);
    visual.lastX = agent.x;
    visual.lastZ = agent.z;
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
    const pose = bodyPose(visual.phase, speed, visual.run, visual.move, visual.time, this.stairFooting(visual, dt), 1 - visual.legwork);
    visual.legwork = 0;
    for (const name of BONES) {
      const bone = visual.bones.get(name);
      if (bone) bone.node.quaternion.copy(bone.rest).multiply(TURN.setFromEuler(EULER.set(...pose.bones[name])));
    }
    const { manner } = visual;
    if (manner) {
      // Andares propios: espalda, braceo, contoneo y barbilla.
      const [tx, ty, tz] = pose.bones.TorsoPivot;
      const [hx, hy, hz] = pose.bones.HeadPivot;
      const sway = Math.sin(visual.phase) * manner.sway * visual.move;
      this.bone(visual, 'TorsoPivot', tx - manner.stoop * 0.3, ty + sway * 1.5, tz + sway);
      this.bone(visual, 'HeadPivot', hx + manner.stoop * 0.22 + manner.chin, hy, hz - sway * 0.8);
      for (const name of ['ArmLeft', 'ArmRight'] as const) {
        const [x, y, z] = pose.bones[name];
        this.bone(visual, name, x * (visual.run > 0.5 ? 1 : manner.swing) + manner.stoop * 0.22, y, z);
      }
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

  constructor(mats: Materials, private readonly ground?: Pick<World, 'nearStairs' | 'treadAt' | 'restAt' | 'railBlocks' | 'stepsAt' | 'groundAt' | 'collide' | 'walls' | 'doorBlocks'>) {
    this.mats = mats;
    this.root.name = 'npcs';
  }

  private drop(visual: NpcVisual): void {
    this.root.remove(visual.root);
    visual.pack?.dispose();
    visual.closed?.dispose();
    discard(visual.root);
  }

  /** Milisegundos por fotograma para crear figuras nuevas. */
  patience = Infinity;
  /** Cuántos esperan todavía a tener cuerpo. */
  queued = 0;

  /** Figuras sacadas de la escena por no verse. */
  hidden = 0;
  private readonly alive = new Set<number>();

  /**
   * `seen`: ¿puede verse, él o su sombra, a quien está ahí? A los demás no se les mueve ni un hueso.
   * `above`: ¿está en una planta que se ha quitado de la vista?
   */
  sync(agents: readonly NpcAgent[], dt: number, view?: THREE.Quaternion, seen?: (agent: NpcAgent) => boolean, above?: (agent: NpcAgent) => boolean): void {
    this.hidden = 0;
    this.loose = 0;
    this.alive.clear();
    for (const { id } of agents) this.alive.add(id);
    // Los refuerzos que se retiran dejan de existir.
    for (const [id, visual] of this.visuals) {
      if (this.alive.has(id)) continue;
      this.drop(visual);
      this.visuals.delete(id);
    }
    const since = performance.now();
    let made = 0;
    this.queued = 0;
    for (const agent of agents) {
      let visual = this.visuals.get(agent.id);
      // Otra persona en su lugar: cambia de aspecto.
      if (visual && (visual.who !== (agent.who ?? agent.id) || (!visual.rider && agent.seat?.model.bike) || (visual.work !== this.workOf(agent) && visual.root.parent === null))) {
        this.drop(visual);
        this.visuals.delete(agent.id);
        visual = undefined;
      }
      if (!visual) {
        // Vestir a alguien cuesta: si llegan varios a la vez, unos fotogramas de cola.
        if (made > 0 && performance.now() - since > this.patience) {
          this.queued += 1;
          continue;
        }
        made += 1;
        visual = this.createVisual(agent);
        this.dress(visual, agent);
        this.visuals.set(agent.id, visual);
        this.root.add(visual.root);
      }

      const shown = agent.active && (!seen || agent.gun !== undefined || seen(agent)) && !(agent.floor > 0 && above?.(agent));
      if (shown !== (visual.root.parent !== null)) {
        if (shown) this.root.add(visual.root);
        else visual.root.removeFromParent();
      }
      if (!shown) {
        this.hidden += 1;
        visual.pack?.hide(true);
        if (agent.active) this.skip(visual, agent, dt);
        continue;
      }
      if (visual.lit) visual.lit.value = agent.lit ?? 0;
      this.express(visual, agent, dt);
      if (agent.seat && agent.aboard) {
        this.passenger(visual, agent, agent.aboard, dt);
        continue;
      }
      if (agent.seat) {
        const { x, y, z } = visual.root.position;
        if (!visual.seated && agent.boards) visual.ride = { way: 1, p: 0, car: agent.seat, mate: agent.mate === true, x, y, z, yaw: visual.root.rotation.y };
        agent.boards = undefined;
        visual.seated = true;
        // Muerto a medio bajar: no termina de salir.
        if (!agent.alive && visual.ride && visual.ride.way < 0) visual.ride = undefined;
        if (visual.ride && this.climb(visual, 0, dt)) continue;
        this.drive(visual, agent, dt);
        continue;
      }
      if (visual.seated) {
        // Se baja: vuelve a estar de pie, junto a la puerta.
        visual.seated = false;
        if (visual.size) visual.body?.scale.copy(visual.size);
        // El rumbo se toma del frente: en ángulos sueltos, tumbado con el coche, sale al revés.
        const front = FRONT.set(0, 0, 1).applyQuaternion(visual.root.quaternion);
        visual.root.rotation.set(0, Math.atan2(front.x, front.z), 0);
        Object.assign(visual, { move: 0, run: 0, speed: 0 });
        const car = agent.leaving ? agent.from : undefined;
        if (car) visual.ride = { way: -1, p: agent.hauled ? HAUL_FROM : 1 + PUSH, car: car.car, mate: car.mate, x: agent.x, y: agent.y, z: agent.z, yaw: Math.atan2(agent.x - car.car.x, agent.z - car.car.z) };
        agent.from = undefined;
        visual.lastX = agent.x;
        visual.lastZ = agent.z;
      }
      if (visual.ride) {
        visual.lastX = agent.x;
        visual.lastZ = agent.z;
        const { car, way } = visual.ride;
        if (agent.leaving && !agent.fling && this.climb(visual, agent.hauled ? 1 : 0, dt)) continue;
        // La bajada puede acabar un instante antes que el gesto: si ya no lo lleva puesto, queda en la moto.
        if (way < 0 && car instanceof Bike && visual.helmet && !visual.helmet.visible) car.spare = true;
        visual.ride = undefined;
        visual.root.rotation.set(0, visual.rideYaw ?? 0, 0);
      }
      if (visual.loose) visual.loose.mesh.visible = false;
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
      if (agent.litter) {
        this.strap(visual, agent, agent.litter);
        continue;
      }
      if (visual.strapped) {
        // Se queda sin camilla: cae como cualquiera.
        const front = FRONT.set(0, 0, 1).applyQuaternion(visual.root.quaternion);
        visual.root.rotation.set(0, Math.atan2(-front.x, -front.z), 0);
        Object.assign(visual, { strapped: false, fall: 0, rag: undefined, lying: undefined });
      }
      const lying = !agent.alive || agent.down > RISE_S || agent.fling !== undefined;
      if (lying || visual.fall > 0) {
        // Repuesto en su ruta: aparece ya de pie.
        if (!lying && dist > 3) Object.assign(visual, { fall: 0, rag: undefined, lying: undefined });
        else {
          this.fall(visual, agent, dt, !lying);
          visual.pack?.place(agent.y);
          continue;
        }
      }
      if (agent.sleeps) {
        this.sleep(visual, agent);
        continue;
      }
      if (visual.quilt) {
        // Al despertarse, la colcha se queda en la cama de la casa.
        visual.root.remove(visual.quilt);
        delete visual.quilt;
      }
      const going = dist > 1e-4;
      if (going || agent.face !== undefined) {
        const heading = (agent.face ?? Math.atan2(dx, dz)) - visual.root.rotation.y;
        visual.root.rotation.y += Math.atan2(Math.sin(heading), Math.cos(heading)) * (1 - Math.exp(-(agent.evade ? 15 : agent.led ? 6 : 9) * dt));
      }
      if (going && agent.evade?.how !== 'hop') {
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
      this.gestures(visual, agent, dt);
      this.unpack(visual, agent, agent.unload ? 'floor' : null, dt);
      this.holdGun(visual, agent, dt);
      if (agent.evade?.how === 'hop') this.hop(visual, agent.evade.t);
    }
  }

  /** El brinco con el que se quita de delante de un coche, por encima de cualquier otra postura. */
  private hop(visual: NpcVisual, t: number): void {
    const { weight, bones, drop } = hopAt(t);
    for (const name of Object.keys(bones) as BoneName[]) {
      const bone = visual.bones.get(name);
      if (bone) bone.node.quaternion.slerp(HOPPED.copy(bone.rest).multiply(TURN.setFromEuler(EULER.set(...bones[name]!))), weight);
    }
    if (visual.body) visual.body.position.y -= drop * visual.body.scale.y;
  }

  /** Fuera de cuadro: solo se lleva la cuenta, para que al volver no dé un salto. */
  private skip(visual: NpcVisual, agent: NpcAgent, dt: number): void {
    const dist = Math.hypot(agent.x - visual.lastX, agent.z - visual.lastZ);
    if (dist > 1e-4 || agent.face !== undefined) visual.root.rotation.set(0, agent.face ?? Math.atan2(agent.x - visual.lastX, agent.z - visual.lastZ), 0);
    visual.root.position.set(agent.x, agent.y, agent.z);
    // Sin nadie mirando, el casco vuelve a la moto.
    if (!agent.seat) {
      if (visual.ride?.car instanceof Bike && visual.helmet) visual.ride.car.spare = true;
      this.helm(visual, false);
    }
    if (visual.loose) visual.loose.mesh.visible = false;
    Object.assign(visual, { lastX: agent.x, lastZ: agent.z, hits: agent.hit?.count ?? 0, flinch: 0, strikes: agent.strikes ?? 0, ride: undefined, seated: agent.seat !== undefined, fall: !agent.alive || agent.down > RISE_S ? 1 : 0, speed: dt > 0 ? Math.min(6, dist / dt) : visual.speed, time: visual.time + dt });
    // Un caído se queda como estaba; a medio levantar ya aparece de pie.
    if (visual.fall === 0) visual.rag = undefined;
    visual.lying = undefined;
    agent.boards = undefined;
    if (!agent.seat) agent.from = undefined;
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
      // Con el modelo cargado, las cajas no llegarían a verse.
      if (this.model) return;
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
      BAR_BACK,
      this.mats.solid(0x171719, 0.95),
    );
    const healthFill = new THREE.Mesh(
      BAR_FILL,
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
    return { root: group, boxes, bones: new Map(), legL, legR, healthBar, healthFill, lastX: agent.x, lastZ: agent.z, phase: agent.id * 1.7, run: 0, move: 0, speed: 1.4, time: agent.id * 3.1, hits: agent.hit?.count ?? 0, flinch: 0, pushX: 0, pushZ: 1, fall: 0, legwork: 0, base: { weight: 0 }, gesture: { weight: 0 }, who: agent.who ?? agent.id, headTurn: 0, face: this.countenance(agent), strikes: 0, strikeAge: 9 };
  }
}
