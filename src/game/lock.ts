/** Una cerradura de pernos: hay que fijar cada uno cuando la ganzúa pasa por su muesca. */
export interface LockSpec {
  pins: number;
  /** Pasadas de lado a lado por segundo con el primer perno; cada uno va algo más deprisa. */
  pace: number;
  /** Ancho de la muesca del primer perno, sobre 1; cada una es algo más estrecha. */
  notch: number;
}

/** Cuantas más plantas tiene la casa, mejor cerradura. */
export const houseLock = (floors: number): LockSpec => ({ pins: floors > 2 ? 4 : 3, pace: 0.62 + floors * 0.06, notch: 0.27 - floors * 0.02 });

const MAX_SLIPS = 3;
/** Tras un fallo la ganzúa se queda trabada un momento. */
const JAM_S = 0.45;

export type Strike = 'set' | 'open' | 'slip' | 'broken' | 'jammed';

export class LockPick {
  /** Pernos ya fijados. */
  pin = 0;
  slips = 0;
  /** Centro de la muesca del perno actual, de 0 a 1. */
  centre: number;
  private time = 0;
  private jam = 0;

  constructor(readonly spec: LockSpec, private readonly rnd: () => number = Math.random) {
    this.centre = this.place();
  }

  /** Dónde está la ganzúa, de 0 a 1: va y viene. */
  get at(): number {
    const lap = this.time % 2;
    return lap < 1 ? lap : 2 - lap;
  }

  get width(): number {
    return this.spec.notch * 0.86 ** this.pin;
  }

  get jammed(): boolean {
    return this.jam > 0;
  }

  get slipsLeft(): number {
    return MAX_SLIPS - this.slips;
  }

  advance(dt: number): void {
    if (this.jam > 0) this.jam = Math.max(0, this.jam - dt);
    else this.time += dt * this.spec.pace * 1.13 ** this.pin;
  }

  strike(): Strike {
    if (this.jammed) return 'jammed';
    if (Math.abs(this.at - this.centre) > this.width / 2) {
      this.slips += 1;
      this.jam = JAM_S;
      return this.slips >= MAX_SLIPS ? 'broken' : 'slip';
    }
    this.pin += 1;
    if (this.pin >= this.spec.pins) return 'open';
    this.centre = this.place();
    return 'set';
  }

  /** La muesca nunca cae en los extremos ni donde está ya la ganzúa. */
  private place(): number {
    const room = this.width / 2 + 0.04;
    for (let i = 0; ; i += 1) {
      const centre = room + this.rnd() * (1 - room * 2);
      if (i > 8 || Math.abs(centre - this.at) > this.width) return centre;
    }
  }
}
