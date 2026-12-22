import type { BoneName } from './gait';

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
export function boardPose(p: number, steer = 0, hauled = 0): Partial<Record<BoneName, [number, number, number]>> {
  const sit = smooth(p, 0.2, 0.95);
  const mid = Math.sin(Math.PI * Math.min(1, Math.max(0, p)));
  const flail = hauled * (1 - sit) + hauled * mid * 0.5;
  const out: Partial<Record<BoneName, [number, number, number]>> = {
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
export function handlePose(part: number): Partial<Record<BoneName, [number, number, number]>> {
  const reach = Math.sin(Math.PI * Math.min(1, Math.max(0, part)));
  return { TorsoPivot: [-0.14 * reach, 0, 0], ArmRight: [0.95 * reach, 0, 0], ElbowRight: [0.35 * reach, 0, 0], HeadPivot: [-0.12 * reach, 0, 0] };
}
