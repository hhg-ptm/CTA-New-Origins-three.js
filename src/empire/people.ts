import { mulberry32 } from '../core/rng';
import { lifeOf, TOWN } from '../game/life';
import { personOf } from '../game/persona';

/** Gente del censo que puede tener tratos con el jugador: vecinos de verdad, con su nombre y su vida. */

const LEAST_AGE = 25;

/** Nombre y primer apellido: así sale en los mensajes y en las listas. */
export const fullName = (who: number): string => `${personOf(who).name} ${lifeOf(who).surname}`;
export const firstName = (who: number): string => personOf(who).name;

/** Ni estudiantes, ni gente de paso, ni quien va de uniforme. */
export function eligible(who: number, oldest = Infinity): boolean {
  const { job, service } = personOf(who);
  const { age } = lifeOf(who);
  return !service && job !== 'estudiante' && job !== 'turista' && age >= LEAST_AGE && age <= oldest;
}

/** Alguien del censo que no esté en `taken` ni se llame como ellos: dos contactos iguales no se distinguirían. */
export function findPerson(rnd: () => number, taken: ReadonlySet<number>, lost: (who: number) => boolean, oldest?: number): number | null {
  const names = new Set([...taken].map(fullName));
  for (let i = 0; i < 200; i += 1) {
    const who = TOWN.first + Math.floor(rnd() * TOWN.size);
    if (!taken.has(who) && eligible(who, oldest) && !names.has(fullName(who)) && !lost(who)) return who;
  }
  return null;
}

/** Algo fijo de cada uno, de 0 a 1: `n` distingue una cosa de otra. */
export const quirk = (who: number, n: number): number => mulberry32(who * 6007 + n * 131 + 17)();
