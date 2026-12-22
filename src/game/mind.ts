import type { Vec2 } from '../core/geom';
import { Walker, type PathGrid } from '../core/path';
import { QUARRELS, RUMOURS, LINES, TALKS, TALKS_AFTER, type LineKind } from './lines';
import { JOBS, personOf, traitsOf, type Person, type Traits } from './persona';
import type { Places, Spot, SpotKind } from './places';
import { mulberry32 } from '../core/rng';
import type { CrimeKind } from './crime';
import type { Gesture } from '../core/gesture';
import type { NpcAgent, NpcManager } from './npc';

/** El jugador tal como lo percibe la calle en este fotograma. */
export interface Presence {
  x: number;
  z: number;
  floor: number;
  speed: number;
  /** Lo que lleva en la mano. */
  weapon: 'none' | 'melee' | 'gun';
  aiming: boolean;
  /** Hacia dónde apunta. */
  dirX: number;
  dirZ: number;
  inCar: boolean;
  alive: boolean;
  hour: number;
  /** Nivel de búsqueda, que la gente comenta. */
  wanted?: number;
  /** Coches en marcha: la gente espera a que pasen. */
  cars?: readonly { x: number; z: number; heading: number; speed: number }[];
}

export interface Incident {
  kind: CrimeKind;
  x: number;
  z: number;
  times: number;
  witnesses: number;
  age: number;
}

export interface CrowdHooks {
  /** Línea de visión limpia desde una persona hasta un punto de su planta. */
  sees(from: NpcAgent, x: number, z: number): boolean;
  /** Un puñetazo de esta persona alcanza al jugador. */
  punch(from: NpcAgent): void;
  /** Alguien empieza a llamar a la policía. */
  calling(from: NpcAgent): void;
  /** La llamada acaba: la policía ya sabe lo ocurrido. */
  reported(incidents: readonly Incident[], from: NpcAgent): void;
}

export type Act =
  | 'idle' | 'stroll' | 'stay' | 'phone' | 'meet' | 'chat' | 'follow'
  | 'watch' | 'film' | 'avoid' | 'confront' | 'fight' | 'flee' | 'cower' | 'handsup' | 'call' | 'help' | 'scold';

/** Actos que un susto menor no interrumpe. */
const SERIOUS: ReadonlySet<Act> = new Set(['fight', 'flee', 'cower', 'handsup', 'call']);

/** Vida corriente: cualquier cosa importante la interrumpe. */
const ROUTINE: ReadonlySet<Act> = new Set(['idle', 'stroll', 'stay', 'phone', 'meet', 'chat', 'follow']);

/** Lo que se hace en cada clase de sitio. Una actividad nueva es una línea más. */
/** Sitio y lo que ese oficio hace en él, si se sale de lo común. */
function activity(person: Person, kind: SpotKind): Activity {
  const { does } = JOBS[person.job];
  return { ...ACTIVITIES[kind], ...does?.[kind] };
}

interface Activity {
  /** Cuánto apetece frente a las demás. */
  weight: number;
  seconds: readonly [number, number];
  base?: Gesture;
  /** Gestos entre los que alterna; `undefined` es no hacer nada. */
  fidgets: readonly (Gesture | undefined)[];
  hours?: readonly [number, number];
}

const ACTIVITIES: Record<SpotKind, Activity> = {
  bench: { weight: 1.5, seconds: [20, 50], base: 'sit', fidgets: [undefined, 'phone', 'read', 'drink', undefined, 'call'] },
  view: { weight: 1, seconds: [8, 20], fidgets: ['hips', undefined, 'film', 'listen'] },
  lean: { weight: 1.1, seconds: [14, 36], base: 'lean', fidgets: ['listen', 'phone', undefined, 'drink'] },
  sweep: { weight: 0.5, seconds: [16, 32], fidgets: ['sweep'], hours: [7, 21] },
  counter: { weight: 0.7, seconds: [9, 16], fidgets: ['talk', undefined, 'hips'], hours: [9, 21] },
  home: { weight: 0.45, seconds: [20, 60], fidgets: [undefined] },
};

/** Conversación entre dos: habla uno en las frases pares y otro en las impares. */
interface Talk {
  a: Mind;
  b: Mind;
  lines: readonly string[];
  quarrel: boolean;
  age: number;
  /** Segundos que siguen juntos después de la última frase. */
  extra: number;
}

export interface Mind {
  /** Quién es: nombre, oficio y manías. */
  person: Person;
  /** Veces que ha tratado bien con el jugador, y si ya se ha presentado. */
  rapport: number;
  met: boolean;
  traits: Traits;
  act: Act;
  /** Segundos que lleva en lo que hace y los que le quedan. */
  age: number;
  left: number;
  spot: Spot | null;
  partner: Mind | null;
  self: NpcAgent;
  /** Enfado con el jugador (0..) y tiempo durante el que lo reconoce. */
  grudge: number;
  fear: number;
  /** Lo último que le asustó. */
  threatX: number;
  threatZ: number;
  /** Tiene algo que contar a la policía. */
  mustCall: boolean;
  /** Ve al jugador; se comprueba unas pocas veces por segundo. */
  sees: boolean;
  sense: number;
  hush: number;
  health: number;
  blow: number;
  landed: boolean;
  knownDown: Set<NpcAgent>;
  talk: Talk | null;
  line: number;
  /** Con quién va de paseo y cuánto le queda de compañía. */
  friend: Mind | null;
  friendLeft: number;
  fidget: number;
  /** Segundos en casa, fuera de la calle. */
  indoors: number;
  /** Ya le han robado. */
  robbed: boolean;
  asked: number;
  lastX: number;
  lastZ: number;
  heading: number;
  pace: number;
  glance: number;
  chatRest: number;
  walker: Walker;
  target: Vec2 | null;
  wasDown: boolean;
  /** Rumbo fijo mientras posa. */
  posing: number | undefined;
}

/** Gritos: interrumpen lo que estuviera diciendo. */
const URGENT: ReadonlySet<LineKind> = new Set(['panic', 'shots', 'aimed']);

const FLEE_SPEED = 4.3;
const HEAR_SHOT = 26;
const CALL_S = 4.5;
const TALK_LINE_S = 2.6;

const turnTo = (from: Vec2, to: Vec2): number => Math.atan2(to.x - from.x, to.z - from.z);
const sleeping = (hour: number): boolean => hour >= 22.5 || hour < 6.5;
const gap = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);

/** A más de esto del jugador, el vecino se recicla en otro que esté más cerca. */
const KEEP_M = 62;
const POPULATE_S = 0.5;

/**
 * La gente de la calle: qué hace cuando no pasa nada y cómo reacciona, según su
 * carácter, a lo que ve, oye o recuerda del jugador. Solo decide; `NpcManager`
 * mueve los cuerpos y la vista los anima.
 */
export class Crowd {
  readonly minds = new Map<NpcAgent, Mind>();
  /** Delitos vistos de los que la policía aún no sabe nada. */
  incidents: Incident[] = [];
  private readonly rnd: () => number;
  /** Tiempo desde el último alboroto: da tema de conversación. */
  private calm = Infinity;
  private searches = 0;
  private people = 0;
  private places: Places = { spots: [], strolls: [], landmarks: [] };
  private talks: Talk[] = [];
  private nextId = 100;
  private census = 0;
  /** Lo que dice el jugador, para su bocadillo. */
  playerSay: { text: string; left: number; loud: boolean } | undefined;

  constructor(
    private readonly npcs: NpcManager,
    private readonly grid: PathGrid,
    private readonly hooks: CrowdHooks,
    seed = 5,
  ) {
    this.rnd = mulberry32(seed);
  }

  /** Sitios de la parte del mapa en la que está el jugador. */
  setPlaces(places: Places): void {
    this.places = places;
  }

  /**
   * Mantiene `count` vecinos alrededor del jugador. Los que quedan lejos dejan su
   * sitio a otros más cercanos, así que el coste no crece con el tamaño del mapa.
   */
  populate(count: number, p: Presence, dt = POPULATE_S): void {
    this.census -= dt;
    if (this.census > 0 || this.places.strolls.length === 0) return;
    this.census = POPULATE_S;
    const residents = this.npcs.agents.filter((a) => a.resident);
    const first = residents.length === 0;
    for (let n = residents.length; n < count; n += 1) {
      const at = this.entry(p, first);
      if (!at) break;
      const a = this.npcs.spawn(this.nextId, [at], 0, 1.4, 'civilian');
      this.nextId += 1;
      a.resident = true;
      a.who = this.newcomer();
      this.settleIn(this.mind(a));
    }
    // Conductores que se quedaron a pie: sobran cuando ya no se les ve.
    let spare = residents.length - count;
    for (const a of residents) {
      const m = this.mind(a);
      if (spare > 0 && a.alive && !m.mustCall && (a.away || gap(a, p) > KEEP_M)) {
        this.release(m);
        for (const o of this.minds.values()) if (o.friend === m) o.friend = null;
        this.minds.delete(a);
        this.npcs.remove(a);
        spare -= 1;
        continue;
      }
      if (!a.alive || m.mustCall || gap(a, p) < KEEP_M) continue;
      const at = this.entry(p, false);
      if (!at) continue;
      Object.assign(a, { x: at.x, z: at.z, waypoints: [at], away: false, health: 100 });
      this.reborn(m);
    }
  }

  /** Alguien que no se parezca a quien ya está en la calle: ni oficio, ni ropa, ni nombre repetidos si se puede. */
  private newcomer(): number {
    const around = [...this.minds.values()].filter((m) => m.self.resident).map((m) => m.person);
    let best = 0;
    let bestClash = Infinity;
    for (let i = 0; i < 10 && bestClash > 0; i += 1) {
      this.people += 1;
      const who = 1000 + this.people;
      const person = personOf(who);
      const clash = around.reduce((n, o) => n + (o.name === person.name ? 6 : 0) + (o.job === person.job ? 2 : 0) + (o.job === person.job && o.female === person.female ? 2 : 0), 0);
      if (clash >= bestClash) continue;
      bestClash = clash;
      best = who;
    }
    return best;
  }

  /** Nombre de alguien que ya se ha presentado. */
  nameOf(a: NpcAgent): string | null {
    const m = this.minds.get(a);
    return m?.met ? m.person.name : null;
  }

  /** Dónde aparece alguien sin que se note: una casa o una calle fuera de la vista. */
  private entry(p: Presence, anywhere: boolean): Vec2 | null {
    const { spots, strolls } = this.places;
    if (anywhere) return { ...strolls[Math.floor(this.rnd() * strolls.length)]! };
    const homes = spots.filter((s) => s.kind === 'home' && gap(s, p) > 9 && gap(s, p) < KEEP_M);
    const far = strolls.filter((s) => gap(s, p) > 30 && gap(s, p) < KEEP_M * 0.9);
    const from = far.length > 0 && (homes.length === 0 || this.rnd() < 0.5) ? far : homes;
    const at = from[Math.floor(this.rnd() * from.length)];
    return at ? { x: at.x, z: at.z } : null;
  }

  /** Detalles de quien acaba de llegar: la compra, un acompañante. */
  private settleIn(m: Mind): void {
    const a = m.self;
    a.bag = !m.traits.jogger && this.rnd() < 0.16;
    if (m.traits.jogger || this.rnd() > 0.32) return;
    const mates = [...this.minds.values()].filter((o) => o !== m && o.self.active && !o.friend && !o.traits.jogger && o.self.role === 'civilian'
      && ROUTINE.has(o.act) && gap(o.self, a) < 25 && ![...this.minds.values()].some((x) => x.friend === o));
    const mate = mates[Math.floor(this.rnd() * mates.length)];
    if (!mate) return;
    m.friend = mate;
    m.friendLeft = 90 + this.rnd() * 150;
  }

  mind(a: NpcAgent): Mind {
    let m = this.minds.get(a);
    if (!m) {
      this.people += 1;
      m = {
        person: personOf(a.who ?? a.id), rapport: 0, met: false, traits: traitsOf(a.who ?? a.id), act: 'idle', age: 0, left: this.rnd() * 2, spot: null, partner: null, self: a, grudge: 0, fear: 0,
        threatX: 0, threatZ: 0, mustCall: false, sees: false, sense: this.rnd() * 0.3, hush: 0, health: a.health, blow: 0, landed: true,
        knownDown: new Set(), talk: null, line: -1, friend: null, friendLeft: 0, fidget: 0, indoors: 0, robbed: false, asked: 0, lastX: a.x, lastZ: a.z, heading: 0, pace: 0, glance: 0, chatRest: this.rnd() * 12, walker: new Walker(), target: null, wasDown: false, posing: undefined,
      };
      this.minds.set(a, m);
      a.led = true;
    }
    return m;
  }

  /** Deja a alguien posando en un sitio (capturas y pruebas). */
  stage(a: NpcAgent, x: number, z: number, face: number, gesture?: NpcAgent['gesture'], traits: Partial<Traits> = {}, seconds = 60): void {
    const m = this.mind(a);
    Object.assign(m.traits, traits);
    this.start(m, 'idle', seconds, gesture);
    Object.assign(a, { x, z, face });
    m.posing = face;
    m.glance = 0;
  }

  /** Olvida lo pendiente (tras una detención o el hospital). */
  settle(): void {
    this.incidents = [];
    for (const m of this.minds.values()) {
      m.mustCall = false;
      m.fear *= 0.5;
      if (m.act !== 'idle') this.start(m, 'idle', 1);
    }
  }

  // ----------------------------------------------------------------- estímulos

  /** Apunta un delito del que hay testigos; devuelve cuántos. */
  witness(kind: CrimeKind, x: number, z: number, radius: number, heard = false): number {
    const seen = this.near(x, z, radius).filter((m) => heard || this.hooks.sees(m.self, x, z));
    if (seen.length === 0) return 0;
    const same = this.incidents.find((i) => i.kind === kind);
    if (same) {
      same.times += 1;
      same.witnesses = Math.max(same.witnesses, seen.length);
      same.age = 0;
      same.x = x;
      same.z = z;
    } else this.incidents.push({ kind, x, z, times: 1, witnesses: seen.length, age: 0 });
    for (const m of seen) m.fear = 150;
    // Llama uno solo: quien está más lejos y tiene más cuajo.
    if (![...this.minds.values()].some((m) => m.mustCall && m.self.alive)) {
      const rank = (m: Mind): number => gap(m.self, { x, z }) / 12 + m.traits.brave + (m.act === 'fight' ? -5 : 0);
      seen.sort((a, b) => rank(b) - rank(a))[0]!.mustCall = true;
    }
    return seen.length;
  }

  /** Un disparo se oye aunque no se vea. */
  gunshot(x: number, z: number): void {
    this.calm = 0;
    for (const m of this.near(x, z, HEAR_SHOT)) {
      const dist = gap(m.self, { x, z });
      this.threat(m, x, z);
      if (m.act === 'cower' || m.act === 'fight') continue;
      const steady = m.act === 'flee';
      if (dist < 9 && m.traits.brave < 0.4 && !steady && this.rnd() < 0.7) this.start(m, 'cower', 4 + this.rnd() * 4);
      else if (dist > 15 && m.traits.curious > 0.6 && !steady && m.act !== 'watch' && m.act !== 'film') {
        this.start(m, 'watch', 2.5 + this.rnd() * 2);
      } else if (!steady) this.start(m, 'flee', 9 + this.rnd() * 5);
      if (!steady) this.say(m, 'shots', 0.5);
    }
  }

  /** Pelea o atropello a la vista. */
  violence(x: number, z: number, radius = 13, victim: NpcAgent | null = null): void {
    this.calm = 0;
    for (const m of this.near(x, z, radius)) {
      if (m.self === victim || SERIOUS.has(m.act) || !this.hooks.sees(m.self, x, z)) continue;
      this.threat(m, x, z);
      const { brave, temper, curious } = m.traits;
      if (brave + temper > 1.35) this.start(m, 'confront', 6);
      else if (curious > 0.55 && gap(m.self, { x, z }) > 4) this.start(m, 'film', 8 + this.rnd() * 5);
      else this.start(m, 'flee', 6 + this.rnd() * 4);
      this.say(m, 'violence', 0.7);
    }
  }

  /** Le han quitado el coche o lo ha dejado huyendo. */
  ousted(a: NpcAgent, x: number, z: number, robbed: boolean): void {
    const m = this.mind(a);
    this.threat(m, x, z);
    m.fear = 150;
    if (robbed) m.grudge = 2.5;
    const { brave, temper } = m.traits;
    this.start(m, robbed && brave + temper > 1.2 ? 'confront' : 'flee', 9);
    this.say(m, robbed ? 'carjacked' : 'panic');
  }

  /** Persona de la calle más cercana con la que se puede hablar. */
  approach(p: Presence, reach = 3.6): NpcAgent | null {
    return this.closest(p, reach)?.self ?? null;
  }

  private closest(p: Presence, reach: number): Mind | null {
    return this.near(p.x, p.z, reach).filter((n) => !SERIOUS.has(n.act)).sort((a, b) => gap(a.self, p) - gap(b.self, p))[0] ?? null;
  }

  private speakAs(kind: LineKind): void {
    const lines = LINES[kind];
    this.playerSay = { text: lines[Math.floor(this.rnd() * lines.length)]!, left: 1.8, loud: kind === 'playerRob' };
  }

  /** Se vuelve hacia el jugador para contestar; false si no quiere tratos. */
  private attendTo(m: Mind, p: Presence): boolean {
    m.hush = 0;
    m.glance = 2.8;
    m.self.look = { x: p.x, z: p.z };
    if (m.fear > 0) {
      this.threat(m, p.x, p.z);
      this.say(m, 'recognise');
      this.start(m, 'avoid', 5);
      return false;
    }
    return true;
  }

  /** Se queda parado mirando a un punto mientras contesta. */
  private pause(m: Mind, toward: Vec2, seconds: number, gesture?: Gesture): void {
    if (m.act === 'stay' && m.landed) {
      // Sentado o apoyado no se levanta: contesta desde ahí.
      m.self.gesture = gesture;
      m.fidget = seconds;
      return;
    }
    this.start(m, 'idle', seconds, gesture);
    m.posing = turnTo(m.self, toward);
  }

  /** El jugador saluda: contesta la persona más cercana. También sirve de disculpa. */
  greeted(p: Presence): NpcAgent | null {
    const m = this.closest(p, 4);
    this.speakAs('playerGreet');
    if (!m) return null;
    if (!this.attendTo(m, p)) return m.self;
    if (m.grudge > 0.5) this.say(m, 'annoyed');
    else {
      m.rapport += 1;
      if (m.rapport === 1) {
        this.say(m, this.greeting(p.hour));
        this.pause(m, p, 2.5, 'wave');
      } else {
        // Con confianza se presenta y después cuenta sus cosas.
        const { name, job, female } = m.person;
        const { lines, title } = JOBS[job];
        const own = title[female ? 1 : 0];
        this.tell(m, m.met ? lines[(m.rapport - 3) % lines.length]! : `Soy ${name}, ${job === 'vecino' ? own : `${female ? 'la' : 'el'} ${own}`}.`);
        m.met = true;
        this.pause(m, p, 3.4, 'talk');
      }
    }
    m.grudge = Math.max(0, m.grudge - 0.35);
    return m.self;
  }

  /** El jugador pregunta: primero por dónde queda algo, luego la hora y algún rumor. */
  questioned(p: Presence): NpcAgent | null {
    const m = this.closest(p, 4);
    if (!m) return null;
    this.speakAs('playerAsk');
    if (!this.attendTo(m, p)) return m.self;
    if ((p.wanted ?? 0) > 0) {
      this.say(m, 'warn');
      this.pause(m, p, 2.6);
      return m.self;
    }
    if (m.grudge > 0.5) {
      this.say(m, 'annoyed');
      return m.self;
    }
    m.asked += 1;
    const mark = this.places.landmarks[(m.asked - 1) % Math.max(1, this.places.landmarks.length)];
    let text: string;
    if (mark && m.asked % 3 === 1) {
      const metres = Math.max(5, Math.round(gap(m.self, mark) / 5) * 5);
      text = metres <= 5 ? `¿${mark.name[0]!.toUpperCase()}${mark.name.slice(1)}? La tiene delante.` : `Para ${mark.name}, por ahí: unos ${metres} metros.`;
      this.pause(m, mark, 3.4, 'point');
    } else if (m.asked % 3 === 2) {
      const half = Math.floor((p.hour % 1) * 60);
      text = `Son las ${Math.floor(p.hour)}:${String(half).padStart(2, '0')}.`;
      this.pause(m, p, 2.6, 'phone');
    } else {
      text = m.traits.chatty > 0.3 ? RUMOURS[Math.floor(this.rnd() * RUMOURS.length)]! : LINES.noIdea[Math.floor(this.rnd() * LINES.noIdea.length)]!;
      this.pause(m, p, 3.2, 'talk');
    }
    this.tell(m, text);
    return m.self;
  }

  /** El jugador provoca: unos se encaran y otros se van dolidos. */
  provoked(p: Presence): NpcAgent | null {
    const m = this.closest(p, 4);
    this.speakAs('playerProvoke');
    if (!m) return null;
    m.hush = 0;
    m.grudge = Math.min(3, m.grudge + 0.9);
    this.threat(m, p.x, p.z);
    if (m.traits.temper * 0.7 + m.traits.brave * 0.5 > 0.55 && p.weapon === 'none') {
      this.say(m, 'provoked');
      this.start(m, 'confront', 4.5);
    } else {
      this.say(m, 'hurt');
      this.start(m, 'avoid', 4);
    }
    return m.self;
  }

  /** A quién se puede atracar: alguien al alcance, con un arma en la mano. */
  mark(p: Presence, surrendered = false): NpcAgent | null {
    if (p.weapon === 'none' || p.inCar) return null;
    const m = this.near(p.x, p.z, 2.3).filter((n) => n.act !== 'flee' && n.act !== 'fight' && (!surrendered || n.act === 'handsup' || n.act === 'cower')).sort((a, b) => gap(a.self, p) - gap(b.self, p))[0];
    return m && !m.robbed ? m.self : null;
  }

  /** Atraco: devuelve los euros que entrega, 0 si se niega. */
  robbed(p: Presence): number {
    const who = this.mark(p);
    if (!who) return 0;
    const m = this.mind(who);
    this.speakAs('playerRob');
    this.threat(m, p.x, p.z);
    m.fear = 180;
    m.hush = 0;
    const aimed = m.act === 'handsup' || m.act === 'cower';
    if (!aimed && m.traits.brave + m.traits.temper > 1.25) {
      this.say(m, 'refuse');
      this.start(m, 'confront', 4);
      return 0;
    }
    m.robbed = true;
    this.say(m, 'robbed');
    this.start(m, 'handsup', 1.1);
    return 5 + Math.floor(this.rnd() * (m.traits.elder ? 45 : 30));
  }

  /** Bocina: se aparta quien esté delante y los demás miran. */
  honked(x: number, z: number, heading: number, mine = true): void {
    for (const m of this.near(x, z, 14)) {
      if (SERIOUS.has(m.act)) continue;
      const a = m.self;
      const dx = a.x - x;
      const dz = a.z - z;
      const ahead = dx * Math.sin(heading) + dz * Math.cos(heading);
      const side = dx * Math.cos(heading) - dz * Math.sin(heading);
      m.glance = 1.6;
      a.look = { x, z };
      if (ahead < 0 || ahead > 11 || Math.abs(side) > 2.2) continue;
      m.hush = 0;
      if (mine) m.grudge = Math.min(3, m.grudge + 0.15);
      this.threat(m, x, z);
      this.start(m, 'stroll', 5);
      // A un lado de la calzada, no hacia delante.
      const s = side >= 0 ? 1 : -1;
      m.target = { x: a.x + Math.cos(heading) * s * 3.4, z: a.z - Math.sin(heading) * s * 3.4 };
      this.say(m, 'horn', 0.7);
    }
  }

  // -------------------------------------------------------------------- bucle

  update(dt: number, p: Presence): void {
    if (dt <= 0) return;
    this.calm += dt;
    this.searches = 1;
    if (this.playerSay && (this.playerSay.left -= dt) <= 0) this.playerSay = undefined;
    this.talks = this.talks.filter((t) => this.keepTalking(t, dt));
    this.incidents = this.incidents.filter((i) => (i.age += dt) < 75);
    for (const a of this.npcs.agents) {
      if (a.role === 'police' || a.temporary) continue;
      if (a.role === 'clerk') {
        if (a.active && a.alive) this.attend(this.mind(a), p, dt);
        continue;
      }
      const m = this.mind(a);
      if (a.away) {
        m.indoors -= dt;
        // Sale de casa cuando toca y nadie mira la puerta.
        if (m.indoors <= 0 && (!sleeping(p.hour) || m.traits.owl) && (gap(a, p) > 12 || !this.hooks.sees(a, p.x, p.z))) {
          a.away = false;
          this.start(m, 'stroll', 40);
          m.target = this.around(m);
        }
        continue;
      }
      if (!a.active) continue;
      if (!a.alive || a.down > 0 || a.fling) {
        this.release(m);
        a.goal = undefined;
        a.gesture = undefined;
        a.look = undefined;
        a.say = undefined;
        m.wasDown = true;
        // Sin sitio ni pareja no puede retomar lo que hacía.
        if (ROUTINE.has(m.act)) {
          m.act = 'idle';
          m.left = 0.5;
        }
        if (!a.alive) {
          m.mustCall = false;
          m.act = 'idle';
          m.health = 0;
        }
        continue;
      }
      if (m.wasDown && a.health === 100 && a.dead === 0 && m.health === 0) this.reborn(m);
      this.live(m, p, dt);
    }
    this.recall();
  }

  /** Otra persona ocupa el sitio de quien murió: carácter nuevo y sin recuerdos. */
  private reborn(m: Mind): void {
    m.self.who = this.newcomer();
    Object.assign(m, { person: personOf(m.self.who), rapport: 0, met: false, traits: traitsOf(m.self.who), grudge: 0, fear: 0, mustCall: false, health: 100, wasDown: false, robbed: false, asked: 0, friend: null, indoors: 0 });
    for (const o of this.minds.values()) if (o.friend === m) o.friend = null;
    m.knownDown.clear();
    this.start(m, 'idle', 1);
    this.settleIn(m);
  }

  /** Si quien iba a llamar ya no puede, lo hará otro testigo. */
  private recall(): void {
    if (this.incidents.length === 0) return;
    const alive = [...this.minds.values()].filter((m) => m.self.active && m.self.alive && m.self.role === 'civilian');
    if (alive.some((m) => m.mustCall)) return;
    const next = alive.find((m) => m.fear > 100 && m.act !== 'fight' && m.act !== 'cower' && m.self.down <= 0);
    if (next) next.mustCall = true;
  }

  private live(m: Mind, p: Presence, dt: number): void {
    const a = m.self;
    m.age += dt;
    m.left -= dt;
    m.hush -= dt;
    m.glance -= dt;
    m.chatRest -= dt;
    m.fear = Math.max(0, m.fear - dt);
    m.grudge = Math.max(0, m.grudge - dt * 0.012);
    m.sense -= dt;
    if (a.say && (a.say.left -= dt) <= 0) a.say = undefined;
    const went = Math.hypot(a.x - m.lastX, a.z - m.lastZ);
    m.pace += (went / dt - m.pace) * Math.min(1, dt * 6);
    if (went > 1e-3) m.heading = Math.atan2(a.x - m.lastX, a.z - m.lastZ);
    m.lastX = a.x;
    m.lastZ = a.z;
    a.goal = undefined;
    a.face = undefined;
    if (m.glance <= 0) a.look = undefined;
    const dist = p.alive && p.floor === a.floor ? gap(a, p) : Infinity;
    if (m.sense <= 0) {
      m.sense = 0.22 + this.rnd() * 0.1;
      m.sees = dist < 26 && this.hooks.sees(a, p.x, p.z);
      this.notice(m, p, dist);
    }
    this.feel(m, p, dist);
    if (m.mustCall && this.incidents.length === 0) m.mustCall = false;
    // Lo ha visto sin asustarse: se aparta un poco y llama igualmente.
    if (m.mustCall && ROUTINE.has(m.act) && m.posing === undefined) {
      const close = m.sees && dist < 7;
      if (close) this.threat(m, p.x, p.z);
      this.start(m, close ? 'avoid' : 'call', CALL_S);
    }
    this.act(m, p, dist, dt);
    if (m.talk) this.speak(m);
    const passing = a.goal && ROUTINE.has(m.act) ? p.cars?.find((car) => this.waits(m, car)) : undefined;
    if (passing) {
      a.goal = undefined;
      a.look = { x: passing.x, z: passing.z };
    }
    a.carriage = ROUTINE.has(m.act) && m.talk?.quarrel !== true ? m.person.carriage : undefined;
    a.behavior = SERIOUS.has(m.act) && m.act !== 'fight' ? 'flee' : 'patrol';
  }

  // -------------------------------------------------------------- percepción

  /** Cosas que duelen o que no se pueden pasar por alto. */
  private feel(m: Mind, p: Presence, dist: number): void {
    const a = m.self;
    if (a.health < m.health && a.accident) {
      // Lo ha atropellado otro: se levanta dolorido y protesta, sin culpar al jugador.
      a.accident = false;
      m.health = a.health;
      m.wasDown = false;
      this.start(m, 'idle', 3, 'fist');
      this.say(m, 'car');
      return;
    }
    if (a.health < m.health) {
      m.health = a.health;
      m.wasDown = false;
      m.fear = 180;
      m.grudge = Math.min(3, m.grudge + 1.5);
      this.threat(m, p.x, p.z);
      const nerve = m.traits.brave * 0.6 + m.traits.temper * 0.6;
      if (nerve > 0.6 && p.weapon === 'none' && !p.inCar && dist < 4 && a.health > 30) {
        if (m.act !== 'fight') {
          this.start(m, 'fight', 16);
          this.say(m, 'challenge');
        }
      } else if (m.act !== 'flee') {
        this.start(m, 'flee', 10);
        this.say(m, 'panic');
      }
      return;
    }
    if (a.dodged) {
      // Un coche casi lo pilla: del susto pasa al insulto.
      a.dodged = false;
      if (!SERIOUS.has(m.act) && m.act !== 'scold') {
        m.grudge = Math.min(3, m.grudge + 0.4);
        this.start(m, 'scold', 2.6, m.traits.temper > 0.4 ? 'fist' : undefined);
        this.say(m, 'car');
      }
    }
    if (dist < 0.62 && p.speed > 0.6 && !p.inCar && m.act !== 'fight' && m.act !== 'cower') {
      const len = dist || 1;
      const dx = (a.x - p.x) / len;
      const dz = (a.z - p.z) / len;
      a.nudge = { x: dx * (0.62 - dist + 0.05), z: dz * (0.62 - dist + 0.05) };
      if (m.hush <= 0 && !SERIOUS.has(m.act)) {
        a.hit = { dx, dz, force: 0.1, count: (a.hit?.count ?? 0) + 1 };
        m.grudge = Math.min(3, m.grudge + 0.35 + m.traits.temper * 0.4);
        m.glance = 2.5;
        if (m.grudge > 1.5 && m.traits.temper > 0.55 && p.weapon === 'none') this.start(m, 'confront', 5);
        this.say(m, m.grudge > 1 ? 'annoyed' : 'bump');
      }
    }
  }

  /** Lo que se ve de reojo, unas pocas veces por segundo. */
  private notice(m: Mind, p: Presence, dist: number): void {
    const a = m.self;
    if (m.sees && dist < 9 && p.aiming && p.weapon === 'gun') {
      const len = Math.hypot(p.dirX, p.dirZ) || 1;
      const facing = ((a.x - p.x) * p.dirX + (a.z - p.z) * p.dirZ) / (len * (dist || 1));
      if (facing > 0.93 && m.act !== 'handsup' && m.act !== 'cower') {
        this.threat(m, p.x, p.z);
        m.fear = 150;
        this.witness('threat', p.x, p.z, 14);
        this.start(m, 'handsup', 3 + this.rnd() * 2);
        this.say(m, 'aimed');
        return;
      }
    }
    if (SERIOUS.has(m.act)) return;

    for (const other of this.npcs.agents) {
      if (other === a || !other.active) continue;
      const fallen = !other.alive || other.down > 0;
      if (!fallen) {
        m.knownDown.delete(other);
        continue;
      }
      if (m.knownDown.has(other) || gap(a, other) > 9 || !this.hooks.sees(a, other.x, other.z)) continue;
      m.knownDown.add(other);
      this.threat(m, other.x, other.z);
      if (m.traits.brave > 0.45 || (m.traits.brave > 0.25 && other.alive)) {
        m.target = other;
        this.start(m, 'help', 14);
      } else if (m.traits.curious > 0.5) this.start(m, 'film', 9);
      else this.start(m, 'flee', 6);
      this.say(m, 'body');
      return;
    }

    if (!m.sees) return;
    if (p.weapon !== 'none' && dist < (p.weapon === 'gun' ? 10 : 5) && !p.inCar) {
      if (m.act === 'confront' || m.act === 'avoid' || m.act === 'film') return;
      this.threat(m, p.x, p.z);
      const { brave, temper, curious } = m.traits;
      if (brave > 0.6 && temper > 0.45 && dist < 6) {
        this.start(m, 'confront', 4.5);
        this.say(m, 'confrontWeapon');
      } else if (curious > 0.65 && dist > 5) this.start(m, 'film', 7);
      else {
        this.start(m, 'avoid', 5 + this.rnd() * 3);
        this.say(m, 'seeWeapon', 0.6);
      }
      if (p.weapon === 'gun') this.witness('brandish', p.x, p.z, 10);
      return;
    }
    if (m.fear > 0 && dist < 9 && m.act !== 'avoid') {
      this.threat(m, p.x, p.z);
      this.say(m, 'recognise');
      this.start(m, 'avoid', 6);
      return;
    }
    // Vecinos que se cruzan: una mirada y, si es de hablar, un saludo.
    if (m.glance <= -9 && m.pace > 0.5 && !m.talk) {
      for (const o of this.minds.values()) {
        if (o === m || !o.self.active || !o.self.alive || o.friend === m || m.friend === o || gap(o.self, a) > 2.2) continue;
        m.glance = 1.1;
        a.look = { x: o.self.x, z: o.self.z };
        if (m.traits.chatty > 0.6) this.say(m, this.greeting(p.hour), 0.4);
        break;
      }
    }
    // Miradas de paso y algún saludo.
    if (dist < 3.6 && m.glance <= -6 && !p.inCar) {
      m.glance = 1.2 + this.rnd() * 1.4;
      a.look = { x: p.x, z: p.z };
      if (m.rapport > 1 && m.grudge < 0.3) this.say(m, 'friend', 0.7);
      else if (m.traits.chatty > 0.45 && m.grudge < 0.3) this.say(m, this.greeting(p.hour), 0.5);
      else if (m.grudge > 1) this.say(m, 'annoyed', 0.7);
    }
  }

  // ------------------------------------------------------------------ actos

  private act(m: Mind, p: Presence, dist: number, dt: number): void {
    const a = m.self;
    const here = { x: m.threatX, z: m.threatZ };
    switch (m.act) {
      case 'idle':
        a.face = m.posing;
        if (m.left <= 0) this.choose(m, p);
        return;
      case 'phone':
        // Se queda quieto mirando la pantalla o habla paseando.
        if (a.gesture === 'call') this.walk(m, m.target ?? a, m.traits.pace * 0.75, dt);
        if (m.left <= 0) this.choose(m, p);
        return;
      case 'stroll':
        if (this.walk(m, m.target!, m.traits.jogger ? 3 : m.traits.pace, dt) || m.left <= 0 || m.walker.lost) this.loiter(m);
        return;
      case 'stay':
        this.stay(m, dist, dt);
        return;
      case 'follow':
        this.accompany(m, dt);
        return;
      case 'meet': {
        const other = m.partner;
        if (!other || other.partner !== m || m.left <= 0 || m.walker.lost) {
          this.start(m, 'idle', 1);
          return;
        }
        a.look = { x: other.self.x, z: other.self.z };
        if (this.onRoad(m) || this.onRoad(other)) {
          // Se juntan en la acera, los dos en la misma.
          const close = gap(a, other.self) < 3;
          this.walk(m, close ? this.curb(a.id < other.self.id ? m : other) : other.self, m.traits.pace, dt, close ? 0.5 : 1.15);
          return;
        }
        if (gap(a, other.self) > 1.25) {
          this.walk(m, other.self, m.traits.pace, dt, 1.15);
          return;
        }
        m.partner = null;
        other.partner = null;
        this.start(m, 'chat', 40);
        this.start(other, 'chat', 40);
        this.converse(m, other);
        return;
      }
      case 'chat': {
        const talk = m.talk;
        if (!talk || m.left <= 0) {
          m.chatRest = 25 + this.rnd() * 30;
          this.start(m, 'idle', 0.8, this.rnd() < 0.5 ? 'wave' : undefined);
          return;
        }
        a.face = turnTo(a, (talk.a === m ? talk.b : talk.a).self);
        return;
      }
      case 'scold':
        a.face = turnTo(a, p);
        a.look = { x: p.x, z: p.z };
        if (m.left <= 0) this.start(m, 'idle', 0.5);
        return;
      case 'watch':
        a.face = turnTo(a, here);
        a.look = here;
        if (m.left <= 0) {
          if (m.mustCall) this.start(m, 'call', CALL_S);
          else if (m.traits.curious > 0.7 && gap(a, here) > 8) this.start(m, 'film', 6);
          else if (gap(a, here) > 11) this.start(m, 'idle', 1);
          else this.start(m, 'flee', 6);
        }
        return;
      case 'film': {
        // Graba guardando las distancias.
        const point = m.sees ? p : here;
        const d = gap(a, point);
        if (d < 5) this.back(m, 1.7, dt);
        a.face = turnTo(a, point);
        a.look = { x: point.x, z: point.z };
        a.gesture = 'film';
        if (m.age > 1.5) this.say(m, 'film', 0.01);
        if (m.left <= 0) this.start(m, m.mustCall ? 'call' : 'idle', m.mustCall ? CALL_S : 1);
        return;
      }
      case 'avoid':
        // Se aleja a paso vivo, sin quitar ojo.
        if (dist < 13) this.back(m, 2.1, dt);
        if (m.sees) a.look = { x: p.x, z: p.z };
        if (m.left <= 0) this.start(m, m.mustCall ? 'call' : 'idle', m.mustCall ? CALL_S : 1.5);
        return;
      case 'confront':
        a.face = turnTo(a, p);
        a.look = { x: p.x, z: p.z };
        a.gesture = Math.floor(m.age / 1.4) % 2 === 0 ? 'point' : 'hips';
        if (dist > 2.4 && dist < 9) this.walk(m, p, m.traits.pace, dt, 2.2);
        if (dist > 11 || m.left <= 0) {
          // Con el arma aún fuera no insiste; con las manos vacías puede ir a más.
          if (p.weapon !== 'none') this.start(m, 'avoid', 6);
          else if (dist < 3 && m.grudge > 1.4 && m.traits.temper > 0.6) {
            this.say(m, 'challenge');
            this.start(m, 'fight', 14);
          } else this.start(m, 'idle', 1);
        }
        return;
      case 'fight':
        this.fight(m, p, dist, dt);
        return;
      case 'handsup':
        a.face = turnTo(a, p);
        a.look = { x: p.x, z: p.z };
        a.gesture = 'handsup';
        // En cuanto deja de encañonarlo, corre.
        if (!p.aiming && m.age > 0.8) m.left = Math.min(m.left, 0.4);
        if (m.left <= 0) this.start(m, p.aiming && dist < 9 ? 'cower' : 'flee', 7);
        return;
      case 'cower':
        a.gesture = 'cower';
        if (m.left <= 0) this.start(m, 'flee', 8);
        return;
      case 'flee':
        // Si lo persiguen, cambia de rumbo.
        if (m.sees && dist < 6 && (here.x !== p.x || here.z !== p.z)) {
          this.threat(m, p.x, p.z);
          if (m.target && gap(p, m.target) < gap(a, m.target)) m.target = null;
        }
        if (!m.target || m.walker.lost) m.target = this.refuge(m);
        if (this.walk(m, m.target, FLEE_SPEED * (0.9 + m.traits.brave * 0.15), dt)) {
          const inside = this.places.spots.some((s) => s.kind === 'home' && gap(s, m.target!) < 0.1);
          // Se ha metido en una casa: no sale hasta que se calma todo.
          if (inside && !m.mustCall && !m.sees) {
            this.goIndoors(m, 25 + this.rnd() * 30);
            return;
          }
          m.left = Math.min(m.left, 0.3);
        }
        if (m.age % 4 < 0.9) a.look = here;
        if (m.mustCall && m.age > 2.5 && gap(a, here) > 12) this.start(m, 'call', CALL_S);
        else if (m.left <= 0) {
          if (gap(a, here) < 11 && m.age < 20) {
            m.left = 3;
            m.target = null;
          }
          else this.start(m, m.mustCall ? 'call' : 'watch', m.mustCall ? CALL_S : 3);
        }
        return;
      case 'call':
        this.call(m, p, dist);
        return;
      case 'help': {
        const body = m.target;
        const up = this.npcs.agents.some((o) => o === body && o.alive && o.down <= 0);
        if (!body || m.left <= 0 || up) {
          this.start(m, 'idle', 1);
          return;
        }
        if (!this.walk(m, body, 2.6, dt, 0.95)) return;
        a.face = turnTo(a, body);
        a.look = body;
        a.gesture = 'kneel';
        m.left = Math.min(m.left, 7);
        this.say(m, 'body', 0.01);
      }
    }
  }

  /** Se para un momento; cada uno espera con sus propias manías. */
  private loiter(m: Mind): void {
    if (this.onRoad(m)) {
      this.start(m, 'idle', 0.2);
      return;
    }
    if (this.rnd() < 0.5) {
      this.start(m, 'idle', 0.4 + this.rnd() * 2);
      return;
    }
    this.start(m, 'idle', 2.5 + this.rnd() * 3, m.person.habits[this.rnd() < 0.65 ? 0 : 1]);
    this.mutter(m, 0.25);
  }

  /** Va a un sitio y hace allí lo que toque: sentarse, apoyarse, barrer, comprar… */
  private stay(m: Mind, dist: number, dt: number): void {
    const a = m.self;
    const spot = m.spot!;
    const { base, fidgets, seconds } = activity(m.person, spot.kind);
    const front = spot.front ?? spot;
    if (!m.landed) {
      if (this.walk(m, front, m.traits.pace, dt)) {
        m.landed = true;
        m.age = 0;
        m.left = seconds[0] + this.rnd() * (seconds[1] - seconds[0]);
        m.fidget = 0;
      } else if (m.walker.lost) this.start(m, 'idle', 2);
      return;
    }
    a.face = spot.face;
    if (spot.kind === 'home' && (!m.sees || dist > 12)) {
      // Ya dentro y sin nadie que lo vea: deja de estar en la calle.
      this.goIndoors(m, m.left);
      return;
    }
    // Se da la vuelta, se acomoda y, al acabar, se levanta.
    const down = Math.min(1, m.age / 0.7, Math.max(0, m.left / 0.6));
    if (spot.front) a.pin = { x: front.x + (spot.x - front.x) * down, z: front.z + (spot.z - front.z) * down };
    a.base = m.left > 0.6 ? base : undefined;
    m.fidget -= dt;
    if (m.fidget <= 0) {
      m.fidget = 5 + this.rnd() * 7;
      a.gesture = fidgets[Math.floor(this.rnd() * fidgets.length)];
      // Con alguien al lado en el banco, se charla.
      const mate = spot.kind === 'bench' && !m.talk && m.chatRest <= 0 ? this.neighbour(m) : null;
      if (mate) this.converse(m, mate);
      if (spot.kind === 'counter') this.say(m, 'shopping');
      else if (dist < 14) this.mutter(m, 0.22);
    }
    if (m.left > 0.6) return;
    if (!m.talk) a.gesture = undefined;
    if (m.left > 0) return;
    if (spot.kind === 'counter') a.bag = true;
    this.start(m, 'idle', 0.4);
  }

  private goIndoors(m: Mind, seconds: number): void {
    m.indoors = Math.max(8, seconds);
    m.self.away = true;
    m.self.bag = false;
    this.release(m);
    m.act = 'idle';
    m.self.gesture = undefined;
    m.self.say = undefined;
    m.self.goal = undefined;
  }

  /** Quien ocupa la otra plaza del mismo banco, ya sentado. */
  private neighbour(m: Mind): Mind | null {
    for (const o of this.minds.values()) {
      if (o !== m && o.act === 'stay' && o.landed && o.spot?.kind === 'bench' && !o.talk && o.left > 6 && gap(o.self, m.self) < 1.3) return o;
    }
    return null;
  }

  /** Pasea al lado de su acompañante, a su paso. */
  private accompany(m: Mind, dt: number): void {
    const a = m.self;
    const lead = m.friend;
    m.friendLeft -= dt;
    if (!lead || !lead.self.active || !lead.self.alive || !ROUTINE.has(lead.act) || lead.friend || m.friendLeft <= 0) {
      if (lead && m.friendLeft <= 0) this.say(m, 'bye');
      m.friend = null;
      this.start(m, 'idle', 1.2, lead?.self.active ? 'wave' : undefined);
      return;
    }
    a.gesture = undefined;
    const to = lead.self;
    const dist = gap(a, to);
    if (lead.act === 'stay' && lead.landed) {
      const seat = lead.spot?.kind === 'bench'
        ? this.places.spots.find((s) => s.kind === 'bench' && s.id !== lead.spot!.id && s.id.slice(0, -1) === lead.spot!.id.slice(0, -1)) : undefined;
      if (seat && ![...this.minds.values()].some((o) => o.spot?.id === seat.id)) {
        this.begin(m, seat);
        m.chatRest = 0;
        return;
      }
    }
    if (lead.pace > 0.3) {
      // A su derecha; si no cabe, el paso se encarga de ir detrás.
      const side = { x: to.x - Math.cos(lead.heading) * 0.7, z: to.z + Math.sin(lead.heading) * 0.7 };
      const behind = (to.x - a.x) * Math.sin(lead.heading) + (to.z - a.z) * Math.cos(lead.heading);
      this.walk(m, dist < 5 ? { x: side.x + Math.sin(lead.heading) * 0.8, z: side.z + Math.cos(lead.heading) * 0.8 } : to, dist > 4 ? 2.4 : Math.max(0.5, lead.pace + behind * 0.9), dt, 0.1);
    } else if (dist > 1.3) this.walk(m, to, m.traits.pace, dt, 1.1);
    else a.face = turnTo(a, to);
    if (!m.talk && !lead.talk && m.chatRest <= 0 && dist < 1.8) this.converse(m, lead);
  }

  /** Empieza una conversación; dos con mal genio pueden acabar discutiendo. */
  private converse(m: Mind, other: Mind): void {
    const quarrel = m.act === 'chat' && m.traits.temper > 0.5 && other.traits.temper > 0.5 && this.rnd() < 0.5;
    const pool = quarrel ? QUARRELS : this.calm < 120 ? TALKS_AFTER : TALKS;
    const talk: Talk = { a: m, b: other, lines: pool[Math.floor(this.rnd() * pool.length)]!, quarrel, age: 0, extra: quarrel ? 0 : 1 + this.rnd() * 6 };
    this.talks.push(talk);
    for (const each of [m, other]) {
      each.talk = talk;
      each.line = -1;
      each.chatRest = 18 + this.rnd() * 25;
    }
  }

  private keepTalking(t: Talk, dt: number): boolean {
    t.age += dt;
    const calm = (m: Mind): boolean => m.talk === t && m.self.active && m.self.alive && m.self.down <= 0 && ROUTINE.has(m.act);
    if (calm(t.a) && calm(t.b) && gap(t.a.self, t.b.self) < 3 && t.age < 0.4 + t.lines.length * TALK_LINE_S + t.extra) return true;
    const over = calm(t.a) && calm(t.b);
    for (const m of [t.a, t.b]) {
      if (m.talk !== t) continue;
      m.talk = null;
      if (m.act === 'stay') m.fidget = 0;
      else if (m.act === 'follow') m.self.gesture = undefined;
    }
    if (over && t.quarrel) {
      // Uno se marcha dando la espalda.
      const [sulky] = t.a.traits.temper > t.b.traits.temper ? [t.a] : [t.b];
      sulky.hush = 0;
      this.start(sulky, 'stroll', 30);
      sulky.target = this.around(sulky);
      this.say(sulky, 'stormOff');
    }
    return false;
  }

  private speak(m: Mind): void {
    const talk = m.talk!;
    const a = m.self;
    const other = talk.a === m ? talk.b : talk.a;
    a.look = { x: other.self.x, z: other.self.z };
    const line = Math.floor((talk.age - 0.4) / TALK_LINE_S);
    const mine = line >= 0 && (line % 2 === 0) === (talk.a === m);
    if (talk.quarrel) a.gesture = mine ? (line % 4 < 2 ? 'point' : 'fist') : 'hips';
    else if (mine) a.gesture = 'talk';
    else a.gesture = a.base === undefined && m.act === 'chat' && m.traits.temper > 0.5 ? 'listen' : undefined;
    if (line === m.line) return;
    m.line = line;
    if (mine && line < talk.lines.length) a.say = { text: talk.lines[line]!, left: TALK_LINE_S - 0.2, loud: talk.quarrel };
  }

  /** ¿Conviene esperar en el borde a que pase el coche? */
  private waits(m: Mind, car: NonNullable<Presence['cars']>[number]): boolean {
    if (Math.abs(car.speed) < 2.5) return false;
    const a = m.self;
    const way = Math.sign(car.speed);
    const fx = Math.sin(car.heading) * way;
    const fz = Math.cos(car.heading) * way;
    const dx = a.x - car.x;
    const dz = a.z - car.z;
    const ahead = dx * fx + dz * fz;
    const side = dx * fz - dz * fx;
    if (ahead < 0 || ahead > Math.abs(car.speed) * 2.2 || Math.abs(side) < 1.5 || Math.abs(side) > 3.6) return false;
    // Solo si iba a meterse en su camino.
    const gx = a.goal!.x - a.x;
    const gz = a.goal!.z - a.z;
    return (gx * fz - gz * fx) * side < 0;
  }

  private call(m: Mind, p: Presence, dist: number): void {
    const a = m.self;
    if (m.landed) {
      m.landed = false;
      this.say(m, 'call');
      this.hooks.calling(a);
    }
    a.gesture = 'call';
    a.look = m.sees ? { x: p.x, z: p.z } : undefined;
    // Si el jugador se le echa encima, cuelga y corre.
    if (m.sees && dist < 5) {
      this.threat(m, p.x, p.z);
      this.start(m, 'flee', 7);
      return;
    }
    if (m.left > 0) return;
    m.mustCall = false;
    if (this.incidents.length > 0) {
      const told = this.incidents;
      this.incidents = [];
      this.hooks.reported(told, a);
      this.say(m, 'called');
    }
    this.start(m, 'watch', 3);
  }

  private fight(m: Mind, p: Presence, dist: number, dt: number): void {
    const a = m.self;
    if (!p.alive || p.inCar || dist > 11 || m.left <= 0) {
      this.say(m, 'winFight');
      this.start(m, 'idle', 1.5);
      return;
    }
    if (p.weapon !== 'none' || a.health < 28) {
      this.threat(m, p.x, p.z);
      this.start(m, 'flee', 9);
      return;
    }
    a.face = turnTo(a, p);
    a.look = { x: p.x, z: p.z };
    a.gesture = 'guard';
    m.blow -= dt;
    if (dist > 1.05) this.walk(m, p, 2.9, dt, 0.95);
    if (dist < 1.3 && m.blow <= 0) {
      m.blow = 0.95 + this.rnd() * 0.5;
      m.landed = false;
      a.strikes = (a.strikes ?? 0) + 1;
      m.age = 0;
    }
    if (!m.landed && m.age > 0.2) {
      m.landed = true;
      if (dist < 1.35) this.hooks.punch(a);
    }
  }

  /** El armero saluda, atiende y levanta las manos si lo encañonan. */
  private attend(m: Mind, p: Presence, dt: number): void {
    const a = m.self;
    m.hush -= dt;
    m.glance -= dt;
    if (a.say && (a.say.left -= dt) <= 0) a.say = undefined;
    const dist = p.floor === a.floor ? gap(a, p) : Infinity;
    const close = dist < 5 && this.hooks.sees(a, p.x, p.z);
    a.look = close ? { x: p.x, z: p.z } : undefined;
    a.face = close ? turnTo(a, p) : undefined;
    // Un vecino en el mostrador también es cliente.
    const buyer = close ? undefined : [...this.minds.values()].find((o) => o.act === 'stay' && o.landed && o.spot?.kind === 'counter' && o.self.active && gap(o.self, a) < 3);
    if (buyer) {
      a.look = { x: buyer.self.x, z: buyer.self.z };
      a.face = turnTo(a, buyer.self);
      this.say(m, 'selling', 0.01);
    }
    a.gesture = close && p.aiming && p.weapon === 'gun' ? 'handsup' : close || buyer ? undefined : 'listen';
    if (close && m.glance <= 0) this.say(m, 'shop');
    if (close) m.glance = 20;
  }

  // ---------------------------------------------------------------- decisiones

  /** Qué hacer cuando no pasa nada. */
  private choose(m: Mind, p: Presence): void {
    const { traits } = m;
    const taken = new Set([...this.minds.values()].filter((o) => o !== m).map((o) => o.spot?.id));
    const free = (kind: SpotKind): Spot[] => this.places.spots.filter((s) => s.kind === kind && gap(s, m.self) < 45 && !taken.has(s.id));
    if (sleeping(p.hour) && !traits.owl) {
      // Varios pueden vivir en la misma casa.
      const homes = this.places.spots.filter((s) => s.kind === 'home').sort((a, b) => gap(a, m.self) - gap(b, m.self));
      if (homes.length > 0) {
        this.begin(m, homes[m.self.id % Math.min(3, homes.length)]!);
        return;
      }
    }
    if (m.friend) {
      this.start(m, 'follow', 999);
      return;
    }
    if (traits.jogger) {
      if (this.rnd() < 0.3) this.start(m, 'idle', 4 + this.rnd() * 4, 'stretch');
      else {
        this.start(m, 'stroll', 60);
        m.target = this.around(m, 30);
        this.say(m, 'jog', 0.3);
      }
      return;
    }
    if (m.chatRest <= 0 && this.rnd() < 0.2 + traits.chatty * 0.3) {
      const other = this.company(m);
      if (other) {
        this.start(m, 'meet', 14);
        this.start(other, 'meet', 14);
        m.partner = other;
        other.partner = m;
        return;
      }
    }
    // Sorteo con pesos entre pasear, mirar el móvil y lo que ofrezca el barrio.
    const options: { weight: number; go: () => void }[] = [
      { weight: 2.4, go: () => {
        this.start(m, 'stroll', 40);
        m.target = this.around(m);
      } },
      { weight: 0.9 * (JOBS[m.person.job].phone ?? 1), go: () => {
        const talking = this.rnd() < 0.45 || this.onRoad(m);
        this.start(m, 'phone', 7 + this.rnd() * 9, talking ? 'call' : 'phone');
        m.target = talking ? this.around(m) : null;
        if (talking) this.say(m, 'phone', 0.6);
      } },
    ];
    const seated = [...this.minds.values()].filter((o) => o.spot?.kind === 'bench').length;
    for (const kind of Object.keys(ACTIVITIES) as SpotKind[]) {
      const { weight, hours } = ACTIVITIES[kind];
      if (hours && (p.hour < hours[0] || p.hour > hours[1])) continue;
      // Nunca más de un tercio de la calle sentada a la vez.
      if (kind === 'bench' && seated * 3 >= this.minds.size - 2) continue;
      if (kind === 'counter' && m.self.bag) continue;
      const places = free(kind);
      if (places.length === 0) continue;
      const bias = m.self.bag && kind === 'home' ? 3 : 1;
      const likes = JOBS[m.person.job].likes?.[kind] ?? 1;
      if (likes > 0) options.push({ weight: weight * bias * likes, go: () => this.begin(m, places[Math.floor(this.rnd() * places.length)]!) });
    }
    let roll = this.rnd() * options.reduce((n, o) => n + o.weight, 0);
    for (const option of options) {
      roll -= option.weight;
      if (roll > 0) continue;
      option.go();
      return;
    }
  }

  private begin(m: Mind, spot: Spot): void {
    this.start(m, 'stay', 90);
    m.spot = spot;
  }

  /** Alguien cerca, desocupado y con ganas de hablar. */
  private company(m: Mind): Mind | null {
    let best: Mind | null = null;
    let bestDist = 13;
    for (const o of this.minds.values()) {
      if (o === m || !o.self.active || !o.self.alive || o.self.down > 0 || o.self.role !== 'civilian' || o.self.floor !== m.self.floor) continue;
      if (o.chatRest > 0 || o.traits.chatty < 0.25 || !(o.act === 'idle' || o.act === 'stroll' || (o.act === 'stay' && o.landed && o.spot?.kind === 'view')) || o.friend || o.talk) continue;
      const d = gap(o.self, m.self);
      if (d < bestDist) {
        bestDist = d;
        best = o;
      }
    }
    return best;
  }

  private onRoad(m: Mind): boolean {
    return m.self.floor === 0 && (this.places.road?.(m.self.x, m.self.z) ?? false);
  }

  /** La acera más cercana. */
  private curb(m: Mind): Vec2 {
    let best: Vec2 = m.self;
    let bestDist = Infinity;
    for (const p of this.places.strolls) {
      const d = gap(p, m.self);
      if (d >= bestDist) continue;
      bestDist = d;
      best = p;
    }
    return best;
  }

  /** Destino de paseo por las calles cercanas. */
  private around(m: Mind, least = 6): Vec2 {
    const { strolls } = this.places;
    let best: Vec2 = m.self;
    for (let i = 0; i < 12 && strolls.length > 0; i += 1) {
      best = strolls[Math.floor(this.rnd() * strolls.length)]!;
      const d = gap(best, m.self);
      if (d >= least && d < Math.max(30, least * 1.6)) break;
    }
    return { x: best.x, z: best.z };
  }

  /** Dónde ponerse a salvo: lejos del peligro y sin pasar por él. */
  private refuge(m: Mind): Vec2 {
    const a = m.self;
    const here = { x: m.threatX, z: m.threatZ };
    const away = turnTo(here, a);
    let best: Vec2 = { x: a.x + Math.sin(away) * 6, z: a.z + Math.cos(away) * 6 };
    let bestScore = -Infinity;
    const places: Vec2[] = [...this.places.strolls, ...this.places.spots.filter((s) => s.kind === 'home')];
    for (const place of places) {
      const run = gap(a, place);
      if (run < 5 || run > 45) continue;
      const cos = ((place.x - a.x) * Math.sin(away) + (place.z - a.z) * Math.cos(away)) / run;
      const score = Math.min(30, gap(here, place)) - run * 0.35 + cos * 9 + this.rnd() * 5 + ('kind' in place ? 5 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = place;
      }
    }
    return { x: best.x, z: best.z };
  }

  // ------------------------------------------------------------- herramientas

  private near(x: number, z: number, radius: number): Mind[] {
    const out: Mind[] = [];
    for (const m of this.minds.values()) {
      const a = m.self;
      if (a.active && a.alive && a.role === 'civilian' && a.down <= 0 && !a.fling && a.floor === 0 && Math.hypot(a.x - x, a.z - z) <= radius) out.push(m);
    }
    return out;
  }

  private threat(m: Mind, x: number, z: number): void {
    m.threatX = x;
    m.threatZ = z;
  }

  private release(m: Mind): void {
    if (m.partner) {
      const other = m.partner;
      m.partner = null;
      if (other.partner === m) {
        other.partner = null;
        if (other.act === 'meet' || other.act === 'chat') this.start(other, 'idle', 1);
      }
    }
    m.spot = null;
    m.self.pin = undefined;
    m.self.base = undefined;
  }

  private start(m: Mind, act: Act, left: number, gesture?: NpcAgent['gesture']): void {
    this.release(m);
    if (m.talk) {
      if (!ROUTINE.has(act) || act === 'stroll') m.self.say = undefined;
      m.talk = null;
    }
    const keep = act === 'help' ? m.target : null;
    m.act = act;
    m.age = 0;
    m.left = left;
    m.target = keep;
    m.landed = act === 'call' || act === 'fight';
    m.self.gesture = gesture;
    m.walker.reset();
    m.posing = undefined;
  }

  private say(m: Mind, kind: LineKind, chance = 1): void {
    const urgent = URGENT.has(kind);
    if ((m.hush > 0 && !urgent) || this.rnd() > chance) return;
    const lines = LINES[kind];
    m.self.say = { text: lines[Math.floor(this.rnd() * lines.length)]!, left: 2.4, loud: urgent };
    m.hush = 3.2 + this.rnd() * 2;
  }

  /** Frase propia, sin sorteo. */
  private tell(m: Mind, text: string): void {
    m.self.say = { text, left: 3.6, loud: false };
    m.hush = 4;
  }

  /** De vez en cuando comenta algo de lo suyo. */
  private mutter(m: Mind, chance: number): void {
    if (m.hush > 0 || m.talk || this.rnd() > chance) return;
    const { lines } = JOBS[m.person.job];
    this.tell(m, lines[Math.floor(this.rnd() * lines.length)]!);
    m.hush = 14;
  }

  private greeting(hour: number): LineKind {
    if (this.rnd() < 0.5) return 'greet';
    return hour < 6 || hour >= 21.5 ? 'greetNight' : hour < 13 ? 'greetMorning' : 'greetEvening';
  }

  /** Camina hacia el punto; true si ya está a menos de `near` metros. */
  private walk(m: Mind, to: Vec2, speed: number, dt: number, near = 0.35): boolean {
    if (gap(m.self, to) <= near) return true;
    const next = m.walker.next(this.grid, m.self, to, dt, 1.6, () => (this.searches -= 1) >= 0);
    m.self.goal = next ? { x: next.x, z: next.z, speed } : undefined;
    return false;
  }

  /** Se aparta del peligro sin correr. */
  private back(m: Mind, speed: number, dt: number): void {
    const a = m.self;
    if (!m.target || m.walker.lost || gap(a, m.target) < 0.6) m.target = this.refuge(m);
    this.walk(m, m.target, speed, dt);
  }
}
