/** Una jornada de negocio: lo que dura un día del juego, en segundos jugados. Adelantar la hora no la adelanta. */
export const SHIFT_S = 720;
/** Cada cuánto se echan cuentas. */
export const TICK_S = 5;

/** Reparte el tiempo jugado en pasos iguales. */
export class ShiftClock {
  /** Segundos jugados desde que hay negocios. */
  seconds = 0;
  private spare = 0;

  /** Segundos desde el último paso. */
  get sinceTick(): number {
    return this.spare;
  }

  /** Devuelve cuántos pasos de `TICK_S` tocan. */
  advance(dt: number): number {
    this.spare += Math.max(0, dt);
    const steps = Math.floor(this.spare / TICK_S);
    this.spare -= steps * TICK_S;
    return steps;
  }
}
