import * as THREE from 'three';
import { FLOOR_M, PLAYER } from '../config';
import { approach, bodyPose, crouched, DUCK, ducked, footfalls, gaitStep, type BoneName, legTo } from '../core/gait';
import { gesturePose, type Gesture } from '../core/gesture';
import { type boardPose, handlePose, haulPose, CAP_S, helmetWork, type liftWork } from '../core/ride';
import { Footing } from '../core/footing';
import { slide } from '../core/slide';
import { from } from '../core/level';
import { HIP_M } from '../core/repose';
import type { Placed } from '../street/repose';
import { fallPose } from '../core/fall';
import { hipShift, Lying, Ragdoll, type Rig } from '../core/ragdoll';
import { atPace, crossable, JUMP_V, moveOf, plants, ROLL_S, rollPose, VAULT_TOP, jumpPose, landing, overPose, RUN_PACE, surgeBones, vaultAhead, vaultAt, mountAhead, mountPose, supportAt, PERCH_STEP, SLIM, type Plant, type Vault } from '../core/leap';
import { attachArms, curlHands, dropHands, Hold } from '../game/hold';
import { bendWrist, gripHand, wristSkin } from '../game/gripHands';
import { crownOf, fitSeat, type Fit } from '../game/seating';
import { createWeaponModel, SCALE, weaponHold } from '../game/weaponView';
import type { Places } from '../game/loadout';
import { Slings } from './slings';
import type { Vehicle } from '../game/vehicle';
import type { Materials } from '../render/materials';
import { Countenance, type Feeling } from '../core/expression';
import { dressFigure, setExpression, PLAYER_OUTFIT, type Outfit } from '../render/outfit';
import { Carried } from '../game/props';
import { carryHelmet, discard, helmetFor } from '../render/physique';
import { KeptShaders } from '../render/keptShaders';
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
  /** Con `y`, solo cuenta lo que llega a esa cota: una bala pasa por encima de un muro bajo. */
  collide(x: number, z: number, radius: number, floor: number, y?: number): boolean;
  /** El mismo sitio para quien va a preguntar por muchos puntos seguidos de una línea: solo con los coches que puede tocar. */
  along?(x: number, z: number, dx: number, dz: number, range: number, margin: number): Pick<CollisionWorld, 'collide' | 'paneAt' | 'groundAt'>;
  /** Paredes y puertas cerradas, sin los coches: lo que no se atraviesa ni saliendo de un apuro. */
  walls?(x: number, z: number, radius: number, floor: number): boolean;
  /** Hay un cristal que una bala atraviesa. */
  paneAt?(x: number, z: number, floor: number, y: number): boolean;
  stairHeightAt(x: number, z: number, y: number): number | null;
  contains(x: number, z: number): boolean;
  maxFloorAt(x: number, z: number): number;
  /** Cota del suelo en planta baja: terreno en la calle, solería dentro. */
  groundAt(x: number, z: number): number;
  /** Escalinatas: los coches pasan despacio y a trompicones. */
  stepsAt?(x: number, z: number): boolean;
  /** Peldaños cerca y altura real de cada huella, para los pies. */
  nearStairs?(x: number, z: number): boolean;
  treadAt?(x: number, z: number, y: number): number;
  /** Dónde descansa lo que cae desde esa cota: suelo, forjado o peldaño. */
  restAt?(x: number, z: number, y: number): number;
  /** Barandilla de una escalera de interior, para un cuerpo que cae. */
  railBlocks?(x: number, z: number, y: number, radius: number): boolean;
  /** Algo tirado en medio que se pasa de una zancada, sin saltar. */
  wade?(x: number, z: number, radius: number): boolean;
  /** Hay un puente en ese punto: el suelo depende de si se va por encima o por debajo. */
  bridged?(x: number, z: number): boolean;
}

/** A más de esto (m/s), un banco o un murete se salta en vez de subirse a él. */
/** Color de la piel y de los guantes en las manos modeladas, que no llevan la textura del cuerpo. */
/** El color medio de las manos en la textura de la figura: las del arma tienen que ser iguales. */
const SKIN = 0xbf987d;
const GLOVE = 0x4b4541;
/** Lo que se agacha antes de saltar parado; lo que se guarda un salto pedido antes de tocar suelo; y lo que se perdona al salirse de un borde. */
const CROUCH_S = 0.07;
const EARLY_S = 0.16;
const LATE_S = 0.12;
/** Al caer más deprisa que esto (m/s), corriendo, se da una voltereta: metro y medio de altura. */
const ROLL_V = 6.2;
/** En el aire apenas se cambia de rumbo. */
const AIR_GRIP = 0.28;
/** Lo más que se sube agarrándose a algo en pleno salto. */
const GRAB_M = 1.3;
/** Pendiente que aún es una cuesta y no un escalón. */
const STEEPEST = 1.2;
/** Lo que se baja de un paso, dejándose caer: menos de lo que luego se puede volver a subir de un salto. */
const DROP_M = 0.95;
/** Desnivel máximo que se salva andando de un paso. */
export const MAX_STEP = 0.45;

/**
 * Personaje del jugador. Mientras no carga `person.glb` se ve una figura simple.
 */
const SPIN = new THREE.Quaternion();
const UPWARD = new THREE.Vector3(0, 1, 0);
const ACROSS = new THREE.Vector3(1, 0, 0);
const SIDEWAYS = new THREE.Vector3(1, 0, 0);
/** Segundos quieto antes del primer gesto, y los que puede hacer. */
const FIRST_FIDGET_S = 5;
const FIDGETS: readonly Gesture[] = ['stretch', 'comb', 'yawn', 'neck', 'tug', 'cuff', 'chin', 'watch', 'hips'];
const HALF_TURN = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);

/** Lo que hace falta de un coche o una moto para ir en él. */
type Mount = Pick<Vehicle, 'root' | 'seat' | 'model' | 'ridePose' | 'ridePlace'>;

/** Lo que no es tela ni pelo. */
const SKIN_PARTS: ReadonlySet<string> = new Set(['Head', 'Hand', 'Arms', 'Legs']);

export class Player {
  /** Mezclas suaves: 0..1 de carrera y de movimiento. */
  private runBlend = 0;
  private moveBlend = 0;
  private model: THREE.Object3D | null = null;
  /** Manos abiertas, puño derecho y los dos puños. */
  private hands: THREE.BufferGeometry[] = [];
  private handMesh: THREE.SkinnedMesh | null = null;
  readonly hold = new Hold();
  readonly root = new THREE.Group();
  readonly position = new THREE.Vector3();
  /** Va por el aire en modo creativo: no da pasos y se inclina al avanzar. */
  aloft = false;
  private tilt = 0;
  floor = 0;
  /** Vista desde sus ojos: el cuerpo mira siempre adonde se apunta, con el arma en alto. */
  through = false;
  /** Lo que la mirada sube o baja. */
  gaze = 0;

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
  private attackFor = 0.28;
  private aimLock = 0;
  private aiming = false;
  private aimDirX = 0;
  private aimDirZ = -1;
  /** Altura de los pies sobre lo que los sostiene; `position.y` es la cota de eso. */
  private jumpHeight = 0;
  /** Está de pie encima de algo que no es el suelo. */
  private perched = false;
  /** Suelo de cada pie estando encima de algo, y lo ya preguntado. */
  private perchFooting: Footing | null = null;
  private readonly treads = new Map<number, number>();
  private treadsFor = { y: 0, until: 0 };
  /** Pie apoyado en un banco o un murete que tiene delante, parado: a qué distancia, a qué alto y cuánto (0..1). */
  private readonly prop = { ahead: 0.4, rise: 0.4, weight: 0, wait: 0, found: false };
  /** ¿Hay alguien sentado ahí? */
  taken?: (x: number, z: number) => boolean;
  private jumpV = 0;
  /** Quiere ir agachado, y lo que ya se ha agachado, de 0 a 1. */
  crouching = false;
  private duck = 0;
  /** Lo último que ha pisado. */
  private readonly trod = new THREE.Vector3(Infinity, 0, 0);
  /** Venía corriendo cuando se agachó y no ha soltado la tecla. */
  private winded = false;
  /** Salto de una valla en marcha: lo que lleva hecho, de 0 a 1. */
  private vaulting: (Vault & { t: number; yaw: number; pace: number }) | null = null;
  /** Agachándose para despegar, y salto pedido un poco antes de poder darlo. */
  private crouch = 0;
  private early = 0;
  /** Segundos en el aire desde que se soltó del suelo; ritmo que llevaba al saltar, de 0 a 1, y pierna que va delante. */
  private airborne = 0;
  private hopped = false;
  private hopRun = 0;
  private lead = true;
  /** Postura de la que se viene al cambiar de golpe de movimiento, y lo que le queda. */
  private readonly before = new Map<string, THREE.Quaternion>();
  private beforeAt = { y: 0, roll: 0 };
  private fade = 0;
  private fadeFor = 1;
  /** En el aire, encajando la caída y arrancón (+) o frenazo (−), suavizados. */
  private air = 0;
  private dip = 0;
  private surge = 0;
  private lastPace = 0;
  /** Caída: 0 de pie, 1 en el suelo; `null` si está vivo. */
  /** `slide`: derribado, no muerto; sale despedido y `rest` segundos después se levanta. */
  private falling: { t: number; back: number; side: number; yaw: number; slide?: { vx: number; vz: number; rest: number }; rag?: Ragdoll | undefined; lying?: Lying } | null = null;
  private flinch = 0;
  private flinchX = 0;
  private flinchZ = 0;
  private footing: Footing | null = null;
  /** Aviso de cada pisada (`force` 0..1) y de la caída de un salto. */
  onStep: ((force: number) => void) | null = null;
  private hasWeapon = false;
  private readonly weaponHolder = new THREE.Group();
  private readonly muzzleOffset = new THREE.Vector3(0, 0.25, 0.03);
  private readonly ejectOffset = new THREE.Vector3();
  private ghosts: THREE.Mesh[] = [];
  /** Hacia dónde empuja quien juega, aunque algo no le deje avanzar. */
  private push: readonly [number, number] | null = null;
  private source: THREE.Group | null = null;
  private mats: Materials | null = null;
  private outfit: Outfit = PLAYER_OUTFIT;
  private readonly rigRestRotations = new Map<string, THREE.Quaternion>();
  private readonly rigEuler = new THREE.Euler();
  private readonly rigDelta = new THREE.Quaternion();
  private rig: Partial<Record<
    'TorsoPivot' | 'HeadPivot' | 'ArmLeft' | 'ArmRight' | 'LegLeft' | 'LegRight'
    | 'ElbowLeft' | 'ElbowRight' | 'KneeLeft' | 'KneeRight'
    | 'FootLeft' | 'FootRight' | 'Hips', THREE.Object3D
  >> = {};

  constructor() {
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
  }

  /** De nuevo de pie en un sitio; con `bare`, sin casco. */
  /** Gira en seco, como el sitio en el que está. */
  turnBy(angle: number): void {
    this.yaw += angle;
    this.root.rotation.y = this.yaw;
  }

  reset(x: number, z: number, y = 0, bare = true): void {
    this.position.set(x, y, z);
    this.floor = 0;
    this.phase = 0;
    this.velocity.set(0, 0);
    this.falling = null;
    this.stowHelmet();
    if (bare) this.helm(false);
    this.flinch = 0;
    if (this.model) this.model.rotation.set(0, 0, 0);
    this.attackTime = 0;
    this.aimLock = 0;
    this.aiming = false;
    this.jumpHeight = 0;
    this.perched = false;
    this.vaulting = this.rolling = null;
    this.crouch = this.early = this.airborne = this.hopRun = this.fade = 0;
    this.hopped = this.crouching = false;
    this.duck = 0;
    this.air = this.dip = this.surge = this.lastPace = 0;
    this.shoulder(true);
    this.jumpV = 0;
    this.root.position.copy(this.position);
    this.weaponHolder.visible = this.hasWeapon;
  }

  /** Se le ve en silueta tras lo que lo tapa. */
  setSilhouette(visible: boolean): void {
    for (const ghost of this.ghosts) ghost.visible = visible;
  }

  /** Copia lisa de cada pieza, movida por los mismos huesos y colgada de ella: si se oculta, se oculta. */
  private shade(mats: Materials): void {
    const pieces: THREE.Mesh[] = [];
    this.model!.traverse((node) => { if (node instanceof THREE.Mesh) pieces.push(node); });
    this.ghosts = pieces.map((piece) => {
      let ghost: THREE.Mesh;
      if (piece instanceof THREE.SkinnedMesh) {
        const twin = new THREE.SkinnedMesh(piece.geometry, mats.silhouette);
        twin.bind(piece.skeleton, piece.bindMatrix);
        ghost = twin;
      } else ghost = new THREE.Mesh(piece.geometry, mats.silhouette);
      ghost.name = 'silhouette';
      ghost.renderOrder = 1;
      ghost.frustumCulled = false;
      ghost.visible = false;
      piece.renderOrder = 2;
      // Al agacharse o trepar, la cabeza se sale de la esfera con la que se decide si está en pantalla.
      piece.frustumCulled = false;
      piece.add(ghost);
      return ghost;
    });
  }

  attachModel(model: THREE.Group, mats: Materials): void {
    this.source = model;
    this.mats = mats;
    for (const child of this.root.children) child.visible = false;
    this.dress(this.outfit);
    // El arma ya puede seguir al hueso del codo en espacio del jugador.
    this.root.add(this.weaponHolder);
  }

  private readonly shaders = new KeptShaders();

  /** Cambia de ropa o de peinado: rehace la figura a partir del modelo sin vestir. */
  dress(outfit: Outfit): void {
    this.outfit = outfit;
    if (!this.source || !this.mats) return;
    if (this.model) {
      this.root.remove(this.model);
      this.slings.undress();
      discard(this.model, this.shaders);
      // Las manos cerradas son copias de esta figura.
      this.hands.slice(1).forEach((geometry) => geometry.dispose());
    }
    const { mats } = this;
    const model = cloneSkinned(this.source) as THREE.Group;
    model.name = 'person';
    dressFigure(model, outfit);
    this.crown = crownOf(model);
    // Recién vestido está de pie: mochila y armas largas, a la espalda.
    this.bagOn = true;
    this.slings.sit(false);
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
    this.load = this.mats ? new Carried(model, this.mats).measure() : null;
    if (this.hauling) this.load?.show('sack', true);
    if (this.gadget && this.gadget !== 'drink') this.load?.show('phone', true);
    attachArms(this.hold, model);
    const hand = model.getObjectByName('Hand');
    if (hand instanceof THREE.SkinnedMesh) {
      const bones = hand.skeleton.bones.map((bone) => bone.name);
      this.handMesh = hand;
      const both = curlHands(hand.geometry, bones, ['Left', 'Right']);
      this.hands = [hand.geometry, curlHands(hand.geometry, bones, ['Right']), both, dropHands(hand.geometry, bones, ['Right']), dropHands(both, bones, ['Right']), dropHands(hand.geometry, bones, ['Left', 'Right'])];
    }
    this.hold.modelled = this.handMesh !== null;
    this.gripSkin.color.set(outfit.gloves ? GLOVE : SKIN).multiply(new THREE.Color(outfit.gloves ? 0xffffff : outfit.skin));
    this.shade(mats);
    this.slings.dress(model, outfit);
  }

  private readonly marks = Array.from({ length: 6 }, () => new THREE.Vector3());

  /** Dónde tiene el pecho, la cadera, las rodillas y los pies, en el mapa. Siempre los mismos objetos. */
  get outline(): readonly THREE.Vector3[] {
    const { rig, marks } = this;
    this.root.updateMatrixWorld(true);
    (['HeadPivot', 'Hips', 'KneeLeft', 'KneeRight', 'FootLeft', 'FootRight'] as const).forEach((name, i) => {
      const node = rig[name];
      if (node) marks[i]!.setFromMatrixPosition(node.matrixWorld);
      else marks[i]!.copy(this.root.position);
    });
    // Del cuello para abajo: la cara se ve.
    marks[0]!.lerp(marks[1]!, 0.3);
    return marks;
  }

  /** Una figura aparte vestida así, para compilarla antes de que haga falta. */
  sample(outfit: Outfit): THREE.Object3D | null {
    if (!this.source) return null;
    const model = cloneSkinned(this.source);
    dressFigure(model, outfit);
    return model;
  }

  /** Lo que lleva puesto. */
  get clothes(): Outfit {
    return this.outfit;
  }

  /** Agua en la ropa y el pelo, de 0 a 1: se oscurecen y brillan. La piel se queda como está. */
  soak(level: number): void {
    this.model?.traverse((node) => {
      if (!(node instanceof THREE.Mesh) || node.name === 'silhouette' || SKIN_PARTS.has(node.name) || !(node.material instanceof THREE.MeshStandardMaterial)) return;
      const { material } = node;
      const dry = (material.userData.dry ??= { color: material.color.clone(), roughness: material.roughness }) as { color: THREE.Color; roughness: number };
      material.color.copy(dry.color).multiplyScalar(1 - 0.5 * level);
      material.roughness = dry.roughness + (0.34 - dry.roughness) * level;
    });
  }

  /** Hacia dónde manipula algo con las manos, o `null`. */
  workAt: { dx: number; dz: number } | null = null;
  /** Lo hace agachado, a ras de suelo. */
  stooped = false;
  private stoop = 0;
  /** Paso de baile en curso; andar lo corta. */
  dancing: 'dance' | 'groove' | 'jump' | null = null;
  private rhythm = 0;
  private step: Gesture = 'dance';
  /** Lo que hace por su cuenta al rato de estar quieto, y lo que falta para que empiece o acabe. */
  private fidget: Gesture | null = null;
  private fidgetIn = FIRST_FIDGET_S;
  /** Segundos que le quedan de alargar la mano. */
  private handing = 0;

  /** Da algo en mano a quien tiene delante. */
  give(seconds: number): void {
    this.handing = seconds;
  }

  private load: Carried | null = null;
  private hauling = false;

  /** Lleva un saco al hombro. */
  set haul(on: boolean) {
    if (on === this.hauling) return;
    this.hauling = on;
    this.load?.show('sack', on);
  }

  get haul(): boolean {
    return this.hauling;
  }

  /** Móvil en la mano: mirándolo, en la oreja o haciendo una foto. También, las manos en alto. */
  private gadget: 'phone' | 'call' | 'film' | 'handsup' | 'drink' | null = null;
  /** El vaso que lleva y por dónde va el sorbo, de 0 a 1. */
  private glass: 'beer' | 'wine' | 'tumbler' | 'shot' | null = null;
  private sip = 0;
  /** Lo que se tambalea, de 0 a 1. */
  reel = 0;

  toast(glass: typeof this.glass, sip: number): void {
    if (glass !== this.glass && this.glass) this.load?.show(this.glass, false);
    this.glass = glass;
    this.sip = sip;
  }

  private gadgetWeight = 0;
  private lastGadget: 'phone' | 'call' | 'film' | 'handsup' | 'drink' = 'phone';

  handset(use: 'phone' | 'call' | 'film' | 'handsup' | 'drink' | null): void {
    if (use === this.gadget) return;
    this.gadget = use;
    if (use) this.lastGadget = use;
    if (!use) this.load?.show('phone', false);
  }

  /** Lo que mueve el gesto se mezcla con lo que ya hiciera el cuerpo, para sacarlo y guardarlo sin saltos. */
  private poseHandset(dt: number): void {
    const out = this.gadget !== null && !this.handling;
    this.load?.show('phone', out && this.gadget !== 'handsup' && this.gadget !== 'drink');
    if (this.glass) this.load?.show(this.glass, out && this.gadget === 'drink');
    this.gadgetWeight = approach(this.gadgetWeight, out ? 1 : 0, 9, dt);
    if (this.gadgetWeight < 0.02) return;
    for (const [bone, turn] of Object.entries(gesturePose(this.lastGadget, this.lastGadget === 'drink' ? this.sipTime() : this.time).bones)) {
      if (this.through && this.lastGadget === 'drink' && bone === 'HeadPivot') continue;
      const node = this.rig[bone as keyof typeof this.rig];
      if (!node || !turn || (this.lastGadget !== 'film' && this.lastGadget !== 'handsup' && bone.endsWith('Left'))) continue;
      const before = node.quaternion.clone();
      this.poseRig(bone as keyof typeof this.rig, ...turn);
      node.quaternion.slerp(before, 1 - this.gadgetWeight);
    }
  }

  /** Por dónde va el gesto de beber. Desde los ojos no se sube del todo: el vaso se comería la imagen. */
  private sipTime(): number {
    if (this.sip <= 0) return 0;
    const t = 0.6 + 2.3 * this.sip;
    if (!this.through) return t;
    return this.sip < 0.5 ? Math.min(t, 0.93) : Math.max(t, 2.56);
  }

  /** Bebido: el tronco se va a los lados y la cabeza cuelga. */
  private poseReel(): void {
    const k = this.reel;
    const [a, b] = [Math.sin(this.time * 1.5), Math.sin(this.time * 1.1 + 0.8)];
    this.rig.TorsoPivot?.rotateZ(0.13 * k * a);
    this.rig.TorsoPivot?.rotateX(-0.1 * k * (0.5 + 0.5 * b));
    this.rig.HeadPivot?.rotateZ(-0.16 * k * b);
    this.rig.HeadPivot?.rotateX(-0.12 * k);
  }

  /** Parado, se vuelve hacia aquí: con quien habla. */
  heed: { dx: number; dz: number } | null = null;

  /** Golpe cuerpo a cuerpo de `seconds`; se encara a donde se ataca. */
  attack(seconds = 0.28): void {
    this.attackFor = seconds;
    this.attackTime = seconds;
    this.aimLock = seconds + 0.25;
    this.hold.attack(seconds);
  }

  /** Disparo: retroceso, y el arma se queda en alto un momento. */
  fire(): void {
    this.attackFor = 0.14;
    this.attackTime = 0.14;
    this.aimLock = 0.9;
    this.hold.fire();
  }

  private readonly face = new Countenance(3, 0.5, 0.55);

  /** Parpadeo, labios y ánimo; va aparte de `update` porque también cuenta sentado o en el suelo. */
  express(dt: number, feeling: Feeling): void {
    if (!this.model) return;
    this.face.update(dt, feeling);
    setExpression(this.model, this.face);
  }

  /** Sacudida al recibir un impacto que empuja hacia (dx, dz). */
  hurt(dx: number, dz: number): void {
    this.flinch = 1;
    this.flinchX = dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw);
    this.flinchZ = dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw);
  }

  /** Cae muerto en la dirección del golpe. */
  die(dx: number, dz: number): void {
    if (this.falling) {
      // Ya estaba en el suelo: no se levanta.
      delete this.falling.slide;
      return;
    }
    if (this.vaulting) {
      // Lo pillan a medio salto: acaba en el lado que le quede más cerca.
      const { t, from: a, to: b } = this.vaulting;
      this.position.set(t < 0.5 ? a.x : b.x, t < 0.5 ? a.y : b.y, t < 0.5 ? a.z : b.z);
      this.vaulting = null;
      this.jumpHeight = 0;
    }
    this.rolling = null;
    this.hurt(dx, dz);
    // El frente es −Z: empujar hacia −Z tira de frente.
    const back = this.flinchZ > 0 ? -1 : 1;
    const yaw = Math.hypot(dx, dz) > 0.1 ? Math.atan2(-dx * back, -dz * back) : this.yaw;
    this.crouching = false;
    this.duck = 0;
    this.falling = { t: 0, back, side: this.flinchX > 0 ? -1 : 1, yaw };
    this.putAside();
    this.velocity.set(0, 0);
  }

  /** Un coche lo tira al suelo; se levanta solo. */
  knock(dx: number, dz: number, speed: number): void {
    // El golpe que lo mata también lo lanza, pero de ese no se levanta.
    const dead = this.falling !== null;
    if (this.falling && this.falling.t > 0) return;
    if (!dead) this.die(dx, dz);
    this.falling!.slide = { vx: dx * speed, vz: dz * speed, rest: dead ? Infinity : 1 };
  }

  /** Metros que baja el pecho por ir agachado. */
  get low(): number {
    return DUCK.chest * this.duck;
  }

  get fallen(): boolean {
    return this.falling !== null;
  }

  /** Por el suelo o a medio salto: no puede hacer otra cosa. */
  get tied(): boolean {
    return this.falling !== null || this.vaulting !== null || this.rolling !== null;
  }

  private fall(dt: number, world: CollisionWorld): void {
    const f = this.falling!;
    if (f.slide) {
      const s = f.slide;
      const px = this.position.x;
      const pz = this.position.z;
      const reach = this.perched ? this.position.y + PERCH_STEP : undefined;
      // A trozos cortos, para no saltarse un muro delgado.
      const parts = Math.max(1, Math.ceil((Math.hypot(s.vx, s.vz) * dt) / 0.12));
      for (let i = 0; i < parts; i += 1) {
        const nx = this.position.x + (s.vx * dt) / parts;
        const nz = this.position.z + (s.vz * dt) / parts;
        if (!world.collide(nx, this.position.z, PLAYER.radius, this.floor, reach)) this.position.x = nx;
        if (!world.collide(this.position.x, nz, PLAYER.radius, this.floor, reach)) this.position.z = nz;
      }
      const drag = Math.exp(-3 * dt);
      s.vx *= drag;
      s.vz *= drag;
      // Los coches solo van por la calle: basta con el terreno, sin caer por los cortes.
      const ground = world.groundAt(this.position.x, this.position.z);
      if (this.perched) {
        this.position.y = supportAt(world, this.position.x, this.position.z, PLAYER.radius, this.floor, ground, this.position.y);
        this.perched = this.position.y > ground + 0.05;
      } else if (Math.abs(ground - world.groundAt(px, pz)) > MAX_STEP) {
        this.position.x = px;
        this.position.z = pz;
        s.vx = s.vz = 0;
      } else this.position.y = ground;
      if (f.t >= 1) s.rest -= dt;
    }
    const rising = f.slide !== undefined && f.slide.rest <= 0;
    if (f.t === 0 && !rising && this.model && !f.rag) f.rag = this.release(this.model);
    f.t = rising ? f.t - dt / 0.95 : Math.min(1, f.t + dt / 0.62);
    if (f.t <= 0) {
      this.falling = null;
      if (this.model) this.model.rotation.set(0, 0, 0);
      this.weaponHolder.visible = this.hasWeapon;
      return;
    }
    if (f.rag && this.model) {
      this.root.position.copy(this.position);
      if (!rising) {
        const held = f.slide !== undefined && Math.hypot(f.slide.vx, f.slide.vz) > 0.8;
        f.rag.update(dt, this.position.x, this.position.z, held, {
          ground: (x, z, y) => {
            if (!this.perched && world.restAt) return world.restAt(x, z, y);
            const ground = this.floor > 0 && !this.perched ? this.position.y : world.groundAt(x, z) + this.floor * FLOOR_M;
            return this.perched ? supportAt(world, x, z, 0.04, this.floor, ground, this.position.y) : ground;
          },
          blocked: (x, z, y, thick) => world.collide(x, z, thick, this.floor, y) || (world.railBlocks?.(x, z, y, thick) ?? false),
        });
        this.jumpHeight = 0;
        this.showHands(0);
        return;
      }
      // Se levanta desde donde ha quedado, boca abajo o boca arriba.
      const { x, z, prone } = f.rag.lying();
      f.back = prone ? 1 : -1;
      f.yaw = Math.atan2(-x * f.back, -z * f.back);
      f.lying = new Lying(this.model, this.bones()).turned(f.yaw - this.root.rotation.y);
      this.yaw = f.yaw;
      f.rag = undefined;
      f.t = 1;
    }
    this.yaw += Math.atan2(Math.sin(f.yaw - this.yaw), Math.cos(f.yaw - this.yaw)) * (1 - Math.exp(-9 * dt));
    this.jumpHeight = Math.max(0, this.jumpHeight - 5 * dt);
    this.root.position.copy(this.position);
    this.root.position.y += this.jumpHeight;
    this.root.rotation.set(0, this.yaw, 0);
    const pose = fallPose(f.t, f.back, f.side);
    for (const name of Object.keys(pose.bones) as BoneName[]) this.poseRig(name, ...pose.bones[name]!);
    this.showHands(0);
    if (this.model) {
      this.model.rotation.set(-pose.lean, 0, 0);
      this.model.position.set(0, pose.y, hipShift(pose.lean) * this.model.scale.y);
      const w = Math.min(1, Math.max(0, (f.t - 0.45) / 0.55));
      f.lying?.blend(w * w * (3 - 2 * w));
    }
  }

  private bones(): Rig {
    return new Map(Object.entries(this.rig).map(([name, node]) => [name, { node, rest: this.rigRestRotations.get(name)! }]));
  }

  /** Suelta el cuerpo, con el empujón del coche o del disparo. */
  private release(model: THREE.Object3D): Ragdoll {
    const { slide } = this.falling!;
    this.root.position.copy(this.position);
    this.root.position.y += this.jumpHeight;
    const [dx, dz] = [this.flinchX * Math.cos(this.yaw) + this.flinchZ * Math.sin(this.yaw), -this.flinchX * Math.sin(this.yaw) + this.flinchZ * Math.cos(this.yaw)];
    const speed = slide ? Math.hypot(slide.vx, slide.vz) : 0;
    const rag = new Ragdoll(model, this.bones(), new THREE.Vector3(slide?.vx ?? this.velocity.x, slide ? 0.6 + speed * 0.3 : 0, slide?.vz ?? this.velocity.y));
    if (slide) {
      rag.push('legs', slide.vx * 0.3, 0.4, slide.vz * 0.3);
      rag.push('head', -slide.vx * 0.3, 0, -slide.vz * 0.3);
    } else rag.push('torso', dx * 2, 0.2, dz * 2);
    return rag;
  }

  /** Dónde tiene los ojos. */
  eyes(out: THREE.Vector3): THREE.Vector3 {
    const head = this.rig.HeadPivot;
    if (!head) return out.copy(this.position).setY(this.position.y + 1.6);
    this.root.updateWorldMatrix(true, false);
    head.updateWorldMatrix(true, false);
    out.setFromMatrixPosition(head.matrixWorld);
    // Los ojos quedan sobre el cuello y algo por delante, en los ejes del cuerpo.
    out.add(this.eyeAt.set(0, 0.13, -0.1).applyQuaternion(this.root.quaternion));
    return out;
  }

  /** Desde sus ojos no se ve su propia cabeza. */
  behead(on: boolean): void {
    this.slings.eyes(on);
    this.rig.HeadPivot?.scale.setScalar(on ? 1e-4 : 1);
  }

  private readonly eyeAt = new THREE.Vector3();
  /** Desvío, altura y avance de la cámara respecto a los pies, en los ejes del cuerpo. */
  readonly eyeRise = { x: 0, y: 1.6, z: -0.1 };

  /** Se vuelve hacia un rumbo sin andar, para mirarse en el mostrador. */
  turnTo(dx: number, dz: number): void {
    this.yaw = Math.atan2(-dx, -dz);
    this.lastYaw = this.yaw;
    this.root.rotation.y = this.yaw;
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

  private readonly slings = new Slings(this.weaponHolder, (model) => this.pass(model), (id) => this.arm(id));

  /** Las armas que lleva encima, cada una en su hueco. */
  wear(places: Places): void {
    this.slings.carry(places);
  }

  /** Empuña un arma de las que lleva, o guarda la que tenga con `null`. */
  setWeapon(id: string | null): void {
    this.slings.take(id);
  }

  /** Se cuelga un arma que acaba de coger. */
  sling(id: string): void {
    this.slings.collect(id);
  }

  /** Está sacando o guardando un arma: aún no puede usarla. */
  get handling(): boolean {
    return this.slings.busy;
  }

  /** Cuerpo colocado por la cadera fuera del paso normal: sentado, tumbado. `position` sigue donde estaba de pie. */
  settle(at: Placed, dt: number): void {
    this.model?.scale.setScalar(1);
    this.yaw = this.lastYaw = at.yaw;
    this.root.quaternion.setFromAxisAngle(UPWARD, at.yaw).multiply(SPIN.setFromAxisAngle(ACROSS, at.lean));
    this.root.position.set(0, -HIP_M, 0).applyQuaternion(this.root.quaternion);
    this.root.position.x += at.x;
    this.root.position.y += at.y;
    this.root.position.z += at.z;
    this.velocity.set(0, 0);
    this.putAside();
    this.shoulder(false);
    this.showHands(0);
    this.rideBones(at.bones as ReturnType<typeof boardPose>);
    this.fadePose(dt);
  }

  /** Deja de estar colocado y vuelve a andar desde donde está, sin perder la planta. */
  rise(): void {
    this.keepPose(0.25);
    this.root.rotation.set(0, this.yaw, 0);
    this.root.position.copy(this.position);
    this.velocity.set(0, 0);
    this.shoulder(true);
    this.weaponHolder.visible = this.hasWeapon;
  }

  /** El arma deja de verse en la mano mientras hace otra cosa. */
  private putAside(): void {
    this.slings.settle();
    this.weaponHolder.visible = false;
  }

  /** En la mano, pero de paso: la mueve el gesto. */
  private pass(model: THREE.Group | null): void {
    this.weaponHolder.clear();
    model?.traverse((node) => { node.renderOrder = 2; });
    if (model) this.weaponHolder.add(model);
    this.weaponHolder.visible = model !== null;
    this.hasWeapon = false;
    this.hold.equip(null, null);
  }

  /** Ya en la mano y lista. */
  private arm(id: string | null): void {
    const hold = id ? weaponHold(id) : null;
    const model = id ? createWeaponModel(id) : null;
    this.weaponHolder.clear();
    if (model && hold) {
      model.traverse((node) => { node.renderOrder = 2; });
      this.weaponHolder.add(model);
      if (hold.shape) {
        for (const side of ['Left', 'Right'] as const) {
          const mesh = this.gripMeshes[side];
          mesh.geometry = gripHand(String(model.userData.weaponId), hold.shape, side);
          mesh.scale.setScalar(SCALE);
          mesh.renderOrder = 2;
          mesh.castShadow = true;
          mesh.updateMorphTargets();
          const wrist = this.wristMeshes[side];
          wrist.renderOrder = 2;
          wrist.castShadow = true;
          wrist.frustumCulled = false;
          this.weaponHolder.add(mesh, wrist);
        }
      }
      this.muzzleOffset.set(0, hold.muzzle[0], hold.muzzle[1]);
      this.ejectOffset.set(0.02, hold.eject[0], hold.eject[1]);
    }
    this.hasWeapon = model !== null;
    this.weaponHolder.visible = this.hasWeapon;
    this.hold.equip(model ? hold : null, model);
    this.hold.settle();
  }

  /** Las manos siguen al arma que se está guardando o sacando. */
  private passAlong(dt: number): void {
    const reach = this.slings.drive(dt, this.root);
    if (!reach) return;
    const other = reach.lead === 'Right' ? 'Left' : 'Right';
    this.hold.touch(other, reach.helpAt, reach.helpWeight);
    this.hold.touch(reach.lead, reach.leadAt, reach.leadWeight);
    this.showHands(reach.lead === 'Right' && reach.helpWeight < 0.3 ? 1 : 2);
  }

  /** Posición de la boca del cañón en coordenadas de mundo. */
  muzzleWorld(out: THREE.Vector3): THREE.Vector3 {
    this.weaponHolder.updateWorldMatrix(true, false);
    return this.weaponHolder.localToWorld(out.copy(this.muzzleOffset));
  }

  /** Ventana por la que salta la vaina, en coordenadas de mundo. */
  ejectWorld(out: THREE.Vector3): THREE.Vector3 {
    this.weaponHolder.updateWorldMatrix(true, false);
    return this.weaponHolder.localToWorld(out.copy(this.ejectOffset));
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

  /**
   * Se sube a lo que tenga delante: un coche, un banco, un muro. Corriendo, lo estrecho lo salta y sigue.
   * Si no hay nada, da un salto. Devuelve false si ya está en el aire.
   */
  jump(world?: CollisionWorld): boolean {
    if (this.falling) return false;
    if (this.crouching) {
      // Agachado, lo primero es ponerse de pie.
      this.crouching = false;
      return false;
    }
    // Al salirse de un borde aún se llega a tiempo de saltar.
    const late = this.jumpHeight > 0 && !this.hopped && this.airborne < LATE_S;
    if (this.vaulting || this.rolling || this.crouch > 0 || ((this.jumpHeight > 0.001 || this.jumpV !== 0) && !late)) {
      this.early = EARLY_S;
      return false;
    }
    this.early = 0;
    if (world && this.over(world, false)) return true;
    const pace = this.velocity.length();
    this.lead = Math.sin(this.phase) >= 0;
    this.hopRun = THREE.MathUtils.smoothstep(pace, 1.2, 4.2);
    // De carrera se despega ya; parado, primero se flexionan las rodillas.
    if (pace > 2 || late) this.takeOff();
    else this.crouch = CROUCH_S;
    return true;
  }

  private takeOff(): void {
    this.crouch = 0;
    this.jumpV = JUMP_V;
    this.hopped = true;
    this.airborne = LATE_S;
  }

  /** Busca algo que saltar o a lo que subirse hacia donde se va; con `grab`, en pleno salto y desde la altura que ya se lleva. */
  private over(world: CollisionWorld, grab: boolean): boolean {
    const pace = this.velocity.length();
    // Pegado a una tapia se resbala a lo largo de ella: cuenta antes hacia dónde se empuja que hacia dónde se va.
    const ways = [...(this.push ? [this.push] : []), ...(grab ? [] : [pace > 0.5 ? [this.velocity.x / pace, this.velocity.y / pace] as const : [-Math.sin(this.yaw), -Math.cos(this.yaw)] as const])];
    const { x, y, z } = this.position;
    const feet = y + this.jumpHeight;
    const over = (dx: number, dz: number): Vault | null => {
      const found = this.floor === 0 && !this.perched ? vaultAhead(world, x, z, dx, dz) : null;
      return found && feet > y ? { ...found, from: { x, y: feet, z }, top: Math.max(0.2, found.top - (feet - y)), time: found.time * 0.85 } : found;
    };
    const onto = (dx: number, dz: number): Vault | null => mountAhead(world, x, z, dx, dz, this.floor, feet);
    for (const [dx, dz] of ways) {
      const vault = from(y, () => {
        const across = over(dx, dz);
        // Empujando hacia ello se quiere pasar; parado delante, subirse. A lo alto y ancho, de paseo, también.
        const pass = across && this.push && crossable({ ...across, pace }) && (across.top <= VAULT_TOP || pace > RUN_PACE);
        return pass ? across : onto(dx, dz) ?? across;
      });
      if (!vault || (grab && vault.top > GRAB_M)) continue;
      this.begin(vault, dx, dz, pace, feet);
      return true;
    }
    return false;
  }

  private begin(vault: Vault, dx: number, dz: number, pace: number, feet: number): void {
    this.lead = Math.sin(this.phase) >= 0;
    this.vaulting = { ...atPace(vault, pace), t: 0, yaw: Math.atan2(-dx, -dz), pace };
    this.position.y = feet;
    this.jumpHeight = this.jumpV = this.crouch = this.airborne = 0;
    this.hopped = false;
    this.putAside();
    this.keepPose(0.13);
  }

  /** Algo tirado en el suelo por delante: lo pasa levantando los pies o, corriendo, de una zancada. */
  private wade(world: CollisionWorld, pace: number): boolean {
    if (!this.push || this.floor !== 0 || this.perched || !world.wade) return false;
    const { x, y, z } = this.position;
    const [dx, dz] = this.push;
    if (!world.wade(x + dx * 0.12, z + dz * 0.12, PLAYER.radius)) return false;
    const vault = vaultAhead(world, x, z, dx, dz);
    if (!vault || vault.top > 0.7) return false;
    this.begin({ ...vault, wade: true, time: 0.55 + 0.45 * Math.hypot(vault.to.x - x, vault.to.z - z) }, dx, dz, pace, y);
    return true;
  }

  /** Voltereta al caer de alto. */
  private rolling: { t: number; yaw: number; pace: number } | null = null;
  get tumbling(): boolean {
    return this.rolling !== null;
  }

  private tumble(dt: number, world: CollisionWorld): void {
    const r = this.rolling!;
    r.t = Math.min(1, r.t + dt / ROLL_S);
    const [nx, nz] = [this.position.x - Math.sin(r.yaw) * r.pace * dt, this.position.z - Math.cos(r.yaw) * r.pace * dt];
    if (!world.collide(nx, nz, PLAYER.radius, this.floor) && Math.abs(world.groundAt(nx, nz) - this.position.y) < MAX_STEP) {
      this.position.x = nx;
      this.position.z = nz;
      if (this.floor === 0) this.position.y = world.groundAt(nx, nz);
    }
    this.yaw = this.lastYaw = r.yaw;
    this.root.position.copy(this.position);
    this.root.rotation.set(0, this.yaw, 0);
    const { bones, roll, turn, y, centre } = rollPose(r.t);
    for (const name of Object.keys(this.rig) as (keyof typeof this.rig)[]) this.poseRig(name, ...(bones[name] ?? [0, 0, 0]));
    if (this.model) {
      this.model.rotation.set(-turn, 0, roll);
      // Gira alrededor del ovillo, no de los pies.
      const pivot = this.rollAt.set(0, centre, -0.12);
      this.model.position.copy(pivot).applyEuler(this.model.rotation).negate();
      this.model.position.y += y;
      this.model.position.z -= 0.12;
    }
    this.fadePose(dt);
    this.showHands(0);
    if (r.t < 1) return;
    this.keepPose(0.16);
    this.rolling = null;
    if (this.model) {
      this.model.rotation.set(0, 0, 0);
      this.model.position.set(0, 0, 0);
    }
    this.weaponHolder.visible = this.hasWeapon;
    const pace = this.push ? r.pace : 0;
    this.velocity.set(-Math.sin(r.yaw) * pace, -Math.cos(r.yaw) * pace);
    this.lastPace = pace;
    this.dip = 0.5;
    this.plant();
  }
  private readonly rollAt = new THREE.Vector3();

  /** Lo que venga después arranca desde la postura de ahora. */
  blend(seconds: number): void {
    this.keepPose(seconds);
  }

  /** Guarda la postura de ahora para llegar a la siguiente sin un salto. */
  private keepPose(seconds: number): void {
    for (const [name, node] of Object.entries(this.rig)) {
      const kept = this.before.get(name);
      if (kept) kept.copy(node.quaternion);
      else this.before.set(name, node.quaternion.clone());
    }
    this.beforeAt = { y: this.model?.position.y ?? 0, roll: this.model?.rotation.z ?? 0 };
    this.fade = this.fadeFor = seconds;
  }

  private fadePose(dt: number): void {
    if (this.fade <= 0) return;
    this.fade = Math.max(0, this.fade - dt);
    const k = this.fade / this.fadeFor;
    const old = k * k * (3 - 2 * k);
    for (const [name, node] of Object.entries(this.rig)) {
      const kept = this.before.get(name);
      if (kept) node.quaternion.slerp(kept, old);
    }
    if (!this.model) return;
    this.model.position.y += (this.beforeAt.y - this.model.position.y) * old;
    this.model.rotation.z += (this.beforeAt.roll - this.model.rotation.z) * old;
  }

  get jumpHeightNow(): number {
    return this.jumpHeight;
  }

  /** 0 en reposo; de 0 a 1 mientras dura un golpe o disparo. */
  get attackProgress(): number {
    return this.attackTime > 0 ? 1 - this.attackTime / this.attackFor : 0;
  }

  /** Hacia dónde mira el cuerpo (radianes; 0, a −Z). */
  get heading(): number {
    return this.yaw;
  }

  /** Velocidad sobre el suelo (m/s). */
  get pace(): number {
    return this.velocity.length();
  }

  get stepPhase(): number {
    return this.phase;
  }

  private crown = 1.77;

  /** Cómo se acomoda bajo el techo de ese coche. */
  private fitIn(mount: Mount): Fit {
    return fitSeat(mount.model, mount.seat.y, this.crown);
  }

  /** Sentado al volante: sigue a la carrocería, con piernas y brazos doblados. */
  sit(mount: Mount, steer = 0): void {
    this.crouching = false;
    this.duck = 0;
    const { root: car, seat } = mount;
    const bike = mount.model.bike !== undefined;
    this.shoulder(bike);
    if (!bike) this.helm(false);
    car.updateWorldMatrix(true, false);
    const fit = this.fitIn(mount);
    car.localToWorld(this.root.position.copy(seat).setY(seat.y + fit.drop));
    this.model?.scale.setScalar(fit.scale);
    // El modelo mira a −Z y el coche a +Z.
    this.root.quaternion.copy(car.quaternion).multiply(HALF_TURN);
    this.yaw = car.rotation.y + Math.PI;
    if (this.model) this.model.position.set(0, 0, 0);
    this.putAside();
    this.showHands(2);
    if (bike) {
      this.rideBones(mount.ridePose(1, steer));
      return;
    }
    this.poseRig('Hips');
    this.poseRig('TorsoPivot', 0.12);
    this.poseRig('HeadPivot', -0.1);
    for (const side of ['Left', 'Right'] as const) {
      const s = side === 'Left' ? 1 : -1;
      this.poseRig(`Leg${side}`, 1.72);
      this.poseRig(`Knee${side}`, -0.55);
      this.poseRig(`Foot${side}`, -0.75);
      // Las manos, en el volante: al girar, una sube y la otra baja.
      const turn = s * steer * 0.3;
      this.poseRig(`Arm${side}`, 1.12 - turn, 0, s * -0.12);
      this.poseRig(`Elbow${side}`, 0.63 + Math.abs(turn) * 0.3);
    }
  }

  /** Mochila a la espalda; sentado se quita de en medio. */
  private shoulder(on: boolean): void {
    if (this.bagOn === on) return;
    this.bagOn = on;
    this.slings.sit(!on);
    this.root.traverse((node) => {
      if (node.name === 'piece-backpack') node.visible = on;
    });
  }

  private bagOn = true;
  private helmet: THREE.Object3D | null = null;

  /** Casco: con él puesto, el sombrero o la gorra se guardan, y el pelo que no cuelga va aplastado dentro. */
  helm(on: boolean, tone = this.tone): void {
    const head = this.rig.HeadPivot;
    if (!head || (on === this.helmeted && (!on || tone === this.tone)) || (!on && !this.helmet)) return;
    if (this.helmet?.parent !== head || tone !== this.tone) {
      this.helmet?.removeFromParent();
      this.helmet = helmetFor(head, tone);
      this.tone = tone;
    }
    this.helmet.visible = on;
    this.flatten(on);
  }

  /** Lleva el casco puesto. */
  get helmeted(): boolean {
    return this.helmet?.visible === true && this.helmet.parent === this.rig.HeadPivot;
  }

  get helmetTone(): number {
    return this.tone;
  }

  private tone = 1;
  private flat = false;
  /** El pelo y el gorro, aplastados dentro del casco. */
  private flatten(on: boolean): void {
    if (on === this.flat) return;
    this.flat = on;
    this.model?.traverse((node) => {
      if (!/^(Hat|Cap|Beanie|Hair|Quiff|Curls|Tied|Bun)$/.test(node.name)) return;
      if (on) {
        node.userData.worn = node.visible;
        node.visible = false;
      } else if (node.userData.worn) node.visible = true;
    });
  }

  /** Casco que va de mano en mano, entre el asiento y la cabeza. */
  private loose: { mesh: THREE.Object3D; tone: number } | null = null;
  private stowHelmet(): void {
    if (this.loose) this.loose.mesh.visible = false;
    this.flatten(this.helmeted);
  }

  /** Poniéndose el casco (`t` de 0 a `DON_S`) o quitándoselo, al revés. `rest`, dónde se coge o se deja; con `low`, en el suelo. */
  workHelmet(stand: THREE.Vector3, dx: number, dz: number, t: number, tone: number, rest: (at: THREE.Vector3, turned: THREE.Quaternion) => void, dt: number, low = false): void {
    const head = this.rig.HeadPivot;
    const body = this.model;
    if (!head || !body) return;
    const work = helmetWork(t);
    this.standAt(stand, dx, dz, dt);
    this.showHands(work.grip > 0.5 ? 2 : 0);
    this.rideBones(work.pose);
    if (low) this.squat(1.75 * Math.max(0, 1 - work.way));
    const on = work.way >= 2.99;
    if (on) {
      this.helm(true, tone);
      if (this.loose) this.loose.mesh.visible = false;
    } else {
      this.helm(false);
      if (this.loose?.mesh.parent !== body || this.loose.tone !== tone) {
        this.loose?.mesh.removeFromParent();
        this.loose = { mesh: helmetFor(body, tone), tone };
      }
      this.loose.mesh.visible = true;
      this.flatten(t > CAP_S);
    }
    carryHelmet(on ? this.loose?.mesh ?? this.helmet! : this.loose!.mesh, body, head, work.way, rest, this.palms);
    for (const side of ['Left', 'Right'] as const) this.hold.touch(side, this.palms[side], work.grip);
    if (work.strap > 0) this.hold.touch('Right', head.localToWorld(this.palms.Right.set(0.03, 0, -0.15)), work.strap);
  }
  private readonly palms = { Left: new THREE.Vector3(), Right: new THREE.Vector3() };

  /** Pone de pie una moto tirada, con las manos en `grips`. */
  liftBike(stand: THREE.Vector3, dx: number, dz: number, { pose, squat, up, grip }: ReturnType<typeof liftWork>, grips: Record<'Left' | 'Right', THREE.Vector3>, dt: number): void {
    this.standAt(stand, dx, dz, dt);
    this.showHands(grip > 0.5 ? 2 : 0);
    this.rideBones(pose);
    this.squat(1.6 * squat);
    // Los pasos que da al empujarla.
    const walk = Math.sin(up * Math.PI * 2) * 0.4;
    if (squat < 0.4) for (const [side, s] of [['Left', 1], ['Right', -1]] as const) {
      this.poseRig(`Leg${side}`, s * walk);
      this.poseRig(`Knee${side}`, -Math.max(0, s * walk) * 0.8);
    }
    this.root.updateWorldMatrix(true, true);
    for (const side of ['Left', 'Right'] as const) this.hold.touch(side, grips[side], grip);
  }

  /** Flexiona las rodillas sin mover los pies del suelo. */
  private squat(k: number): void {
    if (k < 0.01) return;
    const { bones, drop } = landing(k);
    for (const side of ['Left', 'Right'] as const) for (const part of ['Leg', 'Knee', 'Foot'] as const) this.poseRig(`${part}${side}`, ...bones[`${part}${side}`]!);
    if (this.model) this.model.position.y = -drop;
  }

  /** Plantado en `stand`, girándose hacia `dx, dz`, con el arma guardada. */
  private standAt(stand: THREE.Vector3, dx: number, dz: number, dt: number): void {
    this.model?.scale.setScalar(1);
    const turn = Math.atan2(-dx, -dz) - this.yaw;
    this.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-14 * dt));
    this.root.position.copy(stand);
    this.root.rotation.set(0, this.yaw, 0);
    this.putAside();
  }

  /** Mano al tirador de la puerta, de 0 a 1, mirando al coche. */
  reachDoor(dx: number, dz: number, part: number, dt: number, haul?: 1 | -1): void {
    this.model?.scale.setScalar(1);
    const turn = Math.atan2(-dx, -dz) - this.yaw;
    this.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-14 * dt));
    this.root.position.copy(this.position);
    this.root.rotation.set(0, this.yaw, 0);
    this.putAside();
    this.holdTool(null);
    this.showHands(haul && part > 0.2 && part < 0.8 ? 2 : 0);
    this.rideBones(haul ? haulPose(part, haul) : handlePose(part));
  }

  /** Manos a la obra en una puerta o un portón: plantado en `stand`, de cara al coche, y cada mano en su punto del mundo. */
  workDoor(stand: THREE.Vector3, dx: number, dz: number, pose: ReturnType<typeof boardPose>, grips: Partial<Record<'Left' | 'Right', THREE.Vector3>>, weight: number | Readonly<Record<'Left' | 'Right', number>>, dt: number, tool = false): void {
    const pull = typeof weight === 'number' ? { Left: weight, Right: weight } : weight;
    this.standAt(stand, dx, dz, dt);
    this.showHands(Math.max(pull.Left, pull.Right) > 0.5 ? 2 : 0);
    this.rideBones(pose);
    this.fadePose(dt);
    this.root.updateWorldMatrix(true, true);
    for (const side of ['Left', 'Right'] as const) if (grips[side]) this.hold.touch(side, grips[side]!, pull[side]);
    this.holdTool(tool ? (grips.Left ? 'Left' : 'Right') : null);
  }

  private tool: THREE.Group | null = null;
  /** Una palanqueta corta en el puño, para la luna. */
  private holdTool(side: 'Left' | 'Right' | null): void {
    const palm = side && this.hold.palm(side);
    if (!palm) {
      this.tool?.removeFromParent();
      return;
    }
    if (!this.tool) {
      this.tool = new THREE.Group();
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.26, 8), new THREE.MeshStandardMaterial({ color: 0x2c2f33, roughness: 0.45, metalness: 0.8 }));
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.013, 0.07, 6), bar.material);
      tip.position.set(0, 0.135, 0.024);
      tip.rotation.x = 1.1;
      for (const part of [bar, tip]) part.castShadow = true;
      this.tool.add(bar, tip);
    }
    if (this.tool.parent !== palm.bone) palm.bone.add(this.tool);
    this.tool.position.copy(palm.at);
    // Cruzada en el puño, con la punta hacia delante.
    this.tool.quaternion.setFromAxisAngle(SIDEWAYS, -1.15);
  }

  /** Entre la calle (`p` 0, en `at`, mirando a `dx, dz`) y el asiento (`p` 1). */
  climb(mount: Mount, at: THREE.Vector3, dx: number, dz: number, p: number, pull?: THREE.Vector3): void {
    const { root: car, seat } = mount;
    const bike = mount.model.bike !== undefined;
    this.shoulder(bike || p < 0.3);
    if (!bike) this.helm(false);
    const { across, sink, turn } = mount.ridePlace(p);
    car.updateWorldMatrix(true, false);
    const fit = this.fitIn(mount);
    const to = car.localToWorld(this.root.position.copy(seat).setY(seat.y + fit.drop));
    this.model?.scale.setScalar(1 + (fit.scale - 1) * across);
    this.root.position.set(at.x + (to.x - at.x) * across, at.y + (to.y - at.y) * sink, at.z + (to.z - at.z) * across);
    const seated = car.quaternion.clone().multiply(HALF_TURN);
    this.root.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-dx, -dz)).slerp(seated, turn);
    // De la calle al asiento, la altura de los pies no cuenta para la cámara.
    this.position.set(this.root.position.x, at.y, this.root.position.z);
    this.yaw = Math.atan2(-dx, -dz);
    this.velocity.set(0, 0);
    this.putAside();
    this.showHands(p > 0.6 && p <= 1 ? 2 : 0);
    const left = (at.x - car.position.x) * Math.cos(car.rotation.y) - (at.z - car.position.z) * Math.sin(car.rotation.y) >= 0;
    this.rideBones(mount.ridePose(p, 0, 0, left ? 1 : -1));
    this.holdTool(null);
    // Ya sentado, tira del asa hasta que la puerta da el portazo.
    const drag = Math.min(1, Math.max(0, (p - 0.66) / 0.1)) * Math.min(1, Math.max(0, (0.97 - p) / 0.09));
    if (pull && drag > 0) {
      this.root.updateWorldMatrix(true, true);
      this.hold.touch(left ? 'Left' : 'Right', pull, drag * drag * (3 - 2 * drag));
    }
  }

  /** De viaje en autobús: sentado o andando por el pasillo. `at` va en ejes de `car`. */
  travel(car: THREE.Object3D, at: { x: number; y: number; z: number; yaw: number; sit: boolean; pace: number; stoop?: number }, ground: number, dt: number): void {
    this.model?.scale.setScalar(1);
    car.updateWorldMatrix(true, false);
    car.localToWorld(this.root.position.set(at.x, at.y, at.z));
    this.root.quaternion.copy(car.quaternion).multiply(SPIN.setFromAxisAngle(UPWARD, at.yaw + Math.PI));
    this.position.set(this.root.position.x, ground, this.root.position.z);
    this.yaw = car.rotation.y + at.yaw + Math.PI;
    this.velocity.set(0, 0);
    this.putAside();
    this.shoulder(!at.sit);
    this.showHands(0);
    this.phase += (at.pace * dt * Math.PI) / gaitStep(1.2, 0);
    if (at.sit) {
      const { bones, drop } = gesturePose('sit', this.phase);
      this.rideBones(bones as ReturnType<typeof boardPose>);
      this.model?.position.set(0, -drop, 0);
      return;
    }
    const { bones, drop } = crouched(bodyPose(this.phase, 1.2, 0, at.pace > 0 ? 1 : 0, 0, null), at.stoop ?? 0);
    this.rideBones(bones as ReturnType<typeof boardPose>);
    this.model?.position.set(0, -drop, 0);
  }

  private rideBones(pose: ReturnType<typeof boardPose>): void {
    if (this.model) this.model.position.set(0, 0, 0);
    for (const name of Object.keys(this.rig) as (keyof typeof this.rig)[]) this.poseRig(name, ...((pose as Record<string, [number, number, number] | undefined>)[name] ?? [0, 0, 0]));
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

  /** Manos modeladas sobre el arma. */
  private readonly gripSkin = new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.94 });
  private readonly gripMeshes = { Left: new THREE.Mesh(undefined, this.gripSkin), Right: new THREE.Mesh(undefined, this.gripSkin) };

  /** Muñecas que se doblan entre esas manos y la manga. */
  private readonly wristMeshes = { Left: new THREE.Mesh(wristSkin(), this.gripSkin), Right: new THREE.Mesh(wristSkin(), this.gripSkin) };

  /** 0 abiertas, 1 puño derecho, 2 los dos; sin la derecha y con la izquierda abierta (3) o cerrada (4), y sin ninguna (5). */
  private showHands(closed: 0 | 1 | 2 | 3 | 4 | 5): void {
    const shape = this.hands[closed];
    if (this.handMesh && shape && this.handMesh.geometry !== shape) {
      this.handMesh.geometry = shape;
      for (const node of this.handMesh.children) if (node.name === 'silhouette') (node as THREE.Mesh).geometry = shape;
    }
  }

  /** Un fotograma del salto de una valla. */
  private leap(dt: number): void {
    const v = this.vaulting!;
    v.t = Math.min(1, v.t + dt / v.time);
    const at = vaultAt(v, v.t);
    // Al subirse a algo, lo que cuenta es la altura que ya lleva.
    this.position.set(at.x, v.onto ? at.y : v.t < 0.5 ? v.from.y : v.to.y, at.z);
    // La cámara sigue a los pies de verdad, no al suelo de uno u otro lado.
    this.jumpHeight = at.y - this.position.y;
    this.yaw += Math.atan2(Math.sin(v.yaw - this.yaw), Math.cos(v.yaw - this.yaw)) * (1 - Math.exp(-16 * dt));
    this.lastYaw = this.yaw;
    this.root.position.set(at.x, at.y, at.z);
    this.root.rotation.set(0, this.yaw, 0);
    const { bones, roll, drop = 0 } = v.onto ? mountPose(v, v.t) : overPose(v, v.t, this.lead);
    for (const name of Object.keys(this.rig) as (keyof typeof this.rig)[]) this.poseRig(name, ...(bones[name] ?? [0, 0, 0]));
    if (this.model) {
      this.model.position.set(0, -drop, 0);
      this.model.rotation.z = roll;
    }
    this.fadePose(dt);
    this.showHands(0);
    // Las manos, clavadas donde se apoyan mientras el cuerpo pasa.
    const [sin, cos] = [-Math.sin(v.yaw), -Math.cos(v.yaw)];
    const hands = Object.entries(plants(v, v.t)) as ['Left' | 'Right', Plant][];
    if (hands.length > 0) this.root.updateWorldMatrix(true, true);
    for (const [side, { along, across, y, weight }] of hands) {
      this.hold.touch(side, this.palms[side].set(v.from.x + sin * along - cos * across, v.from.y + y, v.from.z + cos * along + sin * across), weight);
    }
    if (v.t < 1) return;
    this.keepPose(0.2);
    if (this.model) this.model.rotation.z = 0;
    this.vaulting = null;
    this.jumpHeight = 0;
    this.weaponHolder.visible = this.hasWeapon;
    // Sigue con el impulso que traía.
    this.perched = v.onto === true;
    const pace = !this.push ? 0 : v.onto ? Math.min(v.pace, 1.8) : v.pace;
    this.velocity.set(-Math.sin(v.yaw) * pace, -Math.cos(v.yaw) * pace);
    this.lastPace = pace;
    // Subido, ya ha encajado el salto en cuclillas; andando por encima no hay caída.
    this.dip = v.onto || ['wade', 'step'].includes(moveOf(v)) ? 0 : Math.min(1, (pace < RUN_PACE ? 0.55 : 0.3) + Math.max(0, v.from.y - v.to.y) * 0.3);
    this.plant();
    this.onStep?.(1);
  }

  /** Al tocar suelo corriendo, pisa con la pierna que iba delante y sigue la zancada. */
  private plant(): void {
    const at = this.lead ? Math.PI / 2 : Math.PI * 1.5;
    this.phase += Math.atan2(Math.sin(at - this.phase), Math.cos(at - this.phase));
  }

  /** En el aire o encima de algo: cae hasta lo que tenga debajo, sea el suelo o el techo de un coche. */
  private hang(world: CollisionWorld, ground: number, feet: number, dt: number): void {
    const under = supportAt(world, this.position.x, this.position.z, PLAYER.radius, this.floor, ground, feet);
    const drop = feet - under;
    const falling = this.jumpHeight > 0 || this.jumpV !== 0;
    this.position.y = under;
    const was = this.perched;
    this.perched = under > ground + 0.05;
    if (was && !this.perched) this.unwedge(world);
    if (!falling && drop < 0.14) {
      // Pegado a la chapa, que sube y baja: los pies la siguen sin saltos.
      this.position.y = drop < 0 ? Math.min(under, feet + 5 * dt) : under;
      return;
    }
    this.airborne += dt;
    this.jumpHeight = Math.max(0, drop) + this.jumpV * dt;
    this.jumpV -= 13.5 * dt;
    if (this.jumpHeight > 0 || this.jumpV > 0) {
      this.jumpHeight = Math.max(0.001, this.jumpHeight);
      return;
    }
    this.onStep?.(1);
    // De muy alto y corriendo no hay piernas que lo aguanten: rueda.
    if (-this.jumpV > ROLL_V && this.velocity.length() > 2 && this.push && !this.perched) {
      this.rolling = { t: 0, yaw: Math.atan2(-this.velocity.x, -this.velocity.y), pace: Math.min(4.6, this.velocity.length()) };
      this.jumpHeight = this.jumpV = this.airborne = this.hopRun = this.air = 0;
      this.hopped = false;
      this.putAside();
      this.keepPose(0.1);
      return;
    }
    // De carrera la caída se la lleva la zancada; parado, se encaja con las rodillas.
    this.dip = Math.min(1.3, (0.85 - 0.45 * this.hopRun) + Math.max(0, -this.jumpV - JUMP_V) * 0.12);
    if (this.hopRun > 0.5) this.plant();
    this.jumpHeight = this.jumpV = this.airborne = this.hopRun = 0;
    this.hopped = false;
    // Si ha pisado el canto con el pie algo bajo, termina de subirse; no aparece arriba.
    this.position.y = Math.min(under, feet + 5 * dt);
  }

  /** Quieto con medio pie fuera, se mete hacia el centro de lo que pisa. */
  private center(world: CollisionWorld, feet: number, dt: number): void {
    const { x, z } = this.position;
    let [dx, dz] = [0, 0];
    for (let i = 0; i < 8; i += 1) {
      const [c, s] = [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)];
      const [px, pz] = [x + c * 0.18, z + s * 0.18];
      if (world.collide(px, pz, 0.05, this.floor, feet - 0.1) && !world.collide(px, pz, 0.05, this.floor, feet + PERCH_STEP)) [dx, dz] = [dx + c, dz + s];
    }
    const len = Math.hypot(dx, dz);
    if (len < 0.1) return;
    const [nx, nz] = [x + (dx / len) * 0.9 * dt, z + (dz / len) * 0.9 * dt];
    if (!this.stopped(world, nx, this.position.z, feet + PERCH_STEP)) this.position.x = nx;
    if (!this.stopped(world, this.position.x, nz, feet + PERCH_STEP)) this.position.z = nz;
  }

  /** Lo que se suma a la zancada: el aire, la caída, el arrancón y el frenazo. */
  private carry(move: number, dt: number): void {
    const pace = this.velocity.length();
    const change = dt > 0 ? (pace - this.lastPace) / dt / PLAYER.accel : 0;
    this.lastPace = pace;
    const push = THREE.MathUtils.clamp(change, -1, 1) * (this.aiming ? 0.3 : 1);
    this.surge = approach(this.surge, push, Math.abs(push) > Math.abs(this.surge) ? 15 : 5, dt);
    this.air = approach(this.air, this.jumpHeight > 0 ? 1 : 0, this.jumpHeight > 0 ? 18 : 13, dt);
    this.dip *= Math.exp(-6.5 * dt);
    const add = (bones: ReturnType<typeof jumpPose>, weight = 1): void => {
      for (const [bone, turn] of Object.entries(bones)) {
        const node = this.rig[bone as keyof typeof this.rig];
        if (!node || !turn) continue;
        this.rigDelta.setFromEuler(this.rigEuler.set(turn[0] * weight, turn[1] * weight, turn[2] * weight));
        node.quaternion.multiply(this.rigDelta);
      }
    };
    if (Math.abs(this.surge) > 0.02) add(surgeBones(this.surge));
    const bend = Math.max(this.dip * (1 - 0.65 * move), this.crouch > 0 ? 0.85 * (1 - this.crouch / CROUCH_S) : 0);
    if (bend > 0.02) {
      const { bones, drop } = landing(bend);
      add(bones);
      if (this.model) this.model.position.y -= drop;
    }
    if (this.air > 0.02) {
      for (const [bone, turn] of Object.entries(jumpPose(this.jumpV, this.hopRun, this.lead))) {
        const node = this.rig[bone as keyof typeof this.rig];
        if (!node || !turn) continue;
        const now = node.quaternion.clone();
        this.poseRig(bone as keyof typeof this.rig, ...turn);
        node.quaternion.slerpQuaternions(now, node.quaternion.clone(), this.air);
      }
    }
  }

  /**
   * ¿Cabe y se puede pisar ahí? La escalera es una rampa: un escalón demasiado alto, o un hueco demasiado hondo, no se cruza
   * andando; y en planta baja tampoco se suben cortes del terreno, ni se bajan los que son altos. En alto solo estorba lo que pasa de `reach`.
   */
  private passable(world: CollisionWorld, x: number, z: number, reach: number | undefined): boolean {
    if (this.stopped(world, x, z, reach)) return false;
    const ramp = this.rampAt(world, x, z);
    if (ramp !== null) return reach === undefined ? Math.abs(ramp - this.position.y) <= 0.4 : ramp <= reach;
    if (this.floor !== 0) return true;
    const ground = world.groundAt(x, z);
    if (reach !== undefined) return ground <= reach;
    const rise = ground - world.groundAt(this.position.x, this.position.z);
    return rise <= MAX_STEP && rise >= -DROP_M;
  }

  /** En alto, las piernas se arriman más a lo bajo que el cuerpo a una pared. */
  private stopped(world: CollisionWorld, x: number, z: number, reach: number | undefined): boolean {
    if (!this.perched || reach === undefined) return world.collide(x, z, PLAYER.radius, this.floor, reach);
    return world.collide(x, z, SLIM, this.floor, reach) || world.collide(x, z, PLAYER.radius, this.floor, reach + 0.8);
  }

  /** Recién caído al lado de algo, se aparta lo justo para no quedar encajado. */
  private unwedge(world: CollisionWorld): void {
    const { x, z } = this.position;
    if (!world.collide(x, z, PLAYER.radius, this.floor)) return;
    for (let far = 0.04; far <= 1.2; far += 0.04) {
      for (let i = 0; i < 12; i += 1) {
        const [nx, nz] = [x + Math.cos((i * Math.PI) / 6) * far, z + Math.sin((i * Math.PI) / 6) * far];
        if (world.collide(nx, nz, PLAYER.radius, this.floor)) continue;
        this.position.x = nx;
        this.position.z = nz;
        return;
      }
    }
  }

  /** Encima de un banco, un coche o un muro, cada pie en lo suyo y nunca dentro de un respaldo. */
  private perchedFooting(world: CollisionWorld, dt: number): Footing | null {
    if (!this.perched || this.jumpHeight > 0) {
      this.perchFooting?.reset();
      return null;
    }
    const { x, y, z } = this.position;
    if (Math.abs(this.treadsFor.y - y) > 0.02 || this.time > this.treadsFor.until || this.treads.size > 2000) {
      this.treads.clear();
      this.treadsFor = { y, until: this.time + 0.25 };
    }
    this.perchFooting ??= new Footing((px, pz) => {
      const [i, j] = [Math.round(px * 40), Math.round(pz * 40)];
      const key = i * 1048576 + j;
      let h = this.treads.get(key);
      if (h === undefined) {
        h = supportAt(this.perchWorld!, i / 40, j / 40, 0.03, this.floor, this.position.y - 0.35, this.position.y);
        this.treads.set(key, h);
      }
      return h;
    });
    this.perchWorld = world;
    const way = this.yaw + this.stride;
    return this.perchFooting.place(x, y, z, -Math.sin(way), -Math.cos(way), dt, false);
  }

  private perchWorld: CollisionWorld | null = null;

  /** Parado ante un banco, un bordillo alto o un murete, sube un pie y descansa en él con la rodilla doblada. */
  private propFoot(world: CollisionWorld, idle: boolean, dt: number): void {
    const p = this.prop;
    if (!idle) p.wait = 0;
    const before = p.wait;
    p.wait += idle ? dt : 0;
    if (!idle) p.found = false;
    else if (before < 0.7 && p.wait >= 0.7) p.found = this.findProp(world);
    p.weight = approach(p.weight, p.found ? 1 : 0, p.found ? 5 : 11, dt);
    if (p.weight < 0.02) return;
    const k = p.weight;
    // Sube el pie antes de adelantarlo, y al bajarlo al revés.
    const leg = legTo(p.ahead * THREE.MathUtils.smoothstep(k, 0.3, 1), p.rise * THREE.MathUtils.smoothstep(k, 0, 0.7));
    const blend = THREE.MathUtils.smoothstep(k, 0, 0.15);
    for (const [bone, x] of [['LegRight', leg.hip], ['KneeRight', leg.knee], ['FootRight', leg.foot]] as const) {
      const node = this.rig[bone];
      if (!node) continue;
      const from = node.quaternion.clone();
      this.poseRig(bone, x);
      node.quaternion.slerpQuaternions(from, node.quaternion.clone(), blend);
    }
  }

  private findProp(world: CollisionWorld): boolean {
    const { x, y, z } = this.position;
    const [fx, fz] = [-Math.sin(this.yaw), -Math.cos(this.yaw)];
    const at = (d: number): [number, number] => [x + fx * d - fz * 0.1, z + fz * d + fx * 0.1];
    for (let edge = 0.2; edge < 0.44; edge += 0.03) {
      if (!world.collide(...at(edge), 0.02, this.floor, y + 0.16)) continue;
      const tops = [0.05, 0.13, 0.24].map((d) => supportAt(world, ...at(edge + d), 0.05, this.floor, y, y + 0.28));
      const rise = Math.max(...tops) - y;
      if (rise < 0.16 || tops.some((t) => t < y + rise - 0.04) || this.taken?.(...at(edge + 0.1))) return false;
      this.prop.ahead = edge + 0.1;
      this.prop.rise = rise;
      return true;
    }
    return false;
  }

  private onSteps(world: CollisionWorld): boolean {
    return world.stepsAt?.(this.position.x, this.position.z) || this.rampAt(world) !== null;
  }

  /** Cerca de una escalera, el suelo peldaño a peldaño; si no, `null`. */
  private stairFooting(world: CollisionWorld, dt: number): Footing | null {
    const { x, y, z } = this.position;
    if (this.jumpHeight > 0 || !world.treadAt || !world.nearStairs?.(x, z)) {
      this.footing?.reset();
      return null;
    }
    this.footing ??= new Footing((px, pz, py) => world.treadAt!(px, pz, py));
    const way = this.yaw + this.stride;
    return this.footing.place(x, y, z, -Math.sin(way), -Math.cos(way), dt, this.onSteps(world));
  }

  /** Andar, correr y estar quieto; el arma se superpone después. */
  private poseBody(speed: number, run: number, move: number, strafing: boolean, dt: number, world: CollisionWorld): void {
    let stride = 0;
    if (strafing) {
      const angle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
      stride = angle(Math.atan2(-this.velocity.x, -this.velocity.y) - this.yaw);
      if (Math.abs(stride) > 1.82) stride = angle(stride + Math.PI);
    }
    this.stride = approach(this.stride, stride, 12, dt);
    // Con la cámara en los ojos no se echa adelante: metería la cara en la pared.
    const pose = ducked(bodyPose(this.phase, speed, run, move, this.time, this.perchedFooting(world, dt) ?? this.stairFooting(world, dt), this.workAt || this.hasWeapon ? 0 : 1 - this.rhythm), this.duck, this.through ? 0.3 : 1);
    // Se inclina hacia dentro de la curva, más cuanto más corre.
    const turn = dt > 0 ? Math.atan2(Math.sin(this.yaw - this.lastYaw), Math.cos(this.yaw - this.lastYaw)) / dt : 0;
    this.lastYaw = this.yaw;
    const bank = THREE.MathUtils.clamp(turn * speed * 0.008, -0.16, 0.16) * (strafing ? 0 : 1);
    this.bank = approach(this.bank, bank, 7, dt);
    for (const name of Object.keys(pose.bones) as BoneName[]) {
      const [x, y, z] = pose.bones[name];
      // Con una funda al cinto, ese brazo va algo más abierto.
      const open = name === 'ArmRight' ? -this.slings.clear(1) : name === 'ArmLeft' ? this.slings.clear(-1) : 0;
      this.poseRig(name, x, y, z + open);
    }
    const [, hipYaw, hipRoll] = pose.bones.Hips;
    const [lean, chestYaw, chestRoll] = pose.bones.TorsoPivot;
    this.poseRig('Hips', 0, hipYaw + this.stride, hipRoll + this.bank * 0.4);
    // Al apuntar, el pecho no se balancea: mira al objetivo.
    const steady = this.aiming || this.aimLock > 0 || (this.through && this.hasWeapon);
    const twist = this.hold.twist;
    const f = this.flinch;
    this.poseRig(
      'TorsoPivot', lean - f * 0.3 * this.flinchZ, (steady ? -hipYaw : chestYaw) - this.stride + twist + f * 0.35 * this.flinchX,
      chestRoll + this.bank * 0.6 - f * 0.2 * this.flinchX,
    );
    const [nod, headYaw, headRoll] = pose.bones.HeadPivot;
    this.poseRig('HeadPivot', steady ? -lean * 0.75 : nod, (steady ? 0 : headYaw) - twist, headRoll);
    if (this.model) this.model.position.set(pose.sway, -pose.drop, 0);
  }

  /** Agachado ante la cerradura, con las dos manos en ella. */
  /** De rodillas, con una mano yendo y viniendo sobre el lomo. */
  private poseStoop(): void {
    const { bones, drop } = gesturePose('kneel', this.time);
    if (this.model) this.model.position.y -= drop * this.stoop;
    for (const [bone, turn] of Object.entries(bones)) {
      const node = this.rig[bone as keyof typeof this.rig];
      if (!node || !turn) continue;
      const from = node.quaternion.clone();
      const stroke = bone === 'ArmRight' ? Math.sin(this.time * 5) * 0.16 : 0;
      this.poseRig(bone as keyof typeof this.rig, turn[0] + stroke, turn[1], turn[2]);
      node.quaternion.slerpQuaternions(from, node.quaternion.clone(), this.stoop);
    }
  }

  /** Al rato de estar quieto se estira, se peina, bosteza… y sigue a lo suyo. */
  private fiddle(free: boolean, dt: number): void {
    if (!free) {
      this.fidget = null;
      this.fidgetIn = FIRST_FIDGET_S;
      return;
    }
    this.fidgetIn -= dt;
    if (this.fidgetIn > 0) return;
    if (this.fidget) {
      this.fidget = null;
      this.fidgetIn = 5 + Math.random() * 7;
      return;
    }
    const next = FIDGETS.filter((name) => name !== this.step);
    this.fidget = next[Math.floor(Math.random() * next.length)]!;
    this.fidgetIn = this.fidget === 'stretch' ? 6 : 3.2 + Math.random() * 1.6;
  }

  /** El cuerpo entero al compás, entrando y saliendo sin saltos. */
  private poseDance(): void {
    const { bones, drop } = gesturePose(this.step, this.time);
    if (this.model) this.model.position.y -= drop * this.rhythm;
    for (const [bone, turn] of Object.entries(bones)) {
      const node = this.rig[bone as keyof typeof this.rig];
      if (!node || !turn) continue;
      const from = node.quaternion.clone();
      this.poseRig(bone as keyof typeof this.rig, ...turn);
      node.quaternion.slerpQuaternions(from, node.quaternion.clone(), this.rhythm);
    }
  }

  private poseWork(): void {
    const fiddle = Math.sin(this.time * 9) * 0.05 + Math.sin(this.time * 23) * 0.025;
    this.poseRig('TorsoPivot', -0.42);
    this.poseRig('HeadPivot', 0.12, fiddle * 0.6);
    this.poseRig('ArmLeft', 0.95, 0.28);
    this.poseRig('ArmRight', 0.95 + fiddle, -0.28);
    this.poseRig('ElbowLeft', 0.75);
    this.poseRig('ElbowRight', 0.75 - fiddle * 2);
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
  private rampAt(world: CollisionWorld, x = this.position.x, z = this.position.z): number | null {
    const ramp = world.stairHeightAt(x, z, this.position.y);
    if (ramp === null) return null;
    if (ramp > this.position.y + PLAYER.height - 0.15) return null;
    return ramp;
  }

  update(dt: number, input: MoveInput, basis: MoveBasis, world: CollisionWorld): void {
    // En el aire manda la altura de los pies: al bajarse de un puente ya no se está sobre él.
    from(this.position.y + this.jumpHeight, () => this.advance(dt, input, basis, world));
  }

  private advance(dt: number, input: MoveInput, basis: MoveBasis, world: CollisionWorld): void {
    // En un coche bajo va algo encogido.
    this.model?.scale.setScalar(1);
    const frameDt = Math.min(Math.max(dt, 0), 0.05);
    if (this.falling) {
      this.fall(frameDt, world);
      return;
    }
    if (this.vaulting) {
      const [vx, vz] = [basis.forward.x * input.z + basis.right.x * input.x, basis.forward.z * input.z + basis.right.z * input.x];
      const pushing = Math.hypot(vx, vz);
      this.push = pushing > 0.1 ? [vx / pushing, vz / pushing] : null;
      this.early = Math.max(0, this.early - frameDt);
      this.leap(frameDt);
      return;
    }
    if (this.rolling) {
      const [vx, vz] = [basis.forward.x * input.z + basis.right.x * input.x, basis.forward.z * input.z + basis.right.z * input.x];
      const pushing = Math.hypot(vx, vz);
      this.push = pushing > 0.1 ? [vx / pushing, vz / pushing] : null;
      this.tumble(frameDt, world);
      return;
    }
    if (this.early > 0) {
      this.early -= frameDt;
      if (this.jumpHeight === 0 && this.jumpV === 0) this.jump(world);
    }
    if (this.crouch > 0 && (this.crouch -= frameDt) <= 0) this.takeOff();
    this.flinch *= Math.exp(-7 * frameDt);
    this.attackTime = Math.max(0, this.attackTime - frameDt);
    this.aimLock = Math.max(0, this.aimLock - frameDt);
    // Correr lo pone de pie; pero quien se agacha a la carrera, con la tecla aún pulsada, se queda agachado hasta que la suelte.
    if (!input.run) this.winded = false;
    else if (!this.crouching) this.winded = true;
    const sprint = input.run && !(this.crouching && this.winded);
    if (this.crouching && (this.aloft || this.workAt || this.jumpHeight > 0 || (sprint && (input.x !== 0 || input.z !== 0)))) this.crouching = false;
    this.duck = approach(this.duck, this.crouching ? 1 : 0, 9, frameDt);
    if (this.duck < 0.004) this.duck = 0;
    const speed = (sprint ? PLAYER.run : PLAYER.walk) * (input.speedScale ?? 1) * (1 - 0.42 * this.duck)
      // En los peldaños se va algo más despacio.
      * (this.onSteps(world) ? (this.floor > 0 || world.contains(this.position.x, this.position.z) ? 0.62 : 0.8) : 1);
    const dir = new THREE.Vector3()
      .addScaledVector(basis.forward, input.z)
      .addScaledVector(basis.right, input.x);
    if (dir.lengthSq() > 1) dir.normalize();
    const want = dir.length();
    this.push = want > 0.1 ? [dir.x / want, dir.z / want] : null;
    const targetX = dir.x * speed;
    const targetZ = dir.z * speed;
    const changeX = targetX - this.velocity.x;
    const changeZ = targetZ - this.velocity.y;
    const changeLength = Math.hypot(changeX, changeZ);
    const flying = this.jumpHeight > 0;
    const maxChange = PLAYER.accel * (this.aloft ? 4 : flying ? (want > 0.1 ? AIR_GRIP : 0) : 1) * frameDt;
    const scale = changeLength > maxChange && changeLength > 0 ? maxChange / changeLength : 1;
    this.velocity.x += changeX * scale;
    this.velocity.y += changeZ * scale;
    if (dir.lengthSq() === 0 && this.velocity.length() < 0.025) this.velocity.set(0, 0);
    const velocitySq = this.velocity.lengthSq();
    const moving = velocitySq > 0.01;

    const feet = this.position.y + this.jumpHeight;
    /** En alto solo estorba lo que sigue por encima de los pies. */
    const above = this.perched || this.jumpHeight > 0 || this.jumpV !== 0;
    const reach = above ? feet + PERCH_STEP : undefined;
    if (above && want < 0.1 && this.perched) this.center(world, feet, frameDt);
    let bumped = false;
    if (moving) {
      const px = this.position.x;
      const pz = this.position.z;
      const [goX, goZ] = [this.velocity.x * frameDt, this.velocity.y * frameDt];
      const free = (dx: number, dz: number): boolean => this.passable(world, px + dx, pz + dz, reach);
      if (free(goX, goZ)) {
        this.position.x += goX;
        this.position.z += goZ;
      } else {
        bumped = true;
        // Primero se arrima hasta tocar y luego resbala con lo que le queda de paso: así de frente no se escurre a un lado.
        let part = 0;
        for (let bit = 0.5; bit > 0.01; bit /= 2) if (free(goX * (part + bit), goZ * (part + bit))) part += bit;
        const [atX, atZ, left] = [goX * part, goZ * part, 1 - part];
        const along = slide((dx, dz) => free(atX + dx, atZ + dz), goX * left, goZ * left);
        this.position.x += atX + (along?.dx ?? 0);
        this.position.z += atZ + (along?.dz ?? 0);
        if (along) {
          this.velocity.set(along.dx, along.dz).divideScalar(left * frameDt);
        } else this.velocity.set(0, 0);
      }
      if (bumped && !above) {
        if (this.wade(world, Math.sqrt(velocitySq))) {
          this.leap(0);
          return;
        }
        // Le han dejado algo encima: se aparta lo justo para poder andar.
        if (world.collide(px, pz, PLAYER.radius, this.floor)) this.unwedge(world);
      }
      // En pleno salto topa con algo: si llega arriba, se agarra y sube.
      if (bumped && flying && this.hopped && this.push && this.over(world, true)) {
        this.leap(0);
        return;
      }

      // Un paso (media fase) avanza lo mismo que abren las piernas: así no patinan.
      const pace = this.velocity.length();
      // Marcha atrás: al apuntar hacia el lado contrario al que se camina.
      const back = -this.velocity.x * Math.sin(this.yaw) - this.velocity.y * Math.cos(this.yaw) < -0.25 * pace;
      const steps = footfalls(this.phase);
      if (!this.aloft && !flying) this.phase += ((back ? -1 : 1) * frameDt * pace * Math.PI) / (gaitStep(pace, this.runBlend) * (1 - 0.25 * this.duck) * (this.footing?.shrink ?? 1));
      if (footfalls(this.phase) !== steps && this.jumpHeight === 0) this.onStep?.((0.35 + 0.4 * this.runBlend) * (1 - 0.7 * this.duck));
    }
    this.time += frameDt;

    // Orientación: al apuntar o atacar manda el cursor; si no, la velocidad.
    const facingAim = this.through || this.aiming || this.attackTime > 0 || this.aimLock > 0;
    const targetYaw = this.workAt
      ? Math.atan2(-this.workAt.dx, -this.workAt.dz)
      : facingAim
      ? Math.atan2(-this.aimDirX, -this.aimDirZ)
      // Parado contra algo sigue mirando hacia donde empuja.
      : moving && (this.push || this.velocity.lengthSq() > 0.01)
        ? this.velocity.lengthSq() > 0.01 ? Math.atan2(-this.velocity.x, -this.velocity.y) : Math.atan2(-this.push![0], -this.push![1])
        : this.heed ? Math.atan2(-this.heed.dx, -this.heed.dz) : null;
    if (targetYaw !== null) {
      let delta = targetYaw - this.yaw;
      while (delta > Math.PI) delta -= Math.PI * 2;
      while (delta < -Math.PI) delta += Math.PI * 2;
      this.yaw += delta * (this.through && !this.workAt ? 1 : Math.min(1, dt * (facingAim ? 22 : 14)));
      this.root.rotation.y = this.yaw;
    }

    // Altura: rampa de escalera, forjado de la planta o terreno.
    const ramp = this.rampAt(world);
    const inside = world.contains(this.position.x, this.position.z);
    const ground = world.groundAt(this.position.x, this.position.z);
    const floorY = ground + this.floor * FLOOR_M + (this.floor > 0 ? 0.04 : 0);
    const target = ramp !== null ? ramp : inside ? floorY : ground;
    if (above) this.hang(world, target, feet, frameDt);
    else {
      // Una cuesta se sigue al paso; lo que se suaviza es el bordillo. Si no, corriendo cuesta arriba iría hundido.
      const rise = target - this.trod.y;
      const went = Math.hypot(this.position.x - this.trod.x, this.position.z - this.trod.z);
      if (went < 0.5 && Math.abs(rise) <= went * STEEPEST) this.position.y += rise;
      if (this.position.y - target > MAX_STEP) {
        // Se ha salido de un borde: a caer.
        this.jumpHeight = this.position.y - target;
        this.position.y = target;
        this.lead = Math.sin(this.phase) >= 0;
        this.hopRun = THREE.MathUtils.smoothstep(this.velocity.length(), 1.2, 4.2);
      } else {
        this.position.y += (target - this.position.y) * (1 - Math.exp(-20 * dt));
        if (Math.abs(target - this.position.y) < 0.002) this.position.y = target;
      }
    }
    this.trod.set(this.position.x, target, this.position.z);
    // La planta sale de la altura de los pies sobre la solería del edificio.
    if (!this.perched) this.floor = inside ? Math.max(0, Math.floor((this.position.y - ground + 0.35) / FLOOR_M)) : 0;

    this.root.position.copy(this.position);
    this.root.position.y += this.jumpHeight;
    const speedNow = this.aloft ? 0 : this.velocity.length();
    this.tilt = approach(this.tilt, this.aloft ? -Math.min(1.1, this.velocity.length() * 0.055) : 0, 6, frameDt);
    this.root.rotation.set(this.tilt, this.yaw, 0, 'YXZ');

    const running = THREE.MathUtils.smoothstep(speedNow, PLAYER.walk * 1.15, PLAYER.run * 0.9);
    this.runBlend = approach(this.runBlend, running, 6, frameDt);
    this.moveBlend = approach(this.moveBlend, moving && !this.aloft ? 1 : 0, 12, frameDt);
    const run = this.runBlend;
    const move = this.moveBlend;
    const swing = 0.5 * move;
    this.legL.rotation.x = Math.sin(this.phase) * swing;
    this.legR.rotation.x = -Math.sin(this.phase) * swing;
    this.armL.rotation.x = -Math.sin(this.phase) * swing * 0.8;
    this.armR.rotation.x = Math.sin(this.phase) * swing * 0.8;
    if (this.attackTime > 0) {
      const progress = this.attackProgress;
      this.armR.rotation.x -= Math.sin(progress * Math.PI) * 1.25;
      this.armR.rotation.z = -Math.sin(progress * Math.PI) * 0.32;
    } else {
      this.armR.rotation.z = 0;
    }
    this.torso.position.y = 0.74 + Math.abs(Math.sin(this.phase)) * (moving ? 0.018 : 0.004);
    this.torso.rotation.x = moving ? -0.06 : 0;
    this.head.position.y = this.torso.position.y + 0.58;
    const frame = { dt: frameDt, aiming: this.aiming || this.aimLock > 0 || (this.through && this.hasWeapon), pitch: this.gaze, eye: this.through ? { ...this.eyeRise, sight: this.aiming } : null, swing: Math.sin(this.phase), move, low: (DUCK.hips + (DUCK.chest - DUCK.hips) * (this.through ? 0.3 : 1)) * this.duck };
    this.hold.advance(frame);
    this.poseBody(speedNow, run, move, facingAim && moving, frameDt, world);
    if (!this.aloft) this.carry(move, frameDt);
    this.stoop = approach(this.stoop, this.workAt && this.stooped && !moving ? 1 : 0, 9, frameDt);
    if (moving || this.hasWeapon) this.dancing = null;
    const free = !moving && !this.handling && this.duck === 0 && !this.dancing && !this.aloft && !this.hasWeapon && !this.aiming && !this.gadget && !this.hauling && !this.workAt && !this.heed && this.attackTime <= 0 && this.flinch < 0.1;
    this.fiddle(free, frameDt);
    // Un gesto acaba antes de que empiece otro distinto.
    this.handing = moving || this.hasWeapon ? 0 : Math.max(0, this.handing - frameDt);
    const wanted = this.dancing ?? (this.handing > 0 ? 'give' : this.fidget);
    const ready = wanted !== null && (wanted === this.step || this.rhythm < 0.05 || this.dancing !== null || this.handing > 0);
    if (wanted && ready) this.step = wanted;
    this.rhythm = approach(this.rhythm, ready ? 1 : 0, moving || this.hasWeapon ? 14 : this.dancing ? 6 : 4, frameDt);
    if (this.rhythm > 0.02) this.poseDance();
    if (this.stoop > 0.02) this.poseStoop();
    else if (this.workAt && !moving) this.poseWork();
    else if (this.hauling) for (const [bone, turn] of Object.entries(gesturePose('haul', this.time).bones)) if (turn) this.poseRig(bone as keyof typeof this.rig, ...turn);
    this.propFoot(world, !moving && this.duck < 0.05 && !this.perched && !this.aloft && this.jumpHeight === 0 && !this.dancing && !this.aiming && !this.hauling && !this.workAt && !this.fidget && this.rhythm < 0.05 && this.attackTime <= 0, frameDt);
    this.fadePose(frameDt);
    if (!this.hasWeapon) this.poseHandset(frameDt);
    if (this.reel > 0.02) this.poseReel();
    const chest = this.rig.TorsoPivot;
    if (chest) {
      this.hold.apply(this.root, chest, this.weaponHolder, frame);
      // Corriendo se cierran los puños.
      const { gripped } = this.hold;
      for (const side of ['Left', 'Right'] as const) {
        const on = this.hasWeapon && gripped[side];
        this.gripMeshes[side].visible = on;
        this.wristMeshes[side].visible = on;
        if (on) bendWrist(this.wristMeshes[side].geometry, this.hold.wrists[side]);
      }
      if (this.gripMeshes.Left.morphTargetInfluences?.length) this.gripMeshes.Left.morphTargetInfluences[0] = this.hold.across;
      this.gripMeshes.Left.position.y = this.hold.slip;
      if (this.hasWeapon && gripped.Right) this.showHands(gripped.Left ? 5 : this.hold.weight.Left > 0.4 || run * move > 0.5 ? 4 : 3);
      else this.showHands(this.hold.weight.Left > 0.4 || run * move > 0.5 ? 2 : this.hold.weight.Right > 0.4 ? 1 : 0);
      if (this.handling) this.passAlong(frameDt);
    } else if (this.hasWeapon) {
      // Sin modelo cargado: el brazo se levanta hacia delante.
      this.armR.rotation.x = this.aiming ? 1.3 : 0.5;
    }
  }
}
