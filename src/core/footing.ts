/** Altura real que se pisa (huella del peldaño, no la rampa) cerca de `y`. */
export type TreadAt = (x: number, z: number, y: number) => number;

/** Puntos de la suela que se comprueban, respecto al tobillo. */
const SOLE = [-0.06, 0.02, 0.1, 0.17];
const SHIFTS = [0, 0.03, -0.03, 0.06, -0.06, 0.09, -0.09, 0.12, -0.12];
/** Separación de cada pie respecto al centro del cuerpo. */
const HALF_STANCE = 0.1;
/** Velocidad vertical máxima de un pie: suaviza el cambio de huella al girar. */
const MAX_RISE = 6;

/** Zancada en la escalera respecto a la de llano: corriendo se acorta más. */
const STAIR_STRIDE = 0.76;
export const STAIR_RUN = 0.58;

/** Punto de apoyo elegido: cuánto se corre el pie y la altura de la huella. */
export interface Hold {
  shift: number;
  y: number;
}

/**
 * Suelo bajo los pies de una persona en una escalera. Las distancias van en
 * metros del modelo, hacia delante y respecto a la base del cuerpo.
 */
export class Footing {
  private x = 0;
  private y = 0;
  private z = 0;
  private fx = 0;
  private fz = -1;
  private scale = 1;
  private dt = 0;
  private hip = NaN;
  /** Los pasos se acortan sobre los peldaños: 1 en llano. */
  shrink = 1;
  /** Cuánto corre, 0..1. */
  run = 0;
  private readonly last: [number, number] = [NaN, NaN];

  constructor(private readonly tread: TreadAt) {}

  /** Coloca el cuerpo mirando hacia (fx, fz). */
  place(x: number, y: number, z: number, fx: number, fz: number, dt: number, steps: boolean, scale = 1): this {
    this.shrink += ((steps ? STAIR_STRIDE + (STAIR_RUN - STAIR_STRIDE) * this.run : 1) - this.shrink) * (1 - Math.exp(-8 * dt));
    this.x = x;
    this.y = y;
    this.z = z;
    this.fx = fx;
    this.fz = fz;
    this.dt = dt;
    this.scale = scale;
    return this;
  }

  /** Al salir de la escalera se olvida la altura anterior. */
  reset(): void {
    this.shrink = 1;
    this.hip = NaN;
    this.last[0] = this.last[1] = NaN;
  }

  /** Altura de la huella `ahead` metros por delante; `side` 1 derecho, −1 izquierdo. */
  at(ahead: number, side: 1 | -1): number {
    const a = ahead * this.scale;
    const s = side * HALF_STANCE * this.scale;
    const h = this.tread(this.x + this.fx * a - this.fz * s, this.z + this.fz * a + this.fx * s, this.y) - this.y;
    // Un hueco o un muro al lado no cuentan como apoyo.
    return Math.abs(h) > 2 ? 0 : h / this.scale;
  }

  /** Busca cerca de `ahead` dónde cabe la suela entera; nunca por debajo de una huella. */
  hold(ahead: number, side: 1 | -1): Hold {
    let best: Hold = { shift: 0, y: 0 };
    let bestCost = Infinity;
    for (const shift of SHIFTS) {
      let top = -Infinity;
      const heights = SOLE.map((p) => this.at(ahead + shift + p, side));
      for (const h of heights) top = Math.max(top, h);
      const hanging = heights.filter((h) => h < top - 0.03).length;
      const cost = Math.abs(shift) + hanging * 0.1;
      if (cost < bestCost - 1e-6) {
        bestCost = cost;
        best = { shift, y: top };
      }
    }
    return best;
  }

  /** Amortigua la cadera, que al bajar cae sobre la pierna de delante. */
  settle(hip: number): number {
    this.hip = Number.isNaN(this.hip) ? hip : this.hip + (hip - this.hip) * (1 - Math.exp(-22 * this.dt));
    return this.hip;
  }

  /** Limita el salto de altura de un pie, respecto al cuerpo, entre dos fotogramas. */
  steady(y: number, side: 1 | -1): number {
    const i = side > 0 ? 0 : 1;
    const before = this.last[i]!;
    const most = (MAX_RISE * this.dt) / this.scale;
    const next = Number.isNaN(before) ? y : Math.max(before - most, Math.min(before + most, y));
    this.last[i] = next;
    return next;
  }
}
