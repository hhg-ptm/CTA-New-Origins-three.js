/**
 * Marcha y carrera compartidas por el jugador y los NPCs. La trayectoria del pie
 * se define en metros (talón, planta, despegue de la punta y vuelo) y la cadera y
 * la rodilla salen por cinemática inversa: así el pie apoyado no patina.
 */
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
}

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
const runStyle = (speed: number): Style => ({
  cycle: runStep(speed) * 2, stance: 0.23, ahead: 0.32, heelStrike: 0.1, toeOff: 0.85, heelRise: 0.45, lift: 0.28, early: 0.35, swingBack: 0.4,
});

/** Fracción del ciclo de una pierna: 0 cuando pisa. `phase` π/2 = pie izquierdo delante. */
const cycleAt = (phase: number): number => {
  const u = phase / (Math.PI * 2) - 0.25;
  return u - Math.floor(u);
};

/** Tobillo respecto al punto del suelo bajo la cadera, e inclinación del pie (+ punta arriba). */
function planted(style: Style, u: number): { x: number; y: number; pitch: number } {
  const travel = style.cycle * style.stance;
  const ground = travel * style.ahead - u * style.cycle;
  const k = u / style.stance;
  if (k < 0.18) {
    // Pisa de talón y gira sobre él.
    const pitch = style.heelStrike * (1 - smooth(k / 0.18));
    const c = Math.cos(pitch);
    const s = Math.sin(pitch);
    return { x: ground - HEEL_M + HEEL_M * c - ANKLE_M * s, y: HEEL_M * s + ANKLE_M * c, pitch };
  }
  // Después levanta el talón y gira sobre el metatarso.
  const raise = style.toeOff * smooth(clamp01((k - style.heelRise) / (1 - style.heelRise)));
  const c = Math.cos(raise);
  const s = Math.sin(raise);
  return { x: ground + BALL_M - BALL_M * c + ANKLE_M * s, y: BALL_M * s + ANKLE_M * c, pitch: -raise };
}

function footAt(style: Style, u: number): { x: number; y: number; pitch: number } {
  if (u < style.stance) return planted(style, u);
  const from = planted(style, style.stance);
  const to = planted(style, 0);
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
function solve(foot: { x: number; y: number; pitch: number }, hipY: number): LegPose {
  const down = hipY - foot.y;
  const far = Math.hypot(foot.x, down);
  // Cerca de la extensión total cede poco a poco: la rodilla no se bloquea de golpe.
  const reach = far < SOFT ? far : SOFT + (REACH - SOFT) * (1 - Math.exp(-(far - SOFT) / (REACH - SOFT)));
  const bend = 2 * Math.acos(reach / (BONE_M * 2));
  const hip = Math.atan2(foot.x, down) + bend / 2;
  return { hip, knee: -bend, foot: foot.pitch - (hip - bend) };
}

/** Al andar: arriba con una pierna vertical, abajo con los dos pies apoyados. */
function walkHip(style: Style, phase: number): number {
  const arc = 0.022 * (style.cycle / 1.44) ** 2;
  return HIP_M - 0.004 - arc * (1 + Math.cos(2 * (phase - Math.PI / 2 - 0.45)));
}

/** Carrera: hunde la cadera al apoyar y la eleva en el vuelo. */
function runHip(phase: number): number {
  return HIP_M - 0.045 + 0.035 * Math.cos(2 * (phase - 0.785));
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
 * respiración y el cambio de peso. Brazos y piernas: ángulo positivo = adelante.
 */
export function bodyPose(phase: number, speed: number, run: number, move: number, time: number): BodyPose {
  const legs = legsPose(phase, speed, run);
  const sin = Math.sin(phase);
  const cos = Math.cos(phase);
  const brisk = Math.min(1, speed / 2);
  const still = 1 - move;

  // Pelvis: avanza el lado de la pierna adelantada y cae el de la que vuela.
  const hipYaw = -mix(0.09 * brisk, 0.13, run) * sin * move;
  const hipRoll = mix(0.04, 0.03, run) * cos * move + 0.012 * Math.sin(time * 0.5) * still;
  // Hombros al contrario que la pelvis; la cabeza se queda mirando al frente.
  const chestYaw = mix(0.09 * brisk, 0.2, run) * sin * move;
  const breath = Math.sin(time * 1.7);
  const lean = -(mix(0.035, 0.17, run) + mix(0.012, 0.03, run) * Math.cos(2 * phase - 0.6)) * move + 0.010 * breath * still;
  const look = (0.16 * Math.sin(time * 0.31) + 0.08 * Math.sin(time * 0.83 + 1)) * still;

  const arm = (side: 1 | -1): { upper: Angles; fore: Angles } => {
    // +1 derecho. El brazo acompaña a la pierna contraria con un leve retraso.
    const swing = side * Math.sin(phase - 0.25);
    const ahead = clamp01(swing);
    const walkUpper = -0.07 + swing * mix(0.24, 0.38, brisk);
    const runUpper = -0.12 + swing * 0.78;
    const inward = mix(0.02 + 0.07 * ahead, 0.08 + 0.26 * ahead, run) * move;
    const flex = mix(0.14 + 0.26 * clamp01(0.5 + swing * 0.5) * brisk, 1.5 + 0.3 * swing, run);
    return {
      upper: [mix(walkUpper, runUpper, run) * move + (0.03 + 0.012 * breath) * still, 0, side * inward],
      fore: [flex * move + 0.16 * still, 0, 0],
    };
  };
  const right = arm(1);
  const left = arm(-1);
  const leg = (v: number): Angles => [v * move, 0, 0];
  return {
    bones: {
      Hips: [0, hipYaw, hipRoll],
      TorsoPivot: [lean, chestYaw - hipYaw, -hipRoll * 1.35],
      HeadPivot: [-lean * 0.75, -chestYaw * 0.9 + look, hipRoll * 0.35],
      ArmLeft: left.upper,
      ArmRight: right.upper,
      ElbowLeft: left.fore,
      ElbowRight: right.fore,
      LegLeft: leg(legs.left.hip),
      LegRight: leg(legs.right.hip),
      KneeLeft: leg(legs.left.knee),
      KneeRight: leg(legs.right.knee),
      FootLeft: leg(legs.left.foot),
      FootRight: leg(legs.right.foot),
    },
    drop: legs.drop * move,
    sway: 0.012 * cos * move * (1 - run * 0.5),
  };
}
