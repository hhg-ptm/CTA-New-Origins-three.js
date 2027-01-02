/** Lo más que se hunde la chapa: a lo largo, y por los costados, donde están las puertas y la gente. */
export const MAX_DENT = 0.24;
export const MAX_SIDE_DENT = 0.1;
/** Por debajo de esta fuerza la chapa vuelve a su sitio: solo se queda el roce. */
export const YIELD = 0.12;
/** Por encima de la cintura están los montantes y el techo, que ceden mucho menos. */
const BELT_M = 0.98;

const smooth = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Pliegues rectos, de cresta viva: la chapa se dobla por líneas, no se derrite. De 0 a 1. */
export function folds(u: number, y: number): number {
  const ridge = (v: number): number => Math.abs(v - Math.floor(v) - 0.5) * 2;
  return ridge(u * 2.7 + y * 1.1 + 0.2) * 0.6 + ridge(u * 1.3 - y * 3.4 + 0.45) * 0.4;
}

const UNTOUCHED = { push: 0, crease: 0 } as const;

/**
 * Cuánto se hunde un punto a `du` a lo ancho, `dy` en alto y `dn` en fondo del golpe, y cuánto queda arrugado.
 * El centro se aplasta de plano, como contra lo que ha topado, y el borde se corta deprisa.
 */
export function crumple(du: number, dy: number, dn: number, u: number, y: number, force: number, side: boolean): Readonly<{ push: number; crease: number }> {
  const wide = (side ? 0.42 : 0.4) + force * 0.4;
  const far = Math.sqrt((du / wide) ** 2 + (dy / 0.6) ** 2 + (dn / (0.35 + force * 0.5)) ** 2);
  if (far >= 1 || force < YIELD) return UNTOUCHED;
  const given = (1 - smooth(0.55, 1, far)) * (y > BELT_M ? 0.25 : 1);
  const depth = (side ? 0.02 + force * 0.07 : 0.02 + force * 0.17) * given;
  return { push: depth * (0.5 + 0.5 * folds(u, y)), crease: Math.min(1, given * (0.35 + force)) };
}
