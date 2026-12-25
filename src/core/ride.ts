import type { BikeKind } from '../game/carModels';
import type { BoneName } from './gait';

export type Pose = Partial<Record<BoneName, [number, number, number]>>;

/** Segundos en acomodarse al volante o en salir de él. */
export const BOARD_S = 0.8;

const smooth = (t: number, a: number, b: number): number => {
  const u = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

/**
 * De pie junto a la puerta (0) a sentado (1). `across` es lo que ha avanzado
 * hacia el asiento, `sink` lo que ha bajado y `turn` lo girado hacia el volante.
 */
export function boardPlace(p: number): { across: number; sink: number; turn: number } {
  return { across: smooth(p, 0.08, 0.85), sink: smooth(p, 0.3, 1), turn: smooth(p, 0.15, 0.9) };
}

/** Postura en ese instante; en 1 es la de conducir. `hauled` levanta los brazos: lo sacan a rastras. */
export function boardPose(p: number, steer = 0, hauled = 0): Pose {
  const sit = smooth(p, 0.2, 0.95);
  const mid = Math.sin(Math.PI * Math.min(1, Math.max(0, p)));
  const flail = hauled * (1 - sit) + hauled * mid * 0.5;
  const out: Pose = {
    Hips: [0, 0, 0],
    // Agacha la cabeza para no darse con el techo.
    TorsoPivot: [0.12 * sit - 0.6 * mid, 0, 0],
    HeadPivot: [-0.1 * sit - 0.1 * mid, 0, 0],
  };
  for (const side of ['Left', 'Right'] as const) {
    const s = side === 'Left' ? 1 : -1;
    const turn = s * steer * 0.3;
    // Una pierna entra (o sale) antes que la otra.
    const lead = smooth(p, side === 'Right' ? 0.05 : 0.35, side === 'Right' ? 0.7 : 0.98);
    out[`Leg${side}`] = [1.72 * lead, 0, 0];
    out[`Knee${side}`] = [-0.55 * lead - 0.8 * Math.sin(Math.PI * lead), 0, 0];
    out[`Foot${side}`] = [-0.75 * lead, 0, 0];
    out[`Arm${side}`] = [(1.12 - turn) * sit + 0.35 * mid + flail * 1.5, 0, s * (-0.12 * sit - flail * 0.35)];
    out[`Elbow${side}`] = [(0.63 + Math.abs(turn) * 0.3) * sit + 0.3 * mid + flail * 0.7, 0, 0];
  }
  return out;
}

/** Alarga la mano al tirador. */
export function handlePose(part: number): Pose {
  const reach = Math.sin(Math.PI * Math.min(1, Math.max(0, part)));
  return { TorsoPivot: [-0.14 * reach, 0, 0], ArmRight: [0.95 * reach, 0, 0], ElbowRight: [0.35 * reach, 0, 0], HeadPivot: [-0.12 * reach, 0, 0] };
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
    const mix = (up: number, floor: number): number => up + (floor - up) * down;
    // Al girar el manillar, una mano se adelanta y la otra se recoge.
    const push = -s * steer * 0.45;
    out[`Arm${side}`] = [(r.arm[0] + push * 0.6) * sit + 0.4 * mid * (1 - sit) + flail * 1.5, 0, s * (r.arm[1] * sit - flail * 0.35)];
    out[`Elbow${side}`] = [Math.max(0.05, r.elbow - push) * sit + flail * 0.7, 0, 0];
    out[`Leg${side}`] = [mix(r.leg[0], 0.22) * sit + 0.25 * over, 0, s * (mix(r.leg[1], 0.4) * sit + 1.15 * over)];
    out[`Knee${side}`] = [mix(r.knee, -0.28) * sit - 0.5 * over, 0, 0];
    out[`Foot${side}`] = [mix(r.foot, 0.06) * sit, 0, 0];
  }
  return out;
}
