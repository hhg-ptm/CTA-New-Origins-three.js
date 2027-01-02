import { ANKLE_M, bonesOf, HIP_M, standing, type Bones, type Stance, type Turn3 } from './repose';

/** Alto de la cadera respecto al agua: flotando de pie, a braza y a crol. */
const FLOAT_M = -0.56;
const PRONE_M = -0.2;
const FLOAT: Stance = { ...standing(0, 0, 0), reach: 0.18, ankle: -0.62, open: 0.12 };

const TAU = Math.PI * 2;
const smooth = (a: number, b: number, v: number): number => {
  const k = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
const mix = (a: Turn3, b: Turn3, k: number): Turn3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** Pedaleo y manos que reman despacio, sin moverse del sitio. */
function treading(t: number): Bones {
  const base = bonesOf(FLOAT, t);
  const [l, r] = [Math.sin(t * 3.4), Math.sin(t * 3.4 + Math.PI)];
  const scull = Math.sin(t * 2.2);
  return {
    ...base,
    LegLeft: [0.45 + 0.28 * l, 0, -0.2], LegRight: [0.45 + 0.28 * r, 0, 0.2], KneeLeft: [-0.85 - 0.45 * l, 0, 0], KneeRight: [-0.85 - 0.45 * r, 0, 0], FootLeft: [-0.5, 0, 0], FootRight: [-0.5, 0, 0],
    TorsoPivot: [0.04, 0, 0], HeadPivot: [0.05, 0, 0],
    ArmLeft: [0.55, 0.15 + 0.3 * scull, -0.75], ArmRight: [0.55, -0.15 - 0.3 * scull, 0.75], ElbowLeft: [0.75, 0, 0], ElbowRight: [0.75, 0, 0],
  };
}

/** Braza: se desliza, abre los brazos, recoge y da la patada. `c`, por dónde va la brazada. */
function breast(c: number): Bones {
  const open = smooth(0.25, 0.5, c) * (1 - smooth(0.6, 0.85, c));
  const tuck = smooth(0.45, 0.65, c) * (1 - smooth(0.72, 0.95, c));
  const draw = smooth(0.4, 0.68, c) * (1 - smooth(0.74, 0.9, c));
  const kick = smooth(0.72, 0.84, c) * (1 - smooth(0.86, 1, c));
  return {
    ArmLeft: [2.9 - tuck * 1.3, 0, -0.06 - open * 0.95], ArmRight: [2.9 - tuck * 1.3, 0, 0.06 + open * 0.95], ElbowLeft: [0.06 + tuck * 1.7, 0, 0], ElbowRight: [0.06 + tuck * 1.7, 0, 0],
    LegLeft: [0.05 + draw * 0.8, 0, -0.05 - kick * 0.4 - draw * 0.35], LegRight: [0.05 + draw * 0.8, 0, 0.05 + kick * 0.4 + draw * 0.35], KneeLeft: [-0.1 - draw * 1.75, 0, 0], KneeRight: [-0.1 - draw * 1.75, 0, 0],
    FootLeft: [-0.9 + draw * 0.9, 0, 0], FootRight: [-0.9 + draw * 0.9, 0, 0], TorsoPivot: [0.12 + tuck * 0.22, 0, 0], HeadPivot: [0.62 + tuck * 0.12, 0, 0],
  };
}

/** Crol: un brazo tira bajo el agua mientras el otro vuelve por el aire, con batido de piernas. */
function crawl(c: number, t: number): Bones {
  const arm = (phase: number): { swing: number; bend: number } => {
    const u = (c + phase) % 1;
    // El de dentro del agua va más despacio que el que vuelve.
    const turn = u < 0.6 ? (u / 0.6) * Math.PI : Math.PI + ((u - 0.6) / 0.4) * Math.PI;
    return { swing: 3 - turn, bend: u < 0.6 ? 0.45 * Math.sin((u / 0.6) * Math.PI) : 1.5 * Math.sin(((u - 0.6) / 0.4) * Math.PI) };
  };
  const [l, r] = [arm(0), arm(0.5)];
  const roll = Math.sin(c * TAU) * 0.3;
  const kick = Math.sin(t * 13) * 0.24;
  return {
    ArmLeft: [l.swing, 0, -0.12], ArmRight: [r.swing, 0, 0.12], ElbowLeft: [l.bend, 0, 0], ElbowRight: [r.bend, 0, 0],
    LegLeft: [kick, 0, -0.03], LegRight: [-kick, 0, 0.03], KneeLeft: [-0.22 - kick * 0.5, 0, 0], KneeRight: [-0.22 + kick * 0.5, 0, 0], FootLeft: [-1, 0, 0], FootRight: [-1, 0, 0],
    TorsoPivot: [0.08, roll, 0], HeadPivot: [0.42, -roll * 0.6 + Math.max(0, Math.sin(c * TAU)) * 0.55, 0],
  };
}

/** Cómo va el cuerpo en el agua: `go` 0 flotando y 1 nadando; `fast` 0 a braza y 1 a crol; `c`, la brazada. */
export function swimming(t: number, c: number, go: number, fast: number): { hip: number; lean: number; bones: Bones } {
  const still = treading(t);
  if (go < 0.01) return { hip: FLOAT_M + 0.03 * Math.sin(t * 1.7), lean: 0, bones: still };
  const [slow, quick] = [breast(c), crawl(c, t)];
  const bones: Bones = {};
  for (const name of Object.keys(still) as (keyof Bones)[]) bones[name] = mix(still[name]!, mix(slow[name]!, quick[name]!, fast), go);
  const bob = 0.05 * Math.sin(c * TAU) * (1 - fast);
  return { hip: FLOAT_M + (PRONE_M + bob - FLOAT_M) * go + 0.03 * Math.sin(t * 1.7) * (1 - go), lean: -(1.16 + 0.2 * fast) * go, bones };
}

/** Brazadas por segundo. */
export const strokeRate = (pace: number, fast: number): number => (0.42 + 0.25 * fast) * Math.min(1.2, 0.35 + pace);

/** Subir por la escalerilla, de espaldas al agua. `water`, alto del agua; `f` es hacia fuera y 0 es el borde. */
export const climbOut = (water: number): Stance[] => {
  const grip = { ArmLeft: [1.35, 0, -0.1] as Turn3, ArmRight: [1.35, 0, 0.1] as Turn3, ElbowLeft: [0.5, 0, 0] as Turn3, ElbowRight: [0.5, 0, 0] as Turn3 };
  const at = (f: number, y: number, reach: number, ankle: number, time: number, limbs: Stance['limbs']): Stance => ({ ...standing(f, 0, 0), y, reach, ankle, time, limbs });
  return [
    at(-0.5, water + FLOAT_M, 0.18, water - 1.18, 0, { ArmLeft: [0.55, 0.15, -0.5], ArmRight: [0.55, -0.15, 0.5], ElbowLeft: [0.75, 0, 0], ElbowRight: [0.75, 0, 0] }),
    at(-0.36, water - 0.4, 0.26, water - 0.95, 0.5, { ...grip, TorsoPivot: [-0.15, 0, 0] }),
    at(-0.34, water + 0.05, 0.24, water - 0.6, 0.55, { ...grip, TorsoPivot: [-0.2, 0, 0], ArmLeft: [1, 0, -0.1], ArmRight: [1, 0, 0.1] }),
    at(-0.3, water + 0.45, 0.2, water - 0.25, 0.55, { ...grip, TorsoPivot: [-0.3, 0, 0], ArmLeft: [0.6, 0, -0.1], ArmRight: [0.6, 0, 0.1], ElbowLeft: [0.7, 0, 0], ElbowRight: [0.7, 0, 0] }),
    at(0.05, HIP_M - 0.02, 0.12, ANKLE_M + 0.06, 0.55, { TorsoPivot: [-0.3, 0, 0], ArmLeft: [0.1, 0, -0.1], ArmRight: [0.1, 0, 0.1], ElbowLeft: [0.5, 0, 0], ElbowRight: [0.5, 0, 0] }),
    at(0.5, HIP_M, 0, ANKLE_M, 0.45, {}),
  ];
};

/** Un pie tras otro en los peldaños: lo que se suma a cada pierna. */
export function rungs(bones: Bones, at: number): Bones {
  const k = Math.sin(Math.min(1, Math.max(0, (at - 0.6) / 0.6)) * (Math.PI / 2)) * Math.min(1, Math.max(0, 4.4 - at));
  const step = Math.sin(at * Math.PI) * 0.34 * k;
  const add = (name: keyof Bones, by: number): Turn3 => [bones[name]![0] + by, bones[name]![1], bones[name]![2]];
  return { ...bones, LegLeft: add('LegLeft', Math.max(0, step)), KneeLeft: add('KneeLeft', -Math.max(0, step) * 1.7), LegRight: add('LegRight', Math.max(0, -step)), KneeRight: add('KneeRight', -Math.max(0, -step) * 1.7) };
}

/** Tirarse de pie desde el borde: `f` es hacia el agua. */
export const plunge = (water: number): Stance[] => [
  { ...standing(-0.42, 0, 0), time: 0.3 },
  { ...standing(-0.36, 0, 0), y: 0.66, reach: -0.02, time: 0.26, limbs: { TorsoPivot: [-0.45, 0, 0], ArmLeft: [-0.7, 0, 0], ArmRight: [-0.7, 0, 0] } },
  { ...standing(0.35, 0, 0), y: 1.22, reach: 0.1, ankle: 0.56, time: 0.26, limbs: { ArmLeft: [1.5, 0, -0.7], ArmRight: [1.5, 0, 0.7], ElbowLeft: [0.3, 0, 0], ElbowRight: [0.3, 0, 0] } },
  { ...standing(0.95, 0, 0), y: water + 0.35, reach: 0.04, ankle: water - 0.38, time: 0.24, limbs: { ArmLeft: [0.9, 0, -1.1], ArmRight: [0.9, 0, 1.1], ElbowLeft: [0.3, 0, 0], ElbowRight: [0.3, 0, 0] } },
  { ...standing(1.1, 0, 0), y: water - 1.02, reach: 0.12, ankle: water - 1.4, open: 0.1, time: 0.34, limbs: { ArmLeft: [1.6, 0, -1.2], ArmRight: [1.6, 0, 1.2], ElbowLeft: [0.2, 0, 0], ElbowRight: [0.2, 0, 0] } },
  { ...FLOAT, f: 1.15, y: water + FLOAT_M, ankle: water + FLOAT_M - 0.62, time: 0.7, limbs: { ArmLeft: [0.55, 0.15, -0.75], ArmRight: [0.55, -0.15, 0.75], ElbowLeft: [0.75, 0, 0], ElbowRight: [0.75, 0, 0] } },
];
