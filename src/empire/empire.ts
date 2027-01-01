import type { Wallet } from '../game/economy';
import { Business, type SavedBusiness, type Work } from './business';
import { PREMISES, priceOf, type PremisesKind, type Site } from './catalog';
import { ShiftClock, TICK_S } from './clock';

/** Hechos que cuentan los negocios. Quien quiera enterarse escucha: aquí no se llama a nadie. */
export type EmpireNews =
  | { what: 'bought'; business: Business }
  | { what: 'arrived'; business: Business; qty: number }
  | { what: 'stopped'; business: Business; why: Work };

export interface SavedEmpire {
  seconds: number;
  businesses: SavedBusiness[];
}

/** Por qué no se puede comprar un local. */
export type Refusal = { why: 'owned' } | { why: 'after'; kind: PremisesKind } | { why: 'money'; missing: number };

/** Los negocios del jugador. No sabe nada del mapa ni de la pantalla. */
export class Empire {
  readonly businesses: Business[] = [];
  onNews: ((news: EmpireNews) => void) | null = null;
  private readonly clock = new ShiftClock();

  constructor(readonly sites: readonly Site[]) {}

  of(site: string): Business | undefined {
    return this.businesses.find((b) => b.site.id === site);
  }

  has(kind: PremisesKind): boolean {
    return this.businesses.some((b) => b.kind === kind);
  }

  refusal(site: Site, wallet: Pick<Wallet, 'balance'>): Refusal | null {
    if (this.of(site.id)) return { why: 'owned' };
    const { after } = PREMISES[site.kind];
    if (after && !this.has(after)) return { why: 'after', kind: after };
    const missing = priceOf(site) - wallet.balance;
    return missing > 0 ? { why: 'money', missing } : null;
  }

  buy(site: Site, wallet: Wallet): Business | null {
    if (this.refusal(site, wallet) || !wallet.spend(priceOf(site))) return null;
    const business = new Business(site);
    business.spent = priceOf(site);
    this.businesses.push(business);
    this.onNews?.({ what: 'bought', business });
    return business;
  }

  /** Encarga material y lo paga del bolsillo. Devuelve cuánto viene. */
  supply(business: Business, qty: number, wallet: Wallet): number {
    const { feed } = business.type;
    const coming = Math.min(Math.floor(qty), business.feedSpace);
    return feed && coming > 0 && wallet.spend(coming * feed.price) ? business.order(coming) : 0;
  }

  /** Va en cada fotograma: solo echa cuentas cada `TICK_S` segundos. */
  update(dt: number): void {
    if (this.businesses.length === 0) return;
    for (let steps = this.clock.advance(dt); steps > 0; steps -= 1) this.tick();
  }

  private tick(): void {
    this.clock.seconds += TICK_S;
    for (const business of this.businesses) {
      const before = business.work;
      const { arrived } = business.tick(TICK_S);
      if (arrived > 0) this.onNews?.({ what: 'arrived', business, qty: arrived });
      const { work } = business;
      if (work !== before && work !== 'working' && work !== 'paused' && work !== 'idle') this.onNews?.({ what: 'stopped', business, why: work });
    }
  }

  save(): SavedEmpire {
    return { seconds: this.clock.seconds, businesses: this.businesses.map((b) => b.save()) };
  }

  /** Un local que ya no está en el mapa, o repetido, se descarta; lo demás sigue. */
  load(saved: SavedEmpire): void {
    this.clock.seconds = Math.max(0, saved.seconds);
    this.businesses.length = 0;
    for (const one of saved.businesses) {
      const site = this.sites.find((s) => s.id === one.site);
      if (!site || this.of(site.id)) continue;
      const business = new Business(site);
      business.load(one);
      this.businesses.push(business);
    }
  }
}
