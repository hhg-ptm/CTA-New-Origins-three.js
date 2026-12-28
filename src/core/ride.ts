import type { BikeKind } from '../game/carModels';
import type { BoneName } from './gait';

export type Pose = Partial<Record<BoneName, [number, number, number]>>;

/** Segundos en acomodarse al volante o en salir de él. */
export const BOARD_S = 1.35;
/** Al bajarse, antes de moverse, lo que tarda en empujar la puerta: se cuenta de más en `p`. */
export const PUSH = 0.2;
/** Segundos en sacar a alguien a tirones, y desde qué `p` empieza quien sale: hasta 1 aún aguanta en el asiento. */
export const HAUL_S = 1.2;
export const HAUL_FROM = 1.4;

const clamp01 = (t: number): number => Math.min(1, Math.max(0, t));
const smooth = (t: number, a: number, b: number): number => {
  const u = clamp01((t - a) / (b - a));
  return u * u * (3 - 2 * u);
};
/** Sube de `a` a `b` y baja hasta `c`. */
const bump = (t: number, a: number, b: number, c: number): number => smooth(t, a, b) * (1 - smooth(t, b, c));
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Muslo y pantorrilla, lo que hay de la puerta al asiento y lo que baja la cadera al sentarse. */
const LIMB_M = 0.43;
const REACH_M = 1.36;
const SINK_M = 0.42;
/** Pasos del que se sube: llega a la puerta, mete una pierna, se sienta, mete la otra. */
const STEP = 0.3;

export interface Place { across: number; sink: number; turn: number }

/**
 * De pie junto a la puerta (0) a sentado (1). `across` es lo que ha avanzado
 * hacia el asiento, `sink` lo que ha bajado y `turn` lo girado hacia el volante.
 */
export function boardPlace(p: number, hauled = false): Place {
  // A rastras sale primero el cuerpo y no se endereza hasta el final.
  if (hauled) return { across: smooth(p, 0.05, 1), sink: smooth(p, 0.3, 0.95), turn: smooth(p, 0.35, 1) };
  return { across: 0.5 * smooth(p, 0, STEP) + 0.12 * smooth(p, STEP, 0.5) + 0.38 * smooth(p, 0.45, 0.74), sink: smooth(p, 0.42, 0.74), turn: smooth(p, 0.1, 0.44) };
}

/** Al montar en moto no hay puerta que rodear: se acerca y se gira a la vez. */
export function mountPlace(p: number): Place {
  return { across: smooth(p, 0.08, 0.85), sink: smooth(p, 0.3, 1), turn: smooth(p, 0.15, 0.9) };
}

/** Sentado al volante. */
const SEATED = { leg: 1.72, knee: -0.55, foot: -0.75 };

/**
 * Postura en ese instante; en 1 es la de conducir. `side` es el lado del coche por
 * el que pasa: 1, la puerta izquierda; −1, la derecha. La pierna de dentro entra la primera
 * y la de fuera aguanta plantada en la calle hasta que está sentado.
 */
export function boardPose(p: number, steer = 0, hauled = 0, side: 1 | -1 = 1): Pose {
  if (hauled > 0) return hauledPose(p, side);
  const { across, sink, turn } = boardPlace(p);
  const sit = smooth(p, 0.45, 0.82);
  const duck = bump(p, 0.3, 0.52, 0.8);
  const push = p > 1 ? Math.sin(Math.PI * clamp01((p - 1) / PUSH)) : 0;
  const out: Pose = {
    Hips: [0, 0, 0],
    // Agacha la cabeza, hacia dentro, para no darse con el techo.
    TorsoPivot: [0.12 * sit - 0.62 * duck, 0, side * (0.24 * duck - 0.1 * push)],
    HeadPivot: [-0.1 * sit - 0.18 * duck, side * (0.45 * bump(p, 0.7, 0.86, 1) + 0.35 * push), 0],
  };
  for (const name of ['Left', 'Right'] as const) {
    const s = name === 'Left' ? 1 : -1;
    const inner = s !== side;
    const wheel = s * steer * 0.3;
    const stride = p / STEP;
    let leg: number;
    let knee: number;
    let foot: number;
    let spread = 0;
    if (inner) {
      const step = Math.sin(Math.PI * clamp01(stride / 0.6));
      const lift = smooth(p, 0.26, 0.42);
      const rest = smooth(p, 0.44, 0.8);
      leg = 0.5 * step * (1 - lift) + mix(1.4 * lift, SEATED.leg, rest);
      knee = -0.7 * step * (1 - lift) + mix(-1.55 * lift, SEATED.knee, rest);
      foot = mix(-0.2 * lift, SEATED.foot, rest);
      spread = 0.4 * bump(p, 0.27, 0.42, 0.7);
    } else {
      const step = Math.sin(Math.PI * clamp01((stride - 0.4) / 0.6));
      // Plantada: lo que se aparta la cadera se lo lleva la pierna, abriéndose y doblándose.
      const away = Math.max(0, across - 0.5) * REACH_M;
      const height = LIMB_M * 2 - SINK_M * sink;
      const bent = Math.acos(Math.min(1, Math.hypot(away, height) / (LIMB_M * 2)));
      const enter = smooth(p, 0.7, 0.92);
      const over = Math.sin(Math.PI * enter);
      leg = 0.45 * step + mix(bent, SEATED.leg, enter) + 0.2 * over;
      knee = -0.7 * step + mix(-2 * bent, SEATED.knee, enter) - 0.75 * over;
      foot = mix(bent, SEATED.foot, enter);
      spread = Math.atan2(away, height) * turn * (1 - enter);
    }
    out[`Leg${name}`] = [leg, 0, s * spread];
    out[`Knee${name}`] = [knee, 0, 0];
    out[`Foot${name}`] = [foot, 0, 0];
    // La mano de fuera va en el canto de la puerta y luego tira de ella; la de dentro busca el volante.
    const grip = inner ? 0 : bump(p, 0.12, 0.42, 0.76) * 0.7 + bump(p, 0.66, 0.8, 0.95) + push * 0.8;
    const hold = inner ? smooth(p, 0.4, 0.72) : smooth(p, 0.82, 1);
    const swing = (inner ? 0.35 : -0.35) * Math.sin(Math.PI * clamp01(stride));
    out[`Arm${name}`] = [mix((1.12 - wheel) * hold, 0.75, Math.min(1, grip)) + swing * (1 - hold), 0, s * (-0.12 * hold * (1 - Math.min(1, grip)) + 0.75 * grip)];
    out[`Elbow${name}`] = [mix((0.63 + Math.abs(wheel) * 0.3) * hold, 0.45, Math.min(1, grip)), 0, 0];
  }
  return out;
}

/** Lo sacan a rastras: aguanta agarrado, sale de lado con los brazos por delante y trastabilla. */
function hauledPose(p: number, side: 1 | -1): Pose {
  const inside = smooth(p, 0.45, 1);
  const cling = smooth(p, 0.95, 1.2);
  const drag = bump(p, 0.1, 0.6, 1.05);
  const wave = Math.sin(p * 21);
  const out: Pose = {
    Hips: [0, 0, 0],
    TorsoPivot: [0.12 * inside - 0.45 * drag - 0.35 * (1 - smooth(p, 0, 0.35)), 0.3 * side * drag, side * (0.22 * cling - 0.62 * drag)],
    HeadPivot: [-0.1, side * 0.5 * cling, side * (0.3 * drag)],
  };
  for (const name of ['Left', 'Right'] as const) {
    const s = name === 'Left' ? 1 : -1;
    const kick = s * wave * drag;
    // Ya en la calle, un par de pasos perdidos antes de caer.
    const stumble = Math.sin(p * 17) * s * (1 - smooth(p, 0.2, 0.5));
    out[`Leg${name}`] = [SEATED.leg * inside + 0.45 * kick + 0.55 * stumble, 0, s * 0.18 * drag];
    out[`Knee${name}`] = [mix(-0.35, SEATED.knee, inside) - 0.7 * drag - 0.25 * Math.max(0, kick), 0, 0];
    out[`Foot${name}`] = [SEATED.foot * inside, 0, 0];
    const free = 1 - inside;
    out[`Arm${name}`] = [1.12 * inside + (1.5 + 0.45 * kick) * drag + 0.9 * free * (1 - drag), 0, s * (0.55 * drag + 0.25 * free)];
    out[`Elbow${name}`] = [0.63 * inside + 0.6 * drag + 0.25 * cling, 0, 0];
  }
  return out;
}

/** Alarga la mano al tirador. */
export function handlePose(part: number): Pose {
  return bracePose(Math.sin(Math.PI * clamp01(part)), 0, 1);
}

/** Plantado junto al coche: `lean` echa el cuerpo hacia él y `pull` lo echa atrás sobre el pie de fuera. */
function bracePose(lean: number, pull: number, side: 1 | -1): Pose {
  const out: Pose = {
    TorsoPivot: [-0.24 * lean + 0.12 * pull, side * (0.14 * lean - 0.3 * pull), 0],
    HeadPivot: [-0.2 * lean - 0.08 * pull, side * 0.18 * pull, 0],
  };
  for (const name of ['Left', 'Right'] as const) {
    const front = (name === 'Left' ? 1 : -1) === side;
    out[`Arm${name}`] = [front ? 0 : -0.16 * lean + 0.22 * pull, 0, (name === 'Left' ? 1 : -1) * 0.09 * (lean + pull)];
    out[`Elbow${name}`] = [front ? 0 : 0.3 * lean + 0.35 * pull, 0, 0];
    out[`Leg${name}`] = [front ? 0.3 * lean + 0.12 * pull : -0.16 * lean - 0.24 * pull, 0, 0];
    out[`Knee${name}`] = [front ? -0.34 * lean - 0.2 * pull : -0.12 * lean - 0.2 * pull, 0, 0];
    out[`Foot${name}`] = [front ? 0.05 * lean + 0.08 * pull : 0.24 * lean + 0.4 * pull, 0, 0];
  }
  return out;
}

/** Cómo se trabaja una puerta desde la calle en un instante. */
export interface DoorWork {
  pose: Pose;
  /** Cuánto se arrima: 0, donde se ha llegado andando; 1, pegado a la chapa. */
  near: number;
  /** Cuánto lleva la mano la cinemática inversa. */
  grip: number;
}

/** Segundos en abrir, y cuándo cede el pestillo: desde ahí la hoja tira de la mano. */
export const OPEN_S = 0.92;
export const LATCH_S = 0.3;
/** Alarga la mano, tira y da un paso atrás para dejar pasar la hoja. `set`: ya está pegado al coche, de haber forzado la puerta. */
export function openWork(t: number, side: 1 | -1, set = false): DoorWork {
  const from = set ? 1 : 0;
  const lean = mix(from * 0.35, 1, smooth(t, 0, LATCH_S * 0.8)) * (1 - smooth(t, LATCH_S, 0.62));
  const pull = bump(t, LATCH_S * 0.85, 0.52, OPEN_S);
  return { pose: bracePose(lean, pull, side), near: mix(from, 1, smooth(t, 0, 0.24)) * (1 - smooth(t, LATCH_S, 0.7)), grip: mix(from, 1, smooth(t, 0.02, LATCH_S * 0.85)) * (1 - smooth(t, 0.56, OPEN_S - 0.04)) };
}

/** Segundos en cerrarla desde fuera, y cuándo la suelta ya lanzada. */
export const SHUT_S = 0.62;
export function shutWork(t: number, side: 1 | -1): DoorWork {
  const push = bump(t, 0, 0.26, SHUT_S);
  return { pose: bracePose(push, 0, side), near: 0.45 * push, grip: smooth(t, 0, 0.14) * (1 - smooth(t, 0.28, 0.5)) };
}

/** Forzar un coche cerrado: dos golpes a la luna y la mano por dentro hasta el pestillo. */
export const BREAK_S = 2.2;
export const BLOWS = [0.46, 0.92] as const;
export const REACH_IN_S = 1.12;
export const UNLOCK_S = 1.72;
/** Por dónde pasa la mano: hacia fuera desde el centro del coche, sobre la cintura de la puerta y hacia delante. */
type Spot = readonly [out: number, up: number, ahead: number];
const HANDLE: Spot = [0.825, -0.115, -0.18];
const WIND: Spot = [1.3, 0.62, -0.24];
const PANE: Spot = [0.76, 0.17, 0.06];
const PATH: readonly (readonly [t: number, spot: Spot])[] = [
  [0, [1.16, 0.2, -0.2]], [0.3, WIND], [BLOWS[0], PANE], [0.54, [0.8, 0.19, 0.05]], [0.76, WIND], [BLOWS[1], [0.7, 0.16, 0.06]], [REACH_IN_S, [1, 0.32, -0.02]],
  [1.38, [0.68, 0.17, 0.05]], [1.6, [0.62, -0.06, 0.02]], [UNLOCK_S, [0.62, 0, 0]], [1.95, [0.8, 0.24, -0.02]], [2.05, [0.98, 0.12, -0.12]], [BREAK_S, HANDLE],
];

export function breakWork(t: number, side: 1 | -1): DoorWork & { spot: Spot; tool: boolean } {
  let i = 0;
  while (i < PATH.length - 2 && t >= PATH[i + 1]![0]) i += 1;
  const [[t0, a], [t1, b]] = [PATH[i]!, PATH[i + 1]!];
  const blow = BLOWS.includes(t1 as (typeof BLOWS)[number]);
  const u = clamp01((t - t0) / (t1 - t0));
  // El golpe va cada vez más deprisa; lo demás, suave.
  const k = blow ? u ** 3 : u * u * (3 - 2 * u);
  const wind = bump(t, 0, 0.3, BLOWS[0]) + bump(t, 0.52, 0.76, BLOWS[1]);
  const hit = bump(t, 0.32, BLOWS[0], 0.62) + bump(t, 0.78, BLOWS[1], REACH_IN_S);
  const inside = bump(t, REACH_IN_S, 1.55, BREAK_S);
  const pose = bracePose(0.35 + 0.35 * hit + 1.15 * inside, 0.55 * wind, side);
  // Aparta la cara del cristal al golpear y mira dentro al buscar el pestillo.
  pose.HeadPivot = [-0.12 + 0.18 * hit - 0.35 * inside, -side * 0.55 * hit, side * 0.12 * inside];
  return {
    pose, near: 0.75 * smooth(t, 0, 0.3) + 0.25 * smooth(t, REACH_IN_S, 1.38), grip: smooth(t, 0, 0.22),
    spot: [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)], tool: t < REACH_IN_S + 0.1,
  };
}

/** Portones de una furgoneta: las dos manos a las manillas y atrás, que se abren hacia uno. */
export const GATE_S = 1.05;
export function gateWork(t: number): DoorWork {
  const lean = smooth(t, 0, LATCH_S * 0.8) * (1 - smooth(t, LATCH_S, 0.6));
  const back = bump(t, LATCH_S * 0.8, 0.62, GATE_S);
  return { pose: bothArms(bracePose(lean, back, 1)), near: smooth(t, 0, 0.24) - 1.7 * bump(t, LATCH_S, 0.62, GATE_S) - smooth(t, LATCH_S, 0.6), grip: smooth(t, 0.02, LATCH_S * 0.85) * (1 - smooth(t, 0.62, GATE_S - 0.1)) };
}

/** Los junta otra vez y los deja caer. */
export const GATE_SHUT_S = 0.95;
export const GATE_PUSH_S = 0.34;
export function gateShutWork(t: number): DoorWork {
  const push = bump(t, 0, 0.55, GATE_SHUT_S);
  return { pose: bothArms(bracePose(push, 0, 1)), near: 0.9 * bump(t, GATE_PUSH_S, 0.6, GATE_SHUT_S), grip: smooth(t, 0.02, GATE_PUSH_S) * (1 - smooth(t, 0.68, GATE_SHUT_S - 0.04)) };
}

function bothArms(pose: Pose): Pose {
  return { ...pose, ArmLeft: [0, 0, 0], ArmRight: [0, 0, 0], ElbowLeft: [0, 0, 0], ElbowRight: [0, 0, 0], TorsoPivot: [pose.TorsoPivot![0], 0, 0], HeadPivot: [pose.HeadPivot![0], 0, 0] };
}

/** Saca a alguien del asiento: se mete, lo agarra con las dos manos, tira hacia atrás y lo suelta a un lado. */
export function haulPose(part: number, side: 1 | -1 = 1): Pose {
  const lean = bump(part, 0, 0.24, 0.52);
  const grab = smooth(part, 0.05, 0.24) * (1 - smooth(part, 0.78, 1));
  const pull = bump(part, 0.3, 0.62, 1);
  const out: Pose = {
    TorsoPivot: [-0.72 * lean + 0.26 * pull, -side * 0.75 * bump(part, 0.4, 0.75, 1), 0],
    HeadPivot: [0.3 * lean - 0.1 * pull, 0, 0],
  };
  for (const name of ['Left', 'Right'] as const) {
    const s = name === 'Left' ? 1 : -1;
    const front = s === side;
    out[`Arm${name}`] = [grab * (1.35 - 0.55 * pull), 0, -s * 0.12 * grab];
    out[`Elbow${name}`] = [0.2 * grab + 1.05 * pull, 0, 0];
    // Al inclinarse adelanta un pie; al tirar, se echa atrás sobre el otro.
    out[`Leg${name}`] = [front ? 0.5 * lean + 0.32 * pull : -0.25 * lean - 0.3 * pull, 0, s * 0.1 * grab];
    out[`Knee${name}`] = [front ? -0.55 * lean - 0.25 * pull : -0.12 * lean - 0.42 * pull, 0, 0];
    out[`Foot${name}`] = [front ? 0.05 * lean : 0.35 * lean + 0.5 * pull, 0, 0];
  }
  return out;
}

/** Segundos en ponerse el casco, y cuándo la cabeza entra en él: desde ahí esconde el pelo. */
export const DON_S = 1.75;
export const CAP_S = 1.12;
const TAKE_S = 0.34;
export interface HelmetWork {
  pose: Pose;
  /** Dónde va el casco: del asiento (0) a delante del pecho (1), de ahí a encima de la cabeza (2) y encajado (3). */
  way: number;
  /** Lo que llevan las manos al casco y lo que la derecha busca el cierre de la barbilla. */
  grip: number;
  strap: number;
}
/** Lo coge del asiento con las dos manos, lo sube, se lo encaja agachando la cabeza y abrocha la correa. Al revés, se lo quita. */
export function helmetWork(t: number): HelmetWork {
  const stoop = bump(t, 0, TAKE_S, 0.72);
  const raise = bump(t, 0.6, 0.98, 1.36);
  const pull = bump(t, 0.98, 1.2, 1.42);
  const strap = bump(t, 1.34, 1.5, DON_S);
  const pose: Pose = {
    TorsoPivot: [-0.46 * stoop + 0.08 * raise, 0, 0],
    HeadPivot: [-0.3 * stoop + 0.12 * raise - 0.34 * pull + 0.22 * strap, 0.12 * strap, 0],
  };
  for (const name of ['Left', 'Right'] as const) {
    const s = name === 'Left' ? 1 : -1;
    pose[`Leg${name}`] = [(s > 0 ? 0.22 : -0.1) * stoop, 0, 0.03 * s];
    pose[`Knee${name}`] = [(s > 0 ? -0.3 : -0.16) * stoop, 0, 0];
    pose[`Foot${name}`] = [(s > 0 ? 0.08 : 0.26) * stoop, 0, 0];
  }
  return { pose, way: smooth(t, TAKE_S, 0.68) + smooth(t, 0.62, 0.98) + smooth(t, 0.98, 1.24), grip: smooth(t, 0.02, TAKE_S - 0.04) * (1 - smooth(t, 1.28, 1.44)), strap };
}

/** Segundos en poner de pie una moto tirada. */
export const LIFT_S = 1.5;
/** En cuclillas agarra el manillar y el asiento, y la levanta empujando con las piernas. `squat` va de 0 a 1 y `up` es lo levantada que está. */
export function liftWork(t: number): { pose: Pose; squat: number; up: number; grip: number } {
  const up = smooth(t, 0.5, 1.28);
  return {
    pose: { TorsoPivot: [-0.95 * bump(t, 0, 0.42, 1.15) - 0.16 * bump(t, 0.9, 1.2, LIFT_S), 0, 0], HeadPivot: [0.5 * bump(t, 0, 0.42, 1.1), 0, 0] },
    squat: smooth(t, 0, 0.42) * (1 - smooth(t, 0.55, 1.05)), up, grip: smooth(t, 0.1, 0.42) * (1 - smooth(t, 1.3, LIFT_S)),
  };
}

interface Rider {
  torso: number;
  head: number;
  /** Hombro: adelante y hacia fuera; luego, codo. */
  arm: readonly [number, number];
  elbow: number;
  leg: readonly [number, number];
  knee: number;
  foot: number;
}
/** Cómo se va en cada moto. Lo calcula tools/motos.js para que manos y pies lleguen a su sitio. */
const RIDERS: Record<BikeKind, Rider> = {
  scooter: { torso: -0.28, head: 0.2, arm: [0.74, 0], elbow: 0.46, leg: [1.35, -0.01], knee: -1.4, foot: -0.04 },
  naked: { torso: -0.55, head: 0.4, arm: [0.97, 0.18], elbow: 0.73, leg: [0.99, 0.36], knee: -1.78, foot: 0.64 },
  racer: { torso: -0.95, head: 0.75, arm: [1.25, 0.14], elbow: 0.66, leg: [1.02, 0.49], knee: -2.04, foot: 0.84 },
  trail: { torso: -0.42, head: 0.32, arm: [0.93, 0.26], elbow: 0.65, leg: [0.95, 0.3], knee: -1.65, foot: 0.56 },
  cruiser: { torso: 0.02, head: 0, arm: [0.96, 0.27], elbow: 0.64, leg: [1.46, 0.2], knee: -0.67, foot: -0.88 },
  retro: { torso: -0.2, head: 0.14, arm: [0.57, 0], elbow: 0.6, leg: [1.35, -0.01], knee: -1.4, foot: -0.04 },
  cafe: { torso: -0.78, head: 0.6, arm: [1.3, 0.1], elbow: 0.33, leg: [1.05, 0.35], knee: -1.78, foot: 0.58 },
  tourer: { torso: 0, head: 0, arm: [1.33, 0.2], elbow: 0.05, leg: [1.46, 0.2], knee: -0.67, foot: -0.88 },
};

/**
 * En moto: de pie a su lado (`p` 0) a montado (1), pasando la pierna derecha por
 * encima. `halt` baja el pie izquierdo al suelo al pararse.
 */
export function mountPose(kind: BikeKind, p: number, steer = 0, halt = 0, hauled = 0): Pose {
  const r = RIDERS[kind];
  const sit = smooth(p, 0.2, 0.95);
  const mid = Math.sin(Math.PI * Math.min(1, Math.max(0, p)));
  const flail = hauled * (1 - sit) + hauled * mid * 0.5;
  const out: Pose = { Hips: [0, 0, 0], TorsoPivot: [r.torso * sit - 0.3 * mid, 0, 0], HeadPivot: [r.head * sit, steer * 0.35 * sit, 0] };
  for (const side of ['Left', 'Right'] as const) {
    const s = side === 'Left' ? 1 : -1;
    const down = side === 'Left' ? halt * sit : 0;
    const over = side === 'Right' ? mid : 0;
    const eased = (up: number, floor: number): number => mix(up, floor, down);
    // Al girar el manillar, una mano se adelanta y la otra se recoge.
    const push = -s * steer * 0.45;
    out[`Arm${side}`] = [(r.arm[0] + push * 0.6) * sit + 0.4 * mid * (1 - sit) + flail * 1.5, 0, s * (r.arm[1] * sit - flail * 0.35)];
    out[`Elbow${side}`] = [Math.max(0.05, r.elbow - push) * sit + flail * 0.7, 0, 0];
    out[`Leg${side}`] = [eased(r.leg[0], 0.22) * sit + 0.25 * over, 0, s * (eased(r.leg[1], 0.4) * sit + 1.15 * over)];
    out[`Knee${side}`] = [eased(r.knee, -0.28) * sit - 0.5 * over, 0, 0];
    out[`Foot${side}`] = [eased(r.foot, 0.06) * sit, 0, 0];
  }
  return out;
}
