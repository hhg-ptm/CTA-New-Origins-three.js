import { rotate, type Vec2 } from '../core/geom';
import type { Gesture } from '../core/gesture';
import { BARRIOS } from '../empire/barrios';
import type { Business } from '../empire/business';
import { goodById, GOODS, placeName, type GoodId } from '../empire/catalog';
import { waiting, type Order } from '../empire/orders';
import { firstName, fullName } from '../empire/people';
import { CARRY, type Employee } from '../empire/staff';
import type { Trade, TradeNews } from '../empire/trade';
import type { Wallet } from '../game/economy';
import type { Inventory } from '../game/inventory';
import type { Crowd, Guests, Mind, Presence } from '../game/mind';
import { inHall, toHall } from '../world/halls';
import { bossAt, driverAt, pathInside, visitorAt, workersAt, type Stand } from '../world/premises/stands';
import type { HallDef } from '../world/zone';

/** Sitio donde quedar, con su nombre. */
export interface Place extends Vec2 {
  name: string;
}

export interface MeetingGame {
  trade: Trade;
  crowd: Crowd;
  wallet: Wallet;
  inventory: Inventory;
  /** ¿Es calzada? Ahí no se queda con nadie. */
  road(at: Vec2): boolean;
  /** Paradas de autobús: todo el mundo sabe dónde están. */
  stops: readonly Place[];
  /** Gente de un encargo a la que hay que poner en su sitio, y qué pasa al hablarle. */
  contacts?(): readonly { who: number; place: string }[];
  talk?(who: number): void;
  /** La comisaría a la que llevan a los de este barrio. */
  station?(at: Vec2): Place;
  hall(site: string): HallDef | undefined;
  business(site: string): Business | undefined;
  tell(from: string, text: string): void;
  note(text: string): void;
  sound(what: 'cash' | 'box'): void;
  /** Gesto del jugador al dar algo. */
  hand(seconds: number): void;
  /** Se ha cerrado un trato aquí: puede haberlo visto un agente. */
  dealt(at: Vec2): void;
}

/** Puesto de alguien: dónde tiene que estar mientras dure lo suyo. */
interface Post {
  who: number;
  kind: 'client' | 'supplier' | 'visitor' | 'crew' | 'dealer' | 'contact';
  at: Vec2;
  face: number;
  hall: HallDef | null;
  stand: Stand | null;
  order: Order | null;
  employee: Employee | null;
}

/** Por dónde va alguien que entra en un local o sale de él. */
interface Trip {
  legs: Vec2[];
  next: number;
  /** Dónde está, para que le abran: siempre el mismo objeto. */
  body: Vec2 & { car: false; leaving: false };
}
const tripOf = (legs: Vec2[]): Trip => ({ legs, next: 0, body: { x: 0, z: 0, car: false, leaving: false } });

/** A más distancia no hay nadie; más cerca que `NEAR_M` se llega andando. */
const SPAWN_M = 56;
const NEAR_M = 26;
/** A quien no puede pisar su sitio le vale con quedarse a esta distancia, pasado este rato. */
const BESIDE_M = 6;
const BESIDE_S = 9;
const REACH_M = 2.8;
const THINK_S = 0.5;
/** Lo que dura dar la mercancía y coger el dinero, y en qué momento cambia de manos. */
const HAND_S = 1.5;
const SWAP_S = 0.8;
/** Distancias a las que se queda en la calle. */
const MEET_LEAST = 60;
const MEET_MOST = 420;
/** Cuánto tarda el mayorista en presentarse en una partida nueva. */
const HELLO_S = 240;

const gap = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);
const DOES: Readonly<Record<Post['kind'], readonly (Gesture | undefined)[]>> = {
  client: [undefined, 'watch', 'phone', undefined, 'pockets'], supplier: ['pockets', 'watch', undefined], visitor: [undefined, 'watch', 'pockets'], crew: ['till', 'wipe', 'till', undefined], dealer: ['pockets', 'phone', undefined, 'watch'], contact: ['watch', undefined, 'phone', 'pockets'],
};

/**
 * Pone en la calle a quien tiene algo que tratar con el jugador: clientes, mayorista, quien va a recoger y empleados.
 * Son vecinos del censo; `Crowd` les presta las piernas y aquí se decide dónde están y qué hacen.
 */
export class Meetings implements Guests {
  private posts = new Map<number, Post>();
  private readonly trips = new Map<number, Trip>();
  /** Segundos que lleva cada uno a unos pasos de su puesto sin llegar a pisarlo. */
  private readonly beside = new Map<number, number>();
  private readonly settled = new Set<number>();
  private readonly harmed = new Set<number>();
  private readonly greeted = new Set<number>();
  private readonly spots = new Map<string, Place>();
  private think = 0;
  private played = 0;
  private clock = 0;
  private me: Presence | null = null;
  /** Entrega en marcha. */
  private giving: { post: Post; left: number; done: boolean } | null = null;
  /** Quien está de visita en casa del jugador: lo lleva `Visits`. */
  house: Guests | null = null;
  /** Quien entra o sale de un local ahora mismo: le abren la puerta. */
  readonly walkers: (Vec2 & { car: false; leaving: false })[] = [];

  constructor(private readonly game: MeetingGame) {
    const { trade, crowd, inventory } = game;
    crowd.guests = this;
    trade.market = {
      places: (rnd, not) => this.pick(rnd, not), carries: (good) => inventory.count(good) > 0, lost: (who) => crowd.lost(who), away: (who) => crowd.ailing(who),
      // Quien se ve venir tiene que llegar; lejos de la vista, basta con la hora.
      ready: (who) => crowd.guest(who) === null || this.settled.has(who),
    };
    trade.onNews = (news) => this.hear(news);
  }

  // ---------------------------------------------------------------- lugares

  /** Una parada a mano del jugador en la que no haya quedado ya con otro. */
  private pick(rnd: () => number, not: readonly string[] = []): string | null {
    const { me, game } = this;
    if (!me || game.stops.length === 0) return null;
    const used = new Set([...not, ...game.trade.orders.map((o) => o.place), ...(game.contacts?.() ?? []).map((c) => c.place)]);
    const near: number[] = [];
    let best = -1;
    game.stops.forEach((s, i) => {
      if (used.has(`p${i}`)) return;
      const far = gap(s, me);
      if (far > MEET_LEAST && far < MEET_MOST) near.push(i);
      if (best < 0 || far < gap(game.stops[best]!, me)) best = i;
    });
    // Alguna parada está en mitad de una explanada sin acera: esa no vale.
    while (near.length > 0) {
      const place = `p${near.splice(Math.floor(rnd() * near.length), 1)[0]!}`;
      if (!game.road(this.spot(place)!)) return place;
    }
    return best < 0 ? null : `p${best}`;
  }

  /** Dónde es una cita: la parada, o la puerta del local. */
  where(order: Order): Place | null {
    if (order.kind === 'pickup') {
      const hall = this.game.hall(order.place);
      const business = this.game.business(order.place);
      return hall && business ? { ...this.out(hall), name: placeName(business.site) } : null;
    }
    return this.spot(order.place);
  }

  /** Un sitio por su nombre: una parada, la comisaría o la puerta de un local. */
  spot(place: string, aside = false): Place | null {
    const key = aside ? `${place}, aparte` : place;
    const known = this.spots.get(key);
    if (known) return known;
    if (place === 'comisaria') {
      const station = this.game.station?.(this.me ?? { x: 0, z: 0 });
      if (!station) return null;
      const spot = { ...this.stand(station), name: station.name };
      this.spots.set(place, spot);
      return spot;
    }
    if (place.startsWith('puerta:')) {
      const hall = this.game.hall(place.slice(7));
      const business = this.game.business(place.slice(7));
      return hall && business ? { ...this.out(hall), name: placeName(business.site) } : null;
    }
    const stop = this.game.stops[Number(place.slice(1))] ?? this.game.stops[0];
    if (!stop) return null;
    // A unos metros: bajo la marquesina, un bulto no se ve.
    const spot = { ...this.stand(stop, aside ? 9 : 0), name: stop.name };
    this.spots.set(key, spot);
    return spot;
  }

  /** Dónde para un distribuidor. */
  beat(e: Employee): Place | null {
    const barrio = BARRIOS.find((b) => b.name === e.to);
    if (!barrio) return null;
    const mates = this.game.trade.staff.filter((o) => o.role === 'distribuidor' && o.to === e.to).indexOf(e);
    const key = `${barrio.name}-${mates}`;
    const known = this.spots.get(key);
    if (known) return known;
    const spot = { ...this.stand(barrio, mates * 2), name: barrio.name };
    this.spots.set(key, spot);
    return spot;
  }

  /** Un trozo de acera despejado junto a un punto; `skip` deja sitio a los que ya hay. */
  private stand(at: Vec2, skip = 0): Vec2 {
    const { crowd, road } = this.game;
    for (const r of [1.8, 2.8, 4, 5.5, 7]) for (let k = 0; k < 12; k += 1) {
      const turn = (k / 12) * Math.PI * 2;
      const p = { x: at.x + Math.sin(turn) * r, z: at.z + Math.cos(turn) * r };
      // Con un paso de margen: al borde mismo pasan los coches rozando.
      if ([p, { x: p.x + 0.6, z: p.z }, { x: p.x - 0.6, z: p.z }, { x: p.x, z: p.z + 0.6 }, { x: p.x, z: p.z - 0.6 }].some(road)) continue;
      const foot = crowd.footing(p);
      if (gap(foot, p) < 0.5 && (skip -= 1) < 0) return foot;
    }
    return crowd.footing(at);
  }

  private world(hall: HallDef, x: number, z: number): Vec2 {
    const p = rotate(x, z, hall.angle);
    return { x: hall.x + p.x, z: hall.z + p.z };
  }

  private out = (hall: HallDef): Vec2 => this.world(hall, hall.door ?? 0, 1.5);

  // ---------------------------------------------------------------- puestos

  /** Quién tiene que estar dónde. Como mucho, unas decenas. */
  private plan(): Map<number, Post> {
    const { trade } = this.game;
    const posts = new Map<number, Post>();
    for (const order of trade.orders) {
      if (!waiting(order)) continue;
      const at = this.where(order);
      if (!at) continue;
      if (order.kind !== 'pickup') {
        posts.set(order.who, { who: order.who, kind: order.kind === 'supply' ? 'supplier' : 'client', at, face: 0, hall: null, stand: null, order, employee: null });
        continue;
      }
      const hall = this.game.hall(order.place)!;
      // Dos a la vez no caben en el mismo sitio: el segundo espera fuera.
      const taken = [...posts.values()].some((p) => p.kind === 'visitor' && p.hall === hall);
      posts.set(order.who, { ...this.inside(order.who, 'visitor', hall, visitorAt(hall.door ?? 0, hall.gate ?? 3)), ...(taken ? { at, hall: null, stand: null } : {}), order });
    }
    for (const { who, place } of this.game.contacts?.() ?? []) {
      const at = this.spot(place);
      if (at && !posts.has(who)) posts.set(who, { who, kind: 'contact', at, face: 0, hall: null, stand: null, order: null, employee: null });
    }
    const hands = new Map<string, number>();
    for (const e of trade.staff) {
      if (e.role === 'distribuidor') {
        const at = this.beat(e);
        if (at && !posts.has(e.who)) posts.set(e.who, { who: e.who, kind: 'dealer', at, face: 0, hall: null, stand: null, order: null, employee: e });
        continue;
      }
      const hall = this.game.hall(e.site);
      // Con el precinto puesto, o sin puerta, no hay nadie dentro. Los vigilantes están en la calle: los lleva `Crews`.
      const b = this.game.business(e.site);
      if (!hall?.site || e.role === 'seguridad' || (b?.sealed ?? 0) > 0 || (b?.broken ?? 0) > 0) continue;
      const n = hands.get(e.site) ?? 0;
      if (e.role === 'trabajador') hands.set(e.site, n + 1);
      const stand = e.role === 'encargado' ? bossAt(hall) : e.role === 'conductor' ? driverAt(hall.door ?? 0, hall.gate ?? 3) : workersAt(hall.site.kind, hall)[n];
      if (stand) posts.set(e.who, { ...this.inside(e.who, 'crew', hall, stand), employee: e });
    }
    return posts;
  }

  private inside(who: number, kind: Post['kind'], hall: HallDef, stand: Stand): Post {
    return { who, kind, at: this.world(hall, stand.x, stand.z), face: hall.angle + stand.turn, hall, stand, order: null, employee: null };
  }

  expected(who: number): boolean {
    const { trade } = this.game;
    return this.house?.expected(who) || trade.supplier === who || trade.employee(who) !== undefined || trade.orders.some((o) => o.who === who && o.state === 'set') || (this.game.contacts?.().some((c) => c.who === who) ?? false);
  }

  hired(who: number): boolean {
    return this.game.trade.employee(who) !== undefined;
  }

  update(dt: number, p: Presence): void {
    this.me = p;
    this.clock += dt;
    this.hello(dt);
    this.give(dt);
    this.walkers.length = 0;
    this.think -= dt;
    if (this.think > 0) return;
    this.think = THINK_S;
    const posts = this.plan();
    for (const [who, old] of this.posts) if (!posts.has(who)) this.leave(old);
    for (const [who, post] of posts) {
      const old = this.posts.get(who);
      if (old && gap(old.at, post.at) > 0.5) this.restart(who);
      this.attend(post, p);
    }
    this.posts = posts;
    // Quien se asustó al salir ya no sigue el camino: se le deja ir.
    for (const who of this.exits.keys()) if (this.game.crowd.guest(who)?.act !== 'deal') {
      this.exits.delete(who);
      this.game.crowd.unsummon(who);
    }
  }

  private restart(who: number): void {
    this.trips.delete(who);
    this.settled.delete(who);
  }

  /** Hace venir a quien falta y recoge a quien se asustó. */
  private attend(post: Post, p: Presence): void {
    const { crowd, trade } = this.game;
    const m = crowd.guest(post.who);
    const { employee } = post;
    if (m && employee && m.self.job?.role !== employee.role) m.self.job = { who: post.who, role: employee.role };
    if (!m) {
      this.restart(post.who);
      const far = gap(post.at, p);
      if (far > SPAWN_M) return;
      // Dentro de un local cerrado no se ve aparecer a nadie; en la calle, sí.
      const hidden = post.hall ? !inHall(post.hall, p.x, p.z) && far > 9 : far > NEAR_M || !p.sees?.(post.at);
      const come = crowd.summon(post.who, post.at, p, !hidden);
      if (come && hidden) this.settled.add(post.who);
      if (come && employee) come.self.job = { who: post.who, role: employee.role };
      return;
    }
    if (m.wronged && !this.harmed.has(post.who)) {
      // Con quien le ha hecho daño no hay trato que valga.
      this.harmed.add(post.who);
      trade.offend(post.who);
      return;
    }
    if (m.act !== 'deal') {
      this.restart(post.who);
      crowd.recite(m);
    }
  }

  /** Ha terminado: si está dentro de un local, sale por la puerta antes de seguir con su vida. */
  private leave(post: Post): void {
    const m = this.game.crowd.guest(post.who);
    this.restart(post.who);
    this.beside.delete(post.who);
    this.greeted.delete(post.who);
    if (!m) return;
    const { hall } = post;
    if (!hall || !inHall(hall, m.self.x, m.self.z) || m.act !== 'deal') {
      this.game.crowd.unsummon(post.who);
      return;
    }
    const at = toHall(hall, m.self.x, m.self.z);
    const door = { x: hall.door ?? 0, z: -0.9 };
    this.exits.set(post.who, tripOf([...pathInside(hall.site!.kind, hall, at, door).map((s) => this.world(hall, s.x, s.z)), this.out(hall)]));
  }

  /** Quien va camino de la calle. */
  private readonly exits = new Map<number, Trip>();

  // ----------------------------------------------------------------- cuerpo

  perform(m: Mind, p: Presence, dt: number): void {
    const a = m.self;
    const who = a.who!;
    a.gesture = undefined;
    if (this.house?.expected(who)) {
      this.house.perform(m, p, dt);
      return;
    }
    const exit = this.exits.get(who);
    if (exit) {
      if (this.follow(m, exit)) {
        this.exits.delete(who);
        this.game.crowd.unsummon(who);
      }
      return;
    }
    const post = this.posts.get(who);
    if (!post) {
      if (!this.expected(who)) this.game.crowd.unsummon(who);
      return;
    }
    if (!this.settled.has(who)) {
      m.landed = false;
      if (!this.arrive(m, post, dt)) return;
      this.settled.add(who);
      m.landed = true;
    }
    m.landed = true;
    const far = gap(a, p);
    if (this.giving?.post === post) {
      a.face = Math.atan2(p.x - a.x, p.z - a.z);
      a.gesture = 'give';
      return;
    }
    const close = far < 5 && p.floor === 0;
    if (close) a.look = { x: p.x, z: p.z };
    const meets = post.kind !== 'crew';
    a.face = meets && far < 9 ? Math.atan2(p.x - a.x, p.z - a.z) : post.face;
    if (meets && far < 9 && !this.greeted.has(who)) {
      this.greeted.add(who);
      a.gesture = 'wave';
      a.say = { text: this.hail(post), left: 3, loud: false };
      this.waved.set(who, this.clock + 1.6);
      return;
    }
    if ((this.waved.get(who) ?? 0) > this.clock) {
      a.gesture = 'wave';
      return;
    }
    const does = post.employee?.role === 'encargado' ? DOES.visitor : post.employee?.role === 'conductor' ? DOES.dealer : DOES[post.kind];
    a.gesture = does[(Math.floor(this.clock / 6) + who) % does.length];
  }

  private readonly waved = new Map<number, number>();

  private hail({ kind, order }: Post): string {
    if (kind === 'dealer') return 'Jefe. ¿Traes algo?';
    if (kind === 'supplier') return 'Aquí lo tengo. Rápido.';
    if (kind === 'visitor') return 'Vengo a por lo mío.';
    if (kind === 'contact') return 'Eh, es aquí.';
    return order?.late ? 'Ya era hora.' : '¡Aquí! ¿Lo traes?';
  }

  /** Va a su puesto; devuelve si ya ha llegado. */
  private arrive(m: Mind, post: Post, dt: number): boolean {
    const { hall, stand } = post;
    const { crowd } = this.game;
    if (!hall || !stand) {
      if (crowd.lead(m, post.at, m.traits.pace, dt, 0.6)) return true;
      // Con una ambulancia o alguien justo encima no hay forma de pisarlo: espera al lado.
      if (gap(m.self, post.at) > BESIDE_M) return false;
      const tried = (this.beside.get(post.who) ?? 0) + dt;
      this.beside.set(post.who, tried);
      return tried > BESIDE_S;
    }
    let trip = this.trips.get(post.who);
    if (!trip) {
      const inside = inHall(hall, m.self.x, m.self.z);
      // Hasta la puerta, por la calle; de ahí en adelante, por dentro.
      if (!inside && !crowd.lead(m, this.out(hall), m.traits.pace, dt, 0.7)) return false;
      const door = { x: hall.door ?? 0, z: -0.9 };
      const from = inside ? toHall(hall, m.self.x, m.self.z) : door;
      trip = tripOf([...(inside ? [] : [this.world(hall, door.x, door.z)]), ...pathInside(hall.site!.kind, hall, from, stand).map((s) => this.world(hall, s.x, s.z))]);
      this.trips.set(post.who, trip);
    }
    return this.follow(m, trip);
  }

  /** Sigue un camino ya hecho, en línea recta de un punto a otro. */
  private follow(m: Mind, trip: Trip): boolean {
    const a = m.self;
    while (trip.next < trip.legs.length && gap(a, trip.legs[trip.next]!) < 0.25) trip.next += 1;
    const to = trip.legs[trip.next];
    if (!to) return true;
    a.goal = { x: to.x, z: to.z, speed: 1.3 };
    trip.body.x = a.x;
    trip.body.z = a.z;
    this.walkers.push(trip.body);
    return false;
  }

  // ------------------------------------------------------------------ trato

  /** Con quién se puede tratar ahora mismo. */
  private at(p: Presence): Post | null {
    if (p.inCar || p.floor !== 0 || !p.alive) return null;
    let best: Post | null = null;
    let least = REACH_M;
    for (const post of this.posts.values()) {
      const m = this.settled.has(post.who) ? this.game.crowd.guest(post.who) : null;
      if (!m || m.act !== 'deal' || this.exits.has(post.who)) continue;
      const far = gap(m.self, p);
      if (far >= least) continue;
      least = far;
      best = post;
    }
    return best;
  }

  /** A quién mira el jugador mientras entrega. */
  get facing(): Vec2 | null {
    return this.giving ? this.game.crowd.guest(this.giving.post.who)?.self ?? null : null;
  }

  prompt(p: Presence): string | null {
    const post = this.at(p);
    if (!post || this.giving) return null;
    const { order, employee } = post;
    const name = firstName(post.who);
    if (post.kind === 'contact') return `Hablar con ${name}`;
    if (employee) return employee.role === 'distribuidor' && this.spare(employee) ? `Dejar mercancía a ${name}` : `Hablar con ${name}`;
    if (!order) return null;
    const good = goodById(order.good)!.name.toLowerCase();
    if (order.kind === 'supply') return `Comprar ${order.qty} de ${good} · ${order.qty * order.price} €`;
    if (order.kind === 'pickup') return `Cobrar ${order.held} de ${good} a ${name} · ${order.held * order.price} €`;
    const qty = Math.min(order.qty, this.game.inventory.count(order.good));
    return qty > 0 ? `Vender ${qty} de ${good} a ${name} · ${qty * order.price} €` : `${name} espera ${order.qty} de ${good}`;
  }

  /** Lo que se le puede dejar a un distribuidor. */
  private spare(e: Employee): GoodId | null {
    return e.load >= CARRY ? null : [...GOODS].reverse().find((g) => this.game.inventory.count(g.id) > 0)?.id ?? null;
  }

  /** Atiende la tecla de usar; devuelve si había alguien. */
  interact(p: Presence): boolean {
    const post = this.at(p);
    if (!post) return false;
    if (this.giving) return true;
    const { order, employee } = post;
    if (post.kind === 'contact') {
      this.game.talk?.(post.who);
      return true;
    }
    const m = this.game.crowd.guest(post.who)!;
    const say = (text: string): void => { m.self.say = { text, left: 3.4, loud: false }; };
    if (employee && !(employee.role === 'distribuidor' && this.spare(employee))) {
      say(this.report(employee));
      return true;
    }
    if (order) {
      const { inventory, wallet } = this.game;
      if (order.kind === 'street' && inventory.count(order.good) === 0) {
        say(`¿Y lo mío? Son ${order.qty} de ${goodById(order.good)!.name.toLowerCase()}. Espero, pero no toda la tarde.`);
        return true;
      }
      if (order.kind === 'supply' && (wallet.balance < order.price || inventory.room(goodById(order.good)!) === 0)) {
        say(wallet.balance < order.price ? 'Sin dinero no hay nada. Yo no fío.' : 'No te cabe nada más. Vacía la mochila y vuelve.');
        return true;
      }
    }
    this.giving = { post, left: HAND_S, done: false };
    this.game.hand(HAND_S);
    return true;
  }

  /** Dónde está alguien que ya ha llegado a su cita. */
  person(who: number): Vec2 | null {
    const m = this.settled.has(who) ? this.game.crowd.guest(who) : null;
    return m?.act === 'deal' ? m.self : null;
  }

  /** Le hace decir algo. */
  speak(who: number, text: string): void {
    const m = this.game.crowd.guest(who);
    if (m) m.self.say = { text, left: 4, loud: false };
  }

  private report(e: Employee): string {
    const b = this.game.business(e.site);
    if (e.morale < 50) return 'Aquí no se cobra, jefe. Así no sigo.';
    if (e.role === 'distribuidor') return e.load === 0 ? 'Estoy sin nada que vender.' : `Me quedan ${e.load}. Llevo vendidas ${e.sold}.`;
    if (e.role === 'conductor') return e.to ? 'En cada jornada hago un viaje.' : 'Dime adónde lo llevo, que aquí estoy parado.';
    if (e.role === 'encargado') return b && b.cash < b.upkeep ? 'La caja está pelada. Con eso no puedo pedir nada.' : 'Todo en orden. De lo que venga me ocupo yo.';
    return b?.work === 'working' ? 'Con el lote, a buen ritmo.' : 'Parados estamos, jefe. Falta algo.';
  }

  private give(dt: number): void {
    const { giving } = this;
    if (!giving) return;
    const m = this.game.crowd.guest(giving.post.who);
    giving.left -= dt;
    // Si uno de los dos se va a mitad, no hay trato.
    if (!m || m.act !== 'deal' || !this.me || this.me.inCar || gap(m.self, this.me) > REACH_M + 1.4) {
      this.giving = null;
      return;
    }
    if (!giving.done && giving.left <= HAND_S - SWAP_S) {
      giving.done = true;
      this.close(giving.post, m);
    }
    if (giving.left <= 0) this.giving = null;
  }

  private close({ order, employee, who }: Post, m: Mind): void {
    const { trade, inventory, wallet, crowd } = this.game;
    const say = (text: string): void => { m.self.say = { text, left: 3, loud: false }; };
    if (employee) {
      const good = this.spare(employee);
      const qty = good ? trade.stock(employee, good, CARRY, inventory) : 0;
      if (qty === 0) return;
      this.game.sound('box');
      this.game.note(`Le dejas ${qty} de ${goodById(good!)!.name.toLowerCase()}.`);
      say('Esto vuela.');
    } else if (order) {
      wallet.concept = order.kind === 'supply' ? 'Mercancía' : `Venta · ${fullName(who)}`;
      const done = trade.deliver(order, inventory, wallet);
      wallet.concept = '';
      if (!done) return;
      const good = goodById(order.good)!.name.toLowerCase();
      this.game.sound('cash');
      this.game.note(done.euros < 0 ? `${done.qty} de ${good} por ${-done.euros} €.` : `Vendes ${done.qty} de ${good}: ${done.euros} €.`);
      say(order.kind === 'supply' ? 'Un placer. Cuando quieras más, ya sabes.' : done.qty < order.qty ? 'Te dije más… Bueno, algo es algo.' : 'Perfecto. Ya te escribo.');
      m.met = true;
      if (order.kind !== 'supply') crowd.favour(who);
    }
    this.game.dealt(m.self);
  }

  // --------------------------------------------------------------- mensajes

  /** En una partida nueva, el mayorista se presenta él solo. */
  private hello(dt: number): void {
    const { trade } = this.game;
    if (trade.active) return;
    this.played += dt;
    if (this.played < HELLO_S) return;
    const who = trade.meetSupplier();
    if (who !== null) this.game.tell(fullName(who), 'Me han hablado de ti. Muevo hierba al por mayor, y conozco a gente que compra. Si te interesa, pídemela desde «Tratos», en el móvil.');
  }

  private hear(news: TradeNews): void {
    const { tell } = this.game;
    if (news.what === 'asks') {
      const { order } = news;
      tell(fullName(order.who), `¿Tienes ${order.qty} de ${goodById(order.good)!.name.toLowerCase()}? A ${order.price} € cada una. Por ${this.where(order)?.name ?? 'aquí cerca'} me viene bien.`);
    } else if (news.what === 'here') tell(fullName(news.order.who), news.order.kind === 'pickup' ? `Estoy en la puerta de ${this.where(news.order)?.name ?? 'tu local'}.` : `Ya estoy en ${this.where(news.order)?.name ?? 'el sitio'}.`);
    else if (news.what === 'gone') {
      if (news.why === 'missed') tell(fullName(news.order.who), news.order.kind === 'supply' ? 'No espero más. Cuando te decidas, me avisas.' : 'Me voy. No me hagas perder el tiempo.');
    } else if (news.what === 'served') tell(fullName(news.by), `Despachado ${firstName(news.order.who)}. Lo cobrado está en la caja.`);
    else if (news.what === 'recommended') tell(fullName(news.client.who), `Hola, me ha dado tu número ${fullName(news.by)}. Ya te escribiré.`);
    else if (news.what === 'left') tell(fullName(news.client.who), 'Me he buscado a otro. No me escribas.');
    else if (news.what === 'quit') tell(fullName(news.employee.who), news.employee.morale <= 0 ? 'Sin cobrar no trabajo. Lo dejo.' : 'No puedo seguir. Lo siento.');
    else if (news.what === 'freed') tell(fullName(news.employee.who), 'Me han soltado. Mañana estoy en mi puesto, pero esto no lo cobro yo solo.');
    else tell(fullName(news.employee.who), 'Estoy sin nada que vender. Tráeme algo o déjalo en el local.');
  }
}
