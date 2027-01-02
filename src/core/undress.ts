import { HIP_M, Passage, standing, type Stance } from './repose';

type Limbs = Stance['limbs'];
interface Move {
  /** Coger la prenda y acabar de quitársela. */
  grab: Partial<Stance> & { limbs: Limbs };
  pull: Partial<Stance> & { limbs: Limbs };
}

/** Los gestos de quitarse cada cosa. Agachado, los pies no se mueven: las piernas salen de la altura de la cadera. */
const MOVES: Readonly<Record<string, Move>> = {
  head: {
    grab: { limbs: { HeadPivot: [-0.12, 0, 0], ArmRight: [2.2, -0.7, 0.35], ElbowRight: [1.9, 0, 0], ArmLeft: [0.1, 0, 0], ElbowLeft: [0.2, 0, 0] } },
    pull: { limbs: { HeadPivot: [0.08, 0, 0], ArmRight: [0.9, 0.2, 0.5], ElbowRight: [0.7, 0, 0], ArmLeft: [0.05, 0, 0], ElbowLeft: [0.15, 0, 0] } },
  },
  over: {
    grab: { limbs: { TorsoPivot: [-0.05, 0, 0], ArmLeft: [0.75, 0.75, 0], ArmRight: [0.75, -0.75, 0], ElbowLeft: [1.75, 0, 0], ElbowRight: [1.75, 0, 0] } },
    pull: { limbs: { TorsoPivot: [0.14, 0, 0], HeadPivot: [-0.1, 0, 0], ArmLeft: [-0.75, 0, -0.35], ArmRight: [-0.75, 0, 0.35], ElbowLeft: [0.35, 0, 0], ElbowRight: [0.35, 0, 0] } },
  },
  top: {
    grab: { limbs: { TorsoPivot: [-0.18, 0, 0], HeadPivot: [-0.25, 0, 0], ArmLeft: [0.4, 0.75, 0], ArmRight: [0.4, -0.75, 0], ElbowLeft: [1.25, 0, 0], ElbowRight: [1.25, 0, 0] } },
    pull: { limbs: { TorsoPivot: [0.1, 0, 0], HeadPivot: [0.1, 0, 0], ArmLeft: [2.85, 0.25, 0], ArmRight: [2.85, -0.25, 0], ElbowLeft: [0.75, 0, 0], ElbowRight: [0.75, 0, 0] } },
  },
  shoes: {
    grab: { y: HIP_M - 0.3, limbs: { TorsoPivot: [-1.15, 0, 0], HeadPivot: [0.35, 0, 0], ArmLeft: [1.25, 0.1, 0], ArmRight: [1.25, -0.1, 0], ElbowLeft: [0.2, 0, 0], ElbowRight: [0.2, 0, 0] } },
    pull: { y: HIP_M - 0.24, limbs: { TorsoPivot: [-1, 0, 0], HeadPivot: [0.3, 0, 0], ArmLeft: [1, 0.15, 0], ArmRight: [1, -0.15, 0], ElbowLeft: [0.75, 0, 0], ElbowRight: [0.75, 0, 0] } },
  },
  legs: {
    grab: { y: HIP_M - 0.03, limbs: { TorsoPivot: [-0.35, 0, 0], HeadPivot: [-0.15, 0, 0], ArmLeft: [0.3, 0, 0], ArmRight: [0.3, 0, 0], ElbowLeft: [0.85, 0, 0], ElbowRight: [0.85, 0, 0] } },
    pull: { y: HIP_M - 0.26, limbs: { TorsoPivot: [-1.1, 0, 0], HeadPivot: [0.3, 0, 0], ArmLeft: [1.15, 0, 0], ArmRight: [1.15, 0, 0], ElbowLeft: [0.25, 0, 0], ElbowRight: [0.25, 0, 0] } },
  },
};

const GRAB_S = 0.34;
const PULL_S = 0.42;
/** En qué punto del tirón deja de llevarla puesta. */
const GONE = 0.55;

/** Quitarse la ropa de pie donde está, prenda a prenda; recorrido al revés, es vestirse. */
export class Undress {
  readonly way: Passage;

  constructor(private readonly layers: readonly string[], f: number, s: number, turn: number) {
    const at = (change: Partial<Stance>, time: number): Stance => ({ ...standing(f, s, turn), ...change, time });
    this.way = new Passage([at({}, 0), ...layers.flatMap((layer) => [at(MOVES[layer]!.grab, GRAB_S), at(MOVES[layer]!.pull, PULL_S)]), at({}, GRAB_S)]);
  }

  /** Cuántas prendas se ha quitado ya. */
  get off(): number {
    return Math.min(this.layers.length, Math.max(0, Math.floor((this.way.at - 1 - GONE) / 2) + 1));
  }
}
