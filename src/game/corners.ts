import type { Gesture } from '../core/gesture';
import { rotate, type Vec2 } from '../core/geom';
import { mulberry32 } from '../core/rng';
import type { Look } from '../render/citizens';
import type { Mind, Presence } from './mind';
import { enlist, roleId, roleOf, seatOf } from './roles';

/** Mobiliario de un rincón; lo monta `src/world/setPieces.ts`. */
export type SetKind = 'obra' | 'mercado' | 'rodaje' | 'fiesta' | 'corro' | 'tertulia' | 'reparto' | 'pedestal' | 'mochilas' | 'apuntes';

/** Alguien del reparto. Sitio y rumbo van en ejes del rincón. */
export interface CastDef {
  name: string;
  title: string;
  female?: boolean;
  elder?: boolean;
  look?: Partial<Look>;
  at: readonly [number, number];
  turn: number;
  /** Silla del decorado en la que se sienta: se llega por delante. */
  seated?: boolean;
  /** Gestos entre los que alterna, y manera fija de llevar los brazos. */
  does: readonly (Gesture | undefined)[];
  carriage?: Gesture;
  slogan?: string;
  /** Va al compás de los demás. */
  beat?: boolean;
  /** Tiene las manos ocupadas: habla sin gesticular. */
  busy?: boolean;
  lines: readonly string[];
}

/** Lo que dice alguien y lo que se le puede contestar. */
export interface Talk {
  /** Quién habla, si no es quien empezó. */
  who?: number;
  text: string;
  replies: readonly Reply[];
}

export interface Reply {
  say: string;
  /** Euros que cuesta: se cobran al elegirla. */
  cost?: number;
  /** Con un texto se despide; con otra charla, sigue; con `null`, se acaba sin más. */
  then(c: Stage): Talk | string | null;
}

export interface Beat {
  at: number;
  who: number;
  say?: string;
  loud?: boolean;
  does?: Gesture;
  /** Va a este punto, en ejes del rincón, y se queda. */
  to?: readonly [number, number];
}

/** Algo que pasa de vez en cuando y en lo que se puede meter baza. */
export interface Incident {
  id: string;
  /** Aviso en pantalla si el jugador anda cerca. */
  note: string;
  /** Lo que ofrece la tecla mientras dura. */
  prompt: string;
  seconds: number;
  /** A quién hay que dirigirse. */
  who: number;
  beats: readonly Beat[];
  fits?(c: Stage): boolean;
  offer(c: Stage): Talk;
  /** Nadie ha hecho nada. */
  missed?(c: Stage): void;
}

export interface TaskStep extends Vec2 {
  label: string;
  /** Segundos quieto en el punto. */
  hold?: number;
  /** Se llega con un saco al hombro. */
  load?: boolean;
}

/** Encargo: ir a uno o varios puntos antes de que se acabe el tiempo. */
export interface Task {
  steps: readonly TaskStep[];
  seconds: number;
  /** Quien acompaña al jugador. */
  escort?: number;
  /** Quien despide al acabar. */
  who?: number;
  done(c: Stage): string;
  fail(c: Stage): string;
}

export interface CornerDef extends Vec2 {
  id: string;
  name: string;
  /** Una línea sobre lo que se encuentra aquí, para el aviso de la primera vez. */
  hint: string;
  angle: number;
  hours: readonly (readonly [number, number])[];
  set?: SetKind;
  cast: readonly CastDef[];
  /** Recorrido cerrado, si el grupo va de marcha. */
  path?: readonly Vec2[];
  banner?: { left: number; right: number; text: string };
  /** Consignas o cantes: uno lanza y los demás contestan. */
  chants?: { every: readonly [number, number]; list: readonly { who: number; call: string; reply?: string; does?: Gesture }[] };
  /** Conversaciones entre ellos, frase a frase. */
  chats: readonly (readonly (readonly [number, string])[])[];
  talk(c: Stage, seat: number): Talk;
  incidents: readonly Incident[];
}

/** Lo que el reparto puede pedir al juego. */
export interface Stage {
  readonly def: CornerDef;
  readonly hour: number;
  /** Lo que recuerdan del jugador mientras dure la partida. */
  readonly memory: Record<string, number>;
  /** Lo que lleva encima el jugador para dárselo a alguien. */
  readonly bag: Set<string>;
  readonly money: number;
  readonly me: Vec2;
  rnd(): number;
  earn(cash: number): void;
  say(seat: number, text: string, does?: Gesture, loud?: boolean): void;
  /** Un gesto para uno o para todos (`null`) durante unos segundos. */
  act(seat: number | null, does: Gesture, seconds: number): void;
  move(seat: number, to: readonly [number, number], seconds: number): void;
  note(text: string): void;
  hearsay(text: string): void;
  cheer(by: number): void;
  task(task: Task): void;
  /** Foto: destello en pantalla. */
  flash(): void;
  /** De ejes del rincón a los del mundo. */
  world(at: readonly [number, number]): Vec2;
}

export interface CornerHooks {
  mindOf(who: number): Mind | null;
  /** Pone a alguien en la calle: en su sitio, o llegando a pie si se le vería aparecer. */
  enrol(who: number, at: Vec2, p: Presence, afoot: boolean): boolean;
  walk(m: Mind, to: Vec2, speed: number, dt: number, near?: number): boolean;
  leave(m: Mind): void;
  playerSays(text: string): void;
  hearsay(text: string): void;
}

/** Lo que pone el juego: dinero, avisos y pantalla. */
export interface CornerDesk {
  money(): number;
  spend(cash: number): boolean;
  earn(cash: number): void;
  note(text: string, ms?: number): void;
  flash(): void;
  found(def: CornerDef, count: number, total: number): void;
  /** Monta o recoge el decorado. */
  dress(def: CornerDef, on: boolean): void;
}

interface Order {
  until: number;
  does?: Gesture | undefined;
  to?: Vec2;
  follow?: boolean;
}

/** A más distancia no hay nadie; a menos de `CLOSE_M` se llega andando. */
const SPAWN_M = 56;
const CLOSE_M = 30;
const HEAR_M = 15;
/** Paso de una manifestación, en m/s. */
const MARCH = 0.62;
const TALK_REACH = 3.8;
const LEAVE_M = 6;

const gap = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);

export class Site {
  readonly memory: Record<string, number> = {};
  readonly orders = new Map<number, Order>();
  clock = 0;
  along = 0;
  incident: { def: Incident; age: number; next: number; seen: boolean } | null = null;
  lastIncident = '';
  untilIncident: number;
  untilChant = 4;
  reply: { text: string; at: number; by: number; does: Gesture | undefined } | null = null;
  untilChat = 5;
  chat: { lines: readonly (readonly [number, string])[]; next: number; at: number } | null = null;
  known = false;
  /** Con el decorado puesto. */
  dressed: boolean | null = null;
  /** Tramos del recorrido y su largo total. */
  private readonly legs: { from: Vec2; to: Vec2; start: number; len: number }[] = [];
  private readonly length: number = 0;

  constructor(readonly def: CornerDef, readonly index: number, rnd: () => number) {
    this.untilIncident = 14 + rnd() * 22;
    def.cast.forEach((c, seat) => enlist(roleId(index, seat), {
      name: c.name, title: c.title, female: c.female ?? false, elder: c.elder ?? false, look: c.look ?? {}, carriage: c.carriage, slogan: c.slogan, lines: c.lines,
    }));
    const { path } = def;
    if (!path) return;
    let start = 0;
    path.forEach((from, i) => {
      const to = path[(i + 1) % path.length]!;
      const len = gap(from, to);
      this.legs.push({ from, to, start, len });
      start += len;
    });
    this.length = start;
    this.along = rnd() * start;
  }

  open(hour: number): boolean {
    return this.def.hours.some(([from, to]) => (hour >= from && hour < to) || hour + 24 < to);
  }

  /** Centro y rumbo ahora mismo. */
  anchor(back = 0): Vec2 & { angle: number } {
    if (this.legs.length === 0) return this.def;
    const s = (((this.along - back) % this.length) + this.length) % this.length;
    const leg = this.legs.find((l) => s < l.start + l.len) ?? this.legs[this.legs.length - 1]!;
    const t = (s - leg.start) / leg.len;
    return { x: leg.from.x + (leg.to.x - leg.from.x) * t, z: leg.from.z + (leg.to.z - leg.from.z) * t, angle: Math.atan2(leg.to.x - leg.from.x, leg.to.z - leg.from.z) };
  }

  place(at: readonly [number, number]): Vec2 {
    // En marcha, cada fila gira en la esquina cuando le toca, como una fila de verdad.
    const base = this.legs.length > 0 ? this.anchor(-at[1]) : this.def;
    const p = rotate(at[0], this.legs.length > 0 ? 0 : at[1], base.angle);
    return { x: base.x + p.x, z: base.z + p.z };
  }

  /** Puesto de cada uno; `front` es por donde se llega a la silla. */
  slot(seat: number): Vec2 & { face: number; front?: Vec2 } {
    const c = this.def.cast[seat]!;
    const at = this.place(c.at);
    if (this.legs.length > 0) return { ...at, face: this.anchor(-c.at[1]).angle };
    const face = this.def.angle + c.turn;
    return { ...at, face, ...(c.seated ? { front: { x: at.x + Math.sin(face) * 0.62, z: at.z + Math.cos(face) * 0.62 } } : {}) };
  }

  /** Orden para uno, sin perder el paseo si solo cambia el gesto. */
  order(seat: number, seconds: number, what: Omit<Order, 'until'>): void {
    const old = this.orders.get(seat);
    const kept = old && old.until > this.clock ? old : undefined;
    this.orders.set(seat, { ...(kept?.to ? { to: kept.to } : {}), ...(kept?.follow ? { follow: true } : {}), ...what, until: Math.max(this.clock + seconds, kept?.to || kept?.follow ? kept.until : 0) });
  }
}

export interface Card {
  name: string;
  title: string;
  text: string;
  replies: readonly { say: string; cost: number; ok: boolean }[];
}

/**
 * Rincones de la ciudad: gente con nombre que solo está en su sitio y a sus
 * horas, con incidentes propios en los que se puede intervenir. `Crowd` les
 * presta piernas y sentidos; aquí se decide qué dicen y qué ofrecen.
 */
export class Corners {
  readonly sites: readonly Site[];
  /** Charla abierta con el jugador. */
  private open: { site: Site; seat: number; talk: Talk } | null = null;
  task: { site: Site; def: Task; step: number; left: number; held: number } | null = null;
  desk: CornerDesk | null = null;
  private readonly bag = new Set<string>();
  /** Segundos desde que el jugador apareció aquí de golpe: la gente ya está en su sitio. */
  private since = 0;
  private readonly rnd: () => number;
  private presence: Presence | null = null;
  private last: Vec2 | null = null;

  constructor(defs: readonly CornerDef[], private readonly hooks: CornerHooks, seed = 11, known: readonly string[] = []) {
    this.rnd = mulberry32(seed);
    this.sites = defs.map((def, i) => new Site(def, i, this.rnd));
    for (const site of this.sites) site.known = known.includes(site.def.id);
  }

  private who(site: Site, seat: number): Mind | null {
    const m = this.hooks.mindOf(roleId(site.index, seat));
    return m && m.self.active && m.self.alive && !m.self.away ? m : null;
  }

  /** Alguien del reparto, si está en lo suyo. */
  holder(site: Site, seat: number): { id: number; x: number; z: number } | null {
    const m = this.who(site, seat);
    return this.free(m) ? m.self : null;
  }

  /** Está en lo suyo, y no huyendo o en el suelo. */
  private free(m: Mind | null): m is Mind {
    return m !== null && m.act === 'corner' && m.self.down <= 0;
  }

  private find(m: Mind): { site: Site; seat: number } | null {
    const at = seatOf(m.self.who ?? 0);
    const site = at && this.sites[at.corner];
    return at && site && at.seat < site.def.cast.length ? { site, seat: at.seat } : null;
  }

  /** ¿Sigue siendo su hora? */
  onDuty(m: Mind, hour: number): boolean {
    const at = this.find(m);
    return at !== null && (at.site.open(hour) || this.task?.site === at.site);
  }

  /** Gente de los rincones que hay en la calle: descuenta de los vecinos. */
  get crew(): number {
    let n = 0;
    for (const site of this.sites) for (let i = 0; i < site.def.cast.length; i += 1) if (this.hooks.mindOf(roleId(site.index, i))) n += 1;
    return n;
  }

  private stage(site: Site): Stage {
    return {
      def: site.def, hour: this.presence?.hour ?? 12, memory: site.memory, bag: this.bag, money: this.desk?.money() ?? 0, me: { x: this.presence?.x ?? 0, z: this.presence?.z ?? 0 },
      rnd: this.rnd,
      earn: (cash) => this.desk?.earn(cash),
      say: (seat, text, does, loud) => this.speak(site, seat, text, does, loud),
      act: (seat, does, seconds) => {
        for (let i = 0; i < site.def.cast.length; i += 1) if (seat === null || seat === i) site.order(i, seconds, { does });
      },
      move: (seat, to, seconds) => this.send(site, seat, site.place(to), seconds),
      note: (text) => this.desk?.note(text, 3600),
      hearsay: (text) => this.hooks.hearsay(text),
      cheer: (by) => {
        for (let i = 0; i < site.def.cast.length; i += 1) {
          const m = this.who(site, i);
          if (m) m.humor = Math.max(-1, Math.min(1, m.humor + by));
        }
      },
      task: (def) => {
        this.task = { site, def, step: 0, left: def.seconds, held: 0 };
        if (def.escort !== undefined) {
          site.orders.set(def.escort, { until: Infinity, follow: true });
          this.stir(site, def.escort);
        }
      },
      flash: () => this.desk?.flash(),
      world: (at) => site.place(at),
    };
  }

  /** Deja la silla o el puesto para cumplir una orden. */
  private stir(site: Site, seat: number): void {
    const m = this.who(site, seat);
    if (!m) return;
    m.landed = false;
    m.walker.reset();
  }

  private send(site: Site, seat: number, to: Vec2, seconds: number): void {
    site.order(seat, seconds, { to });
    this.stir(site, seat);
  }

  private speak(site: Site, seat: number, text: string, does?: Gesture, loud = false): void {
    const m = this.who(site, seat);
    if (!this.free(m)) return;
    const seconds = 2 + text.length * 0.045;
    m.self.say = { text, left: seconds, loud };
    m.hush = seconds + 0.4;
    const cast = site.def.cast[seat]!;
    if (does ?? !cast.busy) site.order(seat, does ? Math.max(2.2, seconds) : seconds - 0.3, { does: does ?? 'talk' });
  }

  // ------------------------------------------------------------------- bucle

  update(dt: number, p: Presence): void {
    const jumped = !this.last || gap(this.last, p) > 40;
    this.since = jumped ? 0 : this.since + dt;
    this.last = { x: p.x, z: p.z };
    this.presence = p;
    for (const site of this.sites) {
      // La marcha espera a quien se para a hablar.
      if (site.def.path && this.open?.site !== site) site.along += MARCH * dt;
      const at = site.anchor();
      const far = gap(at, p);
      // Se monta y se recoge cuando no hay nadie mirando. La obra se queda.
      if (site.def.set && (site.dressed === null || jumped || far > 45)) {
        const on = site.def.set === 'obra' || site.open(p.hour);
        if (on !== site.dressed) this.desk?.dress(site.def, on);
        site.dressed = on;
      }
      if (far > SPAWN_M + 40) continue;
      site.clock += dt;
      this.muster(site, far, p);
      if (far > 40) continue;
      if (!site.known && far < 17 && p.floor === 0 && site.def.cast.some((_, i) => this.free(this.who(site, i)))) {
        site.known = true;
        this.desk?.found(site.def, this.sites.filter((s) => s.known).length, this.sites.length);
      }
      for (const [seat, order] of site.orders) if (order.until <= site.clock) {
        site.orders.delete(seat);
        if (order.to || order.follow) this.stir(site, seat);
      }
      this.run(site, far, p, dt);
    }
    this.mind(p);
    this.advance(p, dt);
  }

  /** Llegan los que faltan, si es su hora. */
  private muster(site: Site, far: number, p: Presence): void {
    if (far > SPAWN_M || !site.open(p.hour)) return;
    for (let i = 0; i < site.def.cast.length; i += 1) {
      const who = roleId(site.index, i);
      if (this.hooks.mindOf(who)) continue;
      const slot = site.slot(i);
      const near = this.since > 3 && gap(slot, p) < CLOSE_M;
      if (this.hooks.enrol(who, slot.front ?? slot, p, near) && this.since > 3) return;
    }
  }

  private run(site: Site, far: number, p: Presence, dt: number): void {
    const { def } = site;
    const here = def.cast.map((_, i) => this.free(this.who(site, i)));
    const talking = this.open?.site === site;
    const busy = this.task?.site === site;
    const { incident } = site;
    if (incident) {
      incident.age += dt;
      if (!talking) while (incident.next < incident.def.beats.length && incident.def.beats[incident.next]!.at <= incident.age) {
        const beat = incident.def.beats[incident.next]!;
        incident.next += 1;
        if (beat.to) this.send(site, beat.who, site.place(beat.to), incident.def.seconds - beat.at);
        if (beat.say) this.speak(site, beat.who, beat.say, beat.does, beat.loud);
        else if (beat.does) site.order(beat.who, 4, { does: beat.does });
      }
      if (!incident.seen && far < 20) {
        incident.seen = true;
        this.desk?.note(incident.def.note, 4200);
      }
      if (incident.age > incident.def.seconds && !talking) {
        this.settle(site);
        incident.def.missed?.(this.stage(site));
      }
      return;
    }
    if (talking || busy || far > 24 || !here.some(Boolean)) return;
    site.untilIncident -= (p.wanted ?? 0) === 0 ? dt : 0;
    if (site.untilIncident <= 0 && far < 20 && !this.open && !this.task) {
      const stage = this.stage(site);
      const fits = def.incidents.filter((k) => here[k.who] && (def.incidents.length === 1 || k.id !== site.lastIncident) && (k.fits?.(stage) ?? true));
      const next = fits[Math.floor(this.rnd() * fits.length)];
      site.untilIncident = 30;
      if (next) {
        this.begin(site, next);
        return;
      }
    }
    if (site.reply && site.clock >= site.reply.at) {
      const { text, by, does } = site.reply;
      site.reply = null;
      // Contestan todos, pero basta con leerlo en unos cuantos.
      const choir = here.flatMap((ok, i) => (ok && i !== by ? [i] : [])).sort(() => this.rnd() - 0.5).slice(0, 4);
      for (const i of choir) this.speak(site, i, text, does ?? (def.cast[i]!.busy ? undefined : 'fist'), true);
    }
    if (def.chants) {
      site.untilChant -= dt;
      if (site.untilChant <= 0) {
        const { every, list } = def.chants;
        site.untilChant = every[0] + this.rnd() * (every[1] - every[0]);
        const ready = list.filter((c) => here[c.who]);
        const chant = ready[Math.floor(this.rnd() * ready.length)];
        if (chant) {
          this.speak(site, chant.who, chant.call, chant.does, true);
          if (chant.reply) site.reply = { text: chant.reply, at: site.clock + 2.2, by: chant.who, does: chant.does === 'megaphone' ? undefined : chant.does };
        }
        return;
      }
    }
    if (far > HEAR_M) return;
    const { chat } = site;
    if (chat) {
      if (site.clock < chat.at) return;
      const line = chat.lines[chat.next];
      if (!line) {
        site.chat = null;
        return;
      }
      chat.next += 1;
      chat.at = site.clock + 2.4 + line[1].length * 0.045;
      this.speak(site, line[0], line[1]);
      return;
    }
    site.untilChat -= dt;
    if (site.untilChat > 0) return;
    site.untilChat = 6 + this.rnd() * 8;
    const chats = def.chats.filter((lines) => lines.every(([i]) => here[i]));
    if (chats.length > 0 && this.rnd() < 0.6) site.chat = { lines: chats[Math.floor(this.rnd() * chats.length)]!, next: 0, at: 0 };
    else {
      const present = here.flatMap((ok, i) => (ok ? [i] : []));
      const seat = present[Math.floor(this.rnd() * present.length)]!;
      const { lines } = def.cast[seat]!;
      this.speak(site, seat, lines[Math.floor(this.rnd() * lines.length)]!);
    }
  }

  /** Empieza un incidente. */
  begin(site: Site, def: Incident): void {
    site.incident = { def, age: 0, next: 0, seen: false };
    site.lastIncident = def.id;
    site.chat = null;
    site.reply = null;
  }

  /** Se acabó lo que pasaba: cada uno vuelve a su sitio. */
  private settle(site: Site): void {
    site.incident = null;
    site.untilIncident = 45 + this.rnd() * 55;
    for (const [seat, order] of site.orders) if (order.to) {
      site.orders.delete(seat);
      this.stir(site, seat);
    }
  }

  /** La charla se corta si el jugador se va, saca un arma o el otro echa a correr. */
  private mind(p: Presence): void {
    if (!this.open) return;
    const { site, seat, talk } = this.open;
    const m = this.who(site, talk.who ?? seat) ?? this.who(site, seat);
    if (!this.free(m) || p.inCar || !p.alive || p.weapon !== 'none' || p.floor !== 0 || gap(m.self, p) > LEAVE_M) this.close();
  }

  // ------------------------------------------------------------- el jugador

  /** Con quién se puede hablar aquí mismo. Durante un incidente, con quien lo protagoniza. */
  at(p: Presence): { site: Site; seat: number; m: Mind } | null {
    if (p.floor !== 0 || p.inCar || p.weapon !== 'none') return null;
    let best: { site: Site; seat: number; m: Mind } | null = null;
    let least = TALK_REACH;
    for (const site of this.sites) {
      if (gap(site.anchor(), p) > 24 && this.task?.site !== site) continue;
      for (let i = 0; i < site.def.cast.length; i += 1) {
        const m = this.who(site, i);
        if (!this.free(m)) continue;
        const d = gap(m.self, p) - (site.incident?.def.who === i ? 1.2 : 0);
        if (d < least) [least, best] = [d, { site, seat: i, m }];
      }
    }
    return best;
  }

  /** Lo que ofrece la tecla. */
  prompt(p: Presence): string | null {
    const at = this.open ? null : this.at(p);
    if (!at) return null;
    const { incident } = at.site;
    if (incident && this.task?.site !== at.site) return incident.def.prompt;
    const cast = at.site.def.cast[at.seat]!;
    return `Hablar con ${cast.name} · ${cast.title}`;
  }

  /** Abre la charla con quien esté más cerca. */
  engage(p: Presence): boolean {
    const at = this.at(p);
    if (!at) return false;
    const { site, incident } = { site: at.site, incident: at.site.incident };
    const stage = this.stage(site);
    if (this.task?.site === site) {
      this.speak(site, at.seat, '¿Cómo va lo que hablamos?');
      return true;
    }
    const seat = incident ? incident.def.who : at.seat;
    if (at.m.grudge > 0.8) {
      this.speak(site, at.seat, 'Con usted no tengo nada que hablar.', 'hips');
      return true;
    }
    site.chat = null;
    this.open = { site, seat, talk: incident ? incident.def.offer(stage) : site.def.talk(stage, seat) };
    return true;
  }

  /** Dónde está quien habla ahora con el jugador. */
  get speaker(): Vec2 | null {
    if (!this.open) return null;
    const { site, seat, talk } = this.open;
    return this.holder(site, talk.who ?? seat);
  }

  get card(): Card | null {
    if (!this.open) return null;
    const { site, seat, talk } = this.open;
    const cast = site.def.cast[talk.who ?? seat]!;
    const money = this.desk?.money() ?? 0;
    return { name: cast.name, title: cast.title, text: talk.text, replies: talk.replies.map((r) => ({ say: r.say, cost: r.cost ?? 0, ok: (r.cost ?? 0) <= money })) };
  }

  /** Contesta con la opción `n`. */
  answer(n: number): void {
    const { open } = this;
    const reply = open?.talk.replies[n];
    if (!open || !reply) return;
    if (reply.cost && !this.desk?.spend(reply.cost)) {
      this.desk?.note('No llevas tanto encima.', 2000);
      return;
    }
    const { site, seat, talk } = open;
    this.hooks.playerSays(reply.say);
    const result = reply.then(this.stage(site));
    if (result && typeof result !== 'string') {
      this.open = { site, seat, talk: result };
      return;
    }
    // La respuesta puede haber abierto otra cosa.
    this.open = null;
    if (site.incident) this.settle(site);
    if (result) this.speak(site, talk.who ?? seat, result);
  }

  close(): void {
    const { open } = this;
    this.open = null;
    if (open?.site.incident) open.site.incident.age = Math.max(open.site.incident.age, open.site.incident.def.seconds - 12);
  }

  // --------------------------------------------------------------- encargos

  /** Paso pendiente, para la marca en el suelo y el texto de pantalla. */
  get goal(): (TaskStep & { left: number; held: number; step: number; of: number }) | null {
    if (!this.task) return null;
    const { def, step, left, held } = this.task;
    return { ...def.steps[step]!, left, held, step: step + 1, of: def.steps.length };
  }

  get loaded(): boolean {
    return this.task?.def.steps[this.task.step]?.load === true;
  }

  private advance(p: Presence, dt: number): void {
    const { task } = this;
    if (!task) return;
    const { site, def } = task;
    const step = def.steps[task.step]!;
    task.left -= dt;
    const escort = def.escort === undefined ? null : this.who(site, def.escort);
    const lost = def.escort !== undefined && (!escort || !this.free(escort));
    if (task.left <= 0 || !p.alive || lost || (step.load && p.inCar)) {
      this.finish(false);
      return;
    }
    if (p.inCar || gap(p, step) > 1.7 || (escort && gap(escort.self, step) > 6)) {
      task.held = Math.max(0, task.held - dt * 2);
      return;
    }
    if (step.hold) {
      if (p.speed > 0.3) return;
      task.held += dt;
      if (task.held < step.hold) return;
    }
    task.held = 0;
    task.step += 1;
    if (task.step >= def.steps.length) this.finish(true);
  }

  private finish(well: boolean): void {
    const { site, def } = this.task!;
    this.task = null;
    const stage = this.stage(site);
    const text = well ? def.done(stage) : def.fail(stage);
    const who = def.who ?? def.escort ?? 0;
    if (def.escort !== undefined) {
      site.orders.delete(def.escort);
      this.stir(site, def.escort);
    }
    const m = this.who(site, who);
    if (this.free(m) && this.presence && gap(m.self, this.presence) < 14) this.speak(site, who, text);
    else this.desk?.note(text, 4200);
  }

  // ------------------------------------------------------------- cada persona

  /** Un paso de alguien que está en su rincón. */
  perform(m: Mind, p: Presence, dt: number): void {
    const at = this.find(m);
    if (!at || !this.onDuty(m, p.hour)) {
      this.hooks.leave(m);
      return;
    }
    const { site, seat } = at;
    const a = m.self;
    const cast = site.def.cast[seat]!;
    const order = site.orders.get(seat);
    a.beat = cast.beat ? site.clock : undefined;
    const talking = this.open?.site === site && (this.open.talk.who ?? this.open.seat) === seat;
    if (talking) a.look = { x: p.x, z: p.z };
    const does = (): void => {
      m.fidget -= dt;
      if (talking) {
        a.gesture = cast.busy ? cast.does[0] : 'talk';
        m.fidget = 0;
      } else if (order?.does) {
        a.gesture = order.does;
        m.fidget = 0;
      } else if (m.fidget <= 0) {
        m.fidget = 5 + this.rnd() * 7;
        a.gesture = cast.does[Math.floor(this.rnd() * cast.does.length)];
      }
    };
    if (order?.follow) {
      a.pin = undefined;
      a.base = undefined;
      const d = gap(a, p);
      a.gesture = undefined;
      if (d > 1.9) this.hooks.walk(m, p, d > 5 ? 2.9 : Math.max(1.3, Math.min(2.3, p.speed + 0.3)), dt, 1.7);
      a.look = { x: p.x, z: p.z };
      return;
    }
    if (site.def.path && !order?.to) {
      this.march(m, site, seat, talking, dt);
      does();
      return;
    }
    const slot = order?.to ? { ...order.to, face: Math.atan2(p.x - order.to.x, p.z - order.to.z) } : site.slot(seat);
    const front = 'front' in slot && slot.front ? slot.front : slot;
    if (!m.landed) {
      a.pin = undefined;
      a.base = undefined;
      a.gesture = undefined;
      if (!this.hooks.walk(m, front, order?.to ? 1.6 : m.traits.pace, dt, 0.3)) {
        if (!m.walker.lost) return;
        m.walker.reset();
        if (gap(a, front) > 2) return;
      }
      m.landed = true;
      m.age = 0;
    }
    if (cast.seated && !order?.to) {
      const down = Math.min(1, m.age / 0.7);
      a.pin = { x: front.x + (slot.x - front.x) * down, z: front.z + (slot.z - front.z) * down };
      a.base = 'sit';
      a.face = slot.face;
    } else {
      // Si lo han apartado, vuelve.
      if (gap(a, front) > 1) m.landed = false;
      a.face = talking && !cast.busy ? Math.atan2(p.x - a.x, p.z - a.z) : slot.face;
    }
    does();
  }

  private march(m: Mind, site: Site, seat: number, talking: boolean, dt: number): void {
    const a = m.self;
    const slot = site.slot(seat);
    const off = gap(a, slot);
    m.landed = true;
    if (talking) return;
    // Apunta un poco por delante de su sitio: así no va a tirones.
    const lead = { x: slot.x + Math.sin(slot.face) * 0.9, z: slot.z + Math.cos(slot.face) * 0.9 };
    const ahead = (a.x - slot.x) * Math.sin(slot.face) + (a.z - slot.z) * Math.cos(slot.face);
    const speed = Math.max(0, Math.min(2.2, MARCH + (ahead > 0 ? -ahead * 0.6 : off * 0.5)));
    if (speed > 0.15) this.hooks.walk(m, off > 3 ? slot : lead, speed, dt, 0.1);
    if (m.walker.lost) m.walker.reset();
  }

  /** Nombre y título de alguien de un rincón. */
  static title(who: number | undefined): string | null {
    const role = who === undefined ? undefined : roleOf(who);
    return role ? role.title : null;
  }
}
