import type { Vec2 } from '../core/geom';
import { mulberry32 } from '../core/rng';
import { lifeOf, smallTalk, type Bond } from './life';
import type { Act, Mind, Presence } from './mind';
import type { NpcAgent } from './npc';
import type { Places } from './places';

/**
 * Sucesos de la calle que solo pasan a ciertas horas: de noche, borrachos, peleas,
 * quien prueba cerraduras o se ha quedado sin llaves; de día, lotería, turistas
 * perdidos, repartidores, la compra por los suelos, un perro que se suelta, un
 * mareo; y a casi cualquier hora, dos que se reencuentran o una pedida de mano.
 * Y lo menos ejemplar: quien pinta un muro, llama a los timbres y corre, cierra un
 * trapicheo, liga con poca fortuna o corta a voces. Solo con mayores de edad.
 * Un suceso nuevo es una entrada en `SCENES` y su función.
 */
export type SceneKind = 'borracho' | 'pelea' | 'merodeador' | 'loteria' | 'turista' | 'reparto' | 'compra' | 'perro' | 'mareo' | 'reencuentro' | 'pedida' | 'llaves' | 'grafiti' | 'timbres' | 'trapicheo' | 'ligue' | 'ruptura';

interface SceneDef {
  /** De qué hora a qué hora; si la segunda es menor, pasa por medianoche. */
  hours: readonly [number, number];
  weight: number;
  /** Protagonistas que hacen falta. */
  cast: 1 | 2;
  suits?(m: Mind): boolean;
  /** Lo que une a los dos, de más a menos deseable; si falta, vale cualquiera. */
  bonds?: readonly Bond[];
  /** Segundos que dura como mucho. */
  seconds: number;
}

const adult = (m: Mind): boolean => m.life.age >= 20;

export const SCENES: Record<SceneKind, SceneDef> = {
  borracho: { hours: [22, 5.5], weight: 1.3, cast: 1, seconds: 110 },
  pelea: { hours: [21.5, 5], weight: 1, cast: 2, suits: (m) => !m.traits.elder, seconds: 60 },
  merodeador: { hours: [23.5, 5], weight: 0.8, cast: 1, suits: (m) => !m.traits.elder, seconds: 80 },
  loteria: { hours: [9.5, 20], weight: 0.9, cast: 1, seconds: 100 },
  turista: { hours: [10, 20.5], weight: 1, cast: 1, seconds: 70 },
  reparto: { hours: [8, 15], weight: 1, cast: 1, suits: (m) => m.person.service === 'cartero', seconds: 80 },
  compra: { hours: [9.5, 21], weight: 1.1, cast: 1, suits: (m) => m.self.dog === undefined, seconds: 45 },
  perro: { hours: [7.5, 23], weight: 1.6, cast: 1, suits: (m) => m.self.dog !== undefined, seconds: 70 },
  mareo: { hours: [11, 20], weight: 0.6, cast: 1, seconds: 50 },
  reencuentro: { hours: [9, 24], weight: 1.2, cast: 2, bonds: ['amigos', 'familia'], seconds: 50 },
  pedida: { hours: [18, 24], weight: 0.5, cast: 2, suits: (m) => !m.traits.elder && m.life.age > 22 && m.person.job !== 'turista', bonds: ['pareja'], seconds: 60 },
  llaves: { hours: [22, 4], weight: 0.9, cast: 1, seconds: 70 },
  grafiti: { hours: [23, 5], weight: 0.9, cast: 1, suits: (m) => adult(m) && !m.traits.elder, seconds: 75 },
  timbres: { hours: [21, 2], weight: 0.7, cast: 1, suits: (m) => adult(m) && !m.traits.elder, seconds: 60 },
  trapicheo: { hours: [19, 4], weight: 0.9, cast: 2, suits: (m) => adult(m) && !m.traits.elder, seconds: 60 },
  ligue: { hours: [20, 3.5], weight: 1, cast: 2, suits: (m) => adult(m) && m.self.dog === undefined, seconds: 60 },
  ruptura: { hours: [12, 25], weight: 0.8, cast: 2, suits: adult, bonds: ['pareja'], seconds: 60 },
};

/** ¿Puede pasar a esa hora? */
export function sceneOpen(kind: SceneKind, hour: number): boolean {
  const [from, end] = SCENES[kind].hours;
  const to = end > 24 ? end - 24 : end;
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
  /** Se puede ir en línea recta. */
  open(from: Vec2, to: Vec2): boolean;
  /** ¿Está en mitad de la calzada? Y la acera que le queda más cerca. */
  road(m: Mind): boolean;
  /** Dos sitios juntos en la acera, sin asomar a la calzada. */
  kerb(m: Mind): readonly [Vec2, Vec2];
  /** Echa a correr alejándose de un punto. */
  scare(m: Mind, from: Vec2): void;
  goIndoors(m: Mind, seconds: number): void;
  /** Saca de casa a alguien donde no se le vea aparecer. */
  fetch(p: Presence): Mind | null;
  bond(a: Mind, b: Mind): Bond | null;
  /** Algo de lo que se hablará luego por la calle. */
  hearsay(text: string): void;
  /** Le alegra o le amarga el día. */
  cheer(m: Mind, by: number): void;
}

/** Fruta por el suelo; la dibuja `GatherView`. */
interface Fruit extends Vec2 {
  y: number;
  size: number;
  color: number;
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
  /** Acera a la que se apartan los dos antes de ponerse a hablar. */
  curb?: readonly [Vec2, Vec2] | null;
  landing: { on: Mind; by: Mind; left: number } | null;
  /** Conversación escrita para la ocasión. */
  talk: readonly string[];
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
  spilt: ['¡Ay, la bolsa!', '¡Las naranjas! ¡Mis naranjas!', '¡Se ha roto! ¡Si es que lo sabía!'],
  picksUp: ['Deje, deje, que le ayudo.', '¡Espere, que se le va una!', 'Tenga, esta casi llega a Mérida.'],
  grateful: ['Muchísimas gracias, de verdad.', 'Todavía queda gente buena.', 'Coja una, ande, por las molestias.'],
  alone: ['Pues hala, sin ayuda.', 'Aquí nadie se agacha, ¿eh?'],
  dizzy: ['Uy… qué mareo…', 'No me encuentro bien…'],
  tends: ['¡Que se ha caído! ¡Ayuda!', '¡Un poco de agua, por favor!', '¡Dejadle aire!', 'Tranquilidad, que ya se le pasa.'],
  better: ['Ya… ya estoy mejor. Es que no he desayunado.', 'Qué susto. Gracias, de verdad.'],
  shutOut: ['¡Baja las llaves!', '¡Que soy yo! ¡Ábreme!', '¡Me las he dejado dentro!', '¡Un minuto llevo, ya son veinte!'],
  spray: ['Un minuto y firmo…', 'Que no mire nadie…', 'Este muro lo estaba pidiendo.'],
  prank: ['Jijiji…', 'A los tres pisos a la vez…', 'Venga, y a correr.'],
  woken: ['¡Gamberro! ¡Que son las tantas!', '¡Como baje te enteras!', '¡Otra vez! ¡Todas las noches!'],
  deal: ['¿Tú eres el del… asunto?', 'Baja la voz. ¿Lo has traído?', 'Lo hablado. Ni un euro más.', 'Esto es orégano, ¿no?', 'Es lo que hay. Y no me conoces.'],
  flirt: ['Perdona, ¿tienes fuego? No fumo, era por hablar.', '¿Estudias o trabajas? Vale, esa es mala.', 'Se me ha perdido el número. ¿Me das el tuyo?', 'Oye, te juro que esto me ha salido mejor en el espejo.'],
  charmed: ['Qué malo ha sido eso. Anda, dime otra.', 'Vale. Una copa. Una.', 'Mira, por la cara que tienes te dejo invitarme.'],
  rejected: ['No, gracias. Y no es no.', 'Tengo prisa, pareja y gato.', 'Uy, no. Pero ánimo, ¿eh?'],
  crushed: ['Vale, vale. Buenas noches.', 'Pues nada. Otra vez a dormir solo.', 'Respeto absoluto. Me voy a llorar.'],
  split: ['¿Quién es «Vane Gimnasio»?', 'Una compañera… del gimnasio.', '¡Tú no vas al gimnasio!', 'Me iba a apuntar…', '¡Con corazoncitos te apuntas!', 'Déjame que te lo explique…'],
  cheers: ['¡Vivan los novios!', '¡Que se besen!', '¡Bravo!', 'Ay, que me emociono…'],
} as const;

/** Vida corriente que se puede dejar para meterse en un suceso. */
const SPARE: ReadonlySet<Act> = new Set(['idle', 'stroll', 'phone', 'stay']);
/** Dos que se juntan y se paran: si se encuentran cruzando, primero se quitan de en medio. */
const KERBSIDE: ReadonlySet<SceneKind> = new Set(['pedida', 'reencuentro', 'trapicheo', 'ligue', 'ruptura', 'pelea']);
const FIRST_S = 22;
/** De los principales, cuántos metros como mucho hasta el jugador. */
const REACH_M = 34;
const MOB = 4;

const gap = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);
const turnTo = (from: Vec2, to: Vec2): number => Math.atan2(to.x - from.x, to.z - from.z);

export class Scenes {
  current: Scene | null = null;
  /** Lo que ha rodado por el suelo. */
  readonly fruit: Fruit[] = [];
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
    const free = [...this.stage.minds.values()].filter((m) => this.spare(m) && (kind === 'reparto' || !m.person.service) && !cast.includes(m) && gap(m.self, p) < REACH_M && gap(m.self, p) > 5 && (def.suits?.(m) ?? true) && !this.stage.road(m));
    while (cast.length < def.cast) {
      const lead = cast[0];
      // El segundo, el que esté más a mano del primero.
      // Y, si el suceso lo pide, con quien le une algo.
      const far = (o: Mind): number => {
        const bond = def.bonds ? this.stage.bond(lead!, o) : null;
        return gap(o.self, lead!.self) - (bond && def.bonds!.includes(bond) ? 60 : 0);
      };
      if (lead) free.sort((a, b) => far(a) - far(b));
      const m = free.splice(lead ? 0 : Math.floor(this.rnd() * free.length), 1)[0] ?? (kind === 'reparto' || kind === 'perro' || kind === 'pedida' ? null : this.stage.fetch(p));
      if (!m || cast.includes(m)) return false;
      cast.push(m);
    }
    const target = this.goalOf(kind, cast[0]!, p);
    if (target === undefined) return false;
    for (const m of cast) {
      this.stage.start(m, 'scene', 999);
      // Lo que no encontró antes no cuenta ahora.
      m.walker.lost = false;
    }
    this.current = { kind, cast, crowd: [], age: 0, step: 'go', since: 0, next: 1.5, count: 0, target, other: null, landing: null, talk: [] };
    this.last = kind;
    if (kind === 'reparto' || kind === 'compra') cast[0]!.self.bag = true;
    return true;
  }

  private spare(m: Mind): boolean {
    const a = m.self;
    return a.resident === true && a.active && a.alive && !a.away && a.down <= 0 && !a.seat && a.floor === 0 && !m.talk && !m.friend && !m.mustCall && !m.traits.jogger && m.posing === undefined && SPARE.has(m.act) && !(m.act === 'stay' && m.landed);
  }

  /** Puerta de una casa, para llamar o forzarla; `undefined` si no hay adónde ir. */
  private goalOf(kind: SceneKind, m: Mind, p: Presence): Vec2 | null | undefined {
    if (kind !== 'merodeador' && kind !== 'reparto' && kind !== 'llaves' && kind !== 'grafiti' && kind !== 'timbres') return null;
    const { spots } = this.stage.places();
    const near = spots.filter((s) => s.portal && gap(s, m.self) < 45 && (kind !== 'merodeador' || gap(s, p) > 9)).sort((a, b) => gap(a, p) - gap(b, p))[0];
    if (near) return { x: near.x + Math.sin(near.face) * 0.2, z: near.z + Math.cos(near.face) * 0.2 };
    const homes = new Set(spots.filter((s) => s.kind === 'home').map((s) => s.id.slice(5)));
    const doors = spots.filter((s) => s.kind === 'sweep' && homes.has(s.id.slice(6)) && gap(s, m.self) < 55 && (kind !== 'merodeador' || gap(s, p) > 9));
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
    this.wait = 24 + this.rnd() * 32;
    this.fruit.length = 0;
    for (const m of s.cast) m.self.dogAt = undefined;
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
    if (s.kind === 'pelea' && !(s.step === 'go' && s.cast.some((m) => this.stage.road(m)))) this.brawl(s, dt, p);
    if (s.kind === 'mareo') this.faint(s);
    if (s.kind === 'pedida' && s.step === 'yes') this.gather(s, s.cast[0]!, dt);
    if (s.kind === 'trapicheo') this.busted(s, p);
    if (s.kind === 'ruptura' && s.step === 'words') this.gather(s, s.cast[0]!, dt);
    if (s.kind === 'merodeador' || s.kind === 'grafiti') {
      const [m] = s.cast as [Mind];
      const cop = this.stage.police(m.self, 11);
      const caught = p.alive && !p.inCar && p.floor === 0 && m.sees && gap(p, m.self) < 5.5 && s.step === 'work';
      if (cop || caught) {
        this.stage.tell(m, cop ? '¡La poli!' : s.kind === 'grafiti' ? '¡Me lo he encontrado así!' : '¡Yo no estaba haciendo nada!', true);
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
    if (s.cast.includes(m) && this.aside(s, m, dt)) return;
    if (s.crowd.includes(m)) {
      if (s.kind === 'mareo') this.tend(s, m, dt);
      else if (s.kind === 'compra') this.pickUp(s, m, dt);
      else this.look(s, m, dt);
    } else if (s.kind === 'compra') this.spill(s, m, p, dt);
    else if (s.kind === 'perro') this.chase(s, m, p, dt);
    else if (s.kind === 'mareo') this.sway(s, m, dt);
    else if (s.kind === 'reencuentro') this.reunion(s, m, dt);
    else if (s.kind === 'pedida') this.propose(s, m, dt);
    else if (s.kind === 'llaves') this.callUp(s, m, dt);
    else if (s.kind === 'grafiti') this.paint(s, m, dt);
    else if (s.kind === 'timbres') this.ringRun(s, m, dt);
    else if (s.kind === 'trapicheo') this.deal(s, m, dt);
    else if (s.kind === 'ligue') this.flirt(s, m, dt);
    else if (s.kind === 'ruptura') this.breakUp(s, m, dt);
    else if (s.kind === 'pelea') this.brawler(s, m, dt);
    else if (s.kind === 'borracho') this.drunk(s, m, p, dt);
    else if (s.kind === 'merodeador') this.prowl(s, m, dt);
    else if (s.kind === 'reparto') this.deliver(s, m, dt);
    else if (s.kind === 'loteria') this.hawk(s, m, dt);
    else this.lost(s, m, p, dt);
  }

  /** Aparta a la acera a los dos que van a pararse a hablar. False si ya están fuera de la calzada. */
  private aside(s: Scene, m: Mind, dt: number): boolean {
    const [one, two] = s.cast;
    if (s.step !== 'go' || !KERBSIDE.has(s.kind) || !one || !two) return false;
    // Ya en el bordillo, se meten del todo en la acera: a un palmo de la calzada, un roce los devuelve a ella.
    const out = !this.stage.road(one) && !this.stage.road(two) && (!s.curb || gap(one.self, s.curb[0]) < 0.3);
    if (out || (!s.curb && gap(one.self, two.self) > 4)) {
      s.curb = null;
      return false;
    }
    s.curb ??= this.stage.kerb(one);
    m.self.gesture = undefined;
    if (m.walker.lost || s.since > 25) this.finish();
    else this.stage.walk(m, s.curb[m === one ? 0 : 1], 1.6, dt, 0.2);
    return true;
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
      if (s.next > 0 || this.stage.road(m)) return;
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
    a.face = home.portal ? home.face : turnTo(a, home);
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

  /** Pinta la pared con un ojo puesto en la calle, se aleja a mirarlo y se va. */
  private paint(s: Scene, m: Mind, dt: number): void {
    const a = m.self;
    if (s.step === 'go') {
      a.gesture = undefined;
      if (m.walker.lost) this.finish();
      else if (this.stage.walk(m, s.target!, 1.5, dt)) {
        this.go(s, 'work', 9);
        this.stage.tell(m, this.any(SCENE_LINES.spray));
      }
      return;
    }
    a.face = this.doorFace(s.target!, a);
    if (s.step === 'work') {
      const peek = s.since % 5 > 4;
      a.gesture = peek ? 'watch' : 'wipe';
      m.feels = 'focus';
      if (s.since < 22) return;
      this.stage.tell(m, 'Precioso. Y no lo he hecho yo.');
      this.go(s, 'admire', 3);
      return;
    }
    a.gesture = 'hips';
    if (s.next > 0) return;
    this.stage.hearsay('Ha amanecido otra fachada pintada. Dicen que el dibujo es bueno, que es lo peor.');
    this.stage.scare(m, a);
    this.finish();
  }

  /** Llama a todos los timbres y echa a correr. */
  private ringRun(s: Scene, m: Mind, dt: number): void {
    const a = m.self;
    if (s.step === 'go') {
      a.gesture = undefined;
      if (m.walker.lost) this.finish();
      else if (this.stage.walk(m, s.target!, 1.6, dt)) {
        this.go(s, 'ring', 3.4);
        this.stage.tell(m, this.any(SCENE_LINES.prank));
      }
      return;
    }
    a.face = this.doorFace(s.target!, a);
    a.gesture = 'knock';
    m.feels = 'amused';
    if (s.next > 0) return;
    const other = this.stage.near(a.x, a.z, 14).find((o) => o !== m && this.spare(o));
    if (other) this.stage.tell(other, this.any(SCENE_LINES.woken), true);
    this.stage.scare(m, s.target!);
    this.finish();
  }

  /** Hacia dónde queda la puerta más cercana. */
  private doorFace(at: Vec2, from: Vec2): number {
    const home = this.stage.places().spots.filter((o) => o.kind === 'home').sort((x, y) => gap(x, at) - gap(y, at))[0]!;
    return home.portal ? home.face : turnTo(from, home);
  }

  /** Un trato rápido: cuatro palabras, algo que cambia de mano y cada uno por su lado. */
  private deal(s: Scene, m: Mind, dt: number): void {
    const a = m.self;
    const [one, two] = s.cast as [Mind, Mind];
    const other = m === one ? two : one;
    if (s.step === 'go') {
      a.gesture = undefined;
      if (m.walker.lost || s.since > 25) this.finish();
      else if (this.stage.walk(m, other.self, 1.2, dt, 0.95)) this.go(s, 'talk', 0.3);
      return;
    }
    a.face = turnTo(a, other.self);
    // Uno mira al otro y el otro, a la calle.
    const wary = Math.floor(s.age / 1.8) % 2 === (m === one ? 0 : 1);
    a.look = wary ? { x: a.x + Math.cos(a.face) * 4, z: a.z - Math.sin(a.face) * 4 } : { x: other.self.x, z: other.self.z };
    if (s.step === 'talk') {
      a.gesture = wary ? 'pockets' : 'huddle';
      if (m !== one || s.next > 0) return;
      const line = SCENE_LINES.deal[s.count];
      s.next = 2.5;
      if (line !== undefined) this.stage.tell(s.count % 2 ? two : one, line);
      else this.go(s, 'swap', 1.6);
      s.count += 1;
      return;
    }
    a.gesture = 'reach';
    if (m !== one || s.next > 0) return;
    this.part(one, two);
  }

  /** Cada uno por su lado. */
  private part(...cast: Mind[]): void {
    this.finish();
    for (const m of cast) {
      this.stage.start(m, 'stroll', 40);
      m.target = this.stage.around(m, 16);
    }
  }

  /** Si aparece la policía, o alguien se queda mirando, se deshace el trato. */
  private busted(s: Scene, p: Presence): void {
    const [one, two] = s.cast as [Mind, Mind];
    if (s.step === 'go') return;
    const cop = this.stage.police(one.self, 12);
    if (cop) {
      this.stage.tell(one, '¡Agua, agua!', true);
      this.stage.scare(one, cop);
      this.stage.scare(two, cop);
      this.finish();
    } else if (p.alive && !p.inCar && p.floor === 0 && gap(p, one.self) < 2.6) {
      this.stage.tell(one, '¿Y tú qué miras? Aquí no pasa nada.');
      this.stage.tell(two, 'Ya hablamos… de lo del fútbol.');
      this.part(one, two);
    }
  }

  /** Prueba suerte con quien pasa: a veces sale bien y a veces, con un no, se despide. */
  private flirt(s: Scene, m: Mind, dt: number): void {
    const a = m.self;
    const [one, two] = s.cast as [Mind, Mind];
    const other = m === one ? two : one;
    a.look = { x: other.self.x, z: other.self.z };
    if (s.step === 'go') {
      a.gesture = undefined;
      if (m !== one) a.face = turnTo(a, other.self);
      else if (m.walker.lost || s.since > 25) this.finish();
      else if (this.stage.walk(m, other.self, 1.3, dt, 1.25)) {
        this.stage.tell(one, this.any(SCENE_LINES.flirt));
        this.go(s, 'talk', 3.4);
      }
      return;
    }
    a.face = turnTo(a, other.self);
    const well = s.count > 0;
    a.gesture = s.step === 'talk' ? (m === one ? 'scratch' : 'hips') : m === one ? (well ? 'talk' : 'behind') : well ? 'talk' : 'handsup';
    if (m !== one || s.next > 0) return;
    if (s.step === 'talk') {
      // Con pareja en casa no hay nada que hacer.
      s.count = this.rnd() < 0.45 && !this.taken(one) && !this.taken(two) ? 1 : 0;
      this.stage.tell(two, this.any(s.count ? SCENE_LINES.charmed : SCENE_LINES.rejected));
      this.stage.cheer(one, s.count ? 0.8 : -0.3);
      this.go(s, 'answer', 3.2);
    } else if (well) this.together(one, two);
    else {
      this.stage.tell(one, this.any(SCENE_LINES.crushed));
      this.part(one, two);
    }
  }

  private taken(m: Mind): boolean {
    return [...this.stage.minds.values()].some((o) => o !== m && this.stage.bond(m, o) === 'pareja');
  }

  /** Un mensaje que no debía leerse, y la conversación entera a voces. */
  private breakUp(s: Scene, m: Mind, dt: number): void {
    const a = m.self;
    const [one, two] = s.cast as [Mind, Mind];
    const other = m === one ? two : one;
    a.look = { x: other.self.x, z: other.self.z };
    if (s.step === 'go') {
      a.gesture = m === one ? 'phone' : undefined;
      if (m.walker.lost || s.since > 25) this.finish();
      else if (this.stage.walk(m, other.self, 1.5, dt, 1.15)) this.go(s, 'words', 0.2);
      return;
    }
    a.face = turnTo(a, other.self);
    m.feels = m === one ? 'angry' : 'worried';
    if (s.step === 'words') {
      a.gesture = m === one ? (Math.floor(s.age / 2) % 2 ? 'point' : 'hips') : s.count % 2 ? 'listen' : 'handsup';
      if (m !== one || s.next > 0) return;
      const line = SCENE_LINES.split[s.count];
      s.next = 2.7;
      if (line !== undefined) this.stage.tell(s.count % 2 ? two : one, line, s.count % 2 === 0);
      else {
        this.stage.tell(one, '¡Las llaves, en el buzón!', true);
        this.stage.cheer(one, -0.8);
        this.stage.cheer(two, -0.8);
        this.stage.hearsay(`${one.person.name} y ${two.person.name} lo han dejado. Y se ha enterado media calle.`);
        this.go(s, 'over', 2.6);
      }
      s.count += 1;
      return;
    }
    a.gesture = m === one ? 'fist' : 'mourn';
    if (m === one && s.next <= 0) this.part(one, two);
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
      const m = this.stage.near(mid.x, mid.z, 16).find((o) => !s.cast.includes(o) && !s.crowd.includes(o) && this.spare(o) && this.stage.sees(o.self, mid.x, mid.z));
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
    const joy = s.kind === 'pedida';
    a.gesture = joy ? 'clap' : m.traits.curious > 0.55 ? 'film' : m.traits.temper > 0.5 ? 'point' : 'hips';
    const road = this.stage.road(m);
    if (d > 5.5 || (road && d > 1.8)) {
      a.gesture = undefined;
      this.stage.walk(m, at, 1.7, dt, road ? 1.5 : 4.6);
    }
    if (m.hush <= 0 && this.rnd() < dt * (joy ? 0.4 : 0.12)) this.stage.tell(m, this.any(joy ? SCENE_LINES.cheers : SCENE_LINES.onlookers), true);
  }

  /** Sin llaves y de noche: da voces a la ventana hasta que le abren. */
  private callUp(s: Scene, m: Mind, dt: number): void {
    const a = m.self;
    if (s.step === 'go') {
      a.gesture = undefined;
      if (m.walker.lost) this.finish();
      else if (this.stage.walk(m, s.target!, 1.4, dt)) this.go(s, 'call', 0);
      return;
    }
    const home = this.stage.places().spots.filter((o) => o.kind === 'home').sort((x, y) => gap(x, a) - gap(y, a))[0]!;
    a.face = home.portal ? home.face : turnTo(a, home);
    a.gesture = s.next > 2 ? 'wave' : s.next > 0.6 ? 'knock' : 'hips';
    if (s.next > 0) return;
    s.count += 1;
    s.next = 4.2;
    if (s.count < 5) {
      this.stage.tell(m, SCENE_LINES.shutOut[(s.count - 1) % SCENE_LINES.shutOut.length]!, true);
      const other = this.stage.near(a.x, a.z, 9).find((o) => o !== m && this.spare(o));
      if (s.count === 3 && other) this.stage.tell(other, '¡Que son horas de dormir!', true);
      return;
    }
    this.stage.goIndoors(m, 90);
    this.finish();
  }

  // -------------------------------------------------------------------- de día

  /** Uno que pasa por ahí y puede echar una mano. */
  private recruit(s: Scene, at: Vec2, radius: number): Mind | null {
    const m = this.stage.near(at.x, at.z, radius).find((o) => !s.cast.includes(o) && !s.crowd.includes(o) && this.spare(o));
    if (!m) return null;
    this.stage.start(m, 'scene', 999);
    s.crowd.push(m);
    return m;
  }

  /** Se va juntando gente alrededor. */
  private gather(s: Scene, around: Mind, dt: number): void {
    if (s.crowd.length < MOB && this.rnd() < dt * 1.6) this.recruit(s, around.self, 14);
  }

  /** Se le rompe la bolsa, la fruta rueda y hay que agacharse. */
  private spill(s: Scene, m: Mind, p: Presence, dt: number): void {
    const a = m.self;
    if (s.step === 'go') {
      a.gesture = undefined;
      s.target ??= this.stage.around(m, 8);
      this.stage.walk(m, s.target, m.traits.pace, dt, 0.8);
      if (s.since < 2.5 || this.stage.road(m)) return;
      a.bag = false;
      for (let i = 0; i < 7; i += 1) {
        const angle = m.heading + (this.rnd() - 0.5) * 2.4;
        const far = 0.5 + this.rnd() * 0.9;
        this.fruit.push({ x: a.x + Math.sin(angle) * far, z: a.z + Math.cos(angle) * far, y: 0.045, size: 0.045, color: this.rnd() < 0.7 ? 0xe07a1c : 0xb9342a });
      }
      this.stage.tell(m, this.any(SCENE_LINES.spilt), true);
      this.stage.cheer(m, -0.3);
      this.go(s, 'drop', 1.6);
      return;
    }
    const near = this.fruit[0];
    if (near) {
      a.face = turnTo(a, near);
      a.look = near;
    }
    if (s.step === 'drop') {
      a.gesture = 'hips';
      if (s.next > 0) return;
      this.recruit(s, a, 11);
      this.go(s, 'pick', 2.4);
      return;
    }
    if (near) {
      a.gesture = 'kneel';
      const friendly = p.alive && !p.inCar && p.floor === 0 && p.weapon === 'none' && gap(p, near) < 1.3;
      if (friendly && !s.other) {
        s.other = m;
        m.rapport += 1;
        this.stage.tell(m, '¡Gracias, qué amable!');
      }
      // Entre dos se recoge antes; también si el jugador se acerca.
      const hands = 1 + (friendly ? 1 : 0) + s.crowd.filter((o) => gap(o.self, a) < 2.2).length;
      if (s.next > 0) return;
      this.fruit.shift();
      s.next = 2.2 / hands;
      return;
    }
    if (s.step === 'pick') {
      a.bag = true;
      a.gesture = undefined;
      const helped = s.crowd.length > 0 || s.other !== null;
      this.stage.tell(m, this.any(helped ? SCENE_LINES.grateful : SCENE_LINES.alone));
      this.stage.cheer(m, helped ? 0.6 : -0.3);
      for (const o of s.crowd) this.stage.cheer(o, 0.3);
      this.go(s, 'thanks', 2.8);
    }
    a.look = s.crowd[0]?.self ?? a.look;
    a.gesture = 'talk';
    if (s.next <= 0) this.finish();
  }

  private pickUp(s: Scene, m: Mind, dt: number): void {
    const a = m.self;
    const at = this.fruit[this.fruit.length - 1] ?? s.cast[0]!.self;
    a.look = { x: at.x, z: at.z };
    a.gesture = undefined;
    if (!this.stage.walk(m, at, 2, dt, 0.9)) return;
    a.face = turnTo(a, at);
    a.gesture = this.fruit.length > 0 ? 'kneel' : 'listen';
    if (m.landed && m.hush <= 0 && this.fruit.length > 0) {
      this.stage.tell(m, this.any(SCENE_LINES.picksUp));
      m.hush = 20;
    }
  }

  /** El perro se suelta y hay que correr detrás. */
  private chase(s: Scene, m: Mind, p: Presence, dt: number): void {
    const a = m.self;
    const name = lifeOf(a.who ?? a.id).dog ?? 'Trufa';
    if (s.step === 'go') {
      a.dogAt = this.bolt(m);
      this.stage.tell(m, `¡${name}! ¡${name}, ven aquí!`, true);
      this.go(s, 'run', 5);
      return;
    }
    const at = a.dogAt;
    if (s.step === 'run' && at) {
      a.gesture = undefined;
      a.look = { x: at.x, z: at.z };
      if (s.next <= 0) {
        s.next = 5;
        this.stage.tell(m, this.any([`¡${name}, quieto!`, '¡Cogedlo, cogedlo!', '¡Que no hace nada, solo quiere jugar!']), true);
      }
      const held = s.since > 2 && p.alive && !p.inCar && p.floor === 0 && gap(p, at) < 1.2;
      if (held) {
        // El jugador lo ha parado.
        at.loose = false;
        if (!s.other) {
          s.other = m;
          m.rapport += 2;
        }
      }
      if (this.stage.walk(m, at, m.traits.elder ? 1.7 : 3.1, dt, 1)) {
        s.count += 1;
        if (s.count < 3 && !s.other) {
          a.dogAt = this.bolt(m);
        } else {
          at.loose = false;
          this.stage.tell(m, s.other ? '¡Menos mal que estaba usted! Gracias.' : `¡Malo, ${name}! Anda, ven aquí, tonto.`);
          this.stage.cheer(m, 0.3);
          this.go(s, 'pet', 3.4);
        }
      } else if (m.walker.lost) {
        // Se ha metido donde no hay paso: que tire para otro lado.
        m.walker.lost = false;
        a.dogAt = this.bolt(m);
      }
      return;
    }
    if (at) a.face = turnTo(a, at);
    a.gesture = 'kneel';
    if (s.next <= 0) this.finish();
  }

  /** Adónde tira el perro: a un sitio despejado, para que no acabe contra una pared. */
  private bolt(m: Mind): NonNullable<NpcAgent['dogAt']> {
    const from = m.self.dogAt ?? m.self;
    let to = this.stage.around(m, 6);
    for (let i = 0; i < 8 && !this.stage.open(from, to); i += 1) to = this.stage.around(m, 6);
    return { x: to.x, z: to.z, loose: true };
  }

  private sway(s: Scene, m: Mind, dt: number): void {
    const a = m.self;
    if (s.step === 'go') {
      a.gesture = 'tipsy';
      s.target ??= this.stage.around(m, 8);
      this.stage.walk(m, s.target, 0.6, dt, 0.8);
      if (s.count === 0) {
        s.count = 1;
        this.stage.tell(m, this.any(SCENE_LINES.dizzy));
      }
      if (s.since < 3 || this.stage.road(m)) return;
      a.down = 9;
      a.hit = { dx: Math.sin(m.heading), dz: Math.cos(m.heading), force: 0.2, count: (a.hit?.count ?? 0) + 1 };
      this.go(s, 'down');
      return;
    }
    // Ya en pie.
    if (s.step === 'down') {
      this.stage.tell(m, this.any(SCENE_LINES.better));
      this.go(s, 'up', 3.6);
    }
    a.gesture = 'talk';
    if (s.crowd[0]) a.look = { x: s.crowd[0].self.x, z: s.crowd[0].self.z };
    if (s.next > 0) return;
    for (const o of s.crowd) this.stage.cheer(o, 0.3);
    this.stage.hearsay(`A ${m.person.name} le ha dado un mareo en plena calle. Ya está bien.`);
    this.finish();
  }

  /** Mientras está en el suelo acude quien lo ha visto. */
  private faint(s: Scene): void {
    if (s.step === 'down' && s.crowd.length < 3) this.recruit(s, s.cast[0]!.self, 13);
  }

  private tend(s: Scene, m: Mind, dt: number): void {
    const a = m.self;
    const at = s.cast[0]!.self;
    const turn = s.crowd.indexOf(m);
    a.look = { x: at.x, z: at.z };
    a.gesture = undefined;
    if (m.hush <= 0) {
      this.stage.tell(m, SCENE_LINES.tends[turn % SCENE_LINES.tends.length]!, turn < 2);
      m.hush = 5;
    }
    if (!this.stage.walk(m, at, 2.6, dt, turn === 0 ? 0.95 : 1.7)) return;
    a.face = turnTo(a, at);
    a.gesture = s.step !== 'down' ? 'listen' : turn === 0 ? 'kneel' : turn === 1 ? 'call' : 'hips';
  }

  // ------------------------------------------------------------- a cualquier hora

  /** Dos que hacía años que no se veían. */
  private reunion(s: Scene, m: Mind, dt: number): void {
    const a = m.self;
    const [one, two] = s.cast as [Mind, Mind];
    const other = m === one ? two : one;
    a.look = { x: other.self.x, z: other.self.z };
    a.face = turnTo(a, other.self);
    if (s.step === 'go') {
      if (s.count === 0) {
        s.count = 1;
        this.stage.tell(one, `¡${two.person.name}! ¿Eres tú?`, true);
      } else if (s.count === 1 && s.since > 1.8) {
        s.count = 2;
        this.stage.tell(two, `¡${one.person.name}! ¡No me lo creo!`, true);
      }
      a.gesture = s.since < 2.4 ? (m === one || s.since > 1.8 ? 'wave' : undefined) : undefined;
      if (m.walker.lost || s.since > 25) this.finish();
      else if (s.since > 2.2 && this.stage.walk(m, other.self, m.traits.elder ? 1.6 : 2.4, dt, 0.74)) this.go(s, 'hug', 3);
      return;
    }
    if (s.step === 'hug') {
      a.gesture = 'hug';
      m.feels = 'happy';
      if (gap(a, other.self) > 0.62) this.stage.walk(m, other.self, 0.8, dt, 0.6);
      if (s.next > 0) return;
      s.talk = ['¡Cuántos años! ¿Diez?', 'Doce. Estás igual.', ...smallTalk(one.self.who ?? 0, two.self.who ?? 0, 'amigos', null, this.rnd).slice(1), 'Venga, te invito a algo.'];
      s.count = 0;
      this.go(s, 'talk', 0.4);
      return;
    }
    const mine = s.count % 2 === (m === one ? 1 : 0);
    a.gesture = mine ? 'talk' : 'listen';
    if (m !== one || s.next > 0) return;
    const line = s.talk[s.count];
    if (line !== undefined) {
      this.stage.tell(s.count % 2 ? two : one, line);
      s.count += 1;
      s.next = 2.9;
      return;
    }
    this.stage.cheer(one, 0.7);
    this.stage.cheer(two, 0.7);
    this.together(one, two);
  }

  /** Se van juntos. */
  private together(one: Mind, two: Mind): void {
    this.finish();
    this.stage.start(one, 'stroll', 60);
    one.target = this.stage.around(one, 16);
    two.friend = one;
    two.friendLeft = 120;
  }

  /** Rodilla al suelo en mitad de la calle. */
  private propose(s: Scene, m: Mind, dt: number): void {
    const a = m.self;
    const [one, two] = s.cast as [Mind, Mind];
    const other = m === one ? two : one;
    a.look = { x: other.self.x, z: other.self.z };
    a.face = turnTo(a, other.self);
    if (s.step === 'go') {
      a.gesture = undefined;
      if (m.walker.lost || s.since > 25) this.finish();
      else if (this.stage.walk(m, other.self, 1.4, dt, 1.05)) {
        s.talk = [`${two.person.name}, llevo semanas queriendo decirte algo.`, '¿Qué pasa? Me estás asustando.'];
        this.go(s, 'talk', 0.3);
      }
      return;
    }
    if (s.step === 'talk') {
      a.gesture = s.count % 2 === (m === one ? 1 : 0) ? 'talk' : 'listen';
      if (m !== one || s.next > 0) return;
      const line = s.talk[s.count];
      s.next = 3;
      if (line !== undefined) this.stage.tell(s.count % 2 ? two : one, line);
      else {
        this.go(s, 'ask', 4.2);
        this.stage.tell(one, '¿Quieres casarte conmigo?', true);
      }
      s.count += 1;
      return;
    }
    if (s.step === 'ask') {
      a.gesture = m === one ? 'kneel' : 'clap';
      m.feels = m === one ? 'worried' : 'surprised';
      if (m !== one || s.next > 0) return;
      this.stage.tell(two, '¡Sí! ¡Claro que sí!', true);
      for (const o of s.cast) this.stage.cheer(o, 1.5);
      this.stage.hearsay(`¡${one.person.name} y ${two.person.name} se casan! Se lo ha pedido en plena calle.`);
      this.go(s, 'yes', 9);
      return;
    }
    a.gesture = s.since > 0.8 ? 'hug' : undefined;
    m.feels = 'happy';
    if (gap(a, other.self) > 0.62) this.stage.walk(m, other.self, 1, dt, 0.6);
    if (m === one && s.next <= 0) this.together(one, two);
  }

  /** Pregona y le vende un décimo a quien pilla cerca. */
  private hawk(s: Scene, m: Mind, dt: number): void {
    const a = m.self;
    if (s.step === 'go') {
      a.gesture = undefined;
      if (!s.target || m.walker.lost || gap(a, s.target) < 1) s.target = this.stage.around(m, 8);
      this.stage.walk(m, s.target, 0.95, dt, 0.8);
      if (s.next > 0 || this.stage.road(m)) return;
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
    a.face = home.portal ? home.face : turnTo(a, home);
    a.gesture = s.since < 5 ? 'knock' : 'watch';
    if (s.since < 7.5) return;
    a.bag = false;
    this.stage.tell(m, 'Pues ahí se lo dejo.');
    this.stage.start(m, 'stroll', 40);
    m.target = this.stage.around(m, 14);
    this.finish();
  }
}
