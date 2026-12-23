import type { Vec2 } from '../core/geom';
import { mulberry32 } from '../core/rng';
import type { Act, Mind, Presence } from './mind';
import type { NpcAgent } from './npc';
import type { Places } from './places';

/**
 * Sucesos de la calle que solo pasan a ciertas horas: de noche, borrachos, peleas
 * y quien prueba cerraduras; de día, lotería, turistas perdidos y repartidores.
 * Un suceso nuevo es una entrada en `SCENES` y su función.
 */
export type SceneKind = 'borracho' | 'pelea' | 'merodeador' | 'loteria' | 'turista' | 'reparto';

interface SceneDef {
  /** De qué hora a qué hora; si la segunda es menor, pasa por medianoche. */
  hours: readonly [number, number];
  weight: number;
  /** Protagonistas que hacen falta. */
  cast: 1 | 2;
  suits?(m: Mind): boolean;
  /** Segundos que dura como mucho. */
  seconds: number;
}

export const SCENES: Record<SceneKind, SceneDef> = {
  borracho: { hours: [22, 5.5], weight: 1.3, cast: 1, seconds: 110 },
  pelea: { hours: [21.5, 5], weight: 1, cast: 2, suits: (m) => !m.traits.elder, seconds: 60 },
  merodeador: { hours: [23.5, 5], weight: 0.8, cast: 1, suits: (m) => !m.traits.elder, seconds: 80 },
  loteria: { hours: [9.5, 20], weight: 0.9, cast: 1, seconds: 100 },
  turista: { hours: [10, 20.5], weight: 1, cast: 1, seconds: 70 },
  reparto: { hours: [8, 15], weight: 1, cast: 1, suits: (m) => m.person.service === 'cartero', seconds: 80 },
};

/** ¿Puede pasar a esa hora? */
export function sceneOpen(kind: SceneKind, hour: number): boolean {
  const [from, to] = SCENES[kind].hours;
  return from < to ? hour >= from && hour < to : hour >= from || hour < to;
}

/** Lo que la calle deja hacer a un suceso. */
export interface SceneStage {
  minds: ReadonlyMap<NpcAgent, Mind>;
  places(): Places;
  near(x: number, z: number, radius: number): Mind[];
  /** Agente de policía a menos de `radius` metros. */
  police(at: Vec2, radius: number): NpcAgent | null;
  sees(from: NpcAgent, x: number, z: number): boolean;
  start(m: Mind, act: Act, left: number, gesture?: NpcAgent['gesture']): void;
  tell(m: Mind, text: string, loud?: boolean): void;
  walk(m: Mind, to: Vec2, speed: number, dt: number, near?: number): boolean;
  around(m: Mind, least?: number): Vec2;
  /** Echa a correr alejándose de un punto. */
  scare(m: Mind, from: Vec2): void;
  goIndoors(m: Mind, seconds: number): void;
  /** Saca de casa a alguien donde no se le vea aparecer. */
  fetch(p: Presence): Mind | null;
}

interface Scene {
  kind: SceneKind;
  cast: Mind[];
  crowd: Mind[];
  age: number;
  step: string;
  /** Segundos en el paso actual y los que faltan para lo siguiente que ocurra. */
  since: number;
  next: number;
  /** Veces que ha pasado lo que se repite: golpes, voces, ventas. */
  count: number;
  target: Vec2 | null;
  other: Mind | null;
  landing: { on: Mind; by: Mind; left: number } | null;
}

export const SCENE_LINES = {
  sing: ['♪ Asturias, patria querida… ♪', '♪ Clavelitos… ♪', '♪ ¡Ay, Carmela, ay, Carmela! ♪', '¡La última, y nos vamos!'],
  tipsy: ['Hip…', '¿Quién ha movido la calle?', 'Esa farola me está mirando.', 'Yo controlo, ¿eh? Controlo.', 'Mi casa estaba por aquí…'],
  mate: ['¡Tú sí que eres un amigo!', 'Te quiero, tío… hip.', '¿Tú sabes dónde vivo yo?'],
  tut: ['Vete a dormir la mona.', 'Vaya cogorza lleva.', '¡Que son las tantas!'],
  insults: ['¿Qué has dicho de mi hermana?', '¡Lo que has oído!', '¡Repítelo!', '¡Me debes cincuenta euros!', '¡A mí no me chilles!', '¡Pues ven a cobrarlos!'],
  onlookers: ['¡Dejadlo ya!', '¡Que os vais a matar!', '¡Separadlos!', '¡Que hay gente durmiendo!'],
  pry: ['Vamos, vamos…', 'Chsss…', 'Esta cede seguro.'],
  lottery: ['¡Llevo el 34.507!', '¡Para hoy, el gordo para hoy!', '¡El que no juega no gana!', '¡Me quedan dos, señores!'],
  buys: ['Deme uno, a ver si hay suerte.', 'Venga, el que acabe en siete.', 'Hoy no, gracias.'],
  lost: ['Esta plaza no sale en el plano…', '¿Norte es para allá?', 'Juraría que ya he pasado por aquí.'],
  asks: ['Perdone, ¿la Plaza Mayor?', 'Disculpe, ¿el Arco de la Estrella?', '¿Me puede ayudar? Me he perdido.'],
  directs: ['Todo recto y luego a la izquierda.', 'Está ahí mismo, no tiene pérdida.', 'Baje la calle y lo verá.'],
  parcel: ['¡Paquete!', '¿Hay alguien?', '¡Reparto!'],
} as const;

/** Vida corriente que se puede dejar para meterse en un suceso. */
const SPARE: ReadonlySet<Act> = new Set(['idle', 'stroll', 'phone', 'stay']);
const FIRST_S = 22;
/** De los principales, cuántos metros como mucho hasta el jugador. */
const REACH_M = 34;
const MOB = 4;

const gap = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);
const turnTo = (from: Vec2, to: Vec2): number => Math.atan2(to.x - from.x, to.z - from.z);

export class Scenes {
  current: Scene | null = null;
  private wait: number;
  private last: SceneKind | null = null;
  private readonly rnd: () => number;

  constructor(private readonly stage: SceneStage, seed: number) {
    this.rnd = mulberry32(seed * 31 + 7);
    this.wait = FIRST_S + this.rnd() * 20;
  }

  private any<T>(list: readonly T[]): T {
    return list[Math.floor(this.rnd() * list.length)]!;
  }

  /** Reparte los sucesos. `quiet`: sin tiros ni persecuciones de por medio. */
  update(dt: number, p: Presence, quiet: boolean): void {
    const s = this.current;
    if (s) {
      this.run(s, dt, p);
      return;
    }
    if (!quiet || (this.wait -= dt) > 0) return;
    this.wait = 12;
    const open = (Object.keys(SCENES) as SceneKind[]).filter((k) => k !== this.last && sceneOpen(k, p.hour));
    let roll = this.rnd() * open.reduce((n, k) => n + SCENES[k].weight, 0);
    const kind = open.find((k) => (roll -= SCENES[k].weight) <= 0);
    if (kind) this.begin(kind, p);
  }

  /** Pone en marcha un suceso, con quien se le diga o con quien esté libre cerca. */
  begin(kind: SceneKind, p: Presence, chosen: readonly Mind[] = []): boolean {
    this.finish();
    const def = SCENES[kind];
    const cast = [...chosen];
    const free = [...this.stage.minds.values()].filter((m) => this.spare(m) && (kind === 'reparto' || !m.person.service) && !cast.includes(m) && gap(m.self, p) < REACH_M && gap(m.self, p) > 5 && (def.suits?.(m) ?? true));
    while (cast.length < def.cast) {
      const lead = cast[0];
      // El segundo, el que esté más a mano del primero.
      if (lead) free.sort((a, b) => gap(a.self, lead.self) - gap(b.self, lead.self));
      const m = free.splice(lead ? 0 : Math.floor(this.rnd() * free.length), 1)[0] ?? (kind === 'reparto' ? null : this.stage.fetch(p));
      if (!m || cast.includes(m)) return false;
      cast.push(m);
    }
    const target = this.goalOf(kind, cast[0]!, p);
    if (target === undefined) return false;
    for (const m of cast) this.stage.start(m, 'scene', 999);
    this.current = { kind, cast, crowd: [], age: 0, step: 'go', since: 0, next: 1.5, count: 0, target, other: null, landing: null };
    this.last = kind;
    if (kind === 'reparto') cast[0]!.self.bag = true;
    return true;
  }

  private spare(m: Mind): boolean {
    const a = m.self;
    return a.resident === true && a.active && a.alive && !a.away && a.down <= 0 && !a.seat && a.floor === 0 && !m.talk && !m.friend && !m.mustCall && !m.traits.jogger && m.posing === undefined && SPARE.has(m.act) && !(m.act === 'stay' && m.landed);
  }

  /** Puerta de una casa, para llamar o forzarla; `undefined` si no hay adónde ir. */
  private goalOf(kind: SceneKind, m: Mind, p: Presence): Vec2 | null | undefined {
    if (kind !== 'merodeador' && kind !== 'reparto') return null;
    const { spots } = this.stage.places();
    const homes = new Set(spots.filter((s) => s.kind === 'home').map((s) => s.id.slice(5)));
    const doors = spots.filter((s) => s.kind === 'sweep' && homes.has(s.id.slice(6)) && gap(s, m.self) < 55 && (kind === 'reparto' || gap(s, p) > 9));
    const spot = doors.sort((a, b) => gap(a, p) - gap(b, p))[Math.floor(this.rnd() * Math.min(2, doors.length))];
    if (!spot) return undefined;
    const home = spots.find((s) => s.id === `home-${spot.id.slice(6)}`)!;
    const d = gap(spot, home);
    // Lo justo para llegar a la hoja sin que se le abra, como a quien tiene llave.
    return { x: spot.x + ((home.x - spot.x) / d) * 0.06, z: spot.z + ((home.z - spot.z) / d) * 0.06 };
  }

  /** Cada uno vuelve a lo suyo. */
  finish(): void {
    const s = this.current;
    if (!s) return;
    this.current = null;
    this.wait = 40 + this.rnd() * 50;
    for (const m of [...s.cast, ...s.crowd]) if (this.playing(m)) this.stage.start(m, 'idle', 0.5 + this.rnd() * 2);
  }

  private playing(m: Mind): boolean {
    return m.act === 'scene' && m.self.alive && this.stage.minds.get(m.self) === m;
  }

  private go(s: Scene, step: string, next = 0): void {
    s.step = step;
    s.since = 0;
    s.next = next;
  }

  private run(s: Scene, dt: number, p: Presence): void {
    s.age += dt;
    s.since += dt;
    s.next -= dt;
    s.crowd = s.crowd.filter((m) => this.playing(m));
    if (s.age > SCENES[s.kind].seconds || !s.cast.every((m) => this.playing(m))) {
      this.finish();
      return;
    }
    if (s.kind === 'pelea') this.brawl(s, dt, p);
    if (s.kind === 'merodeador') {
      const [m] = s.cast as [Mind];
      const cop = this.stage.police(m.self, 11);
      const caught = p.alive && !p.inCar && p.floor === 0 && m.sees && gap(p, m.self) < 5.5 && s.step === 'work';
      if (cop || caught) {
        this.stage.tell(m, cop ? '¡La poli!' : '¡Yo no estaba haciendo nada!', true);
        this.stage.scare(m, cop ?? p);
        this.finish();
      }
    }
  }

  /** Lo que hace cada participante en cada fotograma. */
  perform(m: Mind, p: Presence, dt: number): void {
    const s = this.current;
    if (!s || !(s.cast.includes(m) || s.crowd.includes(m))) {
      this.stage.start(m, 'idle', 0.5);
      return;
    }
    if (s.crowd.includes(m)) this.look(s, m, dt);
    else if (s.kind === 'pelea') this.brawler(s, m, dt);
    else if (s.kind === 'borracho') this.drunk(s, m, p, dt);
    else if (s.kind === 'merodeador') this.prowl(s, m, dt);
    else if (s.kind === 'reparto') this.deliver(s, m, dt);
    else if (s.kind === 'loteria') this.hawk(s, m, dt);
    else this.lost(s, m, p, dt);
  }

  // ------------------------------------------------------------------ de noche

  private drunk(s: Scene, m: Mind, p: Presence, dt: number): void {
    const a = m.self;
    a.gesture = 'tipsy';
    const near = p.alive && !p.inCar && p.floor === 0 && p.weapon === 'none' && gap(a, p) < 4.5 && m.sees;
    if (s.step === 'go') {
      if (!s.target || m.walker.lost || gap(a, s.target) < 1) s.target = this.stage.around(m, 8);
      this.stage.walk(m, s.target, 0.8, dt, 0.8);
      if (a.goal) {
        // No hay manera de ir recto.
        const heading = turnTo(a, a.goal) + Math.sin(s.age * 1.5) * 0.75 + Math.sin(s.age * 0.6) * 0.3;
        a.goal = { x: a.x + Math.sin(heading) * 1.2, z: a.z + Math.cos(heading) * 1.2, speed: 0.6 + 0.3 * Math.sin(s.age * 2.3) };
      }
      if (s.next > 0) return;
      s.count += 1;
      if (s.count % 4 === 3) {
        // Tropieza con sus propios pies.
        a.down = 2.6;
        a.hit = { dx: Math.sin(m.heading), dz: Math.cos(m.heading), force: 0.8, count: (a.hit?.count ?? 0) + 1 };
        s.next = 5;
        return;
      }
      this.go(s, 'halt', 3 + this.rnd() * 2);
      const pal = near && s.count > 1;
      this.stage.tell(m, this.any(pal ? SCENE_LINES.mate : this.rnd() < 0.45 ? SCENE_LINES.sing : SCENE_LINES.tipsy), !pal && this.rnd() < 0.5);
      const other = this.stage.near(a.x, a.z, 7).find((o) => o !== m && SPARE.has(o.act) && !o.talk);
      if (other) {
        other.self.look = { x: a.x, z: a.z };
        other.glance = 2;
        this.stage.tell(other, this.any(SCENE_LINES.tut));
      }
      return;
    }
    if (near) {
      a.look = { x: p.x, z: p.z };
      a.face = turnTo(a, p);
    }
    a.gesture = s.since > 1.6 ? 'drink' : 'tipsy';
    if (s.next <= 0) this.go(s, 'go', 6 + this.rnd() * 5);
  }

  private prowl(s: Scene, m: Mind, dt: number): void {
    const a = m.self;
    const door = s.target!;
    if (s.step === 'go') {
      a.gesture = undefined;
      if (m.walker.lost) this.finish();
      else if (this.stage.walk(m, door, 1.5, dt)) {
        this.go(s, 'work', 2);
        this.stage.tell(m, this.any(SCENE_LINES.pry));
      }
      return;
    }
    // Hurga en la cerradura y mira a un lado y a otro.
    const home = this.stage.places().spots.filter((o) => o.kind === 'home').sort((x, y) => gap(x, door) - gap(y, door))[0]!;
    a.face = turnTo(a, home);
    const peek = s.since % 4.4 > 3;
    a.gesture = peek ? undefined : 'pry';
    if (peek) {
      const side = a.face + (Math.floor(s.since / 4.4) % 2 ? 1.2 : -1.2);
      a.look = { x: a.x + Math.sin(side) * 3, z: a.z + Math.cos(side) * 3 };
    }
    if (s.since < 24) return;
    // Lo ha conseguido.
    this.stage.goIndoors(m, 70);
    this.finish();
  }

  /** Dirige la pelea: palabras, golpes, mirones y final. */
  private brawl(s: Scene, dt: number, p: Presence): void {
    const [a, b] = s.cast as [Mind, Mind];
    const mid = { x: (a.self.x + b.self.x) / 2, z: (a.self.z + b.self.z) / 2 };
    if (s.landing && (s.landing.left -= dt) <= 0) {
      const { on, by } = s.landing;
      s.landing = null;
      const d = gap(on.self, by.self) || 1;
      const dx = (on.self.x - by.self.x) / d;
      const dz = (on.self.z - by.self.z) / d;
      s.count += 1;
      const last = s.count >= 9 && this.rnd() < 0.4;
      on.self.hit = { dx, dz, force: last ? 1 : 0.35, count: (on.self.hit?.count ?? 0) + 1 };
      if (last) {
        on.self.down = 4.5;
        s.other = on;
        this.go(s, 'over');
        this.stage.tell(by, '¡Y no vuelvas!', true);
      }
    }
    const cop = this.stage.police(mid, 10);
    if (cop && s.step !== 'over' && s.step !== 'go') {
      this.stage.tell(a, '¡La policía, corre!', true);
      this.stage.scare(a, cop);
      this.stage.scare(b, cop);
      this.finish();
      return;
    }
    if (s.step === 'go') {
      if (gap(a.self, b.self) < 1.35) this.go(s, 'words', 0);
      else if (a.walker.lost || b.walker.lost || s.since > 25) this.finish();
      return;
    }
    if (s.step === 'words') {
      if (s.next <= 0) {
        s.next = 1.9;
        this.stage.tell(s.count % 2 ? b : a, SCENE_LINES.insults[(s.count + (Math.floor(s.age) % 2) * 2) % SCENE_LINES.insults.length]!, true);
        s.count += 1;
      }
      if (s.count > 4) {
        s.count = 0;
        this.go(s, 'fight', 0.4);
      }
    } else if (s.step === 'fight') {
      // Quien se mete en medio, con las manos vacías, los separa.
      if (p.alive && !p.inCar && p.floor === 0 && p.weapon === 'none' && gap(p, mid) < 0.75) {
        this.stage.tell(a, '¡Vale, vale, ya está!');
        this.stage.tell(b, 'Te has librado…');
        for (const m of [a, b]) {
          m.rapport += 1;
          this.stage.start(m, 'stroll', 30);
          m.target = this.stage.around(m, 10);
        }
        this.finish();
        return;
      }
      if (s.next <= 0 && !s.landing && gap(a.self, b.self) < 1.4) {
        s.next = 0.65 + this.rnd() * 0.7;
        const by = this.rnd() < 0.5 ? a : b;
        by.self.strikes = (by.self.strikes ?? 0) + 1;
        s.landing = { on: by === a ? b : a, by, left: 0.2 };
      }
    }
    // Se va juntando gente.
    if (s.step !== 'over' && s.crowd.length < MOB && this.rnd() < dt * 1.4) {
      const m = this.stage.near(mid.x, mid.z, 12).find((o) => !s.cast.includes(o) && !s.crowd.includes(o) && this.spare(o) && this.stage.sees(o.self, mid.x, mid.z));
      if (m) {
        this.stage.start(m, 'scene', 999);
        s.crowd.push(m);
        this.stage.tell(m, this.any(SCENE_LINES.onlookers), true);
      }
    }
  }

  private brawler(s: Scene, m: Mind, dt: number): void {
    const a = m.self;
    const other = s.cast[0] === m ? s.cast[1]! : s.cast[0]!;
    const d = gap(a, other.self);
    a.look = { x: other.self.x, z: other.self.z };
    if (s.step === 'over') {
      a.gesture = undefined;
      if (m === s.other) {
        // Se levanta y se va mascullando.
        this.stage.tell(m, 'Esto no queda así…');
        this.finish();
      } else if (s.since > 1.4) {
        m.target ??= this.stage.around(m, 14);
        this.stage.walk(m, m.target, 1.7, dt);
      } else {
        a.face = turnTo(a, other.self);
        a.gesture = 'fist';
      }
      return;
    }
    a.face = turnTo(a, other.self);
    if (s.step === 'go') {
      a.gesture = undefined;
      this.stage.walk(m, other.self, 1.6, dt, 1.2);
      return;
    }
    m.feels = 'angry';
    if (s.step === 'words') a.gesture = (s.count % 2 === 1) === (s.cast[0] === m) ? (Math.floor(s.age / 2) % 2 ? 'fist' : 'point') : 'hips';
    else a.gesture = 'guard';
    if (d > 1.1) this.stage.walk(m, other.self, 1.3, dt, 0.95);
    else if (d < 0.7) a.nudge = { x: ((a.x - other.self.x) / (d || 1)) * dt, z: ((a.z - other.self.z) / (d || 1)) * dt };
  }

  private look(s: Scene, m: Mind, dt: number): void {
    const a = m.self;
    const at = s.cast[0]!.self;
    const d = gap(a, at);
    a.face = turnTo(a, at);
    a.look = { x: at.x, z: at.z };
    a.gesture = m.traits.curious > 0.55 ? 'film' : m.traits.temper > 0.5 ? 'point' : 'hips';
    if (d > 5.5) {
      a.gesture = undefined;
      this.stage.walk(m, at, 1.7, dt, 4.6);
    }
    if (m.hush <= 0 && this.rnd() < dt * 0.12) this.stage.tell(m, this.any(SCENE_LINES.onlookers), true);
  }

  // -------------------------------------------------------------------- de día

  /** Pregona y le vende un décimo a quien pilla cerca. */
  private hawk(s: Scene, m: Mind, dt: number): void {
    const a = m.self;
    if (s.step === 'go') {
      a.gesture = undefined;
      if (!s.target || m.walker.lost || gap(a, s.target) < 1) s.target = this.stage.around(m, 8);
      this.stage.walk(m, s.target, 0.95, dt, 0.8);
      if (s.next > 0) return;
      this.go(s, 'cry', 2.8);
      this.stage.tell(m, this.any(SCENE_LINES.lottery), true);
      const buyer = this.stage.near(a.x, a.z, 6).find((o) => o !== m && this.spare(o));
      if (buyer) {
        this.stage.start(buyer, 'scene', 999);
        s.crowd = [];
        s.other = buyer;
        s.cast = [m, buyer];
      }
      return;
    }
    const buyer = s.cast[1];
    if (m === buyer) {
      a.face = turnTo(a, s.cast[0]!.self);
      a.gesture = undefined;
      if (this.stage.walk(m, s.cast[0]!.self, 1.4, dt, 1.15) && s.step === 'cry') {
        this.go(s, 'sell', 3.4);
        this.stage.tell(m, this.any(SCENE_LINES.buys));
      }
      return;
    }
    a.gesture = s.step === 'sell' ? 'talk' : 'wave';
    if (buyer) a.face = turnTo(a, buyer.self);
    if (s.next > (buyer && s.step === 'cry' ? -5 : 0)) return;
    if (buyer) this.stage.start(buyer, 'idle', 1);
    s.cast = [m];
    this.go(s, 'go', 6 + this.rnd() * 6);
  }

  /** Mira el plano, no se aclara y pregunta al primero que ve, sea vecino o jugador. */
  private lost(s: Scene, m: Mind, p: Presence, dt: number): void {
    const a = m.self;
    const helper = s.cast[1];
    if (m === helper) {
      a.face = turnTo(a, s.cast[0]!.self);
      a.gesture = s.step === 'told' ? 'point' : 'listen';
      return;
    }
    const player = p.alive && !p.inCar && p.floor === 0 && p.weapon === 'none' && gap(a, p) < 9 && m.sees;
    if (s.step === 'go') {
      a.gesture = 'read';
      if (s.since < 0.1) this.stage.tell(m, this.any(SCENE_LINES.lost));
      if (s.since < 5) return;
      const other = this.stage.near(a.x, a.z, 12).find((o) => o !== m && this.spare(o));
      if (!player && !other) {
        // Sigue dando vueltas.
        s.target = this.stage.around(m, 8);
        this.go(s, 'wander');
        return;
      }
      if (!player && other) {
        this.stage.start(other, 'scene', 999);
        s.cast = [m, other];
      }
      this.go(s, 'ask');
      return;
    }
    a.gesture = undefined;
    if (s.step === 'wander') {
      if (this.stage.walk(m, s.target!, m.traits.pace, dt, 0.8) || m.walker.lost || s.since > 9) this.go(s, 'go');
      return;
    }
    const to = helper ? helper.self : p;
    if (s.step === 'ask') {
      if (gap(a, to) > 14 || m.walker.lost || s.since > 12) {
        s.cast = [m];
        if (helper) this.stage.start(helper, 'idle', 1);
        this.go(s, 'go');
      } else if (this.stage.walk(m, to, 1.6, dt, 1.5)) {
        this.stage.tell(m, this.any(SCENE_LINES.asks));
        this.go(s, 'wait');
      }
      return;
    }
    a.face = turnTo(a, to);
    a.look = { x: to.x, z: to.z };
    if (s.step === 'wait') {
      a.gesture = 'talk';
      if (s.since < (helper ? 2.6 : 6)) return;
      if (helper) this.stage.tell(helper, this.any(SCENE_LINES.directs));
      this.go(s, 'told');
      return;
    }
    if (s.since < 2.8 && helper) return;
    this.stage.tell(m, helper ? '¡Muchísimas gracias!' : 'Bueno, ya pregunto a otro.');
    this.stage.start(m, 'stroll', 40);
    m.target = this.stage.around(m, 14);
    this.finish();
  }

  /** Llama a una puerta, espera y deja el paquete. */
  private deliver(s: Scene, m: Mind, dt: number): void {
    const a = m.self;
    if (s.step === 'go') {
      a.gesture = undefined;
      if (m.walker.lost) this.finish();
      else if (this.stage.walk(m, s.target!, 2.1, dt)) {
        this.go(s, 'knock');
        this.stage.tell(m, this.any(SCENE_LINES.parcel), true);
      }
      return;
    }
    const home = this.stage.places().spots.filter((o) => o.kind === 'home').sort((x, y) => gap(x, a) - gap(y, a))[0]!;
    a.face = turnTo(a, home);
    a.gesture = s.since < 5 ? 'knock' : 'watch';
    if (s.since < 7.5) return;
    a.bag = false;
    this.stage.tell(m, 'Pues ahí se lo dejo.');
    this.stage.start(m, 'stroll', 40);
    m.target = this.stage.around(m, 14);
    this.finish();
  }
}
