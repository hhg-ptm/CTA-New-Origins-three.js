import { isPolice, type CarKind } from './carModels';
import { CARS_ON_SALE, repairPrice } from './tuning';

/** Papeles nuevos para un vehículo robado: qué se puede matricular, por cuánto y con qué matrícula. */

/** Parte de su valor que cuesta dejarlo a nombre del jugador. */
const SHARE = 0.3;
const LEAST = 350;
/** Los modelos que no se venden nuevos. */
const PLAIN_WORTH = 9000;

/** Lo que vale nuevo el más barato de ese modelo; infinito si no se vende. */
export const worth = (kind: CarKind): number =>
  CARS_ON_SALE.reduce((least, sale) => (sale.kind === kind && sale.price < least ? sale.price : least), Infinity);

/**
 * Si está golpeado se descuenta lo que costará arreglarlo, hasta la mitad: estrellarlo antes de venir no sale a cuenta.
 */
export function claimFee(kind: CarKind, health: number, flats = 0): number {
  const value = worth(kind);
  const full = (Number.isFinite(value) ? value : PLAIN_WORTH) * SHARE;
  const fee = full - Math.min(full / 2, repairPrice(Math.max(0, Math.min(100, health)), flats));
  return Math.max(LEAST, Math.ceil(fee / 10) * 10);
}

/** Cómo está el vehículo que se quiere poner a nombre del jugador. */
export interface Claimed {
  /** Ya es suyo. */
  mine: boolean;
  /** Lleva a alguien dentro, al volante o encerrado detrás. */
  occupied: boolean;
  /** Siniestrado o ardiendo. */
  ruined: boolean;
  wanted: boolean;
  /** Por qué no cabe otro, o `null`. */
  full: string | null;
}

/** Por qué no se le pueden cambiar los papeles ahora, o `null`. Se mira al enseñarlo y otra vez al cobrar. */
export const refusal = ({ mine, occupied, ruined, wanted, full }: Claimed): string | null =>
  (mine ? 'Ya es tuyo' : ruined ? 'Está destrozado' : occupied ? 'Hay alguien dentro' : wanted ? 'Con la policía detrás, no' : full);

/** Nadie cambia los papeles a un coche patrulla, a una ambulancia, a un taxi ni a un autobús. */
export const registrable = (kind: CarKind): boolean => !isPolice(kind) && kind !== 'ambulancia' && kind !== 'taxi' && kind !== 'bus';

const LETTERS = 'BCDFGHJKLMNPRSTVWXYZ';
/** Matrícula de cuatro cifras y tres consonantes, con números que no se repiten hasta pasados muchos coches. */
export function plateOf(turn: number): string {
  const mixed = (turn * 7919 + 4271) % 10000;
  const letters = [turn * 3 + 11, turn * 7 + 5, turn * 13 + 2].map((n) => LETTERS[n % LETTERS.length]).join('');
  return `${String(mixed).padStart(4, '0')} ${letters}`;
}
