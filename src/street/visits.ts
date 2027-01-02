import type { Vec2 } from '../core/geom';
import { inMap } from '../core/repose';
import { goodById, GOODS } from '../empire/catalog';
import { TRUST_VISIT } from '../empire/clients';
import { firstName, fullName } from '../empire/people';
import type { Trade } from '../empire/trade';
import { pieceOf, PIECES } from '../flats/catalog';
import type { Flats } from '../flats/flats';
import { threshold } from '../flats/plan';
import type { Rest } from '../flats/rests';
import { routeIn } from '../flats/route';
import type { Card } from '../game/corners';
import type { Wallet } from '../game/economy';
import type { Inventory } from '../game/inventory';
import { lifeOf } from '../game/life';
import type { Crowd, Guests, Mind, Presence } from '../game/mind';
import type { HomeDesk } from './flat';

export interface VisitsGame {
  desk: Pick<HomeDesk, 'here' | 'mine' | 'busy' | 'interior' | 'chairs' | 'furniture' | 'toDoor' | 'taken'> & { flats: Flats<never> | Flats<unknown> };
  crowd: Pick<Crowd, 'friends' | 'usher' | 'dismiss' | 'guest' | 'favour' | 'lost' | 'ailing'>;
  trade: Trade;
  wallet: Wallet;
  inventory: Inventory;
  /** Tiene una cita, un puesto o un encargo: no puede venir de visita. */
  engaged(who: number): boolean;
  /** No es momento: la policía detrás, durmiendo, decorando o ante una pantalla. */
  occupied(): boolean;
  note(text: string): void;
  sound(what: 'bell' | 'door' | 'cash'): void;
  rnd?: () => number;
}

type Stage = 'bell' | 'in' | 'sit' | 'stay' | 'rise' | 'out';
interface Visit {
  who: number;
  stage: Stage;
  t: number;
  /** Camino hasta su sitio, en el mapa. */
  way: Vec2[];
  next: number;
  seat: Rest | null;
  /** Dónde queda la cadera al sentarse, y de dónde baja. */
  pin: (Vec2 & { from: Vec2 }) | null;
  /** Dónde estaba hace un momento, para saber si algo le corta el paso. */
  mark: Vec2 & { t: number };
  /** Lo que ya ha contado, y si ha comprado. */
  told: number;
  sold: boolean;
}

/** Rato en casa antes de que llame alguien, lo que espera en la puerta y lo que se queda. */
const WAIT_S = 25;
const BELL_S = 30;
const RING_S = 9;
const STAY_S = 120;
/** Hasta la siguiente visita, y si no se abrió. */
const LULL_S = [900, 1500] as const;
const MISSED_S = 420;
/** Más que esto en llegar a su sitio es que no puede. */
const LOST_S = 16;
const SIT_S = 0.9;
/** Cada cuánto mira si avanza. */
const STUCK_S = 1;
const REACH_M = 1.9;
const HOURS = [10, 23] as const;
const GIFTS = PIECES.filter((p) => p.price >= 12 && p.price <= 120 && (p.group === 'objetos' || p.group === 'plantas' || p.rest === 'top'));

const gap = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * Visitas a los pisos del jugador: vecinos a los que trata bien y clientes que se fían llaman al timbre, entran, se
 * sientan y charlan. Son la misma gente de la calle; `Meetings` cede aquí su cuerpo mientras están en casa.
 */
export class Visits implements Guests {
  private visit: Visit | null = null;
  private home = 0;
  private talk: Card | null = null;
  private readonly rnd: () => number;

  constructor(private readonly game: VisitsGame) {
    this.rnd = game.rnd ?? Math.random;
  }

  expected(who: number): boolean {
    return this.visit?.who === who;
  }

  get card(): Card | null {
    return this.talk;
  }

  /** Quién puede venir: con trato, libre y en condiciones. */
  private callers(): number[] {
    const { crowd, trade, engaged } = this.game;
    const all = new Set([...crowd.friends(), ...trade.clients.filter((c) => c.trust >= TRUST_VISIT && c.dealer === null).map((c) => c.who)]);
    return [...all].filter((who) => !engaged(who) && !crowd.lost(who) && !crowd.ailing(who) && trade.employee(who) === undefined && trade.supplier !== who);
  }

  update(dt: number, p: Presence): void {
    const { game, visit } = this;
    const { desk } = game;
    desk.flats.lull = Math.max(0, desk.flats.lull - dt);
    if (!desk.mine || desk.busy) {
      this.home = 0;
      this.end(LULL_S[0]);
      return;
    }
    this.home += dt;
    if (!visit) {
      if (this.home < WAIT_S || desk.flats.lull > 0 || p.hour < HOURS[0] || p.hour >= HOURS[1] || game.occupied()) return;
      const callers = this.callers();
      // Sin nadie que venga no se vuelve a mirar en cada fotograma.
      if (callers.length === 0) {
        this.home = 0;
        return;
      }
      this.visit = { who: callers[Math.floor(this.rnd() * callers.length)]!, stage: 'bell', t: 0, way: [], next: 0, seat: null, pin: null, mark: { x: 0, z: 0, t: 0 }, told: 0, sold: false };
      this.ring();
      return;
    }
    const before = visit.t;
    visit.t += dt;
    if (visit.stage === 'bell') {
      if (visit.t >= BELL_S) {
        game.note(`${firstName(visit.who)} se ha ido.`);
        this.end(MISSED_S);
      } else if (Math.floor(before / RING_S) !== Math.floor(visit.t / RING_S)) this.ring();
      return;
    }
    const m = game.crowd.guest(visit.who);
    if (!m || m.act !== 'deal') {
      this.end(LULL_S[0]);
      return;
    }
    if (this.talk && gap(m.self, p) > REACH_M + 1.2) this.close();
    if (visit.stage === 'stay' && visit.t > STAY_S && !this.talk) {
      m.self.say = { text: 'Bueno, no te entretengo más. ¡Gracias por todo!', left: 3.2, loud: false };
      this.leave();
    }
  }

  private ring(): void {
    this.game.sound('bell');
    this.game.note(`Llaman a la puerta. Es ${fullName(this.visit!.who)}.`);
  }

  /** Se acabó, esté donde esté. */
  private end(rest: number): void {
    const { visit, game } = this;
    if (!visit) return;
    this.visit = null;
    this.talk = null;
    game.desk.taken = null;
    game.desk.flats.lull = Math.max(game.desk.flats.lull, rest);
    game.crowd.dismiss(visit.who);
  }

  // ------------------------------------------------------------------ puerta

  private open(p: Presence): void {
    const { game } = this;
    const { desk, crowd } = game;
    const visit = this.visit!;
    const { loft } = desk.interior!;
    const door = threshold(loft.shell.plan, 0.5);
    const m = crowd.usher(visit.who, loft.toWorld(door.x, door.z), p);
    if (!m) {
      game.note('No hay nadie. Se habrá cansado.');
      this.end(MISSED_S);
      return;
    }
    // Cada cual pregunta por el suelo desde su altura: desde la calle no vería el del piso.
    m.self.y = loft.y;
    game.sound('door');
    const me = loft.toPlan(p.x, p.z);
    // Lo más cómodo que haya y a lo que se llegue: primero, asientos de salón.
    const { rooms } = loft.shell.plan;
    const rank = (r: Rest): number => (rooms.find((o) => r.at.x > o.x0 && r.at.x < o.x1 && r.at.z > o.z0 && r.at.z < o.z1)?.kind === 'salon' ? 0 : 2) + (/^silla/.test(r.item.piece) ? 1 : 0);
    const order = [...desk.chairs].filter((r) => gap(r.at, me) > 0.7).sort((a, b) => rank(a) - rank(b) || gap(a.at, door) - gap(b.at, door));
    let way: Vec2[] | null = null;
    for (const r of order.slice(0, 6)) {
      way = routeIn(loft.shell, desk.furniture, door, inMap(r.at, r.face, 0.54, 0));
      if (way) { visit.seat = r; break; }
    }
    if (!way) {
      const room = loft.shell.plan.rooms.find((o) => o.kind === 'salon') ?? loft.shell.plan.rooms.find((o) => o.id === loft.shell.plan.entry.room)!;
      way = routeIn(loft.shell, desk.furniture, door, { x: (room.x0 + room.x1) / 2, z: (room.z0 + room.z1) / 2 }, 3);
    }
    visit.way = (way ?? [door]).map((o) => loft.toWorld(o.x, o.z));
    visit.next = 0;
    visit.mark = { x: m.self.x, z: m.self.z, t: 0 };
    desk.taken = visit.seat?.at ?? null;
    this.to('in');
    m.met = true;
    m.self.face = loft.angle + Math.atan2(door.dx, door.dz);
    m.self.say = { text: p.hour < 14 ? '¡Buenos días! Pasaba por aquí.' : p.hour < 20 ? '¡Hola! Espero no molestar.' : '¡Buenas noches! Solo un ratito.', left: 3.4, loud: false };
  }

  private to(stage: Stage): void {
    this.visit!.stage = stage;
    this.visit!.t = 0;
  }

  private leave(): void {
    const { visit } = this;
    if (!visit || visit.stage === 'rise' || visit.stage === 'out') return;
    this.talk = null;
    this.game.desk.taken = null;
    const m = this.game.crowd.guest(visit.who);
    if (visit.pin) this.to('rise');
    else if (m) this.goOut(m);
  }

  /** Camino de la puerta desde donde esté. */
  private goOut({ self }: Mind): void {
    const visit = this.visit!;
    const { desk } = this.game;
    const { loft } = desk.interior!;
    const door = threshold(loft.shell.plan, 0.5);
    visit.way = (routeIn(loft.shell, desk.furniture, loft.toPlan(self.x, self.z), door) ?? []).map((o) => loft.toWorld(o.x, o.z));
    visit.next = 0;
    visit.mark = { x: self.x, z: self.z, t: 0 };
    this.to('out');
  }

  // ------------------------------------------------------------------ cuerpo

  /** Anda hacia su sitio o hacia la puerta; devuelve si ya está o si no hay manera. */
  private walk(m: Mind, p: Presence, dt: number, out: boolean): boolean {
    const visit = this.visit!;
    const a = m.self;
    const { way, mark } = visit;
    const to = way[visit.next];
    if (!to || visit.t > LOST_S) return true;
    if (gap(a, to) < 0.2) {
      visit.next += 1;
      return visit.next >= way.length;
    }
    a.goal = { x: to.x, z: to.z, speed: out ? 1.25 : 1.15 };
    mark.t += dt;
    if (mark.t < STUCK_S) return false;
    const still = gap(a, mark) < 0.25;
    visit.mark = { x: a.x, z: a.z, t: 0 };
    if (!still) return false;
    const { loft } = this.game.desk.interior!;
    const end = way[way.length - 1]!;
    const near = gap(a, p) < 1.2;
    const round = routeIn(loft.shell, this.game.desk.furniture, loft.toPlan(a.x, a.z), loft.toPlan(end.x, end.z), 0.4, near ? loft.toPlan(p.x, p.z) : null);
    if (round) {
      visit.way = round.map((o) => loft.toWorld(o.x, o.z));
      visit.next = 0;
    } else if (near) {
      // Con el jugador en medio del pasillo, espera lo que haga falta.
      visit.t = Math.min(visit.t, LOST_S / 2);
      if (!a.say) a.say = { text: '¿Me dejas pasar?', left: 2.5, loud: false };
    }
    return false;
  }

  perform(m: Mind, p: Presence, dt: number): void {
    const { visit } = this;
    const a = m.self;
    if (!visit || visit.who !== a.who) return;
    a.gesture = undefined;
    a.look = { x: p.x, z: p.z };
    m.landed = visit.stage === 'stay';
    if (visit.stage === 'in') {
      if (!this.walk(m, p, dt, false)) return;
      const { seat } = visit;
      // Si algo le ha cortado el paso, se queda de pie donde esté.
      const reached = seat !== null && visit.next >= visit.way.length;
      if (reached) {
        const at = inMap(seat.at, seat.face, 0.08, 0);
        visit.pin = { ...this.game.desk.interior!.loft.toWorld(at.x, at.z), from: { x: a.x, z: a.z } };
      } else this.game.desk.taken = null;
      this.to(reached ? 'sit' : 'stay');
    }
    if (visit.stage === 'sit' || visit.stage === 'rise') {
      const k = Math.min(1, visit.t / SIT_S);
      this.pin(m, visit.stage === 'sit' ? k : 1 - k);
      if (k < 1) return;
      if (visit.stage === 'sit') this.to('stay');
      else {
        a.pin = undefined;
        a.base = undefined;
        this.goOut(m);
      }
      return;
    }
    if (visit.stage === 'stay') {
      if (visit.pin) this.pin(m, 1);
      else a.face = Math.atan2(p.x - a.x, p.z - a.z);
      if (this.talk) a.gesture = 'talk';
      else if (Math.floor(visit.t / 7) % 3 === 2) a.gesture = visit.pin ? 'phone' : 'watch';
      return;
    }
    if (visit.stage === 'out') {
      if (!this.walk(m, p, dt, true)) return;
      this.game.sound('door');
      this.end(LULL_S[0] + this.rnd() * (LULL_S[1] - LULL_S[0]));
    }
  }

  private pin(m: Mind, k: number): void {
    const { pin, seat } = this.visit!;
    const { from, x, z } = pin!;
    m.self.pin = { x: from.x + (x - from.x) * k, z: from.z + (z - from.z) * k };
    m.self.face = this.game.desk.interior!.loft.angle + seat!.face;
    m.self.base = k > 0.3 ? 'sit' : undefined;
  }

  // ------------------------------------------------------------------- trato

  private near(p: Presence): Mind | null {
    const { visit, game } = this;
    if (!visit || (visit.stage !== 'stay' && visit.stage !== 'in')) return null;
    const m = game.crowd.guest(visit.who);
    return m && gap(m.self, p) < REACH_M ? m : null;
  }

  prompt(p: Presence): string | null {
    const { visit, game } = this;
    if (!visit || this.talk) return null;
    if (visit.stage === 'bell') return game.desk.toDoor(p) < Infinity ? `Abrir a ${firstName(visit.who)}` : null;
    return this.near(p) ? `Hablar con ${firstName(visit.who)}` : null;
  }

  interact(p: Presence): boolean {
    if (!this.prompt(p)) return false;
    if (this.visit!.stage === 'bell') this.open(p);
    else this.show('Qué bien lo tienes. Da gusto venir a esta casa.');
    return true;
  }

  private client() {
    return this.game.trade.client(this.visit!.who);
  }

  private replies(): { say: string; run(): void }[] {
    const visit = this.visit!;
    const { game } = this;
    const { told } = lifeOf(visit.who).story;
    const client = this.client();
    const carries = client !== undefined && !visit.sold && !game.trade.orders.some((o) => o.who === visit.who) && GOODS.some((g) => game.inventory.count(g.id) > 0);
    return [
      ...(visit.told < told.length ? [{ say: visit.told === 0 ? '¿Qué tal te va?' : '¿Y qué más?', run: () => this.chat(told[visit.told]!) }] : []),
      ...(carries ? [{ say: 'Tengo algo de lo tuyo.', run: () => this.sell() }] : []),
      { say: 'Tengo que salir, lo siento.', run: () => this.bye() },
    ];
  }

  private chat(line: string): void {
    const { visit, game } = this;
    const first = visit!.told === 0;
    visit!.told += 1;
    if (!first) {
      this.show(line);
      return;
    }
    // Que te reciban en casa no se olvida.
    game.crowd.favour(visit!.who);
    this.client()?.feel(6, true);
    const gift = this.rnd() < 0.45 ? GIFTS[Math.floor(this.rnd() * GIFTS.length)] : undefined;
    const given = gift !== undefined && game.desk.flats.receive(gift.id, Math.floor(this.rnd() * gift.tints.length));
    if (given) game.note(`Regalo de ${firstName(visit!.who)}: ${pieceOf(gift.id)!.name.toLowerCase()}. Está en tu almacén de muebles.`);
    this.show(given ? `Te he traído una cosa para la casa, no es nada. ${line}` : line);
  }

  private sell(): void {
    const { visit, game } = this;
    const client = this.client();
    if (!client) return;
    game.wallet.concept = `Venta · ${fullName(visit!.who)}`;
    const done = game.trade.sellAtHome(client, game.inventory, game.wallet);
    game.wallet.concept = '';
    visit!.sold = true;
    if (!done) {
      this.show('Hoy no, gracias. Ya te escribo yo.');
      return;
    }
    game.sound('cash');
    game.note(`Vendes ${done.qty} de ${goodById(done.good)!.name.toLowerCase()}: ${done.euros} €.`);
    this.show('Así da gusto: sin esperas y sin mirar por encima del hombro.');
  }

  private bye(): void {
    const m = this.game.crowd.guest(this.visit!.who);
    if (m) m.self.say = { text: 'Claro, claro. ¡Otro día más!', left: 3, loud: false };
    this.leave();
  }

  private show(text: string): void {
    const { who } = this.visit!;
    this.talk = { name: fullName(who), title: this.client() ? 'Cliente, de visita' : 'De visita', text, bond: 'amigo', leave: 'Luego seguimos', replies: this.replies().map(({ say }) => ({ say, cost: 0, ok: true })) };
  }

  answer(n: number): void {
    if (this.talk) this.replies()[n]?.run();
  }

  close(): void {
    this.talk = null;
  }
}
