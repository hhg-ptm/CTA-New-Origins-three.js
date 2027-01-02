import { mulberry32 } from '../core/rng';
import type { Wallet } from '../game/economy';
import { Books, type Row, type SavedBooks } from './books';
import { Business, type SavedBusiness, type Work } from './business';
import { PREMISES, priceOf, type PremisesKind, type Site } from './catalog';
import { SHIFT_S, ShiftClock, TICK_S } from './clock';
import { Law, type SavedLaw } from './law';
import { Missions, type SavedMissions } from './missions';
import { Trade, type SavedTrade } from './trade';
import { War, type SavedWar } from './war';
import { fits, levelsOf, UPGRADES, upgradePrice, type UpgradeId } from './upgrades';

/** Hechos que cuentan los negocios. Quien quiera enterarse escucha: aquí no se llama a nadie. */
export type EmpireNews =
  | { what: 'bought'; business: Business }
  | { what: 'arrived'; business: Business; qty: number }
  | { what: 'stopped'; business: Business; why: Work }
  | { what: 'improved'; business: Business; id: UpgradeId; level: number };

export interface SavedEmpire {
  seconds: number;
  businesses: SavedBusiness[];
  /** Falta en las partidas de antes de que hubiera clientes. */
  trade?: SavedTrade | undefined;
  /** Falta en las de antes de los registros y los encargos. */
  law?: SavedLaw | undefined;
  missions?: SavedMissions | undefined;
  /** Falta en las de antes de las bandas. */
  war?: SavedWar | undefined;
  /** Falta en las de antes del libro de cuentas. */
  books?: SavedBooks | undefined;
}

/** Por qué no se puede comprar un local. */
export type Refusal = { why: 'owned' } | { why: 'after'; kind: PremisesKind } | { why: 'money'; missing: number };

/** Los negocios del jugador. No sabe nada del mapa ni de la pantalla. */
export class Empire {
  readonly businesses: Business[] = [];
  onNews: ((news: EmpireNews) => void) | null = null;
  /** Clientes, pedidos y personal. */
  readonly trade: Trade;
  /** Lo que la policía sabe, y los encargos. */
  readonly law: Law;
  readonly missions: Missions;
  /** Zonas y bandas. */
  readonly war: War;
  /** Ventas y gastos de las últimas jornadas. */
  readonly books = new Books();
  private readonly clock = new ShiftClock();

  /** `fate`, el azar de la guerra: va aparte para que lo que hagan las bandas no cambie quién compra ni cuánto. */
  constructor(readonly sites: readonly Site[], rnd?: () => number, fate: () => number = rnd ? mulberry32(991) : Math.random) {
    this.trade = new Trade(this.businesses, rnd);
    this.law = new Law(this.businesses, this.trade, rnd);
    this.trade.onVisit = (b) => this.law.sign(b, 'visit');
    this.war = new War(this.businesses, this.trade, fate);
    this.trade.onSold = (where, qty, by) => this.war.sold(this.war.turf.of(where) ? where : this.war.zoneOf(where), qty, by);
    this.trade.draw = (barrio) => this.war.turf.draw(barrio);
    this.missions = new Missions(this.businesses, this.trade, this.law, this.war, rnd);
  }

  /** Jornadas enteras desde que empezó todo. */
  get shift(): number {
    return Math.floor(this.clock.seconds / SHIFT_S);
  }

  /** Segundos que quedan de esta jornada. */
  get untilShift(): number {
    return SHIFT_S - ((this.clock.seconds + this.clock.sinceTick) % SHIFT_S);
  }

  /** Segundos desde que se echaron las últimas cuentas. */
  get sinceTick(): number {
    return this.clock.sinceTick;
  }

  /** Lo puesto en un local: lo que costó y sus mejoras. */
  invested(b: Business): number {
    let sum = priceOf(b.site);
    for (const [id, level] of Object.entries(b.levels) as [UpgradeId, number][]) for (let n = 1; n <= level; n += 1) sum += upgradePrice(id, n, b.kind);
    return sum;
  }

  /** Lo vendido y lo gastado desde el principio en material, recibos, sueldos, arreglos y mercancía. Comprar y mejorar no es gasto. */
  get total(): Row {
    return { came: this.trade.income, went: this.businesses.reduce((n, b) => n + Math.max(0, b.spent - this.invested(b)), this.trade.outlay) };
  }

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

  /** Por qué no se puede poner una mejora; `null`, si se puede. */
  improveBlock(b: Business, id: UpgradeId, wallet: Pick<Wallet, 'balance'>): string | null {
    const def = UPGRADES[id];
    const level = (b.levels[id] ?? 0) + 1;
    if (!fits(id, b.kind)) return 'Aquí no sirve';
    if (level > levelsOf(id)) return 'Ya está';
    if (def.once && this.businesses.some((o) => o.levels[id])) return 'Ya tienes una';
    if (b.sealed > 0) return 'Está precintado';
    if (b.broken > 0) return 'Antes hay que arreglar la puerta';
    if (def.locked && level >= def.locked.level && !this.missions.finished(def.locked.mission)) return def.locked.text;
    return wallet.balance < upgradePrice(id, level, b.kind) ? 'No te llega' : null;
  }

  improve(b: Business, id: UpgradeId, wallet: Wallet): boolean {
    const level = (b.levels[id] ?? 0) + 1;
    const price = upgradePrice(id, level, b.kind);
    if (this.improveBlock(b, id, wallet) || !wallet.spend(price)) return false;
    b.levels[id] = level;
    b.spent += price;
    this.onNews?.({ what: 'improved', business: b, id, level });
    return true;
  }

  /** Lo que cobra el cerrajero por dejar la puerta como estaba. */
  repairCost(b: Business): number {
    return Math.max(90, Math.round((b.type.price * 0.012) / 10) * 10);
  }

  repair(b: Business, wallet: Wallet): boolean {
    if (b.broken <= 0 || !wallet.spend(this.repairCost(b))) return false;
    b.spent += this.repairCost(b);
    b.broken = 0;
    return true;
  }

  /** Lo que cuesta una cantidad de material. */
  feedCost(b: Business, qty: number): number {
    return Math.round(qty * (b.type.feed?.price ?? 0) * (1 - this.trade.rebate));
  }

  /** Encarga material y lo paga del bolsillo. Devuelve cuánto viene. */
  supply(business: Business, qty: number, wallet: Wallet): number {
    const { feed } = business.type;
    const coming = Math.min(Math.floor(qty), business.feedSpace);
    return feed && coming > 0 && wallet.spend(this.feedCost(business, coming)) ? business.order(coming) : 0;
  }

  /** Encarga material a distancia: lo paga la caja del local, no el bolsillo. Devuelve cuánto viene. */
  supplyFromTill(business: Business, qty: number): number {
    const coming = Math.min(Math.floor(qty), business.feedSpace);
    const price = this.feedCost(business, coming);
    if (!business.type.feed || business.sealed > 0 || coming <= 0 || business.cash < price) return 0;
    business.cash -= price;
    return business.order(coming);
  }

  /** Va en cada fotograma: solo echa cuentas cada `TICK_S` segundos. */
  update(dt: number): void {
    if (this.businesses.length === 0 && !this.trade.active) return;
    for (let steps = this.clock.advance(dt); steps > 0; steps -= 1) this.tick();
  }

  private tick(): void {
    const { shift } = this;
    this.clock.seconds += TICK_S;
    for (const business of this.businesses) {
      const before = business.work;
      const { arrived } = business.tick(TICK_S, this.trade.pace(business.site.id));
      if (arrived > 0) this.onNews?.({ what: 'arrived', business, qty: arrived });
      const { work } = business;
      if (work !== before && work !== 'working' && work !== 'paused' && work !== 'idle' && work !== 'sealed' && work !== 'broken') this.onNews?.({ what: 'stopped', business, why: work });
    }
    if (this.trade.active) this.trade.tick(this.shift !== shift);
    if (this.businesses.length > 0) this.law.tick();
    this.war.tick(this.shift !== shift);
    this.missions.tick();
    if (this.shift !== shift) this.books.close(this.total);
  }

  save(): Omit<SavedEmpire, 'businesses' | 'trade'> & { businesses: ReturnType<Business['save']>[]; trade: ReturnType<Trade['save']>; law: SavedLaw; missions: SavedMissions; war: SavedWar; books: SavedBooks } {
    return { seconds: this.clock.seconds, businesses: this.businesses.map((b) => b.save()), trade: this.trade.save(), law: this.law.save(), missions: this.missions.save(), war: this.war.save(), books: this.books.save() };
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
    this.trade.load(saved.trade ?? { supplier: null, clients: [], orders: [], staff: [], next: 1, sales: 0, income: 0 });
    this.law.load(saved.law);
    this.war.load(saved.war);
    this.missions.load(saved.missions);
    this.books.load(saved.books, this.total);
  }
}
