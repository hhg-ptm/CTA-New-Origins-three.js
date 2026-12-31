/** Desde estos metros por segundo se hace daño quien va dentro de un coche: unos 32 km/h. */
export const HURT_MS = 9;
/** Y desde estos otros sale por el parabrisas: unos 83 km/h. */
export const THROWN_MS = 23;
/** Parte del daño de una caída en moto que para el casco. */
const HELMET = 0.7;

/**
 * Daño a quien va en un coche según lo que frena de golpe, sobre 100 de vida:
 * a 50 km/h, un susto; a 80, medio muerto; desde unos 105 no se sale vivo.
 */
export const carHarm = (jolt: number): number => (jolt < HURT_MS ? 0 : (jolt - HURT_MS) ** 1.5 * 1.1);

/** En moto no hay chapa: a 30 km/h ya se nota, a 50 es medio cuerpo y desde unos 75 mata; con casco, desde unos 95. */
export const bikeHarm = (jolt: number, helmeted = false): number => Math.max(0, jolt - 2) ** 1.4 * 1.65 * (helmeted ? HELMET : 1);

interface Mover { heading: number; speed: number }

/**
 * Velocidad real de un golpe contra otro coche, en m/s: de frente se suman las dos y por alcance se restan.
 * `jolt` es la que traía el que choca, y `way`, 1 si lo hace con el morro y −1 con la trasera.
 */
export function closing(jolt: number, way: number, car: Mover, other: Mover): number {
  const along = other.speed * Math.cos(other.heading - car.heading) * way;
  return Math.max(0, jolt - along);
}

/** De un golpe entre dos coches, lo que le llega a quien lo recibe. */
export const RECEIVED = 0.6;
