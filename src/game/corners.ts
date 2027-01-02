import type { Gesture } from '../core/gesture';
import { rotate, type Vec2 } from '../core/geom';
import { mulberry32 } from '../core/rng';
import type { Look } from '../render/citizens';
import { CornerMemory, recollect, rollShifts, type Job, type Line, type Outcome, type Recall, type SavedCorners, type Shift } from './cornerMemory';
import type { Mind, Presence } from './mind';
import { enlist, roleId, roleOf, seatOf } from './roles';

/** Mobiliario de un rincón; lo monta `src/world/setPieces.ts`. */
export type SetKind = 'obra' | 'mercado' | 'rodaje' | 'fiesta' | 'corro' | 'tertulia' | 'reparto' | 'mudanza' | 'pedestal' | 'mochilas' | 'apuntes' | 'esterillas' | 'picnic' | 'telescopio' | 'paella' | 'salud' | 'mural' | 'vasitos' | 'botellon' | 'pilon';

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
  /** No tiene horario: solo viene cuando la misión lo llama, y no cuenta como hallazgo. */
  cue?: boolean;
  /** Probabilidad de que vengan en cada franja; con 1, vienen siempre y a su hora. */
  chance?: number;
  /** Lo que recuerdan del jugador. */
  recall?: Recall;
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
  /** ¿Está bajo techo? Con `p`, ¿en la misma casa que él? */
  roofed?(at: Vec2, p?: Vec2): boolean;
  walk(m: Mind, to: Vec2, speed: number, dt: number, near?: number): boolean;
  leave(m: Mind): void;
  /** ¿Tiene al jugador a la vista, sin nada en medio y sin darle la espalda? */
  watches?(m: Mind, p: Vec2): boolean;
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
  /** Monta o recoge el decorado de una vez. */
  dress(def: CornerDef, on: boolean): void;
  /** Dónde está cada pieza del decorado, para montarlo a mano; `null` si no se puede. */
  parts?(def: CornerDef): readonly Vec2[] | null;
  part?(def: CornerDef, part: number, on: boolean): void;
  /** Ha cambiado algo que hay que guardar. */
  save?(): void;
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
/** Fuera de la vista: se monta o se recoge de golpe. */
const UNSEEN_M = 45;
/** Segundos sin nadie al cargo hasta que se empieza a quitar lo que dejaron, si se han ido y si aún es su hora. */
const LEFT_S = 6;
const DESERTED_S = 14;
/** Lo que tarda en desaparecer cada pieza abandonada. */
const SWEEP_S = 0.7;
/** A más de esto de su sitio, los de un evento no están pendientes de él. */
const TENDING_M = 6;
/** Probabilidad de que vengan, si el rincón no dice otra cosa; sube cada día que faltan. */
const CHANCE = 0.45;
const MISSED_DAY = 0.15;
/** Probabilidad de que pase algo en un turno, y días hasta que puede repetirse. */
const EVENTFUL = 0.5;
const REPEAT_DAYS = 5;
/** Días que falta quien acaba en el hospital. */
const HOSPITAL_DAYS = 3;
const FAREWELL = ['Venga, recogemos, que ya es hora.', 'Por hoy está bien. A recoger.', 'Ayudadme con esto y nos vamos.'];

const gap = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);

export class Site {
  readonly past = new CornerMemory();
  /** Turnos previstos, en horas desde el primer día. */
  shifts: Shift[] = [];
  private absent = 0;
  /** Fuera, montando, en lo suyo o recogiendo. */
  phase: 'off' | 'setting' | 'on' | 'packing' = 'off';
  /** Piezas del decorado que faltan por poner o por quitar. */
  parts: readonly Vec2[] = [];
  readonly left = new Set<number>();
  readonly jobs = new Map<number, Job>();
  /** Este turno pasa algo. */
  eventful = false;
  /** Segundos desde la última charla con el jugador. */
  quiet = 99;
  private near = false;
  /** Asientos ya apuntados por algo que hizo el jugador. */
  readonly wronged = new Set<number>();
  readonly orders = new Map<number, Order>();
  clock = 0;
  along = 0;
  incident: { def: Incident; age: number; next: number; seen: boolean } | null = null;
  untilIncident: number;
  untilChant = 4;
  reply: { text: string; at: number; by: number; does: Gesture | undefined } | null = null;
  untilChat = 5;
  chat: { lines: readonly (readonly [number, string])[]; next: number; at: number } | null = null;
  known = false;
  /** Con el decorado a la vista. */
  dressed: boolean | null = null;
  /** Segundos que lleva lo suyo sin nadie al cargo. */
  idle = 0;
  /** Lo dejaron tirado a deshora: no se vuelve a montar hasta que vuelvan. */
  deserted = false;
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

  /** Reparte los turnos de un día. */
  plan(day: number, rnd: () => number): void {
    this.shifts = this.shifts.filter((s) => s.to > day * 24);
    const chance = this.def.chance ?? CHANCE;
    const next = rollShifts(this.def.hours, chance >= 1 ? 1 : Math.min(0.9, chance + this.absent * MISSED_DAY), day, rnd);
    this.absent = next.length > 0 ? 0 : this.absent + 1;
    this.shifts.push(...next);
  }

  /** ¿Les toca estar, a esta hora contada desde el primer día? */
  due(now: number): boolean {
    return this.shifts.some((s) => now >= s.from && now < s.to);
  }

  get here(): boolean {
    return this.phase !== 'off';
  }

  /** Cuenta las visitas: hay que haberse ido para volver. */
  visited(far: number): void {
    if (far > 30) this.near = false;
    else if (far < 14 && !this.near) {
      this.near = true;
      this.past.visit += 1;
    }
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
  /** Qué le parece el jugador. */
  bond: 'amigo' | 'conocido' | 'enemigo' | null;
  /** Lo que pone en la tecla de dejarlo, si no es irse. */
  leave?: string;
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
  private open: { site: Site; seat: number; talk: Talk; mood: number; event: string | null } | null = null;
  task: { site: Site; def: Task; step: number; left: number; held: number; event: string } | null = null;
  /** Días que han pasado, y hora contada desde el primero. */
  day = 0;
  private now = 0;
  private lastHour = -1;
  desk: CornerDesk | null = null;
  /** A quién ha llamado la misión. */
  cued: ReadonlySet<string> = new Set();
  private readonly bag = new Set<string>();
  /** Segundos desde que el jugador apareció aquí de golpe: la gente ya está en su sitio. */
  private since = 0;
  private readonly rnd: () => number;
  private presence: Presence | null = null;
  private last: Vec2 | null = null;

  constructor(defs: readonly CornerDef[], private readonly hooks: CornerHooks, seed = 11, known: readonly string[] = [], saved: SavedCorners | null = null) {
    this.rnd = mulberry32(seed);
    this.sites = defs.map((def, i) => new Site(def, i, this.rnd));
    this.load(known, saved);
  }

  /** Sigue donde se dejó: qué rincones conoce el jugador y qué recuerdan de él. */
  load(known: readonly string[], saved: SavedCorners | null): void {
    if (saved) {
      this.day = saved.day;
      for (const thing of saved.bag) this.bag.add(thing);
    }
    for (const site of this.sites) {
      site.known = known.includes(site.def.id);
      const old = saved?.corners[site.def.id];
      if (old) site.past.load(old);
      // El de anoche puede durar todavía.
      site.plan(this.day - 1, this.rnd);
      site.plan(this.day, this.rnd);
    }
  }

  /** Lo que recuerda cada rincón, para la próxima partida. */
  save(): SavedCorners {
    return { day: this.day, bag: [...this.bag], corners: Object.fromEntries(this.sites.filter((s) => s.past.deeds.length > 0 || Object.keys(s.past.flags).length > 0).map((s) => [s.def.id, s.past.save()])) };
  }

  private expected(site: Site): boolean {
    return site.def.cue ? this.cued.has(site.def.id) : site.due(this.now);
  }

  /** Hace venir ahora a la gente de un rincón. */
  summon(site: Site, hours = 5): void {
    site.shifts.push({ from: this.now, to: this.now + hours });
  }

  private remember(site: Site, id: string, how: Outcome, seat?: number): void {
    site.past.note(id, how, this.day, seat);
    this.desk?.save?.();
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
  onDuty(m: Mind): boolean {
    return this.find(m)?.site.here === true;
  }

  /** Gente de los rincones que hay en la calle: descuenta de los vecinos. */
  get crew(): number {
    let n = 0;
    for (const site of this.sites) for (let i = 0; i < site.def.cast.length; i += 1) if (this.hooks.mindOf(roleId(site.index, i))) n += 1;
    return n;
  }

  private stage(site: Site): Stage {
    return {
      def: site.def, hour: this.presence?.hour ?? 12, memory: site.past.flags, bag: this.bag, money: this.desk?.money() ?? 0, me: { x: this.presence?.x ?? 0, z: this.presence?.z ?? 0 },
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
        if (this.open?.site === site) this.open.mood += by;
        for (let i = 0; i < site.def.cast.length; i += 1) {
          const m = this.who(site, i);
          if (m) m.humor = Math.max(-1, Math.min(1, m.humor + by));
        }
      },
      task: (def) => {
        this.task = { site, def, step: 0, left: def.seconds, held: 0, event: this.open?.event ?? 'encargo' };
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
    // Si el reloj va hacia atrás, es que ha empezado otro día.
    if (p.hour < this.lastHour - 0.01) {
      this.day += 1;
      for (const site of this.sites) site.plan(this.day, this.rnd);
    }
    this.lastHour = p.hour;
    this.now = this.day * 24 + p.hour;
    for (const site of this.sites) {
      // La marcha espera a quien se para a hablar.
      if (site.def.path && this.open?.site !== site) site.along += MARCH * dt;
      const at = site.anchor();
      const far = gap(at, p);
      site.quiet = this.open?.site === site || this.task?.site === site ? 0 : site.quiet + dt;
      this.turn(site, jumped || far > UNSEEN_M || this.since < 1, dt);
      if (far > SPAWN_M + 40) continue;
      site.clock += dt;
      site.visited(far);
      this.grievances(site, p);
      this.muster(site, far, p);
      if (far > 40) continue;
      if (!site.known && !site.def.cue && far < 17 && p.floor === 0 && site.def.cast.some((_, i) => this.free(this.who(site, i)))) {
        site.known = true;
        this.desk?.found(site.def, this.sites.filter((s) => s.known).length, this.sites.filter((s) => !s.def.cue).length);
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

  /** Vienen, montan, están, recogen y se van. Lejos de la vista, de golpe. */
  private turn(site: Site, unseen: boolean, dt: number): void {
    const { def } = site;
    // La obra se queda montada aunque no trabaje nadie.
    const set = def.set !== undefined && def.set !== 'obra';
    const show = (on: boolean): void => {
      if (def.set && site.dressed !== on) this.desk?.dress(def, on);
      site.dressed = on;
    };
    if (site.dressed === null) show(def.set === 'obra');
    const engaged = this.open?.site === site || this.task?.site === site || site.incident !== null;
    // Con el jugador de charla no recogen: se quedan un rato más.
    const due = this.expected(site) || (site.here && (engaged || (site.phase === 'on' && site.quiet < 20 && !unseen)));
    // Quien ha huido y no se atreve a volver no está atendiendo lo suyo.
    const crewed = (): boolean => def.cast.some((c, i) => {
      const m = this.who(site, i);
      return this.free(m) && gap(site.anchor(), m.self) < Math.hypot(c.at?.[0] ?? 0, c.at?.[1] ?? 0) + TENDING_M;
    });
    const work = (phase: 'setting' | 'packing'): boolean => {
      const parts = set && !unseen ? this.desk?.parts?.(def) : null;
      if (!parts || parts.length === 0) return false;
      // Si aún no habían acabado de montar, solo se quita lo puesto.
      const placed = parts.map((_, i) => i).filter((i) => site.phase !== 'setting' || !site.left.has(i));
      site.parts = parts;
      site.left.clear();
      site.jobs.clear();
      for (const i of phase === 'packing' ? placed : parts.keys()) site.left.add(i);
      if (phase === 'setting') {
        this.desk?.dress(def, true);
        for (const i of parts.keys()) this.desk?.part?.(def, i, false);
        site.dressed = true;
      }
      site.phase = phase;
      return true;
    };
    site.idle = unseen || site.phase === 'off' || crewed() ? 0 : site.idle + dt;
    if (site.phase === 'off') {
      site.deserted &&= due && !unseen && !crewed();
      if (!due || site.deserted) return;
      site.eventful = this.rnd() < (def.chance === 1 ? 1 : EVENTFUL);
      site.untilIncident = 10 + this.rnd() * 26;
      if (!work('setting')) {
        if (set) show(true);
        site.phase = 'on';
      }
      return;
    }
    if (site.phase === 'on') {
      const deserted = set && site.idle > DESERTED_S;
      if (due && !deserted) return;
      site.chat = null;
      site.reply = null;
      if (crewed() && work('packing')) {
        const seat = def.cast.findIndex((c, i) => !c.busy && this.free(this.who(site, i)));
        if (seat >= 0) this.speak(site, seat, FAREWELL[Math.floor(this.rnd() * FAREWELL.length)]!);
        return;
      }
      // Han salido corriendo: lo suyo se queda un momento y luego se va quitando.
      if (set && !unseen && !crewed() && this.desk?.parts?.(def)) {
        if (site.idle < LEFT_S) return;
        site.deserted = due;
        if (work('packing')) return;
      }
      if (set) show(false);
      site.deserted = due;
      site.phase = 'off';
      return;
    }
    if (site.phase === 'setting' && (!due || site.idle > DESERTED_S)) {
      site.deserted = due;
      if (!work('packing')) site.left.clear();
      site.phase = 'packing';
    }
    if (site.phase === 'packing' && site.left.size > 0 && site.idle > LEFT_S + SWEEP_S) {
      // Nadie lo recoge: desaparece pieza a pieza.
      site.idle = LEFT_S;
      const [part] = site.left;
      site.left.delete(part!);
      this.desk?.part?.(def, part!, false);
    }
    if (site.left.size > 0 && !unseen) return;
    const packed = site.phase === 'packing';
    site.left.clear();
    site.jobs.clear();
    show(!packed);
    if (!packed) this.desk?.dress(def, true);
    site.phase = packed ? 'off' : 'on';
  }

  /** Pone o quita piezas del decorado. Devuelve si está en ello. */
  private labour(m: Mind, site: Site, seat: number, dt: number): boolean {
    const a = m.self;
    let job = site.jobs.get(seat);
    if (!job) {
      const taken = new Set([...site.jobs.values()].map((j) => j.part));
      const free = [...site.left].filter((i) => !taken.has(i)).sort((i, j) => gap(site.parts[i]!, a) - gap(site.parts[j]!, a));
      if (free.length === 0) return site.phase === 'packing';
      job = { part: free[0]!, at: site.parts[free[0]!]!, age: 0, busy: 0 };
      site.jobs.set(seat, job);
      m.walker.reset();
    }
    a.pin = undefined;
    a.base = undefined;
    m.landed = false;
    job.age += dt;
    if (job.busy === 0 && gap(a, job.at) > 1.5 && job.age < 7) {
      a.gesture = undefined;
      this.hooks.walk(m, job.at, 1.5, dt, 1.2);
      if (!m.walker.lost) return true;
    }
    job.busy += dt;
    a.gesture = 'kneel';
    a.face = Math.atan2(job.at.x - a.x, job.at.z - a.z);
    if (job.busy < 1.1) return true;
    site.jobs.delete(seat);
    if (site.left.delete(job.part)) this.desk?.part?.(site.def, job.part, site.phase === 'setting');
    a.gesture = undefined;
    return true;
  }

  /** Lo que el jugador les ha hecho por las malas también se recuerda. */
  private grievances(site: Site, p: Presence): void {
    // Los de la misión vuelven siempre: sin ellos no se podría acabar.
    if (site.def.cue) return;
    for (let i = 0; i < site.def.cast.length; i += 1) {
      const m = this.hooks.mindOf(roleId(site.index, i));
      if (!m) continue;
      if (!m.self.alive || m.health <= 0) {
        if (site.past.out.has(i)) continue;
        site.past.out.set(i, this.day + HOSPITAL_DAYS);
        if (m.wronged || m.grudge > 0.9) this.remember(site, 'ataque', 'death', i);
      } else if (m.wronged && !site.wronged.has(i)) {
        site.wronged.add(i);
        this.remember(site, 'ataque', 'harm', i);
      } else if (p.weapon === 'gun' && p.aiming && m.act !== 'corner' && gap(m.self, p) < 14 && this.hooks.watches?.(m, p) !== false && site.past.deeds.every((d) => d.id !== 'susto' || d.visit !== site.past.visit)) this.remember(site, 'susto', 'scare', i);
    }
  }

  /** Alguien reconoce al jugador al verlo llegar. */
  private hail(site: Site, here: readonly boolean[]): boolean {
    const { past } = site;
    if (past.hailed === past.visit || past.visit === 0) return false;
    const line = this.recognise(site, here);
    if (!line) {
      past.hailed = past.visit;
      return false;
    }
    past.hailed = past.visit;
    this.speak(site, line[0], line[1], past.esteem < -1 ? 'hips' : 'wave', true);
    site.untilChat = Math.max(site.untilChat, 5);
    return true;
  }

  private recognise(site: Site, here: readonly boolean[]): Line | null {
    const { past, def } = site;
    const deed = past.pending;
    if (deed) {
      deed.told = true;
      const line = recollect(def.recall, deed, (seat) => def.cast[seat]?.name ?? 'alguien');
      if (line && here[line[0]]) return line;
      const spare = def.cast.findIndex((c, i) => here[i] && !c.busy);
      if (line) return [spare < 0 ? here.indexOf(true) : spare, line[1]];
    }
    const lines = (past.bond === 'enemigo' ? def.recall?.foe : past.bond === 'amigo' ? def.recall?.friend : undefined)?.filter(([seat]) => here[seat]);
    return lines && lines.length > 0 ? lines[Math.floor(this.rnd() * lines.length)]! : null;
  }

  /** Llegan los que faltan, si es su hora. */
  private muster(site: Site, far: number, p: Presence): void {
    if (far > SPAWN_M || !this.expected(site) || (site.phase !== 'on' && site.phase !== 'setting')) return;
    for (let i = 0; i < site.def.cast.length; i += 1) {
      const who = roleId(site.index, i);
      if (this.hooks.mindOf(who)) continue;
      const back = site.past.out.get(i);
      if (back !== undefined && this.day < back) continue;
      site.past.out.delete(i);
      site.wronged.delete(i);
      const slot = site.slot(i);
      // En un interior nadie llega de la calle ni aparece delante del jugador: ya estaban al entrar.
      const roofed = this.hooks.roofed?.(slot) === true;
      if (roofed && this.since > 1 && this.hooks.roofed?.(slot, p)) continue;
      const near = !roofed && this.since > 3 && gap(slot, p) < CLOSE_M;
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
        if (incident.seen) this.remember(site, incident.def.id, 'missed', incident.def.who);
        incident.def.missed?.(this.stage(site));
      }
      return;
    }
    if (talking || busy || far > 24 || !here.some(Boolean) || site.phase === 'packing') return;
    if (far < 10 && p.floor === 0 && !p.inCar && this.hail(site, here)) return;
    if (site.phase === 'on' && site.eventful) site.untilIncident -= (p.wanted ?? 0) === 0 ? dt : 0;
    if (site.phase === 'on' && site.eventful && site.untilIncident <= 0 && far < 20 && !this.open && !this.task) {
      const stage = this.stage(site);
      const fits = def.incidents.filter((k) => here[k.who] && (def.chance === 1 || site.past.since(k.id, this.day) >= REPEAT_DAYS) && (k.fits?.(stage) ?? true));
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
    // Uno por turno: si no, dejan de ser casualidad.
    if (site.def.chance !== 1) site.eventful = false;
    site.incident = { def, age: 0, next: 0, seen: false };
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

  /** Uno dentro de una casa y el otro fuera, o en casas distintas. */
  private walled(a: Vec2, p: Vec2): boolean {
    const { roofed } = this.hooks;
    return roofed !== undefined && (roofed(a) || roofed(p)) && !roofed(a, p);
  }

  /** El jugador se ha puesto a bailar: los que están cerca lo jalean. */
  applaud(p: Presence): boolean {
    for (const site of this.sites) {
      if (gap(site.anchor(), p) > 12) continue;
      const fans = site.def.cast.flatMap((c, i) => {
        const m = this.who(site, i);
        return this.free(m) && !c.busy && gap(m.self, p) < 4.5 && !this.walled(m.self, p) ? [i] : [];
      });
      if (fans.length === 0) continue;
      const seat = fans[Math.floor(this.rnd() * fans.length)]!;
      const lines = ['¡Eso es, sin vergüenza!', '¡Mirad cómo se mueve!', '¡Dale, dale!', '¡Tú has bailado antes!', '¡Hacedle sitio!'];
      this.speak(site, seat, lines[Math.floor(this.rnd() * lines.length)]!, 'clap', true);
      for (const i of fans) {
        const m = this.who(site, i);
        if (m) m.humor = Math.min(1, m.humor + 0.15);
      }
      return true;
    }
    return false;
  }

  /** Lo que está pasando, si el jugador puede meterse: desde la calle no se arregla lo de dentro. */
  private meddle(site: Site, p: Presence): Site['incident'] {
    const { incident } = site;
    const m = incident && this.who(site, incident.def.who);
    return m && this.walled(m.self, p) ? null : incident;
  }

  /** Con quién se puede hablar aquí mismo. Durante un incidente, con quien lo protagoniza. */
  at(p: Presence): { site: Site; seat: number; m: Mind } | null {
    if (p.floor !== 0 || p.inCar || p.weapon !== 'none') return null;
    let best: { site: Site; seat: number; m: Mind } | null = null;
    let least = TALK_REACH;
    for (const site of this.sites) {
      if (gap(site.anchor(), p) > 24 && this.task?.site !== site) continue;
      for (let i = 0; i < site.def.cast.length; i += 1) {
        const m = this.who(site, i);
        if (!this.free(m) || this.walled(m.self, p)) continue;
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
    const incident = this.meddle(at.site, p);
    if (incident && this.task?.site !== at.site) return incident.def.prompt;
    const cast = at.site.def.cast[at.seat]!;
    return `Hablar con ${cast.name} · ${cast.title}`;
  }

  /** Abre la charla con quien esté más cerca. */
  engage(p: Presence): boolean {
    const at = this.at(p);
    if (!at) return false;
    const { site } = at;
    const incident = this.meddle(site, p);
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
    const talk = incident ? incident.def.offer(stage) : this.reunion(site, seat) ?? site.def.talk(stage, seat);
    this.open = { site, seat, talk, mood: 0, event: incident?.def.id ?? null };
    return true;
  }

  /** Hacen las paces, en lo que toca. */
  private appease(site: Site, esteem: number): void {
    site.past.esteem = Math.max(-5, Math.min(5, esteem));
    for (let i = 0; i < site.def.cast.length; i += 1) {
      const m = this.hooks.mindOf(roleId(site.index, i));
      if (m) Object.assign(m, { grudge: 0, wronged: false });
    }
    this.desk?.save?.();
  }

  /** Primera charla después de algo: se nota que se acuerdan. */
  private reunion(site: Site, seat: number): Talk | null {
    const { past, def } = site;
    const here = def.cast.map((_, i) => this.free(this.who(site, i)));
    if (past.bond === 'enemigo') {
      const line = this.recognise(site, here) ?? [seat, 'Contigo no tengo nada que hablar.'];
      past.hailed = past.visit;
      return { who: line[0], text: line[1], replies: [
        { say: 'Vengo a pedir perdón.', then: () => { this.appease(site, past.esteem + 1.2); return past.esteem > -1.5 ? 'Está bien. Pero que no se repita.' : 'Hace falta más que eso. Pero es un principio.'; } },
        { say: 'Tomad, por las molestias.', cost: 20, then: () => { this.appease(site, Math.max(past.esteem + 2.5, -0.5)); return 'Mira, con eso se empieza a hablar.'; } },
        { say: 'Peor para vosotros.', then: () => { past.esteem = Math.max(-5, past.esteem - 0.5); this.desk?.save?.(); return 'Pues ya sabes por dónde se sale.'; } },
      ] };
    }
    const gift = def.recall?.gift;
    if (gift && past.bond === 'amigo' && this.day - past.gift >= 2 && here[gift[0]]) {
      past.gift = this.day;
      past.hailed = past.visit;
      this.desk?.save?.();
      return { who: gift[0], text: gift[1], replies: [{ say: '¡Muchas gracias!', then: (c) => { c.earn(gift[2]); return 'A ti, por venir a vernos.'; } }, { say: 'No hace falta, de verdad.', then: () => { past.esteem = Math.min(5, past.esteem + 0.5); return 'Pues eso dice mucho de ti.'; } }] };
    }
    if (past.hailed === past.visit) return null;
    const line = this.recognise(site, here);
    past.hailed = past.visit;
    // Lo que sigue es la charla de siempre, con quien se ha acordado.
    return line ? { ...def.talk(this.stage(site), line[0]), who: line[0], text: line[1] } : null;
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
    return { name: cast.name, title: cast.title, text: talk.text, bond: site.past.bond, replies: talk.replies.map((r) => ({ say: r.say, cost: r.cost ?? 0, ok: (r.cost ?? 0) <= money })) };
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
    const { site, seat, talk, event } = open;
    this.hooks.playerSays(reply.say);
    const result = reply.then(this.stage(site));
    if (result && typeof result !== 'string') {
      this.open = { ...open, talk: result };
      return;
    }
    // La respuesta puede haber abierto otra cosa.
    this.open = null;
    // Si queda un encargo, se verá cómo acaba.
    if (this.task?.site !== site && (event || open.mood !== 0)) this.remember(site, event ?? 'charla', open.mood > 0 ? 'good' : open.mood < 0 ? 'bad' : 'meh', talk.who ?? seat);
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
    const { site, def, event } = this.task!;
    this.task = null;
    const stage = this.stage(site);
    const text = well ? def.done(stage) : def.fail(stage);
    const who = def.who ?? def.escort ?? 0;
    this.remember(site, event, well ? 'good' : 'lost', who);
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
    if (!at || !this.onDuty(m)) {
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
    if (site.left.size > 0 || site.phase === 'packing') {
      if (this.labour(m, site, seat, dt)) return;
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
