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

/** De un golpe entre dos coches, lo que le llega a cada uno aunque no frene: lo empujan. */
export const RECEIVED = 0.6;
/** Lo mismo cuando quien choca es una moto, que pesa unas seis veces menos. */
export const RECEIVED_BIKE = 0.15;

/** Lo que dura un accidente, en segundos: los golpes de este rato son el mismo. */
const ACCIDENT_S = 0.6;

interface Crash { at: number; lost: number; taken: number; worst: number }

/**
 * Un accidente no cabe en un fotograma: contra un muro al sesgo el coche frena a tirones, y de un choque entre dos
 * avisan los dos. Aquí se junta todo en una sola fuerza, para que no dependa de quién se mueva antes ni de los fotogramas.
 */
export class Accidents<T extends object> {
  private now = 0;
  private readonly crashes = new WeakMap<T, Crash>();

  tick(dt: number): void {
    this.now += dt;
  }

  /**
   * Apunta un golpe: `lost` es lo que ha frenado y `taken` lo que le ha llegado del otro coche, en m/s. Devuelve la
   * fuerza del accidente antes y después de él; lo que se sufre es la diferencia.
   */
  add(who: T, lost: number, taken: number): { was: number; now: number } {
    let crash = this.crashes.get(who);
    if (!crash || this.now - crash.at > ACCIDENT_S) this.crashes.set(who, crash = { at: this.now, lost: 0, taken: 0, worst: 0 });
    const was = crash.worst;
    crash.lost += lost;
    crash.taken = Math.max(crash.taken, taken);
    crash.worst = Math.max(crash.lost, crash.taken);
    return { was, now: crash.worst };
  }
}

/** ¿Sale hacia delante? Solo así se atraviesa el parabrisas: de lado o por detrás sujetan la puerta y el asiento. */
export const headlong = (heading: number, dx: number, dz: number): boolean => dx * Math.sin(heading) + dz * Math.cos(heading) > 0.5;
