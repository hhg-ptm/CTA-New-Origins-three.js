import type { LidStyle } from '../game/trunkShape';
import type { Pose } from './ride';

/** Cómo se maneja un portón: se levanta, se aparta a un lado o se baja. */
export type LidMove = 'lift' | 'side' | 'drop';
export const lidMove = (style: LidStyle): LidMove => (style === 'side' || style === 'drop' ? style : 'lift');

/** Un instante del gesto: la tapa va con las manos, no por su cuenta. */
export interface TrunkWork {
  pose: Pose;
  /** Cuánto se arrima: 0, donde ha llegado andando; cada unidad, 20 cm. */
  near: number;
  /** Lo que bajan las caderas al doblar las rodillas, en metros. */
  sink: number;
  /** Apertura de la tapa, de 0 a 1. */
  level: number;
  /** Cuánto lleva cada mano la cinemática inversa. */
  hands: { Left: number; Right: number };
}

const clamp01 = (t: number): number => Math.min(1, Math.max(0, t));
const smooth = (t: number, a: number, b: number): number => {
  const u = clamp01((t - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const bump = (t: number, a: number, b: number, c: number): number => smooth(t, a, b) * (1 - smooth(t, b, c));
/** Muslo y pierna, en metros. */
const LIMB_M = 0.43;

/** De pie con las rodillas algo dobladas: `bow` echa el pecho adelante, `dip` flexiona, `look` levanta la cara y `twist` gira el pecho. */
function stoop(bow: number, dip: number, look: number, twist = 0, stride = 0): { pose: Pose; sink: number } {
  const pose: Pose = { Hips: [0, 0, 0], TorsoPivot: [-bow, twist, 0], HeadPivot: [look, -twist * 0.5, 0] };
  for (const name of ['Left', 'Right'] as const) {
    const s = name === 'Left' ? 1 : -1;
    pose[`Leg${name}`] = [dip + s * stride, 0, s * 0.05];
    pose[`Knee${name}`] = [-2 * dip - Math.max(0, -s * stride) * 0.6, 0, 0];
    pose[`Foot${name}`] = [dip - s * stride + Math.max(0, -s * stride) * 0.6, 0, 0];
    // Lo que no lleve la cinemática: codos sueltos y manos por delante.
    pose[`Arm${name}`] = [0.02 + bow * 0.6, 0, s * 0.08];
    pose[`Elbow${name}`] = [0.2 + bow * 0.4, 0, 0];
  }
  return { pose, sink: 2 * LIMB_M * (1 - Math.cos(dip)) };
}

/** Cuándo cede la cerradura. */
export const UNLATCH_S = 0.34;
export const TRUNK_OPEN_S: Record<LidMove, number> = { lift: 1.35, side: 1.25, drop: 1.25 };
/** `close` es lo que hay que arrimarse para llegar al borde: depende de lo que sobresalga el paragolpes. */
export function trunkOpen(move: LidMove, t: number, close = 1): TrunkWork {
  const reach = smooth(t, 0, 0.28);
  if (move === 'side') {
    // Tira de la puerta y se hace atrás, que la rueda de repuesto pasa por delante.
    const pull = bump(t, 0.3, 0.62, 1.2);
    return {
      ...stoop(0.2 * reach * (1 - smooth(t, 0.34, 0.7)) - 0.08 * pull, 0.1 * bump(t, 0.05, 0.4, 1), -0.12 * bump(t, 0, 0.3, 0.7), 0.16 * bump(t, 0, 0.26, 0.5) - 0.38 * pull, -0.2 * pull),
      near: 1.7 * reach - 1.7 * smooth(t, UNLATCH_S, 0.6) - 1.9 * bump(t, UNLATCH_S, 0.68, 1.25),
      level: smooth(t, UNLATCH_S, 1.08), hands: { Left: reach * (1 - smooth(t, 0.72, 1)), Right: 0 },
    };
  }
  if (move === 'drop') {
    // Acompaña la trampilla hasta abajo: pesa.
    const low = smooth(t, UNLATCH_S, 0.92);
    const up = smooth(t, 0.95, 1.25);
    return {
      ...stoop((0.14 * reach + 0.5 * low) * (1 - up), (0.06 * reach + 0.3 * low) * (1 - up), -0.1 * reach * (1 - up), 0, 0.08 * bump(t, 0.3, 0.7, 1.25)),
      near: 1.5 * reach * (1 - smooth(t, UNLATCH_S, 0.7)) - 0.9 * bump(t, 0.4, 0.75, 1.25),
      level: low, hands: { Left: reach * (1 - smooth(t, 0.92, 1.1)), Right: reach * (1 - smooth(t, 0.96, 1.15)) },
    };
  }
  // Se agacha a la manilla y se endereza con la tapa; suelta una mano antes y la otra la lleva hasta arriba.
  const bow = smooth(t, 0, 0.26) * (1 - smooth(t, UNLATCH_S, 0.78));
  const tall = bump(t, 0.6, 0.98, TRUNK_OPEN_S.lift);
  return {
    ...stoop(0.42 * bow - 0.1 * tall, 0.3 * bow, -0.12 * bow + 0.28 * tall, -0.14 * bump(t, 0.72, 1, 1.3), 0.12 * bump(t, 0.38, 0.72, 1.3)),
    near: close * reach * (1 - smooth(t, UNLATCH_S, 0.62)) - 0.8 * bump(t, UNLATCH_S, 0.58, 0.84) + 1.3 * bump(t, 0.66, 1, TRUNK_OPEN_S.lift),
    level: smooth(t, UNLATCH_S, 1.04), hands: { Left: smooth(t, 0.04, 0.28) * (1 - smooth(t, 0.7, 0.95)), Right: reach * (1 - smooth(t, 1.02, 1.28)) },
  };
}

export const TRUNK_SHUT_S: Record<LidMove, number> = { lift: 1.15, side: 1.05, drop: 1.1 };
/** La tapa baja acompañada y el último trecho cae de un empujón. */
const fall = (t: number, from: number, shove: number, left: number, end: number): number =>
  (t < shove ? 1 - (1 - left) * smooth(t, from, shove + (shove - from) * 0.25) / smooth(shove, from, shove + (shove - from) * 0.25) : left * (1 - clamp01((t - shove) / (end - shove)) ** 1.5));

export function trunkShut(move: LidMove, t: number, close = 1): TrunkWork {
  const reach = smooth(t, 0, 0.3);
  if (move === 'side') {
    const push = bump(t, 0.3, 0.72, 1.05);
    return {
      ...stoop(0.24 * push, 0.08 * push, 0, -0.42 * bump(t, 0, 0.28, 0.62) + 0.3 * push, 0.18 * push),
      near: -0.9 * bump(t, 0.05, 0.3, 0.75) + 0.7 * bump(t, 0.5, 0.8, 1.05),
      level: fall(t, 0.28, 0.7, 0.24, 0.86), hands: { Left: 0, Right: reach * (1 - smooth(t, 0.62, 0.84)) },
    };
  }
  if (move === 'drop') {
    const low = reach * (1 - smooth(t, 0.34, 0.76));
    return {
      ...stoop(0.6 * low + 0.14 * bump(t, 0.6, 0.84, 1.1), 0.34 * low, -0.1 * low, 0, 0.14 * bump(t, 0.55, 0.84, 1.1)),
      near: -0.5 * bump(t, 0, 0.3, 0.6) + 1.5 * bump(t, 0.5, 0.84, 1.1),
      level: fall(t, 0.34, 0.78, 0.12, 0.86), hands: { Left: reach * (1 - smooth(t, 0.86, 1.02)), Right: reach * (1 - smooth(t, 0.88, 1.04)) },
    };
  }
  // Estira un brazo, luego el otro, tira hacia abajo con el peso y remata apoyando las dos palmas.
  const high = bump(t, 0, 0.3, 0.62);
  const down = bump(t, 0.42, 0.84, TRUNK_SHUT_S.lift);
  return {
    ...stoop(0.4 * down - 0.08 * high, 0.26 * down, 0.3 * high - 0.1 * down, -0.12 * bump(t, 0, 0.22, 0.5), 0.1 * down),
    near: 1.3 * bump(t, 0, 0.3, 0.56) - 0.8 * bump(t, 0.38, 0.6, 0.84) + close * bump(t, 0.66, 0.86, TRUNK_SHUT_S.lift),
    level: fall(t, 0.32, 0.76, 0.2, 0.88), hands: { Left: smooth(t, 0.14, 0.4) * (1 - smooth(t, 0.9, 1.08)), Right: reach * (1 - smooth(t, 0.92, 1.1)) },
  };
}

/** Ante el maletero abierto: mira lo que hay (`deep` 0) o mete las manos hasta el fondo (`deep` 1). `time` le da aliento. */
export function rummagePose(deep: number, time: number, close = 1): { pose: Pose; near: number; sink: number } {
  const calm = (1 - deep) * Math.sin(time * 1.5);
  const sway = (1 - deep) * Math.sin(time * 0.6);
  return { ...stoop(0.13 + 0.62 * deep + 0.012 * calm, 0.05 + 0.27 * deep, -0.3 + 0.12 * deep, 0.06 * sway, 0.05 + 0.07 * deep), near: 0.2 + Math.max(0, close - 0.3) * deep };
}

/** Segundos en llevar las manos del pecho al fondo, y otros tantos en volver. */
export const DIG_S = 0.4;
export const dig = (u: number): number => smooth(u, 0, 1);
