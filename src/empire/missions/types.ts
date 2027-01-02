import type { Inventory } from '../../game/inventory';
import type { Wallet } from '../../game/economy';
import type { Business } from '../business';
import type { GangId } from '../gangs';
import type { Law } from '../law';
import type { Trade } from '../trade';
import type { War } from '../war';

export type Data = Record<string, string | number>;
/** Lo que un encargo puede ver y tocar. */
export interface Field {
  businesses: readonly Business[];
  trade: Trade;
  law: Law;
  war: War;
  wallet: Wallet;
  inventory: Inventory;
  rnd(): number;
  /** Un sitio de la calle a mano, distinto de los que se le pasan. */
  place(not?: readonly string[]): string | null;
  /** Alguien del censo que no tenga ya que ver con el jugador. */
  person(not?: readonly number[]): number | null;
}

/** Cómo sigue el encargo tras una respuesta, y lo que se contesta. */
export interface Turn {
  go: 'stay' | 'next' | 'done' | 'fail';
  say: string;
}
export interface Reply {
  say: string;
  cost?: number;
  /** Falta si se puede elegir. */
  blocked?: boolean;
  run(): Turn;
}
/** Alguien con quien hablar en un sitio. */
export interface Talk {
  kind: 'talk';
  place: string;
  who: number;
  role: string;
  text: string;
  replies: readonly Reply[];
}
/** Algo que coger o tocar en un sitio: un bulto, o el precinto de una puerta. */
export interface Thing {
  kind: 'parcel' | 'seal';
  id: string;
  place: string;
  verb: string;
  run(): Turn;
}
/** Gente de una banda a la que hay que echar de un sitio. */
export interface Foes {
  kind: 'foes';
  id: string;
  place: string;
  gang: GangId;
  count: number;
  /** Llegan de fuera en vez de estar ya allí. */
  comes?: boolean;
  won(): Turn;
}
export type Scene = Talk | Thing | Foes;

export interface Step {
  /** Lo que se lee en pantalla mientras dura. */
  goal(d: Data, f: Field): string;
  /** Segundos jugados que hay para hacerlo. */
  seconds: number;
  scenes(d: Data, f: Field): Scene[];
}

export interface Mission {
  id: string;
  title: string;
  /** Quién lo propone, y con qué mensaje. */
  from: string;
  pitch(f: Field): string;
  reward: string;
  /** Solo se hace una vez; los demás vuelven pasadas unas jornadas. */
  special: boolean;
  /** Jornadas hasta que se vuelve a ofrecer, también si sale mal. */
  rest: number;
  open(f: Field): boolean;
  /** Reparte papeles y sitios; `null`, si ahora no puede ser. */
  begin(f: Field): Data | null;
  steps: readonly Step[];
  /** Ha dejado de tener sentido: se cierra sin consecuencias. */
  stale?(d: Data, f: Field): boolean;
  /** Lo que pasa si se acaba el tiempo o sale mal. Devuelve el mensaje. */
  lost(d: Data, f: Field): string;
}

export const num = (d: Data, key: string): number => Number(d[key] ?? 0);
export const text = (d: Data, key: string): string => String(d[key] ?? '');
/** El local que más da que hablar. */
export const loudest = (f: Field): Business | undefined => [...f.businesses].sort((a, b) => b.suspicion - a.suspicion)[0];
