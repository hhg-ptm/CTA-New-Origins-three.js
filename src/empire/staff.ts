import type { PremisesKind } from './catalog';
import { quirk } from './people';

export type Role = 'trabajador' | 'encargado' | 'conductor' | 'distribuidor' | 'seguridad';

interface RoleDef {
  name: readonly [string, string];
  /** Euros por jornada; el distribuidor va a comisión. */
  wage: number;
  text: string;
}
export const ROLES: Readonly<Record<Role, RoleDef>> = {
  trabajador: { name: ['Trabajador', 'Trabajadora'], wage: 25, text: 'Saca los lotes más deprisa.' },
  encargado: { name: ['Encargado', 'Encargada'], wage: 40, text: 'Con lo que haya en la caja pide el material y llama a la abogada si se habla demasiado. Atiende a quien viene a recoger.' },
  conductor: { name: ['Conductor', 'Conductora'], wage: 30, text: 'Lleva la mercancía de este local a otro cada jornada.' },
  distribuidor: { name: ['Distribuidor', 'Distribuidora'], wage: 0, text: 'Vende en un barrio y atiende a los clientes que le pases, a comisión.' },
  seguridad: { name: ['Vigilante', 'Vigilante'], wage: 45, text: 'Guarda la puerta. Si atacan el local, se enfrenta a ellos, también cuando no estás.' },
};

/** Gente que cabe en cada local; los distribuidores y los vigilantes van aparte. */
export const POSTS: Readonly<Record<PremisesKind, { staff: number; dealers: number; guards: number }>> = {
  trastero: { staff: 1, dealers: 1, guards: 1 }, cultivo: { staff: 3, dealers: 1, guards: 2 }, procesado: { staff: 4, dealers: 1, guards: 2 }, laboratorio: { staff: 4, dealers: 1, guards: 3 }, centro: { staff: 3, dealers: 4, guards: 4 },
};

/** Trabajadores que caben entre las máquinas. */
export const HANDS_MOST = 3;
/** Lo que mueve un conductor en una jornada. */
export const HAUL = 40;
/** Lo que lleva encima un distribuidor, los clientes ajenos que atiende y la parte que se queda. */
export const CARRY = 20;
export const DEALER_CLIENTS = 5;
export const COMMISSION = 0.3;
/** Lo que vende por su cuenta en una jornada quien lo hace de maravilla, si no comparte barrio. */
export const STREET_SALES = 7;
/** Lo que pierde y gana de ánimo según cobre o no. */
const UNPAID = -40;
const PAID = 12;
/** Por debajo de esto rinde la mitad. */
export const SULKS = 35;

export interface SavedEmployee {
  who: number;
  role: Role;
  site: string;
  morale: number;
  /** Conductor: a qué local lleva las cosas. Distribuidor: en qué barrio vende. */
  to: string | null;
  /** Distribuidor: lo que lleva encima. */
  bag: Record<string, number>;
  /** Distribuidor: venta a medias. Nadie vende media unidad. */
  spare: number;
  sold: number;
  earned: number;
}

export class Employee {
  morale = 70;
  to: string | null = null;
  bag: Record<string, number> = {};
  spare = 0;
  /** Unidades vendidas y euros llevados a la caja. */
  sold = 0;
  earned = 0;

  constructor(readonly who: number, readonly role: Role, readonly site: string) {}

  /** De 0,7 a 1,2: lo bien que trabaja. */
  get skill(): number {
    return skillOf(this.who);
  }

  /** Lo que rinde hoy. */
  get effort(): number {
    return this.skill * (this.morale < SULKS ? 0.5 : 1);
  }

  get wage(): number {
    return wageOf(this.who, this.role);
  }

  get load(): number {
    return Object.values(this.bag).reduce((a, b) => a + b, 0);
  }

  /** Fin de la jornada: devuelve si se queda. */
  payday(paid: boolean): boolean {
    this.morale = Math.max(0, Math.min(100, this.morale + (paid ? PAID : UNPAID)));
    return this.morale > 0;
  }

  save(): SavedEmployee {
    const { who, role, site, morale, to, bag, spare, sold, earned } = this;
    return { who, role, site, morale, to, bag: { ...bag }, spare: Math.round(spare * 100) / 100, sold, earned };
  }

  static load(s: SavedEmployee): Employee {
    return Object.assign(new Employee(s.who, s.role, s.site), { morale: Math.max(1, Math.min(100, s.morale)), to: s.to, bag: { ...s.bag }, spare: Math.max(0, Math.min(1, s.spare)), sold: s.sold, earned: s.earned });
  }
}

export const skillOf = (who: number): number => 0.7 + quirk(who, 7) * 0.5;
/** Quien trabaja mejor cobra más. */
export const wageOf = (who: number, role: Role): number => Math.round((ROLES[role].wage * (0.6 + skillOf(who) * 0.45)) / 5) * 5;
export const skillText = (who: number): string => (skillOf(who) > 1.05 ? 'Se maneja muy bien' : skillOf(who) > 0.87 ? 'Cumple' : 'Está verde');
export const moraleText = (morale: number): string => (morale < SULKS ? 'A punto de irse' : morale < 60 ? 'Con dudas' : 'A gusto');
