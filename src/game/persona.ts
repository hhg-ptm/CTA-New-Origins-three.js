import { mulberry32 } from '../core/rng';

/** Carácter: cada rasgo va de 0 a 1 y no cambia mientras viva esa persona. */
export interface Traits {
  brave: number;
  temper: number;
  curious: number;
  chatty: number;
  /** Trasnocha. */
  owl: boolean;
  pace: number;
  elder: boolean;
  female: boolean;
  /** Ha salido a correr. */
  jogger: boolean;
}

/** Persona completa a partir de un número: el mismo número da siempre la misma. */
export function traitsOf(who: number): Traits {
  const rnd = mulberry32(who * 7919 + 13);
  rnd();
  const [brave, temper, curious, chatty] = [rnd(), rnd(), rnd(), rnd()];
  const owl = rnd() < 0.25;
  const pace = 1.15 + rnd() * 0.55;
  const female = rnd() < 0.5;
  const elder = rnd() < 0.22;
  const jogger = !elder && rnd() < 0.13;
  return { brave, temper, curious, chatty, owl, pace: elder ? pace * 0.72 : pace, elder, female, jogger };
}
