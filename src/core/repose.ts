import type { BoneName } from './gait';

/**
 * Posturas de reposo: sentarse, tumbarse, ducharse, bañarse. Cada una se cuenta por dónde está la cadera y dónde apoyan los
 * pies; las piernas salen solas, así que los pies no se mueven del suelo mientras el cuerpo baja.
 *
 * Las medidas van en los ejes de lo que se usa: `f`, metros hacia donde mira; `s`, hacia su derecha; `y`, desde el suelo.
 */
export type Turn3 = readonly [number, number, number];
type Limb = 'TorsoPivot' | 'HeadPivot' | 'ArmLeft' | 'ArmRight' | 'ElbowLeft' | 'ElbowRight';
const LIMBS: readonly Limb[] = ['TorsoPivot', 'HeadPivot', 'ArmLeft', 'ArmRight', 'ElbowLeft', 'ElbowRight'];

export interface Stance {
  f: number;
  s: number;
  /** Altura de la cadera. */
  y: number;
  /** Giro respecto a lo que se usa; positivo, a su izquierda. */
  turn: number;
  /** Inclinación de todo el cuerpo sobre la cadera: π/2 es tumbado boca arriba y −π/2, boca abajo. */
  lean: number;
  /** El tobillo: metros por delante de la cadera y altura. */
  reach: number;
  ankle: number;
  /** Separación de las piernas. */
  open: number;
  limbs: Partial<Record<Limb, Turn3>>;
  /** Segundos que tarda en llegar desde la anterior. */
  time: number;
}

export const HIP_M = 0.87;
/** Tobillo de quien está de pie. */
export const ANKLE_M = 0.11;
const BONE_M = 0.38;
const REST: Turn3 = [0, 0, 0];

const STAND: Stance = { f: 0, s: 0, y: HIP_M, turn: 0, lean: 0, reach: 0, ankle: ANKLE_M, open: 0, limbs: {}, time: 0 };
const stance = (change: Partial<Stance>): Stance => ({ ...STAND, ...change });

/** Muslo, rodilla y pie para que el tobillo caiga a `reach` por delante y `drop` por debajo de la cadera. */
export function legBend(reach: number, drop: number, lean = 0): { thigh: number; knee: number; foot: number } {
  const far = Math.min(Math.hypot(reach, drop), BONE_M * 2 - 1e-4);
  const fold = Math.acos(far / (BONE_M * 2));
  const thigh = Math.atan2(reach, drop) + fold;
  const knee = -2 * fold;
  return { thigh: thigh - lean, knee, foot: -(thigh + knee) * Math.max(0, 1 - Math.abs(lean)) };
}

/** Sentarse de espaldas a un asiento de altura `seat`, con los pies donde estaba de pie. */
export const sitDown = (seat: number): readonly Stance[] => [
  stance({ f: 0.54, time: 0.45 }),
  stance({ f: 0.34, y: 0.72, reach: 0.2, open: 0.05, time: 0.42, limbs: { TorsoPivot: [-0.6, 0, 0], HeadPivot: [0.3, 0, 0], ArmLeft: [0.35, 0.1, 0], ArmRight: [0.35, -0.1, 0], ElbowLeft: [0.5, 0, 0], ElbowRight: [0.5, 0, 0] } }),
  stance({ f: 0.1, y: seat + 0.08, reach: 0.44, open: 0.07, time: 0.4, limbs: { TorsoPivot: [-0.25, 0, 0], HeadPivot: [0.15, 0, 0], ArmLeft: [0.3, 0.4, 0], ArmRight: [0.3, -0.4, 0], ElbowLeft: [1, 0, 0], ElbowRight: [1, 0, 0] } }),
  stance({ f: 0.08, y: seat + 0.07, reach: 0.46, open: 0.09, time: 0.5, limbs: { TorsoPivot: [0.22, 0, 0], HeadPivot: [-0.16, 0, 0], ArmLeft: [-0.08, 0.48, 0.05], ArmRight: [-0.08, -0.48, -0.05], ElbowLeft: [1.06, 0, 0], ElbowRight: [1.06, 0, 0] } }),
];

/** Tumbarse: se sienta en el borde, sube las piernas y se echa. Se llega por la izquierda de quien está tumbado. */
export const lieDown = (top: number, edge: number): readonly Stance[] => {
  const side = Math.PI / 2;
  const back: Turn3 = [-0.55, 0, 0];
  return [
    stance({ f: 0.1, s: -edge - 0.38, turn: side, time: 0.45 }),
    stance({ f: 0.1, s: -edge - 0.2, y: 0.8, turn: side, reach: 0.18, time: 0.4, limbs: { TorsoPivot: [-0.5, 0, 0], HeadPivot: [0.25, 0, 0], ArmLeft: [0.25, 0, -0.1], ArmRight: [0.25, 0, 0.1], ElbowLeft: [0.3, 0, 0], ElbowRight: [0.3, 0, 0] } }),
    stance({ f: 0.1, s: -edge + 0.06, y: top + 0.08, turn: side, reach: 0.44, open: 0.04, time: 0.4, limbs: { TorsoPivot: [-0.1, 0, 0], ArmLeft: [-0.2, 0, -0.2], ArmRight: [-0.2, 0, 0.2], ElbowLeft: [0.15, 0, 0], ElbowRight: [0.15, 0, 0] } }),
    stance({ f: 0.06, s: -edge * 0.5, y: top + 0.1, turn: 0.8, reach: 0.52, ankle: top + 0.2, open: 0.04, time: 0.45, limbs: { TorsoPivot: [0.25, 0, 0], HeadPivot: [-0.2, 0, 0], ArmLeft: back, ArmRight: back, ElbowLeft: [0.1, 0, 0], ElbowRight: [0.1, 0, 0] } }),
    stance({ f: 0, y: top + 0.1, turn: 0, reach: 0.74, ankle: top + 0.1, open: 0.05, time: 0.4, limbs: { TorsoPivot: [0.3, 0, 0], HeadPivot: [-0.25, 0, 0], ArmLeft: back, ArmRight: back, ElbowLeft: [0.2, 0, 0], ElbowRight: [0.2, 0, 0] } }),
    stance({ f: -0.02, y: top + 0.1, lean: 1.5, reach: 0.755, ankle: top + 0.08, open: 0.07, time: 0.75, limbs: { TorsoPivot: [-0.06, 0, 0], HeadPivot: [-0.3, 0, 0], ArmLeft: [0.06, 1.3, 0], ArmRight: [0.05, 0, 0.14], ElbowLeft: [1.25, 0, 0], ElbowRight: [0.12, 0, 0] } }),
  ];
};

/** La misma postura por el otro lado. */
export function mirrored(a: Stance): Stance {
  const { limbs } = a;
  const flip = (t: Turn3 | undefined): Turn3 | undefined => t && [t[0], -t[1], -t[2]];
  const other: Partial<Record<Limb, Turn3>> = {};
  const put = (to: Limb, from: Limb): void => { const t = flip(limbs[from]); if (t) other[to] = t; };
  put('TorsoPivot', 'TorsoPivot'); put('HeadPivot', 'HeadPivot'); put('ArmLeft', 'ArmRight'); put('ArmRight', 'ArmLeft'); put('ElbowLeft', 'ElbowRight'); put('ElbowRight', 'ElbowLeft');
  return { ...a, s: -a.s, turn: -a.turn, limbs: other };
}

/** De pie bajo el agua, lavándose la cabeza. */
export const WASHING: Stance = stance({ open: 0.05, limbs: { TorsoPivot: [-0.04, 0, 0], HeadPivot: [0.16, 0, 0], ArmLeft: [2.35, 0.9, -0.5], ArmRight: [2.35, -0.9, 0.5], ElbowLeft: [2.05, 0, 0], ElbowRight: [2.05, 0, 0] } });

/** Recostado en la bañera: entra sentado y se echa contra el borde, con las rodillas asomando y el brazo izquierdo por fuera. Las alturas, desde el fondo. */
export const SOAKING: readonly Stance[] = [
  stance({ f: -0.1, y: 0.12, lean: 0.05, reach: 0.5, ankle: 0.07, open: 0.06, limbs: { TorsoPivot: [-0.3, 0, 0], HeadPivot: [-0.1, 0, 0], ArmLeft: [0.75, 0, 0], ArmRight: [0.75, 0, 0], ElbowLeft: [0.35, 0, 0], ElbowRight: [0.35, 0, 0] } }),
  stance({ f: -0.16, y: 0.12, lean: 0.72, reach: 0.56, ankle: 0.07, open: 0.07, time: 1.6, limbs: { TorsoPivot: [0.02, 0, 0], HeadPivot: [-0.38, 0, 0], ArmLeft: [-0.72, 0, 1.5], ArmRight: [0.05, 0, -0.12], ElbowLeft: [1.35, 0, 0], ElbowRight: [0.75, 0, 0] } }),
];

const ease = (k: number): number => k * k * (3 - 2 * k);
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

/** La postura a `u` (0..1) de camino entre dos. */
export function between(a: Stance, b: Stance, u: number): Stance {
  const k = ease(Math.min(1, Math.max(0, u)));
  const limbs: Partial<Record<Limb, Turn3>> = {};
  for (const limb of LIMBS) {
    const [from, to] = [a.limbs[limb] ?? REST, b.limbs[limb] ?? REST];
    limbs[limb] = [mix(from[0], to[0], k), mix(from[1], to[1], k), mix(from[2], to[2], k)];
  }
  return {
    f: mix(a.f, b.f, k), s: mix(a.s, b.s, k), y: mix(a.y, b.y, k), turn: mix(a.turn, b.turn, k), lean: mix(a.lean, b.lean, k),
    reach: mix(a.reach, b.reach, k), ankle: mix(a.ankle, b.ankle, k), open: mix(a.open, b.open, k), limbs, time: b.time,
  };
}

/** Va de una postura a otra por una lista; `at` cuenta posturas: 1,5 es a medio camino entre la segunda y la tercera. */
export class Passage {
  at = 0;

  constructor(readonly keys: Stance[]) {}

  get done(): boolean {
    return this.at >= this.keys.length - 1;
  }

  /** Avanza, o vuelve con `way` −1, y devuelve si ha llegado a la punta. */
  move(dt: number, way: 1 | -1): boolean {
    const last = this.keys.length - 1;
    let left = dt;
    while (left > 0 && (way > 0 ? this.at < last : this.at > 0)) {
      const leg = way > 0 ? Math.floor(this.at) : Math.ceil(this.at) - 1;
      const time = Math.max(0.01, this.keys[leg + 1]!.time);
      const room = (way > 0 ? leg + 1 - this.at : this.at - leg) * time;
      const step = Math.min(left, room);
      this.at = step === room ? (way > 0 ? leg + 1 : leg) : this.at + (way * step) / time;
      left -= step;
    }
    return way > 0 ? this.at >= last : this.at <= 0;
  }

  get now(): Stance {
    const leg = Math.min(this.keys.length - 2, Math.floor(this.at));
    return between(this.keys[leg]!, this.keys[leg + 1]!, this.at - leg);
  }
}

export type Bones = Partial<Record<BoneName, Turn3>>;

/** Los ángulos de una postura; `t` la hace respirar y `scrub`, frotarse la cabeza. */
export function bonesOf(at: Stance, t: number, scrub = 0): Bones {
  const leg = legBend(at.reach, at.y - at.ankle, at.lean);
  const breath = 0.014 * Math.sin(t * 1.5);
  const limb = (name: Limb, dx = 0, dy = 0): Turn3 => {
    const [x, y, z] = at.limbs[name] ?? REST;
    return [x + dx, y + dy, z];
  };
  const rub = scrub * 0.16;
  return {
    LegLeft: [leg.thigh, 0, -at.open], LegRight: [leg.thigh, 0, at.open], KneeLeft: [leg.knee, 0, 0], KneeRight: [leg.knee, 0, 0], FootLeft: [leg.foot, 0, 0], FootRight: [leg.foot, 0, 0],
    TorsoPivot: limb('TorsoPivot', breath), HeadPivot: limb('HeadPivot', -breath + rub * 0.3 * Math.sin(t * 2.3)),
    ArmLeft: limb('ArmLeft', rub * Math.sin(t * 7)), ArmRight: limb('ArmRight', -rub * Math.sin(t * 7)),
    ElbowLeft: limb('ElbowLeft', rub * Math.cos(t * 7)), ElbowRight: limb('ElbowRight', -rub * Math.cos(t * 7)),
  };
}

/** Un punto de los ejes de lo que se usa, en el mapa. `face`, hacia dónde mira: 0 es +Z. */
export function inMap(at: { x: number; z: number }, face: number, f: number, s: number): { x: number; z: number } {
  const [sin, cos] = [Math.sin(face), Math.cos(face)];
  return { x: at.x + sin * f - cos * s, z: at.z + cos * f + sin * s };
}

/** Al revés: un punto del mapa en los ejes de lo que se usa. */
export function inFrame(at: { x: number; z: number }, face: number, x: number, z: number): { f: number; s: number } {
  const [sin, cos, dx, dz] = [Math.sin(face), Math.cos(face), x - at.x, z - at.z];
  return { f: sin * dx + cos * dz, s: -cos * dx + sin * dz };
}

export const standing = (f: number, s: number, turn: number): Stance => stance({ f, s, turn });
