import type { Inventory } from '../game/inventory';
import type { Wallet } from '../game/economy';
import type { Business } from './business';
import { GOODS, goodById, type GoodId } from './catalog';
import { Client, clientsMost, TRUST_RECOMMEND, TRUST_VISIT, type SavedClient } from './clients';
import { TICK_S } from './clock';
import { ANSWER_S, ASK_GAP_S, LATER_S, MEET_S, OPEN_MOST, PICKUP_AFTER_S, PICKUP_WAIT_S, SERVE_S, waiting, type Order } from './orders';
import { findPerson } from './people';
import { HELD_SHIFTS } from './law';
import { visitRate } from './upgrades';
import { CARRY, COMMISSION, DEALER_CLIENTS, Employee, HAUL, HANDS_MOST, POSTS, ROLES, STREET_SALES, wageOf, type Role, type SavedEmployee } from './staff';

/** Lo que vende el mayorista: hierba, más cara que cultivarla. */
export const WHOLESALE = { good: 'hierba', price: 10, packs: [5, 10, 20] } as const satisfies { good: GoodId; price: number; packs: readonly number[] };

/** Jornadas que una banda retiene a alguien por quien nadie paga. */
const HOSTAGE_SHIFTS = 2;
/** La confianza no baja de aquí por no contestar. */
const UNANSWERED_LEAST = 5;

export type TradeNews =
  | { what: 'asks'; order: Order }
  | { what: 'here'; order: Order }
  | { what: 'gone'; order: Order; why: 'unanswered' | 'missed' | 'lost' }
  | { what: 'served'; order: Order; by: number }
  | { what: 'recommended'; client: Client; by: number }
  | { what: 'left'; client: Client }
  | { what: 'quit'; employee: Employee }
  | { what: 'freed'; employee: Employee }
  | { what: 'empty'; employee: Employee };

export interface SavedTrade {
  /** El mayorista, cuando ya se ha tratado con él. */
  supplier: number | null;
  clients: SavedClient[];
  orders: Order[];
  staff: SavedEmployee[];
  /** Detenidos en un registro o, con `by`, en manos de una banda, y las jornadas que aún esperan. */
  held?: { employee: SavedEmployee; left: number; by?: string | undefined }[] | undefined;
  next: number;
  sales: number;
  income: number;
  /** Pagado del bolsillo en mercancía y adelantos. Falta en las partidas de antes del libro de cuentas. */
  outlay?: number | undefined;
}

/** Lo que el comercio necesita saber de fuera. */
export interface Market {
  /** Sitios de la calle donde quedar, a mano del jugador. */
  places(rnd: () => number, not?: readonly string[]): string | null;
  /** ¿Lleva encima el jugador algo de esto? */
  carries(good: GoodId): boolean;
  /** Ya no está entre los vivos. */
  lost(who: number): boolean;
  /** Está en el hospital: ni pide ni acude, pero vuelve. */
  away(who: number): boolean;
  /** Quien viene a recoger ya está dentro. */
  ready?(who: number): boolean;
}
const ALONE: Market = { places: () => 'calle', carries: () => false, lost: () => false, away: () => false };

/** Clientes, pedidos y gente a sueldo. Cuentas puras: quien los pone en la calle es `src/street`. */
export class Trade {
  clients: Client[] = [];
  orders: Order[] = [];
  staff: Employee[] = [];
  /** Detenidos en un registro, y las jornadas que aún esperan a que los saquen. */
  held: { employee: Employee; left: number; by?: string | undefined }[] = [];
  /** Parte que se ahorra en el material quien se lleva bien con el proveedor. */
  rebate = 0;
  supplier: number | null = null;
  /** Ventas hechas en persona y euros ingresados por cualquier vía. */
  sales = 0;
  income = 0;
  outlay = 0;
  market: Market = ALONE;
  onNews: ((news: TradeNews) => void) | null = null;
  private nextId = 1;
  /** Segundos hasta que pueda escribir otro cliente. */
  private hush = 0;

  constructor(private readonly businesses: readonly Business[], private readonly rnd: () => number = Math.random) {}

  /** Hay algo que llevar: sin clientes ni mayorista no se echa ninguna cuenta. */
  get active(): boolean {
    return this.supplier !== null || this.staff.length > 0;
  }

  /** Alguien ha salido cargado de un local. */
  onVisit: ((business: Business) => void) | null = null;
  /** Se ha vendido: dónde (un sitio, un local o un barrio), cuánto y si ha sido el jugador. */
  onSold: ((where: string, qty: number, by: 'you' | 'crew') => void) | null = null;
  /** Lo que se vende en un barrio según quién mande en él. */
  draw: (barrio: string | null) => number = () => 1;
  /** Gente ocupada en otra cosa del jugador. */
  borrowed: () => readonly number[] = () => [];

  get taken(): Set<number> {
    return new Set([...this.borrowed(), ...this.clients.map((c) => c.who), ...this.staff.map((e) => e.who), ...this.held.map((h) => h.employee.who), ...(this.supplier === null ? [] : [this.supplier])]);
  }

  client(who: number): Client | undefined {
    return this.clients.find((c) => c.who === who);
  }

  order(id: number): Order | undefined {
    return this.orders.find((o) => o.id === id);
  }

  employee(who: number): Employee | undefined {
    return this.staff.find((e) => e.who === who);
  }

  at(site: string): Employee[] {
    return this.staff.filter((e) => e.site === site);
  }

  private business(site: string): Business | undefined {
    return this.businesses.find((b) => b.site.id === site);
  }

  /** Lo que el jugador puede vender ahora mismo. */
  get offered(): Set<GoodId> {
    return new Set(GOODS.filter((g) => this.market.carries(g.id) || this.businesses.some((b) => b.stock[g.id] > 0)).map((g) => g.id));
  }

  // ------------------------------------------------------------- mayorista

  /** Quién vende al por mayor; se elige la primera vez y siempre es el mismo. */
  meetSupplier(): number | null {
    if (this.supplier !== null && this.market.lost(this.supplier)) this.supplier = null;
    this.supplier ??= findPerson(this.rnd, this.taken, this.market.lost, 65);
    return this.supplier;
  }

  /** Encarga un paquete: el mayorista espera con él en la calle. Se paga al recogerlo. */
  request(qty: number): Order | null {
    const who = this.meetSupplier();
    const place = this.market.places(this.rnd);
    if (who === null || place === null || this.orders.some((o) => o.kind === 'supply') || !(WHOLESALE.packs as readonly number[]).includes(qty)) return null;
    return this.open({ who, kind: 'supply', state: 'set', good: WHOLESALE.good, qty, price: WHOLESALE.price, place, due: 0, left: MEET_S });
  }

  private open(o: Omit<Order, 'id' | 'held' | 'late'>): Order {
    const order = { ...o, id: this.nextId, held: 0, late: false };
    this.nextId += 1;
    this.orders.push(order);
    return order;
  }

  private close(order: Order): void {
    this.orders = this.orders.filter((o) => o !== order);
    const back = order.kind === 'pickup' ? this.business(order.place) : undefined;
    if (back && order.held > 0) back.release(order.good, order.held);
    order.held = 0;
  }

  // --------------------------------------------------------------- pedidos

  /** Quedar en la calle, ya o un rato después. */
  accept(order: Order, later = false): boolean {
    if (order.state !== 'asked') return false;
    Object.assign(order, { state: 'set', due: later ? LATER_S : 0, left: MEET_S + (later ? LATER_S : 0), late: later });
    return true;
  }

  /** Locales en los que se le puede atender: con existencias bastantes. */
  rooms(order: Order): Business[] {
    const client = this.client(order.who);
    return order.kind !== 'street' || !client || client.trust < TRUST_VISIT ? [] : this.businesses.filter((b) => b.sealed === 0 && b.stock[order.good] >= order.qty);
  }

  /** Que venga a recogerlo: se aparta lo suyo. */
  invite(order: Order, site: string): boolean {
    const business = this.rooms(order).find((b) => b.site.id === site);
    if (order.state !== 'asked' || !business) return false;
    const held = business.reserve(order.good, order.qty);
    Object.assign(order, { state: 'set', kind: 'pickup', place: site, held, due: PICKUP_AFTER_S, left: PICKUP_AFTER_S + PICKUP_WAIT_S, price: Math.max(1, Math.round(order.price * visitRate(business.levels))) });
    return true;
  }

  /** El jugador le ha hecho daño: adiós a la cita y a casi toda la confianza. */
  offend(who: number): void {
    for (const o of this.orders.filter((one) => one.who === who)) this.close(o);
    this.client(who)?.feel(-40);
    const employee = this.employee(who);
    if (!employee) return;
    this.dismiss(employee);
    this.onNews?.({ what: 'quit', employee });
  }

  refuse(order: Order): void {
    this.close(order);
    // Anular lo acordado sienta peor que decir que no.
    this.client(order.who)?.feel(order.state === 'set' ? -5 : -1);
  }

  /** Entrega en mano. Con menos de lo pedido paga lo que recibe y se queda a medias. */
  deliver(order: Order, inventory: Inventory, wallet: Wallet): { qty: number; euros: number } | null {
    const client = this.client(order.who);
    const good = goodById(order.good);
    if (!waiting(order) || !good || !this.orders.includes(order)) return null;
    if (order.kind === 'supply') {
      const qty = Math.min(order.qty, inventory.room(good), Math.floor(wallet.balance / order.price));
      if (qty <= 0 || !wallet.spend(qty * order.price)) return null;
      inventory.add(good, qty);
      this.outlay += qty * order.price;
      this.close(order);
      if (this.clients.length === 0) this.introduce();
      return { qty, euros: -qty * order.price };
    }
    if (!client) return null;
    const qty = order.kind === 'pickup' ? order.held : Math.min(order.qty, inventory.count(good.id));
    if (qty <= 0 || (order.kind === 'street' && !inventory.remove(good.id, qty))) return null;
    if (order.kind === 'pickup') this.visited(order.place, qty);
    order.held = 0;
    const euros = qty * order.price;
    wallet.earn(euros);
    this.onSold?.(order.place, qty, 'you');
    this.close(order);
    this.settle(client, qty, euros, true, qty / order.qty);
    return { qty, euros };
  }

  /** Un cliente que está de visita se queda con algo de lo que el jugador lleve encima. */
  sellAtHome(client: Client, inventory: Inventory, wallet: Wallet): { good: GoodId; qty: number; euros: number } | null {
    const good = client.wants(new Set(GOODS.filter((g) => inventory.count(g.id) > 0).map((g) => g.id)));
    const qty = Math.min(client.quantity(this.rnd), inventory.count(good));
    // Con un pedido a medias, se arregla por donde se pidió.
    if (qty <= 0 || this.orders.some((o) => o.who === client.who) || !inventory.remove(good, qty)) return null;
    const euros = qty * client.pays(good);
    wallet.earn(euros);
    this.settle(client, qty, euros, true);
    return { good, qty, euros };
  }

  /** Sale de un local lo que tenía apartado, y alguien puede verlo salir. */
  private visited(site: string, qty: number): void {
    const b = this.business(site);
    b?.hand(qty);
    if (b) this.onVisit?.(b);
  }

  /** Apunta una venta y lo que trae: confianza, y a veces alguien nuevo. */
  private settle(client: Client, qty: number, euros: number, inPerson: boolean, share = 1): void {
    client.deals += 1;
    client.spent += euros;
    client.next = client.rest(this.rnd);
    client.feel(share >= 1 ? (inPerson ? 6 : 3) : share >= 0.5 ? 1 : -2, inPerson);
    this.income += euros;
    if (inPerson) this.sales += qty;
    if (inPerson && share >= 1 && client.trust >= TRUST_RECOMMEND && this.rnd() < 0.3) this.introduce(client.who);
  }

  /** Alguien nuevo, de parte de otro o del mayorista, que presenta a tres. */
  private introduce(by: number | null = null): void {
    for (let n = by === null ? 3 : 1; n > 0 && this.clients.length < clientsMost(this.businesses.length); n -= 1) {
      const who = findPerson(this.rnd, this.taken, this.market.lost);
      if (who === null) return;
      const client = new Client(who);
      // Los primeros piden enseguida; los recomendados traen algo de confianza.
      client.next = by === null ? 15 + n * 25 : 60 + this.rnd() * 120;
      if (by !== null) client.trust = 12;
      this.clients.push(client);
      if (by !== null) this.onNews?.({ what: 'recommended', client, by });
    }
  }

  // --------------------------------------------------------------- personal

  /** Sitio que queda en un local para alguien así. */
  vacancies(site: string, role: Role): number {
    const business = this.business(site);
    if (!business) return 0;
    const posts = POSTS[business.kind];
    const here = this.at(site);
    if (role === 'distribuidor' || role === 'seguridad') return (role === 'seguridad' ? posts.guards : posts.dealers) - here.filter((e) => e.role === role).length;
    // Uno que mande y uno que conduzca bastan; sin máquinas no hacen falta manos.
    if (role !== 'trabajador' ? here.some((e) => e.role === role) : !business.type.recipe) return 0;
    if (role === 'trabajador' && here.filter((e) => e.role === role).length >= HANDS_MOST) return 0;
    return posts.staff + (business.levels.ampliacion ?? 0) - here.filter((e) => e.role !== 'distribuidor' && e.role !== 'seguridad').length;
  }

  /** Quién se ofrece esta jornada para un puesto: los mismos mientras dure. */
  candidates(role: Role, shift: number): number[] {
    const taken = this.taken;
    let k = shift * 977 + Object.keys(ROLES).indexOf(role) * 31 + 7;
    const rnd = (): number => {
      k = (k * 48271) % 2147483647;
      return k / 2147483647;
    };
    const list: number[] = [];
    for (let n = 0; n < 3; n += 1) {
      const who = findPerson(rnd, new Set([...taken, ...list]), this.market.lost, 65);
      if (who !== null) list.push(who);
    }
    return list;
  }

  /** Contrata a alguien; se le adelanta una jornada, que sale del bolsillo. */
  hire(who: number, role: Role, site: string, wallet: Wallet, to: string | null = null): Employee | null {
    if (this.vacancies(site, role) <= 0 || this.taken.has(who) || !wallet.spend(wageOf(who, role))) return null;
    this.outlay += wageOf(who, role);
    const employee = new Employee(who, role, site);
    employee.to = to;
    this.staff.push(employee);
    return employee;
  }

  /** Se va: lo que llevara vuelve al local y sus clientes, al jugador. */
  dismiss(employee: Employee): void {
    this.staff = this.staff.filter((e) => e !== employee);
    for (const c of this.clients) if (c.dealer === employee.who) c.dealer = null;
    const business = this.business(employee.site);
    if (business) for (const g of GOODS) business.put(g.id, employee.bag[g.id] ?? 0);
    employee.bag = {};
  }

  /** Registran un local: quien venía a recoger se vuelve a casa. */
  evict(site: string): void {
    for (const o of this.orders.filter((one) => one.kind === 'pickup' && one.place === site)) {
      this.close(o);
      this.onNews?.({ what: 'gone', order: o, why: 'lost' });
    }
  }

  /** Se lo llevan la policía o, con `by`, una banda: no trabaja ni cobra hasta que alguien lo saque. Sus clientes vuelven al jugador. */
  detain(employee: Employee, by?: string): void {
    this.staff = this.staff.filter((e) => e !== employee);
    for (const c of this.clients) if (c.dealer === employee.who) c.dealer = null;
    this.held.push({ employee, left: by === undefined ? HELD_SHIFTS : HOSTAGE_SHIFTS, by });
  }

  /** Sale y vuelve a su puesto, agradecido; si el puesto está cogido, se queda sin él. */
  free(who: number): Employee | null {
    const employee = this.held.find((h) => h.employee.who === who)?.employee;
    this.held = this.held.filter((h) => h.employee.who !== who);
    if (!employee || !this.business(employee.site) || this.vacancies(employee.site, employee.role) <= 0) return null;
    employee.morale = 100;
    this.staff.push(employee);
    return employee;
  }

  /** Un conocido nuevo que llega por otra vía que las ventas. */
  welcome(trust: number): Client | null {
    if (this.clients.length >= clientsMost(this.businesses.length)) return null;
    const who = findPerson(this.rnd, this.taken, this.market.lost);
    if (who === null) return null;
    const client = new Client(who);
    client.trust = trust;
    client.next = 60 + this.rnd() * 240;
    this.clients.push(client);
    return client;
  }

  /** Pasa un cliente a un distribuidor, o se lo queda el jugador con `null`. */
  assign(client: Client, dealer: Employee | null): boolean {
    if (dealer && (dealer.role !== 'distribuidor' || this.served(dealer).length >= DEALER_CLIENTS)) return false;
    client.dealer = dealer?.who ?? null;
    return true;
  }

  served(dealer: Employee): Client[] {
    return this.clients.filter((c) => c.dealer === dealer.who);
  }

  /** Le da mercancía en mano a un distribuidor. */
  stock(dealer: Employee, good: GoodId, qty: number, inventory: Inventory): number {
    const moved = Math.min(qty, inventory.count(good), CARRY - dealer.load);
    if (moved <= 0 || !inventory.remove(good, moved)) return 0;
    dealer.bag[good] = (dealer.bag[good] ?? 0) + moved;
    return moved;
  }

  /** Cuánto corre el trabajo en un local con la gente que tiene. */
  pace(site: string): number {
    return 1 + this.at(site).reduce((sum, e) => sum + (e.role === 'trabajador' ? e.effort * 0.35 : 0), 0);
  }

  // ------------------------------------------------------------------ tiempo

  /** Pasan `TICK_S` segundos; `shift`, si empieza jornada. */
  tick(shift: boolean): void {
    this.bury();
    for (const order of [...this.orders]) this.wait(order);
    this.ask();
    if (shift) this.payday();
    for (const e of this.staff) if (e.role === 'encargado') this.manage(e);
    for (const e of this.staff) if (e.role === 'distribuidor') this.hustle(e, shift);
  }

  /** Quien muere no vuelve; quien está en el hospital no acude, y no es culpa del jugador. */
  private bury(): void {
    const { lost, away } = this.market;
    for (const o of [...this.orders]) if (lost(o.who) || away(o.who)) {
      this.close(o);
      this.onNews?.({ what: 'gone', order: o, why: 'lost' });
    }
    if (this.clients.some((c) => lost(c.who))) {
      this.clients = this.clients.filter((c) => !lost(c.who));
      if (this.clients.length === 0) this.introduce();
    }
    for (const e of this.staff.filter((one) => lost(one.who))) {
      this.dismiss(e);
      this.onNews?.({ what: 'quit', employee: e });
    }
  }

  private wait(order: Order): void {
    const late = order.due > 0;
    order.due = Math.max(0, order.due - TICK_S);
    order.left -= TICK_S;
    if (late && order.due === 0 && order.state === 'set') this.onNews?.({ what: 'here', order });
    if (order.kind === 'pickup' && waiting(order) && order.left <= PICKUP_WAIT_S - SERVE_S && this.attend(order)) return;
    if (order.left > 0) return;
    const { state } = order;
    this.close(order);
    const client = this.client(order.who);
    this.onNews?.({ what: 'gone', order, why: state === 'asked' ? 'unanswered' : 'missed' });
    if (!client) return;
    client.next = client.rest(this.rnd);
    // No contestar enfría, pero nadie se va por eso; dejarlo plantado, sí.
    if (state === 'asked') client.trust = Math.min(client.trust, Math.max(UNANSWERED_LEAST, client.trust - 1));
    else client.feel(-10);
    if (client.trust > 0) return;
    this.clients = this.clients.filter((c) => c !== client);
    this.onNews?.({ what: 'left', client });
    // Sin nadie a quien vender no habría forma de seguir: el mayorista presenta a alguien más.
    if (this.clients.length === 0) this.introduce();
  }

  /** El encargado despacha a quien ha venido a recoger: lo cobrado va a la caja. */
  private attend(order: Order): boolean {
    const business = this.business(order.place);
    const boss = this.at(order.place).find((e) => e.role === 'encargado');
    const client = this.client(order.who);
    if (!business || !boss || !client || this.market.ready?.(order.who) === false) return false;
    const { held } = order;
    this.visited(order.place, held);
    order.held = 0;
    this.close(order);
    business.deposit(held * order.price);
    boss.sold += held;
    boss.earned += held * order.price;
    this.onSold?.(order.place, held, 'crew');
    this.settle(client, held, held * order.price, false);
    this.onNews?.({ what: 'served', order, by: boss.who });
    return true;
  }

  /** A quien le toca, pide. Los de un distribuidor se lo piden a él. */
  private ask(): void {
    const offered = this.offered;
    this.hush = Math.max(0, this.hush - TICK_S);
    for (const c of this.clients) {
      c.next = Math.max(0, c.next - TICK_S);
    }
    if (this.hush > 0 || this.orders.filter((o) => o.kind !== 'supply').length >= OPEN_MOST) return;
    // Primero quien más se fía: con muchos clientes, son los que de verdad cuentan.
    for (const c of [...this.clients].sort((a, b) => b.trust - a.trust)) {
      if (c.next > 0 || c.dealer !== null || this.market.away(c.who) || this.orders.some((o) => o.who === c.who)) continue;
      const place = this.market.places(this.rnd);
      if (place === null) return;
      const good = c.wants(offered);
      const order = this.open({ who: c.who, kind: 'street', state: 'asked', good, qty: c.quantity(this.rnd), price: c.pays(good), place, due: 0, left: ANSWER_S });
      this.onNews?.({ what: 'asks', order });
      // De uno en uno: que no suene el móvil sin parar.
      this.hush = ASK_GAP_S;
      return;
    }
  }

  private payday(): void {
    for (const h of [...this.held]) if ((h.left -= 1) <= 0) {
      // Una banda acaba soltando a quien nadie reclama: vuelve, pero no lo olvida.
      const back = h.by === undefined ? null : this.free(h.employee.who);
      if (back) back.morale = 45;
      this.held = this.held.filter((o) => o !== h);
      this.onNews?.(back ? { what: 'freed', employee: back } : { what: 'quit', employee: h.employee });
    }
    for (const e of [...this.staff]) {
      const business = this.business(e.site);
      // Con el local precintado, ni se trabaja ni se cobra.
      if (business && business.sealed > 0 && e.role !== 'distribuidor') continue;
      const paid = e.role === 'distribuidor' || (business !== undefined && business.cash >= e.wage);
      if (paid && business && e.wage > 0) {
        business.cash -= e.wage;
        business.spent += e.wage;
      }
      if (e.payday(paid)) {
        if (e.role === 'conductor') this.haul(e);
        continue;
      }
      this.dismiss(e);
      this.onNews?.({ what: 'quit', employee: e });
    }
  }

  /** Lo que un conductor llevaría ahora mismo al otro local: lo fabricado. Lo que aquí se transforma, se queda. */
  cargo(e: Employee): { from: Business; to: Business; load: { good: GoodId; qty: number }[] } | null {
    const [from, to] = [this.business(e.site), e.to === null ? undefined : this.business(e.to)];
    if (!from || !to || from === to || to.sealed > 0) return null;
    const van = this.businesses.some((b) => b.levels.furgoneta);
    let left = Math.round(HAUL * e.effort * (van ? 2 : 1));
    let { space } = to;
    const load: { good: GoodId; qty: number }[] = [];
    for (const g of GOODS) {
      if (from.type.recipe?.from === g.id) continue;
      const qty = Math.min(left, from.stock[g.id], space);
      if (qty <= 0) continue;
      load.push({ good: g.id, qty });
      left -= qty;
      space -= qty;
    }
    return { from, to, load };
  }

  private haul(e: Employee): void {
    const cargo = this.cargo(e);
    for (const { good, qty } of cargo?.load ?? []) {
      cargo!.from.take(good, qty);
      cargo!.to.put(good, qty);
    }
  }

  /** El encargado pide material cuando queda para menos de dos lotes, si la caja da para ello y para la jornada. */
  private manage(e: Employee): void {
    const business = this.business(e.site);
    const { feed, recipe } = business?.type ?? {};
    if (!business || business.sealed > 0 || !feed || !recipe || business.ordered > 0 || business.feed >= recipe.batch * 2) return;
    const spare = Math.floor((business.cash - business.upkeep - this.at(e.site).reduce((sum, one) => sum + one.wage, 0)) / (feed.price * (1 - this.rebate)));
    const qty = Math.min(recipe.batch * 3, business.feedSpace, spare);
    if (qty < recipe.batch) return;
    business.cash -= Math.round(qty * feed.price * (1 - this.rebate));
    business.order(qty);
  }

  /** Un distribuidor repone, atiende a los suyos y vende por su cuenta. */
  private hustle(e: Employee, shift: boolean): void {
    const business = this.business(e.site);
    if (!business) return;
    if (shift) {
      if (business.sealed === 0) for (const g of [...GOODS].reverse()) if (business.type.recipe?.from !== g.id) e.bag[g.id] = (e.bag[g.id] ?? 0) + business.take(g.id, CARRY - e.load);
      if (e.load === 0) this.onNews?.({ what: 'empty', employee: e });
    }
    const has = (): Set<GoodId> => new Set(GOODS.filter((g) => (e.bag[g.id] ?? 0) > 0).map((g) => g.id));
    const sell = (good: GoodId, qty: number, price: number): number => {
      const moved = Math.min(qty, e.bag[good] ?? 0);
      const euros = Math.round(moved * price * (1 - COMMISSION));
      e.bag[good] = (e.bag[good] ?? 0) - moved;
      e.sold += moved;
      if (e.to !== null && moved > 0) this.onSold?.(e.to, moved, 'crew');
      e.earned += euros;
      business.deposit(euros);
      return euros;
    };
    for (const c of this.served(e)) {
      if (c.next > 0 || e.load === 0) continue;
      const good = c.wants(has());
      // A un intermediario le compran menos que al jugador.
      const qty = Math.min(Math.ceil(c.quantity(this.rnd) * 0.6), e.bag[good] ?? 0);
      this.settle(c, qty, sell(good, qty, c.pays(good) * 0.9), false);
    }
    // Dos en el mismo barrio se reparten la gente.
    const rivals = this.staff.filter((o) => o.role === 'distribuidor' && o.to === e.to).length;
    e.spare += (STREET_SALES * e.effort * this.draw(e.to) * TICK_S) / 720 / rivals;
    if (e.spare < 1) return;
    e.spare -= 1;
    const [good] = [...has()];
    if (good) this.income += sell(good, 1, goodById(good)!.baseValue * 0.85);
  }

  // ----------------------------------------------------------------- partida

  save(): Omit<SavedTrade, 'held' | 'outlay'> & { outlay: number; held: { employee: SavedEmployee; left: number; by: string | undefined }[] } {
    const { supplier, clients, orders, staff, nextId, sales, income, outlay } = this;
    return { supplier, clients: clients.map((c) => c.save()), orders: orders.map((o) => ({ ...o })), staff: staff.map((e) => e.save()), held: this.held.map(({ employee, left, by }) => ({ employee: employee.save(), left, by })), next: nextId, sales, income, outlay };
  }

  /** Quien no cuadre con los locales que hay, o salga dos veces, se descarta. */
  load(saved: SavedTrade): void {
    this.supplier = saved.supplier;
    this.staff = [];
    const seen = new Set<number>(saved.supplier === null ? [] : [saved.supplier]);
    const fresh = (who: number): boolean => !seen.has(who) && (seen.add(who), true);
    for (const s of saved.staff) if (this.business(s.site) && (s.to === null || s.role !== 'conductor' || this.business(s.to)) && fresh(s.who)) this.staff.push(Employee.load(s));
    this.held = (saved.held ?? []).filter(({ employee: e }) => this.business(e.site) && fresh(e.who)).map(({ employee, left, by }) => ({ employee: Employee.load(employee), left, by }));
    this.clients = saved.clients.filter((c) => fresh(c.who)).map((c) => Client.load(c));
    for (const c of this.clients) if (c.dealer !== null && this.employee(c.dealer)?.role !== 'distribuidor') c.dealer = null;
    for (const b of this.businesses) b.reserved = 0;
    this.orders = saved.orders.filter((o) => (o.kind === 'supply' ? o.who === this.supplier : this.client(o.who)) && (o.kind !== 'pickup' || this.business(o.place))).map((o) => ({ ...o }));
    for (const o of this.orders) if (o.kind === 'pickup') this.business(o.place)!.reserved += o.held;
    this.nextId = Math.max(saved.next, 1, ...this.orders.map((o) => o.id + 1));
    this.sales = saved.sales;
    this.income = saved.income;
    this.outlay = saved.outlay ?? 0;
  }
}
