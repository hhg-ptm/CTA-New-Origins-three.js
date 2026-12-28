/**
 * Marcha y carrera compartidas por el jugador y los NPCs. La trayectoria del pie
 * se define en metros (talón, planta, despegue de la punta y vuelo) y la cadera y
 * la rodilla salen por cinemática inversa: así el pie apoyado no patina.
 */
import { STAIR_RUN, type Footing } from './footing';

const BONE_M = 0.38;
/** Altura de la cadera y del tobillo en la pose de reposo de `person.glb`. */
export const HIP_M = 0.87;
export const ANKLE_M = 0.11;
/** Del tobillo al talón y al metatarso, sobre el suelo. */
const HEEL_M = 0.06;
const BALL_M = 0.13;
const REACH = BONE_M * 2 - 0.001;
const SOFT = REACH - 0.02;

type Angles = readonly [x: number, y: number, z: number];
export type BoneName =
  | 'Hips' | 'TorsoPivot' | 'HeadPivot' | 'ArmLeft' | 'ArmRight' | 'ElbowLeft' | 'ElbowRight'
  | 'LegLeft' | 'LegRight' | 'KneeLeft' | 'KneeRight' | 'FootLeft' | 'FootRight';

export interface LegPose {
  hip: number;
  knee: number;
  foot: number;
}

export interface BodyPose {
  bones: Record<BoneName, Angles>;
  /** Cuánto baja la cadera y cuánto se desplaza hacia la derecha, en metros. */
  drop: number;
  sway: number;
}

interface Foot {
  x: number;
  y: number;
  pitch: number;
}

interface StairFoot extends Foot {
  /** Altura de la huella en la que se apoya. */
  level: number;
  /** Lo que le falta para pisar: 0 apoyado, 1 a mitad del vuelo. */
  air: number;
}

interface Style {
  /** Metros por ciclo (dos pasos) y fracción del ciclo con el pie en el suelo. */
  cycle: number;
  stance: number;
  /** Adelanto del pie al pisar, como fracción del recorrido apoyado. */
  ahead: number;
  heelStrike: number;
  toeOff: number;
  heelRise: number;
  lift: number;
  /** Adelanta el momento en que el pie va más alto (0 = a mitad del vuelo). */
  early: number;
  swingBack: number;
  /** Vuelo de la pierna al correr, por posturas; andando basta con el arco. */
  flight?: readonly FlightKey[] | undefined;
}

/** Postura a mitad del vuelo: momento, muslo adelante, rodilla doblada y flexión del tobillo, en grados. */
type FlightKey = readonly [t: number, thigh: number, knee: number, ankle: number];
/** Al trote y a la carrera: talón atrás, rodilla al frente y la pierna que se abre antes de pisar. */
const JOG: readonly FlightKey[] = [[0.2, -6, 62, -16], [0.42, 16, 88, -8], [0.64, 34, 74, 2], [0.86, 33, 34, 4]];
const FAST: readonly FlightKey[] = [[0.2, -8, 78, -20], [0.42, 24, 114, -10], [0.64, 52, 98, 2], [0.86, 45, 38, 5]];

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp01 = (t: number): number => Math.max(0, Math.min(1, t));
const smooth = (t: number): number => t * t * (3 - 2 * t);

/** Acerca `value` a `target` de forma suave e independiente de los FPS. */
export const approach = (value: number, target: number, rate: number, dt: number): number =>
  value + (target - value) * (1 - Math.exp(-rate * dt));

const walkStep = (speed: number): number => 0.34 + 0.19 * Math.min(speed, 2.4);
const runStep = (speed: number): number => 0.75 + 0.2 * speed;

/** Metros que avanza cada paso (media fase). */
export const gaitStep = (speed: number, run: number): number => mix(walkStep(speed), runStep(speed), run);

const walkStyle = (speed: number): Style => ({
  cycle: walkStep(speed) * 2, stance: 0.6, ahead: 0.36, heelStrike: 0.32, toeOff: 0.95, heelRise: 0.5, lift: 0.055, early: 0.3, swingBack: 0.5,
});
const runStyle = (speed: number): Style => {
  const fast = clamp01((speed - 2.6) / 2.4);
  return {
    cycle: runStep(speed) * 2, stance: mix(0.28, 0.215, fast), ahead: 0.29, heelStrike: 0.12, toeOff: 1, heelRise: 0.42, lift: 0.28, early: 0.35, swingBack: 0.4,
    flight: JOG.map((slow, i) => slow.map((v, k) => mix(v, FAST[i]![k]!, fast)) as unknown as FlightKey),
  };
};

/** Número de pisadas dadas hasta esta fase: cambia cuando un pie toca el suelo. */
export const footfalls = (phase: number): number => Math.floor(phase / Math.PI - 0.5);

/** Fracción del ciclo de una pierna: 0 cuando pisa. `phase` π/2 = pie izquierdo delante. */
const cycleAt = (phase: number): number => {
  const u = phase / (Math.PI * 2) - 0.25;
  return u - Math.floor(u);
};

/** Pie girado sobre el metatarso, con el talón levantado `raise` radianes. */
function onBall(ground: number, raise: number): Foot {
  const c = Math.cos(raise);
  const s = Math.sin(raise);
  return { x: ground + BALL_M - BALL_M * c + ANKLE_M * s, y: BALL_M * s + ANKLE_M * c, pitch: -raise };
}

/** Tobillo respecto al punto del suelo bajo la cadera, e inclinación del pie (+ punta arriba). */
function planted(style: Style, u: number, down = 0): Foot {
  const travel = style.cycle * style.stance;
  const ground = travel * style.ahead - u * style.cycle;
  const k = u / style.stance;
  if (k < 0.18) {
    // Pisa de talón y gira sobre él.
    // Bajando un peldaño, en cambio, llega primero la punta.
    const pitch = mix(style.heelStrike, -0.45, down) * (1 - smooth(k / 0.18));
    if (pitch < 0) return onBall(ground, -pitch);
    const c = Math.cos(pitch);
    const s = Math.sin(pitch);
    return { x: ground - HEEL_M + HEEL_M * c - ANKLE_M * s, y: HEEL_M * s + ANKLE_M * c, pitch };
  }
  // Después levanta el talón y gira sobre el metatarso.
  const raise = style.toeOff * smooth(clamp01((k - style.heelRise) / (1 - style.heelRise)));
  return onBall(ground, raise);
}

const RAD = Math.PI / 180;
/** Altura media de la cadera corriendo: con ella se pasan las posturas a posición del pie. */
const RUN_HIP_M = HIP_M - 0.05;

/** Vuelo al correr: curva suave que pasa por cada postura, del despegue a la pisada. */
function flying(style: Style, keys: readonly FlightKey[], t: number, down: number): Foot {
  const spots: (Foot & { t: number })[] = [
    { t: 0, ...planted(style, style.stance) },
    ...keys.map(([at, thigh, knee, ankle]) => {
      const [a, b] = [thigh * RAD, (thigh - knee) * RAD];
      return { t: at, x: BONE_M * (Math.sin(a) + Math.sin(b)), y: RUN_HIP_M - BONE_M * (Math.cos(a) + Math.cos(b)), pitch: b + ankle * RAD };
    }),
    { t: 1, ...planted(style, 0, down) },
  ];
  let i = 0;
  while (i < spots.length - 2 && t > spots[i + 1]!.t) i += 1;
  const [a, b] = [spots[i]!, spots[i + 1]!];
  const span = b.t - a.t;
  const k = (t - a.t) / span;
  // En los extremos el pie sale y llega casi parado respecto al suelo.
  const ground = -style.cycle * (1 - style.stance);
  const slope = (n: number, of: 'x' | 'y' | 'pitch'): number => {
    if (n === 0 || n === spots.length - 1) return of === 'x' ? ground * (n === 0 ? 0.55 : 0.35) : of === 'y' ? (n === 0 ? 0.75 : -0.3) : n === 0 ? -2 : -0.4;
    return (spots[n + 1]![of] - spots[n - 1]![of]) / (spots[n + 1]!.t - spots[n - 1]!.t);
  };
  const curve = (of: 'x' | 'y' | 'pitch'): number => {
    const [k2, k3] = [k * k, k * k * k];
    return (2 * k3 - 3 * k2 + 1) * a[of] + (k3 - 2 * k2 + k) * span * slope(i, of) + (3 * k2 - 2 * k3) * b[of] + (k3 - k2) * span * slope(i + 1, of);
  };
  return { x: curve('x'), y: curve('y'), pitch: curve('pitch') };
}

function footAt(style: Style, u: number, down = 0): Foot {
  if (u < style.stance) return planted(style, u, down);
  if (style.flight) return flying(style, style.flight, (u - style.stance) / (1 - style.stance), down);
  const from = planted(style, style.stance);
  const to = planted(style, 0, down);
  const t = (u - style.stance) / (1 - style.stance);
  // Vuelo: sale hacia atrás, avanza y vuelve un poco antes de pisar.
  const pull = -style.cycle * (1 - style.stance) * style.swingBack;
  const t2 = t * t;
  const t3 = t2 * t;
  const x = (2 * t3 - 3 * t2 + 1) * from.x + (t3 - 2 * t2 + t) * pull + (3 * t2 - 2 * t3) * to.x + (t3 - t2) * pull;
  return {
    x,
    y: mix(from.y, to.y, smooth(t)) + style.lift * Math.sin(Math.PI * t) * (1 + style.early * Math.cos(Math.PI * t)),
    pitch: mix(from.pitch, to.pitch, smooth(clamp01(t * 1.25))),
  };
}

/** Cadera y rodilla para poner el tobillo en `foot` con la cadera a `hipY` del suelo. */
function solve(foot: Foot, hipY: number): LegPose {
  const down = hipY - foot.y;
  const far = Math.hypot(foot.x, down);
  // Cerca de la extensión total cede poco a poco: la rodilla no se bloquea de golpe.
  const reach = far < SOFT ? far : SOFT + (REACH - SOFT) * (1 - Math.exp(-(far - SOFT) / (REACH - SOFT)));
  const bend = 2 * Math.acos(reach / (BONE_M * 2));
  const hip = Math.atan2(foot.x, down) + bend / 2;
  return { hip, knee: -bend, foot: foot.pitch - (hip - bend) };
}

/** Pierna con el pie plano `x` metros por delante de la cadera y `y` por encima del suelo del cuerpo. */
export const legTo = (x: number, y: number): LegPose => solve({ x, y: Math.min(y + ANKLE_M, HIP_M - TUCK_M), pitch: 0 }, HIP_M);

/** Lo que sube el pie por encima de la pendiente para no rozar los cantos. */
const CLEAR_M = 0.19;
/** Lo más cerca que llega el tobillo de la cadera; en el aire, algo menos. */
const TUCK_M = 0.24;

/** Pie en una escalera: apoya en su huella y vuela de una a otra sin rozarlas. */
function footOnStairs(style: Style, u: number, side: 1 | -1, footing: Footing): StairFoot {
  const contact = style.cycle * (style.stance * style.ahead - u);
  const flying = u >= style.stance;
  // El apoyo del que viene y el siguiente no se mueven en el mundo mientras el cuerpo avanza.
  const from = footing.hold(flying ? contact : contact - style.cycle, side);
  const to = footing.hold(flying ? contact + style.cycle : contact, side);
  const climb = to.y - from.y;
  const foot = footAt(style, u, clamp01(-climb / 0.25));
  if (!flying) return { x: foot.x + to.shift, y: foot.y + to.y, pitch: foot.pitch, level: to.y, air: 0 };
  const t = (u - style.stance) / (1 - style.stance);
  // Sigue la pendiente según por dónde va el pie, no según el tiempo: si esperase
  // en la huella de atrás, corriendo acabaría por encima de la cadera.
  const along = clamp01((foot.x - contact) / style.cycle);
  const level = from.y + climb * along;
  const clear = Math.min(CLEAR_M, Math.abs(climb) * 0.45) * Math.max(Math.sin(Math.PI * along ** (climb > 0 ? 0.8 : 1)), Math.sin(Math.PI * t));
  return { x: foot.x + mix(from.shift, to.shift, smooth(t)), y: foot.y + level + clear, pitch: foot.pitch, level: from.y + climb * smooth(t), air: Math.sin(Math.PI * t) };
}

/** Mínimo de dos valores sin esquina. */
const softMin = (a: number, b: number, k: number): number => {
  const h = Math.max(0, k - Math.abs(a - b)) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

/** Piernas en una escalera: la cadera baja lo justo para que ambos pies lleguen. */
function legsOnStairs(phase: number, speed: number, run: number, move: number, footing: Footing): LegsPose {
  footing.run = run;
  const shorten = (style: Style): Style => ({ ...style, cycle: style.cycle * footing.shrink });
  const walking = shorten(walkStyle(speed));
  // En los peldaños se corre con el paso más recogido; al volver al llano se funde con el normal.
  const running = shorten(runStyle(speed));
  const compact: Style = { ...running, stance: 0.23, ahead: 0.32, heelStrike: 0.1, toeOff: 0.85, heelRise: 0.45, flight: undefined };
  const onSteps = clamp01((1 - footing.shrink) / (1 - STAIR_RUN));
  const runFoot = (u: number, side: 1 | -1): StairFoot => {
    if (onSteps >= 0.98) return footOnStairs(compact, u, side, footing);
    const free = footOnStairs(running, u, side, footing);
    if (onSteps <= 0.02) return free;
    const tight = footOnStairs(compact, u, side, footing);
    const at = (k: keyof StairFoot): number => mix(free[k], tight[k], onSteps);
    return { x: at('x'), y: at('y'), pitch: at('pitch'), level: at('level'), air: at('air') };
  };
  const foot = (side: 1 | -1, u: number): StairFoot => {
    const still = footing.hold(0, side);
    const out = { x: still.shift, y: ANKLE_M + still.y, pitch: 0, level: still.y, air: 0 };
    const blend = (b: StairFoot, t: number): void => {
      out.x = mix(out.x, b.x, t);
      out.y = mix(out.y, b.y, t);
      out.pitch = mix(out.pitch, b.pitch, t);
      out.level = mix(out.level, b.level, t);
      out.air = mix(out.air, b.air, t);
    };
    if (move > 0) {
      const stride = run < 1 ? footOnStairs(walking, u, side, footing) : runFoot(u, side);
      if (run > 0 && run < 1) {
        const fast = runFoot(u, side);
        stride.x = mix(stride.x, fast.x, run);
        stride.y = mix(stride.y, fast.y, run);
        stride.pitch = mix(stride.pitch, fast.pitch, run);
        stride.level = mix(stride.level, fast.level, run);
        stride.air = mix(stride.air, fast.air, run);
      }
      blend(stride, move);
    }
    out.y = footing.steady(out.y, side);
    return out;
  };
  const left = foot(-1, cycleAt(phase));
  const right = foot(1, cycleAt(phase + Math.PI));
  let hip = mix(HIP_M, mix(walkHip(walking, phase), runHip(phase), run), move) + (left.level + right.level) / 2;
  // Quieto con los dos pies a la misma altura no hace falta flexionar.
  const give = 0.14 * Math.max(0.05, move, clamp01(Math.abs(left.level - right.level) / 0.1));
  for (const { x, y, air } of [left, right]) hip = softMin(hip, y + Math.sqrt(Math.max(0.05, REACH * REACH - x * x)) + air * 0.3, give);
  hip = footing.settle(hip);
  for (const side of [left, right]) side.y = Math.min(side.y, hip - TUCK_M - 0.12 * side.air);
  return { left: solve(left, hip), right: solve(right, hip), drop: HIP_M - hip };
}

/** Al andar: arriba con una pierna vertical, abajo con los dos pies apoyados. */
function walkHip(style: Style, phase: number): number {
  const arc = 0.022 * (style.cycle / 1.44) ** 2;
  return HIP_M - 0.004 - arc * (1 + Math.cos(2 * (phase - Math.PI / 2 - 0.45)));
}

/** Carrera: hunde la cadera al apoyar y la eleva en el vuelo. */
function runHip(phase: number): number {
  return RUN_HIP_M + 0.028 * Math.cos(2 * (phase - 0.76));
}

export interface LegsPose {
  left: LegPose;
  right: LegPose;
  drop: number;
}

/** Piernas a `speed` m/s; `run` 0..1 mezcla marcha y carrera. */
export function legsPose(phase: number, speed: number, run: number): LegsPose {
  const l = cycleAt(phase);
  const r = cycleAt(phase + Math.PI);
  const at = (style: Style, hip: number): LegsPose => ({
    left: solve(footAt(style, l), hip), right: solve(footAt(style, r), hip), drop: HIP_M - hip,
  });
  const walking = walkStyle(speed);
  const walk = at(walking, walkHip(walking, phase));
  if (run <= 0) return walk;
  const fast = at(runStyle(speed), runHip(phase));
  const leg = (a: LegPose, b: LegPose): LegPose => ({ hip: mix(a.hip, b.hip, run), knee: mix(a.knee, b.knee, run), foot: mix(a.foot, b.foot, run) });
  return { left: leg(walk.left, fast.left), right: leg(walk.right, fast.right), drop: mix(walk.drop, fast.drop, run) };
}

/**
 * Pose de cuerpo entero. `move` 0..1 la funde con estar quieto; `time` mueve la
 * respiración y el cambio de peso. Con `footing`, cada pie pisa su peldaño.
 * `ease` 0..1: cuánto se deja caer sobre una pierna al estar parado (nada si las piernas las lleva un gesto). Brazos y piernas: ángulo positivo = adelante.
 */
export function bodyPose(phase: number, speed: number, run: number, move: number, time: number, footing?: Footing | null, ease = 1): BodyPose {
  const legs = footing ? legsOnStairs(phase, speed, run, move, footing) : legsPose(phase, speed, run);
  // En escaleras las piernas ya vienen mezcladas con la postura quieta.
  const legMove = footing ? 1 : move;
  const sin = Math.sin(phase);
  const cos = Math.cos(phase);
  const brisk = Math.min(1, speed / 2);
  const still = 1 - move;
  // Parado descansa en una pierna y al rato en la otra: sube esa cadera y la rodilla contraria se afloja.
  const rest = Math.sin((Math.PI / 2) * Math.max(-1, Math.min(1, 3 * Math.sin(time * 0.21)))) * (footing ? 0 : still) * ease;
  const tilt = 0.05 * rest;
  const shift = 0.03 * rest;
  // Los pies no se mueven del sitio aunque la cadera sí.
  const plant = (0.58 * tilt + shift) / 0.76;
  const slack = (side: 1 | -1): number => 0.16 * Math.sqrt(clamp01(-side * rest));

  // Pelvis: avanza el lado de la pierna adelantada y cae el de la que vuela.
  const hipYaw = -mix(0.09 * brisk, 0.17, run) * sin * move;
  const hipRoll = mix(0.04, 0.055, run) * cos * move + tilt;
  // Hombros al contrario que la pelvis; la cabeza se queda mirando al frente.
  const chestYaw = mix(0.09 * brisk, 0.24, run) * sin * move;
  const breath = Math.sin(time * 1.7);
  const lean = -(mix(0.035, 0.09 + 0.012 * Math.min(speed, 6), run) + mix(0.012, 0.035, run) * Math.cos(2 * phase - 0.6)) * move + 0.010 * breath * still;
  const look = (0.16 * Math.sin(time * 0.31) + 0.08 * Math.sin(time * 0.83 + 1)) * still;

  const arm = (side: 1 | -1): { upper: Angles; fore: Angles } => {
    // +1 derecho. El brazo acompaña a la pierna contraria con un leve retraso.
    const swing = side * Math.sin(phase - 0.25);
    const ahead = clamp01(swing);
    const walkUpper = -0.07 + swing * mix(0.24, 0.38, brisk);
    // Corriendo manda el codo hacia atrás; delante la mano no pasa del pecho.
    const effort = clamp01((speed - 2) / 3.5);
    const runUpper = -0.3 + swing * mix(0.42, 0.62, effort);
    const inward = mix(0.02 + 0.07 * ahead, -0.07 + 0.09 * ahead, run) * move;
    // El codo se cierra al subir la mano y se abre al pasar junto a la cadera.
    const pass = Math.cos(phase - 0.25) ** 2;
    const flex = mix(0.14 + 0.26 * clamp01(0.5 + swing * 0.5) * brisk, 1.62 + 0.24 * swing - 0.16 * pass, run);
    // El antebrazo cruza hacia el pecho, sin llegar al centro.
    const across = (0.22 + 0.22 * ahead) * run * move;
    return {
      upper: [mix(walkUpper, runUpper, run) * move + (0.03 + 0.012 * breath) * still, -side * across, side * inward],
      fore: [flex * move + 0.16 * still, 0, 0],
    };
  };
  const right = arm(1);
  const left = arm(-1);
  const leg = (v: number, bend = 0, roll = 0): Angles => [v * legMove + bend, 0, roll];
  return {
    bones: {
      Hips: [0, hipYaw, hipRoll],
      TorsoPivot: [lean, chestYaw - hipYaw, -hipRoll * 1.35],
      HeadPivot: [-lean * 0.75, -chestYaw * 0.9 + look, hipRoll * 0.35],
      ArmLeft: left.upper,
      ArmRight: right.upper,
      ElbowLeft: left.fore,
      ElbowRight: right.fore,
      LegLeft: leg(legs.left.hip, slack(-1), plant),
      LegRight: leg(legs.right.hip, slack(1), plant),
      KneeLeft: leg(legs.left.knee, -2 * slack(-1)),
      KneeRight: leg(legs.right.knee, -2 * slack(1)),
      FootLeft: leg(legs.left.foot, slack(-1)),
      FootRight: leg(legs.right.foot, slack(1)),
    },
    drop: legs.drop * legMove + 0.0045 * Math.abs(rest),
    sway: 0.012 * cos * move * (1 - run * 0.5) + shift,
  };
}

/** La misma pose, andando encogido bajo un techo bajo: `k` de 0 a 1. */
export function crouched(pose: BodyPose, k: number): BodyPose {
  if (k <= 0) return pose;
  const bones = { ...pose.bones };
  const add = (name: BoneName, x: number): void => { bones[name] = [bones[name][0] + x * k, bones[name][1], bones[name][2]]; };
  add('TorsoPivot', -0.78);
  add('HeadPivot', 0.5);
  for (const side of ['Left', 'Right'] as const) {
    add(`Leg${side}`, 0.62);
    add(`Knee${side}`, -1.16);
    add(`Foot${side}`, 0.54);
    add(`Arm${side}`, 0.55);
    add(`Elbow${side}`, 0.4);
  }
  return { bones, drop: pose.drop + 0.12 * k, sway: pose.sway };
}

/** Lo que bajan la cadera, el pecho y la cabeza de quien va agachado del todo, en metros. */
export const DUCK = { hips: 0.36, chest: 0.43, head: 0.46 } as const;

/** La misma pose en cuclillas, quieto o andando, con las plantas en el suelo: `k` de 0 a 1 y `lean`, lo que echa el pecho adelante. */
export function ducked(pose: BodyPose, k: number, lean = 1): BodyPose {
  if (k <= 0) return pose;
  const bones = { ...pose.bones };
  const add = (name: BoneName, x: number, z = 0): void => { bones[name] = [bones[name][0] + x, bones[name][1], bones[name][2] + z]; };
  const drop = DUCK.hips * k;
  add('TorsoPivot', -0.46 * k * lean);
  add('HeadPivot', 0.36 * k * lean);
  for (const side of ['Left', 'Right'] as const) {
    const s = side === 'Left' ? 1 : -1;
    // Cada pie se queda donde estaba y la pierna se dobla lo que haga falta.
    const [thigh, shin] = [bones[`Leg${side}`][0], bones[`Leg${side}`][0] + bones[`Knee${side}`][0]];
    const down = BONE_M * (Math.cos(thigh) + Math.cos(shin));
    const leg = solve({ x: BONE_M * (Math.sin(thigh) + Math.sin(shin)), y: 0, pitch: shin + bones[`Foot${side}`][0] }, Math.max(TUCK_M, down - drop));
    add(`Leg${side}`, leg.hip - thigh, s * 0.1 * k);
    add(`Knee${side}`, leg.knee - (shin - thigh));
    add(`Foot${side}`, leg.foot - bones[`Foot${side}`][0], s * -0.1 * k);
    // Vistos desde los ojos (`lean` corto), los brazos adelantados taparían la calle.
    add(`Arm${side}`, 0.3 * k * (lean < 1 ? 0 : 1));
    add(`Elbow${side}`, 0.55 * k * lean);
  }
  return { bones, drop: pose.drop + drop, sway: pose.sway };
}
