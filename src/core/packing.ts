import type { BoneName } from './gait';

/** Lo que se tarda en quitarse la mochila y dejarla, o en volver a ponérsela. */
export const PACK_S = 1.7;
/** Hasta aquí sigue en la espalda; después va en la mano. */
export const PACK_SLIP = 0.4;
/** Desde aquí se posa en su sitio. */
export const PACK_SET = 0.8;

type Bones = Partial<Record<BoneName, readonly [number, number, number]>>;
interface Key {
  t: number;
  weight: number;
  drop: number;
  bones: Bones;
}

const legs = (bend: number): Bones => ({
  LegLeft: [bend, 0, 0], LegRight: [bend, 0, 0], KneeLeft: [-bend * 2, 0, 0], KneeRight: [-bend * 2, 0, 0], FootLeft: [bend, 0, 0], FootRight: [bend, 0, 0],
});
const STRAPS: Bones = {
  ...legs(0), TorsoPivot: [0.03, 0, 0], HeadPivot: [-0.12, 0, 0],
  ArmLeft: [-0.289, 0.387, 0.457], ElbowLeft: [2.4, 0, 0], ArmRight: [-0.289, -0.387, -0.457], ElbowRight: [2.4, 0, 0],
};
/** Un hombro fuera: la mochila resbala hacia la derecha. */
const SLIP: Bones = {
  ...legs(0), TorsoPivot: [-0.04, -0.3, -0.1], HeadPivot: [-0.12, -0.35, 0],
  ArmLeft: [-0.35, 0.2, 0.3], ElbowLeft: [1.1, 0, 0], ArmRight: [-0.5, 0, -0.55], ElbowRight: [1.0, 0, 0],
};
const HELD: Bones = {
  ...legs(0.08), TorsoPivot: [-0.12, -0.12, 0], HeadPivot: [-0.2, -0.25, 0],
  ArmLeft: [0.05, 0, 0.12], ElbowLeft: [0.3, 0, 0], ArmRight: [-0.1, -0.42, -0.25], ElbowRight: [0.26, 0, 0],
};
const PUT: Bones = {
  ...legs(0.55), TorsoPivot: [-0.78, -0.16, 0], HeadPivot: [0.1, -0.25, 0],
  ArmLeft: [0.6, 0, 0.12], ElbowLeft: [0.5, 0, 0], ArmRight: [0.72, 0, -0.16], ElbowRight: [0.06, 0, 0],
};
/** Abrazada sobre las piernas. */
const LAP: Bones = {
  ArmLeft: [0.437, 0.467, 0.055], ElbowLeft: [1.377, 0, 0], ArmRight: [0.437, -0.467, -0.055], ElbowRight: [1.377, 0, 0], HeadPivot: [-0.06, 0, 0],
};
const upper = ({ ArmLeft, ArmRight, ElbowLeft, ElbowRight, TorsoPivot, HeadPivot }: Bones): Bones => ({ ArmLeft: ArmLeft!, ArmRight: ArmRight!, ElbowLeft: ElbowLeft!, ElbowRight: ElbowRight!, TorsoPivot: TorsoPivot!, HeadPivot: HeadPivot! });

const TO_FLOOR: readonly Key[] = [
  { t: 0, weight: 0, drop: 0, bones: STRAPS }, { t: 0.24, weight: 1, drop: 0, bones: STRAPS }, { t: PACK_SLIP, weight: 1, drop: 0, bones: SLIP },
  { t: 0.6, weight: 1, drop: 0, bones: HELD }, { t: PACK_SET, weight: 1, drop: 0.11, bones: PUT }, { t: 0.86, weight: 1, drop: 0.11, bones: PUT }, { t: 1, weight: 0, drop: 0.02, bones: PUT },
];
const TO_LAP: readonly Key[] = [
  { t: 0, weight: 0, drop: 0, bones: upper(STRAPS) }, { t: 0.24, weight: 1, drop: 0, bones: upper(STRAPS) }, { t: PACK_SLIP, weight: 1, drop: 0, bones: upper(SLIP) },
  { t: 0.6, weight: 1, drop: 0, bones: upper(HELD) }, { t: PACK_SET, weight: 1, drop: 0, bones: LAP }, { t: 1, weight: 1, drop: 0, bones: LAP },
];

/** Postura al quitarse la mochila, de puesta (0) a en su sitio (1). Al revés, al ponérsela. */
export function packPose(t: number, where: 'floor' | 'lap'): { weight: number; drop: number; bones: Bones } {
  const keys = where === 'floor' ? TO_FLOOR : TO_LAP;
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1]!.t) i += 1;
  const a = keys[i]!;
  const b = keys[i + 1]!;
  const u = Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t)));
  const s = u * u * (3 - 2 * u);
  const bones: Bones = {};
  for (const name of new Set([...Object.keys(a.bones), ...Object.keys(b.bones)]) as Set<BoneName>) {
    const from = a.bones[name] ?? b.bones[name]!;
    const to = b.bones[name] ?? from;
    bones[name] = [from[0] + (to[0] - from[0]) * s, from[1] + (to[1] - from[1]) * s, from[2] + (to[2] - from[2]) * s];
  }
  return { weight: a.weight + (b.weight - a.weight) * s, drop: a.drop + (b.drop - a.drop) * s, bones };
}
