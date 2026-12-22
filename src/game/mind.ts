import type { Vec2 } from '../core/geom';
import { Walker, type PathGrid } from '../core/path';
import { mulberry32 } from '../core/rng';
import type { ZoneDef } from '../world/zone';
import type { CrimeKind } from './crime';
import { LINES, TALKS, TALKS_AFTER, type LineKind } from './lines';
import type { NpcAgent, NpcManager } from './npc';

/** Sitio en el que la gente se para: banco, vistas, escaparate o casa. */
export interface Spot extends Vec2 {
  id: string;
  kind: 'bench' | 'view' | 'home';
  /** Rumbo al que se mira estando ahí. */
  face: number;
  /** Punto libre delante del banco, por donde se llega. */
  front?: Vec2;
}

/** Sitios de una zona: dos plazas por banco, puntos con vistas y las bocacalles por las que se va a casa. */
export function crowdSpots(zone: Pick<ZoneDef, 'benches' | 'views' | 'policeEntries'>): Spot[] {
  const spots: Spot[] = [];
  zone.benches.forEach((b, i) => {
    const sin = Math.sin(b.angle);
    const cos = Math.cos(b.angle);
    const at = (x: number, z: number): Vec2 => ({ x: b.x + x * cos + z * sin, z: b.z - x * sin + z * cos });
    for (const side of [-0.45, 0.45]) {
      spots.push({ id: `bench-${i}${side < 0 ? 'a' : 'b'}`, kind: 'bench', face: b.angle, ...at(side, -0.02), front: at(side, 0.62) });
    }
  });
  zone.views.forEach((v, i) => spots.push({ id: `view-${i}`, kind: 'view', x: v.x, z: v.z, face: v.angle }));
  zone.policeEntries.forEach((h, i) => spots.push({ id: `home-${i}`, kind: 'home', x: h.x, z: h.z, face: 0 }));
  return spots;
}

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

/** Carácter: cada rasgo va de 0 a 1 y no cambia mientras viva esa persona. */
export interface Traits {
  brave: number;
  temper: number;
  curious: number;
  chatty: number;
  /** Trasnocha. */
  owl: boolean;
  pace: number;
}

export type Act =
  | 'idle' | 'stroll' | 'visit' | 'sit' | 'phone' | 'meet' | 'chat' | 'home'
  | 'watch' | 'film' | 'avoid' | 'confront' | 'fight' | 'flee' | 'cower' | 'handsup' | 'call' | 'help' | 'scold';

/** Actos que un susto menor no interrumpe. */
const SERIOUS: ReadonlySet<Act> = new Set(['fight', 'flee', 'cower', 'handsup', 'call']);

/** Vida corriente: cualquier cosa importante la interrumpe. */
const ROUTINE: ReadonlySet<Act> = new Set(['idle', 'stroll', 'visit', 'sit', 'phone', 'meet', 'chat', 'home']);

export interface Mind {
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
  talk: readonly string[];
  line: number;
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

/** Carácter de una persona a partir de su número. */
export function traitsOf(seed: number): Traits {
  const rnd = mulberry32(seed * 7919 + 13);
  rnd();
  return { brave: rnd(), temper: rnd(), curious: rnd(), chatty: rnd(), owl: rnd() < 0.25, pace: 1.15 + rnd() * 0.55 };
}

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

  constructor(
    private readonly npcs: NpcManager,
    private readonly grid: PathGrid,
    private readonly spots: readonly Spot[],
    private readonly hooks: CrowdHooks,
    seed = 5,
  ) {
    this.rnd = mulberry32(seed);
  }

  mind(a: NpcAgent): Mind {
    let m = this.minds.get(a);
    if (!m) {
      this.people += 1;
      m = {
        traits: traitsOf(a.id), act: 'idle', age: 0, left: this.rnd() * 2, spot: null, partner: null, self: a, grudge: 0, fear: 0,
        threatX: 0, threatZ: 0, mustCall: false, sees: false, sense: this.rnd() * 0.3, hush: 0, health: a.health, blow: 0, landed: true,
        knownDown: new Set(), talk: [], line: -1, glance: 0, chatRest: this.rnd() * 12, walker: new Walker(), target: null, wasDown: false, posing: undefined,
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

  /** El jugador saluda: contesta la persona más cercana. */
  greeted(p: Presence): NpcAgent | null {
    const m = this.near(p.x, p.z, 4).filter((n) => !SERIOUS.has(n.act)).sort((a, b) => gap(a.self, p) - gap(b.self, p))[0];
    if (!m) return null;
    m.hush = 0;
    m.glance = 2.5;
    m.self.look = { x: p.x, z: p.z };
    if (m.fear > 0) {
      this.threat(m, p.x, p.z);
      this.say(m, 'recognise');
      this.start(m, 'avoid', 5);
    } else if (m.grudge > 0.5) {
      this.say(m, 'annoyed');
      m.grudge = Math.max(0, m.grudge - 0.25);
    } else {
      this.say(m, this.greeting(p.hour));
      if (m.act === 'idle' || m.act === 'stroll') this.start(m, 'idle', 2.5, 'wave');
      m.grudge = Math.max(0, m.grudge - 0.25);
    }
    return m.self;
  }

  // -------------------------------------------------------------------- bucle

  update(dt: number, p: Presence): void {
    if (dt <= 0) return;
    this.calm += dt;
    this.searches = 1;
    this.incidents = this.incidents.filter((i) => (i.age += dt) < 75);
    for (const a of this.npcs.agents) {
      if (a.role === 'police' || a.temporary) continue;
      if (a.role === 'clerk') {
        if (a.active && a.alive) this.attend(this.mind(a), p, dt);
        continue;
      }
      const m = this.mind(a);
      if (a.away) {
        // Vuelve por la mañana, si no hay nadie mirando.
        if (!sleeping(p.hour) && gap(a, p) > 9) {
          a.away = false;
          this.start(m, 'idle', this.rnd() * 6);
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
    this.people += 1;
    Object.assign(m, { traits: traitsOf(m.self.id + this.people * 31), grudge: 0, fear: 0, mustCall: false, health: 100, wasDown: false });
    m.knownDown.clear();
    this.start(m, 'idle', 1);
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
    a.behavior = SERIOUS.has(m.act) && m.act !== 'fight' ? 'flee' : 'patrol';
  }

  // -------------------------------------------------------------- percepción

  /** Cosas que duelen o que no se pueden pasar por alto. */
  private feel(m: Mind, p: Presence, dist: number): void {
    const a = m.self;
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
    // Miradas de paso y algún saludo.
    if (dist < 3.6 && m.glance <= -6 && !p.inCar) {
      m.glance = 1.2 + this.rnd() * 1.4;
      a.look = { x: p.x, z: p.z };
      if (m.traits.chatty > 0.45 && m.grudge < 0.3) this.say(m, this.greeting(p.hour), 0.5);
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
        if (this.walk(m, m.target!, m.traits.pace, dt) || m.left <= 0 || m.walker.lost) this.start(m, 'idle', 0.4 + this.rnd() * 2.5);
        return;
      case 'visit':
      case 'home': {
        const spot = m.spot!;
        if (!m.landed) {
          if (this.walk(m, spot, m.traits.pace, dt)) {
            m.landed = true;
            m.left = m.act === 'home' ? 20 : 6 + this.rnd() * 12;
            a.gesture = m.act === 'home' ? undefined : this.rnd() < 0.5 ? 'hips' : 'listen';
          } else if (m.walker.lost) this.start(m, 'idle', 2);
          return;
        }
        a.face = spot.face;
        if (m.act === 'home' && dist > 9) {
          a.away = true;
          this.release(m);
          return;
        }
        if (m.left <= 0) this.choose(m, p);
        return;
      }
      case 'sit': {
        const spot = m.spot!;
        const front = spot.front ?? spot;
        if (!m.landed) {
          if (this.walk(m, front, m.traits.pace, dt)) {
            m.landed = true;
            m.age = 0;
            m.left = 18 + this.rnd() * 30;
          } else if (m.walker.lost) this.start(m, 'idle', 2);
          return;
        }
        // Se da la vuelta, se sienta y, al acabar, se levanta.
        const down = Math.min(1, m.age / 0.7, Math.max(0, m.left / 0.6));
        a.face = spot.face;
        a.pin = { x: front.x + (spot.x - front.x) * down, z: front.z + (spot.z - front.z) * down };
        a.gesture = m.left > 0.6 ? 'sit' : undefined;
        if (m.left <= 0) this.start(m, 'idle', 0.5);
        return;
      }
      case 'meet': {
        const other = m.partner;
        if (!other || other.partner !== m || m.left <= 0 || m.walker.lost) {
          this.start(m, 'idle', 1);
          return;
        }
        a.look = { x: other.self.x, z: other.self.z };
        if (gap(a, other.self) > 1.25) {
          this.walk(m, other.self, m.traits.pace, dt, 1.15);
          return;
        }
        const talks = this.calm < 120 ? TALKS_AFTER : TALKS;
        const talk = talks[Math.floor(this.rnd() * talks.length)]!;
        const seconds = 1 + talk.length * TALK_LINE_S + this.rnd() * 9;
        m.partner = null;
        other.partner = null;
        for (const each of [m, other]) {
          this.start(each, 'chat', seconds);
          each.partner = each === m ? other : m;
          each.talk = talk;
          each.line = -1;
          each.landed = each === m;
        }
        return;
      }
      case 'chat': {
        const other = m.partner;
        if (!other || other.act !== 'chat' || m.left <= 0) {
          m.chatRest = 25 + this.rnd() * 30;
          this.start(m, 'idle', 0.8, this.rnd() < 0.5 ? 'wave' : undefined);
          return;
        }
        a.face = turnTo(a, other.self);
        a.look = { x: other.self.x, z: other.self.z };
        // `landed` marca a quien empezó: habla en las frases pares.
        const line = Math.floor((m.age - 0.4) / TALK_LINE_S);
        const mine = line >= 0 && (line % 2 === 0) === m.landed;
        a.gesture = mine ? 'talk' : m.traits.temper > 0.5 ? 'listen' : undefined;
        if (line !== m.line) {
          m.line = line;
          if (mine && line < m.talk.length) a.say = { text: m.talk[line]!, left: TALK_LINE_S - 0.2, loud: false };
        }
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
        if (this.walk(m, m.target, FLEE_SPEED * (0.9 + m.traits.brave * 0.15), dt)) m.left = Math.min(m.left, 0.3);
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
    a.gesture = close && p.aiming && p.weapon === 'gun' ? 'handsup' : close ? undefined : 'listen';
    if (close && m.glance <= 0) this.say(m, 'shop');
    if (close) m.glance = 20;
  }

  // ---------------------------------------------------------------- decisiones

  /** Qué hacer cuando no pasa nada. */
  private choose(m: Mind, p: Presence): void {
    const a = m.self;
    if (sleeping(p.hour) && !m.traits.owl) {
      const homes = this.spots.filter((s) => s.kind === 'home');
      if (homes.length > 0) {
        this.start(m, 'home', 90);
        m.spot = homes[a.id % homes.length]!;
        m.landed = false;
        return;
      }
    }
    const taken = new Set([...this.minds.values()].filter((o) => o !== m).map((o) => o.spot?.id));
    const free = (kind: Spot['kind']): Spot[] => this.spots.filter((s) => s.kind === kind && !taken.has(s.id));
    const roll = this.rnd();
    if (roll < 0.2 + m.traits.chatty * 0.3 && m.chatRest <= 0) {
      const other = this.company(m);
      if (other) {
        this.start(m, 'meet', 14);
        this.start(other, 'meet', 14);
        m.partner = other;
        other.partner = m;
        return;
      }
    }
    const pick = this.rnd();
    // Nunca más de un tercio de la calle sentada a la vez.
    const seated = [...this.minds.values()].filter((o) => o.act === 'sit').length;
    const seats = seated * 3 < this.minds.size - 2 ? free('bench') : [];
    const views = free('view');
    if (pick < 0.16 && seats.length > 0) {
      this.start(m, 'sit', 60);
      m.spot = seats[Math.floor(this.rnd() * seats.length)]!;
      m.landed = false;
    } else if (pick < 0.42 && views.length > 0) {
      this.start(m, 'visit', 60);
      m.spot = views[Math.floor(this.rnd() * views.length)]!;
      m.landed = false;
    } else if (pick < 0.6) {
      const talking = this.rnd() < 0.45;
      this.start(m, 'phone', 7 + this.rnd() * 9, talking ? 'call' : 'phone');
      m.target = talking ? this.around(m) : null;
      if (talking) this.say(m, 'phone', 0.6);
    } else {
      this.start(m, 'stroll', 40);
      m.target = this.around(m);
    }
  }

  /** Alguien cerca, desocupado y con ganas de hablar. */
  private company(m: Mind): Mind | null {
    let best: Mind | null = null;
    let bestDist = 13;
    for (const o of this.minds.values()) {
      if (o === m || !o.self.active || !o.self.alive || o.self.down > 0 || o.self.role !== 'civilian' || o.self.floor !== m.self.floor) continue;
      if (o.chatRest > 0 || o.traits.chatty < 0.25 || !(o.act === 'idle' || o.act === 'stroll' || (o.act === 'visit' && o.landed))) continue;
      const d = gap(o.self, m.self);
      if (d < bestDist) {
        bestDist = d;
        best = o;
      }
    }
    return best;
  }

  /** Destino de paseo: un punto de la ruta propia o de la de otro vecino. */
  private around(m: Mind): Vec2 {
    const own = m.self.waypoints;
    const routes = this.rnd() < 0.6 || own.length === 0
      ? this.npcs.agents.filter((o) => o.role === 'civilian' && o.waypoints.length > 0).map((o) => o.waypoints)
      : [own];
    const route = routes[Math.floor(this.rnd() * routes.length)] ?? own;
    const point = route[Math.floor(this.rnd() * route.length)] ?? m.self;
    return { x: point.x + (this.rnd() - 0.5) * 1.6, z: point.z + (this.rnd() - 0.5) * 1.6 };
  }

  /** Dónde ponerse a salvo: lejos del peligro y sin pasar por él. */
  private refuge(m: Mind): Vec2 {
    const a = m.self;
    const here = { x: m.threatX, z: m.threatZ };
    const away = turnTo(here, a);
    let best: Vec2 = { x: a.x + Math.sin(away) * 6, z: a.z + Math.cos(away) * 6 };
    let bestScore = -Infinity;
    const places: Vec2[] = [...this.spots.map((s) => s.front ?? s), ...this.npcs.agents.flatMap((o) => (o.role === 'civilian' ? o.waypoints : []))];
    for (const place of places) {
      const run = gap(a, place);
      if (run < 5) continue;
      const cos = ((place.x - a.x) * Math.sin(away) + (place.z - a.z) * Math.cos(away)) / run;
      const score = Math.min(30, gap(here, place)) - run * 0.35 + cos * 9 + this.rnd() * 5;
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
  }

  private start(m: Mind, act: Act, left: number, gesture?: NpcAgent['gesture']): void {
    this.release(m);
    if (m.act === 'chat' && act !== 'chat') m.self.say = undefined;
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
