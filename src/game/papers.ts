import { isPolice, type CarKind } from './carModels';
import { CARS_ON_SALE } from './tuning';

/** Papeles nuevos para un vehículo robado: qué se puede matricular, por cuánto y con qué matrícula. */

/** Parte de su valor que cuesta dejarlo a nombre del jugador. */
const SHARE = 0.3;
const LEAST = 350;
/** Los modelos que no se venden nuevos. */
const PLAIN_WORTH = 9000;

/** Lo que vale nuevo el más barato de ese modelo; infinito si no se vende. */
export const worth = (kind: CarKind): number =>
  CARS_ON_SALE.reduce((least, sale) => (sale.kind === kind && sale.price < least ? sale.price : least), Infinity);

/** Cuesta menos si está para el arrastre, pero nunca menos de la mitad. */
export function claimFee(kind: CarKind, health: number): number {
  const value = worth(kind);
  const fee = (Number.isFinite(value) ? value : PLAIN_WORTH) * SHARE * (0.5 + 0.5 * (health / 100));
  return Math.max(LEAST, Math.round(fee / 10) * 10);
}

/** Nadie cambia los papeles a un coche patrulla, a una ambulancia, a un taxi ni a un autobús. */
export const registrable = (kind: CarKind): boolean => !isPolice(kind) && kind !== 'ambulancia' && kind !== 'taxi' && kind !== 'bus';

const LETTERS = 'BCDFGHJKLMNPRSTVWXYZ';
/** Matrícula de cuatro cifras y tres consonantes, con números que no se repiten hasta pasados muchos coches. */
export function plateOf(turn: number): string {
  const mixed = (turn * 7919 + 4271) % 10000;
  const letters = [turn * 3 + 11, turn * 7 + 5, turn * 13 + 2].map((n) => LETTERS[n % LETTERS.length]).join('');
  return `${String(mixed).padStart(4, '0')} ${letters}`;
}
