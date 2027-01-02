import { GOODS, type GoodId } from './catalog';
import { quirk } from './people';

/** Clientes que se pueden tener según los locales: sin ninguno, unos pocos conocidos. */
export const clientsMost = (businesses: number): number => Math.min(30, 6 + businesses * 5);
/** Hasta aquí sube la confianza si no los atiende el jugador en persona. */
export const TRUST_BY_OTHERS = 45;
/** Con esta confianza aceptan ir a un local, y recomiendan a otros. */
export const TRUST_VISIT = 15;
export const TRUST_RECOMMEND = 25;
/** Con esta, a veces piden mucho de una vez. */
export const TRUST_BIG = 70;

/** Con esta, prefieren lo mejor que haya: solo se llega tratándolos en persona. */
export const TRUST_BEST = 50;

export interface SavedClient {
  who: number;
  trust: number;
  /** Segundos hasta que vuelva a pedir. */
  next: number;
  deals: number;
  spent: number;
  /** Quién se lo lleva, si no es el jugador. */
  dealer: number | null;
}

/** Lo que un cliente tiene que ver con el negocio. El trato personal con él es cosa de `Crowd`. */
export class Client {
  trust = 8;
  next = 0;
  deals = 0;
  spent = 0;
  dealer: number | null = null;

  constructor(readonly who: number) {}

  /** Lo que más le gusta. */
  get taste(): GoodId {
    const k = quirk(this.who, 1);
    return k < 0.55 ? 'hierba' : k < 0.8 ? 'selecta' : 'ambar';
  }

  /** Lo que pide entre lo que hay: lo suyo, o lo más barato. A quien el jugador atiende en persona y se fía de él, lo mejor que tenga. */
  wants(offered: ReadonlySet<GoodId>): GoodId {
    const best = [...GOODS].reverse().find((g) => offered.has(g.id));
    if (this.dealer === null && this.trust >= TRUST_BEST && best) return best.id;
    return offered.has(this.taste) ? this.taste : GOODS.find((g) => offered.has(g.id))?.id ?? 'hierba';
  }

  /** Euros por unidad en persona: quien se fía, regatea menos. */
  pays(good: GoodId): number {
    const base = GOODS.find((g) => g.id === good)!.baseValue;
    return Math.round(base * (0.96 + quirk(this.who, 2) * 0.1 + (this.trust / 100) * 0.24));
  }

  quantity(rnd: () => number): number {
    const usual = 3 + Math.round(quirk(this.who, 3) * 2) + Math.floor((this.trust / 100) * 6) + Math.floor(rnd() * 2);
    return this.trust >= TRUST_BIG && rnd() < 0.15 ? usual * 2 : usual;
  }

  /** Cada cuánto pide, en segundos jugados. */
  rest(rnd: () => number): number {
    return Math.round((480 + quirk(this.who, 4) * 420) * (0.8 + rnd() * 0.4));
  }

  /** Sube o baja la confianza. Si no lo atiende el jugador, no pasa de `TRUST_BY_OTHERS`. */
  feel(by: number, inPerson = true): void {
    const most = by > 0 && !inPerson ? Math.max(this.trust, TRUST_BY_OTHERS) : 100;
    this.trust = Math.max(0, Math.min(most, this.trust + by));
  }

  save(): SavedClient {
    const { who, trust, next, deals, spent, dealer } = this;
    return { who, trust: Math.round(trust), next: Math.round(next), deals, spent, dealer };
  }

  static load(s: SavedClient): Client {
    const c = new Client(s.who);
    return Object.assign(c, { trust: Math.max(0, Math.min(100, s.trust)), next: Math.max(0, s.next), deals: s.deals, spent: s.spent, dealer: s.dealer });
  }
}

/** En palabras, para las listas. */
export const trustText = (trust: number): string => (trust >= 75 ? 'De confianza' : trust >= 45 ? 'Habitual' : trust >= TRUST_VISIT ? 'Conocido' : 'Te está tanteando');
