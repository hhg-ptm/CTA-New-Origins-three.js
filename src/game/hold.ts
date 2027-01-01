import * as THREE from 'three';
import { heelOf, type GripShape, type WristPath } from './gripHands';
import { SCALE, type WeaponHold } from './weaponView';

/**
 * Brazos con cinemática inversa: primero se decide dónde está el arma y
 * después cada mano va a su sitio, así nunca se separan. Coordenadas del
 * jugador: +X derecha, +Y arriba, −Z al frente.
 */

export type Side = 'Left' | 'Right';
type V3 = readonly [number, number, number];

/** Agarre: posición de la mano derecha, giro del arma y torsión del pecho. */
interface Stance {
  at: V3;
  /** Cabeceo (+ sube la boca), guiñada (+ a la izquierda) y alabeo. */
  turn: V3;
  twist: number;
}

const stance = (at: V3, turn: V3 = [0, 0, 0], twist = 0): Stance => ({ at, turn, twist });

type Kind = WeaponHold['kind'] | 'fists';

/** Arma bajada, al andar o quieto. */
const READY: Record<Kind, Stance> = {
  pistol: stance([0.2, 0.92, -0.24], [-0.9, 0.25, 0]),
  // Cruzada y pegada al cuerpo: la culata bajo el hombro derecho y el cañón hacia el suelo, a la izquierda.
  long: stance([0.14, 1.15, -0.195], [-0.56, 1.06, 0], -0.12),
  knife: stance([0.25, 0.95, -0.2], [0.15, 0.25, 0]),
  bat: stance([0.24, 1.06, -0.2], [1.95, -0.1, 0]),
  fists: stance([0.25, 0.86, -0.06]),
};
/** Apuntando, o en guardia si es cuerpo a cuerpo. */
const AIM: Record<Kind, Stance> = {
  pistol: stance([0.035, 1.37, -0.47], [0, 0, 0], -0.06),
  long: stance([0.085, 1.3, -0.26], [0, 0, 0], -0.52),
  knife: stance([0.17, 1.17, -0.36], [0.35, 0.35, 0], 0.15),
  bat: stance([0.17, 1.2, -0.2], [1.75, -0.35, 0], -0.45),
  fists: stance([0.12, 1.33, -0.3], [0, 0, 0], -0.25),
};

/** Golpes: instantes 0..1 con la postura de cada uno. El impacto es en `HIT_AT`. */
export const HIT_AT = 0.42;
type Key = readonly [number, Stance];
const STRIKES: Record<'knife' | 'bat' | 'fists', readonly Key[]> = {
  knife: [
    [0, AIM.knife],
    [0.2, stance([0.34, 1.36, -0.2], [0.5, -0.9, 0.5], -0.45)],
    [HIT_AT, stance([0.06, 1.24, -0.5], [0, 0.35, 1.1], 0.25)],
    [0.62, stance([-0.16, 1.08, -0.38], [-0.3, 1.25, 1.2], 0.5)],
    [1, AIM.knife],
  ],
  bat: [
    [0, AIM.bat],
    [0.22, stance([0.2, 1.3, -0.12], [1.3, -1.5, 0], -0.85)],
    [HIT_AT, stance([0.02, 1.16, -0.44], [0.05, -0.1, 0], 0.1)],
    [0.6, stance([-0.16, 1.2, -0.32], [0.15, 1.7, 0], 0.7)],
    [1, AIM.bat],
  ],
  fists: [
    [0, AIM.fists],
    [0.16, stance([0.17, 1.28, -0.16], [0, 0, 0], -0.45)],
    [HIT_AT, stance([0.03, 1.38, -0.55], [0, 0, 0], 0.5)],
    [0.55, stance([0.03, 1.37, -0.52], [0, 0, 0], 0.45)],
    [1, AIM.fists],
  ],
};
/** Arma recogida contra el pecho mientras se recarga. */
const RELOAD: Record<'pistol' | 'long', Stance> = {
  pistol: stance([0.11, 1.2, -0.32], [0.5, 0.35, 0.45]),
  long: stance([0.13, 1.17, -0.24], [0.3, 0.3, 0.5], -0.25),
};
/** Cadera izquierda, donde se lleva la munición. */
const POUCH: V3 = [-0.17, 0.93, -0.1];
/** Lo que tarda en meterse cada cartucho suelto. */
export const SHELL_S = 0.5;

/**
 * Hacia dónde cuelga cada codo. Apuntando con un arma larga, pegados al cuerpo y el izquierdo bajo el
 * cañón; con ella bajada, el izquierdo por fuera, que si no el antebrazo se mete en la barriga; con una
 * corta bajada, hacia atrás, que si no el brazo queda en jarras.
 */
const ELBOWS: Record<'across' | 'long' | 'low' | 'guard', Record<Side, V3>> = {
  across: { Right: [0.45, -1, 0.1], Left: [-1, -0.7, 0.15] },
  long: { Right: [0.3, -1, 0.1], Left: [-0.35, -1, 0] },
  low: { Right: [0.12, -0.6, 1], Left: [-0.12, -0.6, 1] },
  guard: { Right: [0.55, -1, 0.25], Left: [-0.55, -1, 0.25] },
};

const CHEST_Y = 0.94;
const SHOULDER_Y = 1.42;
/** Desde los ojos: lo que se aparta el arma de su sitio al llevarla en guardia y al mirar por ella. */
const HIP: Record<Kind, V3> = { pistol: [0.09, -0.02, -0.03], long: [0.115, 0.015, -0.23], knife: [0.02, 0.16, -0.06], bat: [0.07, 0.03, -0.33], fists: [-0.01, 0.1, -0.12] };
const SIGHT: Record<Kind, V3> = { pistol: [-0.035, 0.07, 0], long: [-0.085, 0.112, -0.17], knife: [0, 0.2, -0.08], bat: [0.03, 0.14, -0.3], fists: [-0.02, 0.14, -0.14] };
/** Desde los ojos, sin mirar por el arma: giro que se le añade, lo que se adelantan los hombros y lo que se vuelve cada muñeca. */
interface Low {
  turn: V3;
  right: V3;
  left: V3;
  roll: readonly [number, number];
}
const LOW: Record<Kind, Low> = {
  pistol: { turn: [0.04, 0.06, 0], right: [0, 0, -0.06], left: [0, 0, -0.06], roll: [-0.15, 0.5] },
  long: { turn: [0.05, 0.1, -0.06], right: [0.02, 0, -0.18], left: [0.08, -0.18, -0.24], roll: [0.35, -0.5] },
  knife: { turn: [0, 0, 0], right: [0, 0, 0], left: [0, 0, 0], roll: [0, 0] },
  bat: { turn: [-0.45, 0.25, 0], right: [0, 0, -0.08], left: [0, 0, -0.1], roll: [0, 0] },
  fists: { turn: [0, 0, 0], right: [0, 0, 0], left: [0, 0, 0], roll: [0, 0] },
};
const smooth = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};
/** Sube de 0 a 1 entre `a` y `b`. */
const ramp = (t: number, a: number, b: number): number => smooth((t - a) / (b - a));
const mixStance = (a: Stance, b: Stance, t: number): Stance => ({
  at: [0, 1, 2].map((i) => a.at[i]! + (b.at[i]! - a.at[i]!) * t) as unknown as V3,
  turn: [0, 1, 2].map((i) => a.turn[i]! + (b.turn[i]! - a.turn[i]!) * t) as unknown as V3,
  twist: a.twist + (b.twist - a.twist) * t,
});

export function strikeStance(kind: 'knife' | 'bat' | 'fists', t: number): Stance {
  const keys = STRIKES[kind];
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1]![0]) i += 1;
  const [t0, a] = keys[i]!;
  const [t1, b] = keys[i + 1]!;
  return mixStance(a, b, smooth((t - t0) / (t1 - t0)));
}

const LOWERED = new THREE.Euler();
/** Del cañón hacia arriba, como está modelada, al cañón al frente. */
const ALONG = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
const axis = new THREE.Vector3();
const bend = new THREE.Vector3();

/**
 * Codo de un brazo de dos huesos que va de `shoulder` a `hand` doblando hacia
 * `pole`. Si `hand` queda fuera de alcance, la acerca hasta el límite.
 */
export function solveElbow(
  shoulder: THREE.Vector3, hand: THREE.Vector3, pole: THREE.Vector3, upper: number, fore: number, out: THREE.Vector3,
): THREE.Vector3 {
  axis.subVectors(hand, shoulder);
  const reach = THREE.MathUtils.clamp(axis.length(), Math.abs(upper - fore) + 0.01, (upper + fore) * 0.995);
  axis.normalize();
  hand.copy(shoulder).addScaledVector(axis, reach);
  const along = (upper * upper - fore * fore + reach * reach) / (2 * reach);
  const off = Math.sqrt(Math.max(0, upper * upper - along * along));
  bend.copy(pole).addScaledVector(axis, -pole.dot(axis)).normalize();
  return out.copy(shoulder).addScaledVector(axis, along).addScaledVector(bend, off);
}

interface Arm {
  arm: THREE.Object3D;
  elbow: THREE.Object3D;
  /** Codo y mano en reposo, en ejes de su hueso padre. */
  toElbow: THREE.Vector3;
  toHand: THREE.Vector3;
  /** Lo mismo hasta la muñeca, si se conoce. */
  toWrist: THREE.Vector3 | null;
  /** Sitio del hombro en el pecho. */
  rest: THREE.Vector3;
}

export interface HoldFrame {
  dt: number;
  aiming: boolean;
  /** Hacia dónde se mira, arriba (+) o abajo. */
  pitch?: number;
  /** Visto desde sus ojos: dónde los tiene, y si mira por la mira. */
  eye?: { x: number; y: number; z: number; sight: boolean } | null;
  /** Vaivén del paso, −1..1, y cuánto se mueve. */
  swing: number;
  move: number;
  /** Metros que baja el cuerpo por ir agachado: el arma baja con él. */
  low?: number;
}

const newWrist = (): WristPath => ({ heel: new THREE.Vector3(), out: new THREE.Vector3(), wide: new THREE.Vector3(), wrist: new THREE.Vector3(), elbow: new THREE.Vector3() });
/** Del talón de la mano a la muñeca. */
const WRIST_M = 0.036;

/** Estado y movimiento de los brazos con lo que lleven en la mano. */
export class Hold {
  /** Torsión del pecho que pide la postura (radianes). */
  twist = 0;
  /** Peso de cada mano: 1 la lleva la cinemática inversa, 0 la marcha. */
  readonly weight = { Left: 0, Right: 0 };
  private hold: WeaponHold | null = null;
  private readonly parts = new Map<string, { node: THREE.Object3D; rest: THREE.Vector3 }>();
  private aim = 0;
  private sight = 0;
  /** Cuánto se ha recogido el arma para recargar. */
  private tucked = 0;
  private kick = 0;
  private kickSpeed = 0;
  private slide = 1;
  private strike = 0;
  private strikeTime = 0;
  private mirrored = false;
  private reloadTime = 0;
  private reloadFor = 0;
  private shells = 0;
  private draw = 1;
  private current: Stance = READY.fists;
  private readonly arms: Partial<Record<Side, Arm>> = {};
  private readonly q = new THREE.Quaternion();
  private readonly q2 = new THREE.Quaternion();
  private readonly euler = new THREE.Euler();
  private readonly v = new THREE.Vector3();
  private readonly shoulder = new THREE.Vector3();
  private readonly hand = new THREE.Vector3();
  private readonly elbowAt = new THREE.Vector3();
  private readonly pole = new THREE.Vector3();
  private readonly grip = new THREE.Vector3();
  private readonly gun = new THREE.Quaternion();
  /** Lo que giran los brazos con la mirada, desde los ojos. */
  private tilt = 0;
  /** Se mira desde sus ojos. */
  private eyed = false;

  /** Manos modeladas sobre el arma: el brazo lleva la muñeca hasta ellas, no la palma. Solo quien juega. */
  modelled = false;
  /** Qué manos van ahora sobre el arma. */
  readonly gripped = { Left: false, Right: false };
  /** Cómo se dobla cada muñeca entre esas manos y el brazo. */
  readonly wrists: Record<Side, WristPath> = { Left: newWrist(), Right: newWrist() };
  /** El brazo izquierdo llega de lado (1) o de atrás (0) al guardamanos. */
  get across(): number {
    return this.eyed ? 0 : 1 - Math.max(this.aim, this.tucked);
  }

  attach(side: Side, arm: THREE.Object3D, elbow: THREE.Object3D, toHand: THREE.Vector3, toWrist: THREE.Vector3 | null = null): void {
    this.arms[side] = { arm, elbow, toElbow: elbow.position.clone(), toHand, toWrist, rest: arm.position.clone() };
  }

  get kind(): Kind {
    return this.hold?.kind ?? 'fists';
  }

  get reloading(): boolean {
    return this.reloadTime > 0;
  }

  get striking(): boolean {
    return this.strikeTime > 0;
  }

  equip(hold: WeaponHold | null, model: THREE.Object3D | null): void {
    this.hold = hold;
    this.parts.clear();
    for (const name of ['slide', 'mag']) {
      const node = model?.getObjectByName(name);
      if (node) this.parts.set(name, { node, rest: node.position.clone() });
    }
    this.reloadTime = 0;
    this.strikeTime = 0;
    this.kick = 0;
    this.kickSpeed = 0;
    this.slide = 1;
    this.draw = 0;
  }

  /** La postura de ir con ella bajada, en los ejes del pecho en reposo: de ahí parte al guardarla. */
  static lowered(kind: WeaponHold['kind'], at: THREE.Vector3, turn: THREE.Quaternion): void {
    const pose = READY[kind];
    at.set(...pose.at);
    turn.setFromEuler(LOWERED.set(pose.turn[0], pose.turn[1], pose.turn[2], 'YXZ')).multiply(ALONG);
  }

  /** Ya la trae en la mano: no la levanta desde abajo. */
  settle(): void {
    this.draw = 1;
    this.aim = 0;
  }

  fire(): void {
    this.reloadTime = 0;
    this.kickSpeed += 22 * (this.hold?.kick ?? 1);
    this.slide = 0;
    this.aim = Math.max(this.aim, 0.85);
  }

  attack(seconds: number): void {
    this.strike = seconds;
    this.strikeTime = seconds;
    if (this.kind === 'fists') this.mirrored = !this.mirrored;
  }

  /** `shells` > 0: cartuchos sueltos, uno a uno; si no, cambio de cargador. */
  reload(seconds: number, shells = 0): void {
    this.reloadFor = seconds;
    this.reloadTime = seconds;
    this.shells = shells;
  }

  cancelReload(): void {
    this.reloadTime = 0;
  }

  /** Avanza los tiempos y decide la postura; va antes de posar el cuerpo. */
  advance(frame: HoldFrame): void {
    const { dt } = frame;
    const kind = this.kind;
    this.strikeTime = Math.max(0, this.strikeTime - dt);
    this.reloadTime = Math.max(0, this.reloadTime - dt);
    this.draw = Math.min(1, this.draw + dt / 0.28);
    this.aim += ((frame.aiming ? 1 : 0) - this.aim) * (1 - Math.exp(-(frame.aiming ? 20 : 8) * dt));
    this.sight += ((frame.eye?.sight ? 1 : 0) - this.sight) * (1 - Math.exp(-14 * dt));
    // Muelle amortiguado: sube de golpe y vuelve sin rebotar.
    const h = dt / 2;
    for (let i = 0; i < 2; i += 1) {
      this.kickSpeed += (-420 * this.kick - 34 * this.kickSpeed) * h;
      this.kick += this.kickSpeed * h;
    }
    this.slide = Math.min(1, this.slide + dt / (this.hold?.kick && this.hold.kick > 2 ? 0.62 : 0.09));

    let pose = mixStance(READY[kind], AIM[kind], this.aim);
    if (this.strikeTime > 0 && (kind === 'knife' || kind === 'bat' || kind === 'fists')) {
      const t = 1 - this.strikeTime / this.strike;
      const blend = Math.min(ramp(t, 0, 0.14), 1 - ramp(t, 0.72, 1));
      pose = mixStance(pose, strikeStance(kind, t), blend);
    }
    this.tucked = 0;
    if (this.reloadTime > 0 && (kind === 'pistol' || kind === 'long')) {
      const done = this.reloadFor - this.reloadTime;
      this.tucked = Math.min(ramp(done, 0, 0.22), ramp(this.reloadTime, 0, 0.2));
      pose = mixStance(pose, RELOAD[kind], this.tucked);
    }
    const mirror = kind === 'fists' && this.mirrored;
    this.twist = mirror ? -pose.twist : pose.twist;
    this.current = pose;

    const busy = Math.max(this.aim, this.strikeTime > 0 ? ramp(this.strike - this.strikeTime, 0, 0.08) * ramp(this.strikeTime, 0, 0.12) : 0);
    const both = kind === 'long' ? 1 : kind === 'fists' || kind === 'pistol' || kind === 'bat' ? busy : 0;
    const loading = this.reloadTime > 0 ? Math.min(ramp(this.reloadFor - this.reloadTime, 0, 0.2), ramp(this.reloadTime, 0, 0.15)) : 0;
    this.weight.Right = kind === 'fists' ? busy : 1;
    this.weight.Left = Math.max(both, loading);
  }

  /**
   * Coloca `holder` (el arma) y lleva las manos a su sitio. `root` es el
   * jugador y `chest` el hueso del pecho, ya posado.
   */
  apply(root: THREE.Object3D, chest: THREE.Object3D, holder: THREE.Object3D, frame: HoldFrame): void {
    const right = this.arms.Right;
    const left = this.arms.Left;
    if (!right || !left) return;
    root.updateWorldMatrix(true, true);
    const { at, turn } = this.current;
    const kind = this.kind;
    const steady = Math.max(this.aim, this.striking ? 1 : 0);

    // Desde los ojos y sin mirar por ella, los hombros se adelantan (no se ven) para llegar a un arma apartada de la cara.
    const low = LOW[kind];
    const lowered = frame.eye ? steady * (1 - this.sight) : 0;
    this.eyed = Boolean(frame.eye);
    this.tilt = frame.eye ? (frame.pitch ?? 0) * steady : 0;
    for (const [side, to] of [[right, low.right], [left, low.left]] as const) this.shoulderTo(root, side, to, lowered, frame);

    // Bajada, el arma acompaña al pecho; apuntando, no se mueve con el paso.
    this.grip.set(at[0], at[1] - CHEST_Y, at[2]);
    chest.localToWorld(this.grip);
    root.worldToLocal(this.grip);
    // Los brazos siguen a la mirada girando sobre los hombros.
    const tip = (frame.pitch ?? 0) * steady;
    this.follow(this.v.set(at[0], at[1], at[2]), frame, tip);
    this.grip.lerp(this.v, steady);
    const bob = frame.swing * frame.move * (1 - steady);
    this.grip.y += Math.abs(bob) * 0.012 - (1 - smooth(this.draw)) * 0.22;
    this.grip.z += bob * (kind === 'long' ? 0.02 : 0.055);
    this.gun.setFromEuler(this.euler.set(turn[0] + tip + this.kick * 0.2 + bob * 0.05 + low.turn[0] * lowered, turn[1] + low.turn[1] * lowered, turn[2] + low.turn[2] * lowered, 'YXZ'));
    this.v.set(0, 0.35, 1).applyQuaternion(this.gun);
    this.grip.addScaledVector(this.v, this.kick * 0.055);

    // Mano derecha; si no llega, el arma se queda con ella.
    const mirror = kind === 'fists' && this.mirrored;
    if (kind === 'fists') {
      this.fists(root, right, left, mirror, frame);
      return;
    }
    const shape = this.modelled ? this.hold?.shape : undefined;
    this.gripped.Right = shape !== undefined && right.toWrist !== null;
    this.gripped.Left = false;
    const facing = new THREE.Quaternion().copy(this.gun).multiply(this.q.setFromAxisAngle(axis.set(1, 0, 0), -Math.PI / 2));
    if (this.gripped.Right) {
      this.grasp(root, right, 'Right', shape!, facing);
    } else this.reach(root, right, this.grip, 1, this.weight.Right, low.roll[0] * lowered);
    holder.position.copy(this.grip);
    holder.quaternion.copy(facing);
    holder.updateMatrix();
    const feedAt = this.moveParts();
    if (this.weight.Left <= 0 || !this.hold) return;
    if (shape && left.toWrist && this.weight.Left > 0.97 && (feedAt?.weight ?? 0) < 0.04) {
      this.gripped.Left = true;
      this.grasp(root, left, 'Left', shape, facing);
      return;
    }
    const support = this.hold.support ?? this.hold.feed;
    this.hand.set(kind === 'pistol' ? -0.028 : 0, support[0], support[1]);
    this.hand.y += this.slip;
    this.hand.applyMatrix4(holder.matrix);
    if (feedAt) this.hand.lerp(feedAt.at, feedAt.weight);
    this.reach(root, left, this.hand, -1, this.weight.Left, low.roll[1] * lowered);
  }

  /**
   * Lleva un brazo hasta el talón de la mano que agarra el arma. La muñeca reparte la vuelta: queda a medio
   * camino entre seguir recta la mano y seguir recto el antebrazo.
   */
  private grasp(root: THREE.Object3D, arm: Arm, side: Side, shape: GripShape, facing: THREE.Quaternion): void {
    const path = this.wrists[side];
    const heel = heelOf(shape, side, side === 'Left' ? this.across : 0);
    path.heel.set(...heel.at).multiplyScalar(SCALE);
    if (side === 'Left') path.heel.y += this.slip;
    path.out.set(...heel.out).normalize();
    path.wide.set(...heel.wide).normalize();
    const from = path.heel.clone().applyQuaternion(facing);
    const out = path.out.clone().applyQuaternion(facing);
    const way = out.clone();
    for (let pass = 0; pass < 2; pass += 1) {
      this.hand.copy(this.grip).add(from).addScaledVector(way, WRIST_M);
      this.reach(root, arm, this.hand, side === 'Right' ? 1 : -1, 1, 0, arm.toWrist!);
      root.worldToLocal(arm.elbow.getWorldPosition(path.elbow));
      if (pass === 0) way.subVectors(path.elbow, this.grip).sub(from).normalize().add(out).normalize();
    }
    // Si el brazo no llega, el arma se queda con la mano derecha.
    if (side === 'Right') this.grip.copy(this.hand).addScaledVector(way, -WRIST_M).sub(from);
    this.q.copy(facing).invert();
    path.wrist.copy(this.hand).sub(this.grip).applyQuaternion(this.q);
    path.elbow.sub(this.grip).applyQuaternion(this.q);
  }

  /**
   * Coloca un hombro. Desde los ojos gira con la mirada igual que el arma: así el brazo entero se ve
   * siempre igual, se mire al suelo o al cielo, y la mano no se queda corta.
   */
  private shoulderTo(root: THREE.Object3D, side: Arm, to: V3, lowered: number, { eye }: HoldFrame): void {
    side.arm.position.copy(side.rest);
    const parent = side.arm.parent;
    if (!eye || !parent) return;
    const p = root.worldToLocal(parent.localToWorld(this.v.copy(side.rest)));
    p.x += to[0] * lowered;
    const [over, ahead] = [p.y + to[1] * lowered - eye.y, p.z + to[2] * lowered - eye.z];
    p.y = eye.y + over * Math.cos(this.tilt) - ahead * Math.sin(this.tilt);
    p.z = eye.z + ahead * Math.cos(this.tilt) + over * Math.sin(this.tilt);
    side.arm.position.copy(parent.worldToLocal(root.localToWorld(p)));
  }

  /** Lleva un punto de la guardia adonde se mira: gira sobre los hombros o, visto desde dentro, sobre los ojos. */
  private follow(point: THREE.Vector3, { eye, low = 0 }: HoldFrame, tip: number, side = 1): void {
    const [py, pz] = eye ? [eye.y, eye.z] : [SHOULDER_Y - low, 0];
    point.y -= low;
    if (eye) {
      const [hip, sight] = [HIP[this.kind], SIGHT[this.kind]];
      const mix = (i: 0 | 1 | 2): number => hip[i] + (sight[i] - hip[i]) * this.sight;
      point.x += eye.x + side * mix(0);
      point.y += mix(1);
      point.z += mix(2);
    }
    const ahead = point.z - pz;
    let over = point.y - py;
    // Mirando por el arma, la línea de miras pasa justo por el ojo, se agache o se empine.
    if (eye && this.hold?.sight) over += (-this.hold.sight - over) * this.sight * (1 - this.tucked);
    point.y = py + over * Math.cos(tip) - ahead * Math.sin(tip);
    point.z = pz + ahead * Math.cos(tip) + over * Math.sin(tip);
  }

  /** Guardia de boxeo y golpe alterno: una mano sale y la otra protege. */
  private fists(root: THREE.Object3D, right: Arm, left: Arm, mirror: boolean, frame: HoldFrame): void {
    const guard = AIM.fists.at;
    const hit = this.current.at;
    this.hand.set(mirror ? guard[0] : hit[0], mirror ? guard[1] : hit[1], mirror ? guard[2] : hit[2]);
    this.follow(this.hand, frame, frame.pitch ?? 0, 1);
    this.reach(root, right, this.hand, 1, this.weight.Right);
    this.hand.set(mirror ? -hit[0] : -guard[0], mirror ? hit[1] : guard[1], mirror ? hit[2] : guard[2] - 0.05);
    this.follow(this.hand, frame, frame.pitch ?? 0, -1);
    this.reach(root, left, this.hand, -1, this.weight.Left);
  }

  /** Lo que se ha corrido la bomba de la escopeta, con la mano que la mueve. */
  get slip(): number {
    const slide = this.parts.get('slide');
    return slide && (this.hold?.kick ?? 0) > 2 ? slide.node.position.y - slide.rest.y : 0;
  }

  /** Corredera y cargador; devuelve dónde va la mano que recarga. */
  private moveParts(): { at: THREE.Vector3; weight: number } | null {
    const hold = this.hold;
    const slide = this.parts.get('slide');
    const mag = this.parts.get('mag');
    const pump = (hold?.kick ?? 0) > 2;
    // La corredera va y vuelve; la de bombeo espera a que pase el retroceso.
    let back = pump ? Math.min(ramp(this.slide, 0.35, 0.6), 1 - ramp(this.slide, 0.68, 0.95)) : 1 - this.slide;
    let result: { at: THREE.Vector3; weight: number } | null = null;
    if (mag) {
      mag.node.position.copy(mag.rest);
      mag.node.visible = true;
    }
    if (this.reloadTime > 0 && hold) {
      const done = this.reloadFor - this.reloadTime;
      const pouch = this.elbowAt.set(...POUCH);
      const feed = this.pole.set(0, hold.feed[0], hold.feed[1]);
      if (this.shells > 0) {
        // Cartucho a cartucho: de la cadera a la boca de carga.
        const work = done - 0.2;
        const t = (work % SHELL_S) / SHELL_S;
        const loading = work > 0 && work < this.shells * SHELL_S;
        const there = loading ? Math.min(ramp(t, 0.25, 0.65), 1 - ramp(t, 0.85, 1)) : 0;
        this.hand.copy(feed).applyMatrix4(this.holderMatrix());
        result = { at: new THREE.Vector3().copy(pouch).lerp(this.hand, there), weight: loading ? 1 : 0 };
        const after = work - this.shells * SHELL_S;
        back = after > 0 ? Math.min(ramp(after, 0.08, 0.2), 1 - ramp(after, 0.22, 0.34)) : 0;
      } else {
        const t = done / this.reloadFor;
        // Saca el cargador, busca otro en la cadera, lo mete y monta el arma.
        const out = ramp(t, 0.14, 0.26);
        const back2 = ramp(t, 0.44, 0.62);
        const drop = t < 0.35 ? out : 1 - back2;
        if (mag) {
          mag.node.position.z = mag.rest.z - drop * 0.13;
          mag.node.visible = !(t > 0.27 && t < 0.46);
        }
        feed.z -= drop * 0.13;
        this.hand.copy(feed).applyMatrix4(this.holderMatrix());
        const away = Math.min(ramp(t, 0.24, 0.36), 1 - ramp(t, 0.4, 0.52));
        const at = new THREE.Vector3().copy(this.hand).lerp(pouch, away);
        const rack = Math.min(ramp(t, 0.68, 0.76), 1 - ramp(t, 0.86, 0.94));
        if (rack > 0) {
          this.hand.set(0, hold.eject[0] - 0.06, hold.eject[1] + 0.01).applyMatrix4(this.holderMatrix());
          at.lerp(this.hand, rack);
        }
        back = Math.min(ramp(t, 0.76, 0.81), 1 - ramp(t, 0.83, 0.86));
        result = { at, weight: Math.min(ramp(t, 0, 0.12), 1 - ramp(t, 0.88, 1)) };
      }
    }
    if (slide) slide.node.position.y = slide.rest.y - back * (pump ? 0.085 : 0.034);
    return result;
  }

  private readonly matrix = new THREE.Matrix4();
  private holderMatrix(): THREE.Matrix4 {
    this.q2.copy(this.gun).multiply(this.q.setFromAxisAngle(axis.set(1, 0, 0), -Math.PI / 2));
    return this.matrix.compose(this.grip, this.q2, this.v.set(1, 1, 1));
  }

  /** Lleva una mano a `target` (ejes del jugador), con peso para mezclar; `roll` vuelve la palma sobre el antebrazo. */
  private reach(root: THREE.Object3D, side: Arm, target: THREE.Vector3, sign: number, weight: number, roll = 0, toHand = side.toHand): void {
    if (weight <= 0) return;
    const parent = side.arm.parent;
    if (!parent) return;
    // Todo en ejes del pecho, que es de quien cuelgan los brazos.
    root.localToWorld(this.v.copy(target));
    parent.worldToLocal(this.v);
    this.shoulder.copy(side.arm.position);
    const which: Side = sign > 0 ? 'Right' : 'Left';
    const pole = new THREE.Vector3(...ELBOWS.guard[which]);
    const long = this.kind === 'long';
    if (!this.eyed && this.kind !== 'fists') {
      if (long) pole.set(...ELBOWS.long[which]);
      pole.lerp(axis.set(...ELBOWS[long ? 'across' : 'low'][which]), 1 - Math.max(this.aim, this.tucked, this.striking ? 1 : 0));
    }
    if (this.tilt) {
      // El codo cuelga hacia el mismo lado de la vista, no hacia el suelo.
      parent.getWorldQuaternion(this.q).premultiply(root.getWorldQuaternion(this.q2).invert());
      pole.applyQuaternion(this.q).applyAxisAngle(axis.set(1, 0, 0), this.tilt).applyQuaternion(this.q.invert());
    }
    const wanted = this.v.clone();
    this.place(side, wanted, pole, weight, roll, toHand);
    // La mano pudo no llegar: se devuelve el punto real.
    parent.localToWorld(this.v.copy(wanted));
    root.worldToLocal(this.v);
    if (weight >= 1) target.copy(this.v);
  }

  /** Lleva la palma a un punto del mundo sin arma de por medio: un tirador, una luna, un portón. */
  touch(which: Side, at: THREE.Vector3, weight: number): void {
    const side = this.arms[which];
    const parent = side?.arm.parent;
    if (!side || !parent || weight <= 0) return;
    parent.updateWorldMatrix(true, false);
    this.shoulder.copy(side.arm.position);
    this.place(side, parent.worldToLocal(at.clone()), new THREE.Vector3(...ELBOWS.guard[which]), Math.min(1, weight), 0, side.toHand);
  }

  /** Hueso del que cuelga cada mano y dónde cae su palma. */
  palm(which: Side): { bone: THREE.Object3D; at: THREE.Vector3 } | null {
    const side = this.arms[which];
    return side ? { bone: side.elbow, at: side.toHand } : null;
  }

  /** Hombro y codo para que la mano caiga en `wanted`, en ejes del pecho; se corrige si no llega. */
  private place(side: Arm, wanted: THREE.Vector3, pole: THREE.Vector3, weight: number, roll: number, toHand: THREE.Vector3): void {
    const elbow = solveElbow(this.shoulder, wanted, pole, side.toElbow.length(), toHand.length(), new THREE.Vector3());

    const armFrom = side.arm.quaternion.clone();
    const elbowFrom = side.elbow.quaternion.clone();
    // Hombro: hueso hacia el codo y bisagra perpendicular al plano del brazo.
    const up = elbow.clone().sub(this.shoulder).normalize();
    const fore = wanted.clone().sub(elbow).normalize();
    side.arm.quaternion.setFromUnitVectors(side.toElbow.clone().normalize(), up);
    // Sin torcer la manga: se conserva el frente del reposo.
    const front = new THREE.Vector3(0, 0, 1).applyQuaternion(side.arm.quaternion);
    const flat = fore.clone().addScaledVector(up, -fore.dot(up));
    if (flat.lengthSq() > 1e-4) {
      flat.normalize();
      const angle = Math.atan2(new THREE.Vector3().crossVectors(front, flat).dot(up), front.dot(flat));
      side.arm.quaternion.premultiply(this.q.setFromAxisAngle(up, angle));
    }
    const local = fore.applyQuaternion(this.q2.copy(side.arm.quaternion).invert());
    side.elbow.quaternion.setFromUnitVectors(toHand.clone().normalize(), local);
    if (roll) side.elbow.quaternion.premultiply(this.q.setFromAxisAngle(local, roll));
    if (weight < 1) {
      side.arm.quaternion.slerpQuaternions(armFrom, side.arm.quaternion.clone(), weight);
      side.elbow.quaternion.slerpQuaternions(elbowFrom, side.elbow.quaternion.clone(), weight);
    }
  }
}

/** Hueco del puño derecho en la pose de reposo del modelo. */
const HAND_REST = new THREE.Vector3(0.228, 0.795, -0.022);
/** Muñeca derecha en esa misma pose, y hacia dónde sigue la mano. */
const WRIST_REST = new THREE.Vector3(0.254, 0.87, -0.018);
const HAND_ALONG = new THREE.Vector3(0.026, -0.97, -0.036).normalize();

/** Engancha los brazos de un personaje recién clonado, aún en reposo. */
export function attachArms(hold: Hold, model: THREE.Object3D): void {
  model.updateWorldMatrix(true, true);
  for (const side of ['Left', 'Right'] as const) {
    const elbow = model.getObjectByName(`Elbow${side}`);
    const arm = model.getObjectByName(`Arm${side}`);
    if (!elbow || !arm) continue;
    const [palm, wrist] = [HAND_REST.clone(), WRIST_REST.clone()];
    if (side === 'Left') for (const at of [palm, wrist]) at.x *= -1;
    hold.attach(side, arm, elbow, elbow.worldToLocal(model.localToWorld(palm)), elbow.worldToLocal(model.localToWorld(wrist)));
  }
}

/** Hueso que más pesa en cada vértice. */
function heaviest(geometry: THREE.BufferGeometry, bones: readonly string[]): (i: number) => string {
  const skin = geometry.getAttribute('skinIndex');
  const heft = geometry.getAttribute('skinWeight');
  return (i) => {
    let best = 0;
    for (let k = 1; k < 4; k += 1) if (heft.getComponent(i, k) > heft.getComponent(i, best)) best = k;
    return bones[skin.getComponent(i, best)] ?? '';
  };
}

/** Quita esas manos del cuerpo, recogiéndolas en la muñeca: en su sitio van las modeladas sobre el arma. */
export function dropHands(source: THREE.BufferGeometry, bones: readonly string[], sides: readonly Side[]): THREE.BufferGeometry {
  const geometry = source.clone();
  const p = geometry.getAttribute('position') as THREE.BufferAttribute;
  const boneOf = heaviest(geometry, bones);
  const d = new THREE.Vector3();
  for (const side of sides) {
    const s = side === 'Right' ? 1 : -1;
    const wrist = WRIST_REST.clone().setX(WRIST_REST.x * s);
    const along = HAND_ALONG.clone().setX(HAND_ALONG.x * s);
    for (let i = 0; i < p.count; i += 1) {
      if (boneOf(i) !== `Elbow${side}` || d.fromBufferAttribute(p, i).sub(wrist).dot(along) < -0.004) continue;
      p.setXYZ(i, wrist.x, wrist.y, wrist.z);
    }
  }
  p.needsUpdate = true;
  return geometry;
}

/**
 * Copia la geometría de las manos cerrando los dedos en puño. `sides` dice qué
 * manos se cierran; se detecta el lado por el hueso que más pesa.
 */
export function curlHands(source: THREE.BufferGeometry, bones: readonly string[], sides: readonly Side[]): THREE.BufferGeometry {
  const geometry = source.clone();
  const p = geometry.getAttribute('position') as THREE.BufferAttribute;
  const boneOf = heaviest(geometry, bones);
  const d = new THREE.Vector3();
  for (const side of sides) {
    const s = side === 'Right' ? 1 : -1;
    const wrist = WRIST_REST.clone().setX(WRIST_REST.x * s);
    const along = HAND_ALONG.clone().setX(HAND_ALONG.x * s);
    const palm = new THREE.Vector3(-s, 0, 0);
    palm.addScaledVector(along, -palm.dot(along)).normalize();
    const across = new THREE.Vector3().crossVectors(along, palm);
    for (let i = 0; i < p.count; i += 1) {
      if (boneOf(i) !== `Elbow${side}`) continue;
      d.fromBufferAttribute(p, i).sub(wrist);
      const t = d.dot(along);
      const h = d.dot(palm);
      const w = d.dot(across);
      const start = 0.062;
      if (t <= start) continue;
      // Los dedos se enrollan en arco alrededor de la empuñadura.
      const radius = 0.03;
      const angle = Math.min(3.5, (t - start) / radius);
      const r = radius - h;
      const at = start + Math.sin(angle) * r;
      const lift = radius - Math.cos(angle) * r;
      d.copy(wrist).addScaledVector(along, at).addScaledVector(palm, lift).addScaledVector(across, w);
      p.setXYZ(i, d.x, d.y, d.z);
    }
  }
  p.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}
