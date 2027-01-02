import { Scenes } from './scenes';
import { spotIn, type Bounded } from '../world/reach';
import type { SavedCorners } from './cornerMemory';
import type { SavedPeople } from '../save/format';
import { Corners, type CornerDef, type CornerHooks } from './corners';
import { roleOf } from './roles';
import type { Vec2 } from '../core/geom';
import { Walker, type PathGrid } from '../core/path';
import { BIKE_LINES, QUARRELS, RUMOURS, LINES, TALKS, TALKS_AFTER, type LineKind } from './lines';
import { moodOf } from './moods';
import { stopAnswer, stopLine, stopTalk, type StopNews } from './stopTalk';
import { FIRST_BUS, inService, LAST_BUS } from './timetable';
import { JOBS, onShift, personOf, serviceOf, SERVICES, tradeOf, traitsOf, workerId, type Person, type Service, type Traits } from './persona';
import { bondOf, errandOf, hauntOf, inTown, lifeOf, NATURES, passing, portrait, smallTalk, thought, TOWN, type Bond, type Life, type Memory } from './life';
import { isOpen } from './hours';
import { appeal, grow, newNeeds, newPlan, NOTICED, PLAN_IDS, suits, type Needs, type Plan, type PlanId, type Step } from './agenda';
import type { Places, Spot, SpotKind } from './places';
import type { LocalDef } from '../world/zone';
import { mulberry32 } from '../core/rng';
import { gravity, type CrimeKind } from './crime';
import { bustle, isOut, phaseAt, pullAt, staysIn, TURN_LINES, type Phase } from './npc-mind/schedule';
import { DEED_TEXT, fade, hearsayOf, inView, MEMORY_LINES, perceive, recall, record, STIMULI, vividness, type Deed, type Percept, type Sensor, type Stimulus } from './npc-mind/perception';
import { calm, decide, FRAYED, FRAYED_LINES, relax, stir, temperOf, type Emotion, type Reaction, type Temper } from './npc-mind/temperament';
import { accusation, AFTERMATH, CIRCLE, impressionOf, RIDE_TALK, type PlayerLook } from './npc-mind/social';
import type { Mood } from '../core/expression';
import type { Gesture } from '../core/gesture';
import { Party } from './gather';
import type { NpcAgent, NpcManager } from './npc';
import type { Coach } from './buses';
import type { Signals } from '../core/signals';
import { PACK_S } from '../core/packing';
import { citizenLook } from '../render/citizens';
import type { Vehicle } from './vehicle';
import { worksSpots } from '../world/gatherings';
import type { GatheringDef, WorksDef } from '../world/zone';
import { unease } from './openCarry';

/** El jugador tal como lo percibe la calle en este fotograma. */
export interface Presence {
  x: number;
  z: number;
  floor: number;
  speed: number;
  /** Lo que lleva en la mano. */
  weapon: 'none' | 'melee' | 'gun';
  /** Lleva colgada, sin empuñar, un arma larga de fuego sin licencia. */
  slung?: boolean;
  aiming: boolean;
  /** Hacia dónde apunta. */
  dirX: number;
  dirZ: number;
  inCar: boolean;
  alive: boolean;
  hour: number;
  /** Nivel de búsqueda, que la gente comenta. */
  wanted?: number;
  /** ¿Se ve ese punto en pantalla? Ahí no aparece nadie de la nada. */
  sees?(at: Vec2): boolean;
  /** Coches en marcha: la gente espera a que pasen. */
  cars?: readonly { x: number; z: number; heading: number; speed: number }[];
  /** Ropa y vehículo: por ellos lo juzgan y lo reconocen. */
  look?: PlayerLook;
  /** Yendo deprisa, punto por delante al que va a llegar: ahí tiene que haber gente. */
  ahead?: Vec2;
}

export interface Incident {
  kind: CrimeKind;
  x: number;
  z: number;
  times: number;
  witnesses: number;
  age: number;
}

/** Citas y empleados del jugador: dicen a quién esperan y qué hace cada uno. */
export interface Guests {
  /** Tiene una cita o un puesto: no debe salir a la calle por su cuenta. */
  expected(who: number): boolean;
  /** Trabaja para el jugador: sabe a lo que se dedica y no se asusta de verlo armado. */
  hired?(who: number): boolean;
  perform(m: Mind, p: Presence, dt: number): void;
}

export interface CrowdHooks {
  /** Línea de visión limpia desde una persona hasta un punto de su planta. */
  sees(from: NpcAgent, x: number, z: number): boolean;
  /** Un puñetazo de esta persona alcanza al jugador. */
  punch(from: NpcAgent): void;
  /** Alguien empieza a llamar a la policía. */
  calling(from: NpcAgent): void;
  /** ¿Hace falta avisar a una ambulancia por este caído, o ya viene? */
  needsMedic?(body: NpcAgent): boolean;
  /** Quien ha encontrado un cuerpo acaba de pedir una ambulancia. */
  medicCalled?(body: NpcAgent, from: NpcAgent): void;
  /** La llamada acaba: la policía ya sabe lo ocurrido. */
  reported(incidents: readonly Incident[], from: NpcAgent): void;
  /** ¿Están en el mismo local? El mostrador no impide verse. */
  indoors?(from: Vec2, x: number, z: number): boolean;
  /** Un ladrón mete la mano en el bolsillo del jugador: devuelve lo que se lleva. */
  purse?(): number;
  /** Tirón consumado; `victim` es `null` si le ha tocado al jugador. */
  snatched?(thief: NpcAgent, victim: NpcAgent | null, loot: number): void;
  /** El ladrón suelta el botín, y quién lo ha alcanzado. */
  recovered?(loot: number, victim: NpcAgent | null, by: 'player' | 'police' | 'neighbour'): void;
  /** Dinero que va saliendo de la caja de un comercio atracado. */
  till?(clerk: NpcAgent, cash: number): void;
  /** El dependiente ha pulsado la alarma. */
  alarm?(clerk: NpcAgent): void;
  /** Interior de un local que se ve desde la calle: hasta dónde se entra, a qué cota y con qué luz. */
  doorway?(local: LocalDef): { x: number; z: number; y: number; lit: number } | null;
}

/** Lo que la calle necesita de los coches con dueño. */
export interface Garage {
  usable(car: Vehicle): boolean;
  owned(car: Vehicle): boolean;
  door(car: Vehicle): Vec2 | null;
  board(driver: NpcAgent, car: Vehicle): boolean;
}

/** Lo que hace alguien en su casa: sentado en el sofá o de pie en la cocina. */
export interface Lodging {
  at: Vec2 & { y?: number };
  /** Hueco libre en el que se pone de pie. */
  front: Vec2;
  face: number;
  seated: boolean;
  floor?: number;
  /** Dormido, y en la cama: solo se entera si se le acercan mucho o hay ruido. */
  asleep: boolean;
}

export type Act =
  | 'idle' | 'stroll' | 'stay' | 'phone' | 'meet' | 'chat' | 'follow'
  | 'lodge' | 'corner' | 'deal' | 'seek' | 'hop' | 'scene' | 'gather' | 'board' | 'drive' | 'care' | 'mourn' | 'stalk' | 'getaway' | 'pursue'
  | 'watch' | 'film' | 'avoid' | 'confront' | 'fight' | 'flee' | 'cower' | 'handsup' | 'call' | 'help' | 'scold' | 'scream' | 'held';

/** Actos que un susto menor no interrumpe. */
const SERIOUS: ReadonlySet<Act> = new Set(['fight', 'flee', 'cower', 'handsup', 'call', 'getaway', 'scream', 'held']);

/** Vida corriente: cualquier cosa importante la interrumpe. */
/** Segundos que un vecino deja el coche aparcado antes de ir a por él pase lo que pase. */
const CAR_PATIENCE = 130;
const ROUTINE: ReadonlySet<Act> = new Set(['idle', 'stroll', 'stay', 'phone', 'meet', 'chat', 'follow', 'scene', 'gather', 'board', 'care', 'hop', 'seek', 'corner', 'deal']);
/** Tiene un puesto: el de su rincón o el de una cita con el jugador. */
const posted = (m: Mind): boolean => m.act === 'corner' || m.act === 'deal';

/** Sitio y lo que ese oficio hace en él, si se sale de lo común. */
function activity(person: Person, kind: SpotKind): Activity {
  if (person.service) {
    const { fidgets, seconds } = SERVICES[person.service];
    return { weight: 0, fidgets, seconds };
  }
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

/** Lo que se hace en cada clase de sitio. Una actividad nueva es una línea más. */
const ACTIVITIES: Record<SpotKind, Activity> = {
  bench: { weight: 1.5, seconds: [20, 50], base: 'sit', fidgets: [undefined, 'phone', 'read', 'drink', undefined, 'call'] },
  view: { weight: 1, seconds: [8, 20], fidgets: ['hips', undefined, 'film', 'listen'] },
  lean: { weight: 1.1, seconds: [14, 36], base: 'lean', fidgets: ['listen', 'phone', undefined, 'drink'] },
  sweep: { weight: 0.5, seconds: [16, 32], fidgets: ['sweep'], hours: [7, 21] },
  counter: { weight: 0.7, seconds: [9, 16], fidgets: ['talk', undefined, 'hips'], hours: [9, 21] },
  home: { weight: 0.45, seconds: [20, 60], fidgets: [undefined] },
  // Hasta que llega el autobús o se cansa de esperar.
  stop: { weight: 2.2, seconds: [45, 100], fidgets: ['phone', undefined, 'watch', 'listen', undefined, 'read'], hours: [FIRST_BUS + 0.3, LAST_BUS - 0.4] },
  // Escaparates: se mira y a veces se señala.
  window: { weight: 0.8, seconds: [6, 14], fidgets: ['hips', undefined, 'point', 'scratch', 'listen'], hours: [9, 22.5] },
  // Recados: los sortea `errand`, según el negocio y si está abierto.
  shop: { weight: 0, seconds: [12, 24], fidgets: ['pick', 'talk', undefined, 'pick', 'listen'] },
  // Paradas de quien está trabajando: las pone `serve`.
  work: { weight: 0, seconds: [5, 10], fidgets: [undefined] },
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

/** Tirón en marcha: quién roba, a quién (`null`, al jugador) y qué lleva. */
interface Heist {
  thief: Mind;
  victim: Mind | null;
  loot: number;
  taken: boolean;
  age: number;
}

/** Caja de un comercio. */
interface Till {
  cash: number;
  full: number;
  /** Segundos vaciándola; −1 si está cerrada. */
  open: number;
  alarmed: boolean;
  /** Segundos durante los que no quiere ver al jugador. */
  barred: number;
}

/** Alguien que ya se ha presentado al jugador, y dónde está si anda por la calle. */
export interface Acquaintance {
  who: number;
  grudge: number;
  agent: NpcAgent | null;
}

export interface Mind {
  /** Lo que siente ahora: se mueve con lo que pasa y vuelve a su carácter. */
  emotion: Emotion;
  /** Lo que sabe que ha hecho el jugador. */
  deeds: Deed[];
  /** Segundos hasta que vuelva a fijarse en si es quien cree. */
  wary: number;
  /** Hasta cuándo no vuelve a fijarse en el arma que lleva colgada el jugador. */
  uneasy: number;
  /** Último aspecto del jugador que ha juzgado. */
  judged: string;
  /** Rato del día en el que está. */
  phase: Phase;
  /** Le asusta algo que no viene del jugador. */
  elsewhere: boolean;
  /** Ánimo que le pone un suceso mientras participa en él. */
  feels?: Mood | undefined;
  /** Grupo en el que está. */
  party: Party | null;
  /** Ha dejado el coche un momento y va a volver a subirse. */
  errand: boolean;
  /** Segundos que lleva su coche sin que lo toque: cada vez apetece más. */
  carIdle: number;
  /** Cómo estaba su coche la última vez que lo miró. */
  carHealth: number;
  /** Lo han detenido: al soltarlo desaparece un buen rato. */
  jailed: boolean;
  /** A quién persigue: al ladrón o al jugador. */
  quarry: 'thief' | 'player';
  /** Quién es: nombre, oficio y manías. */
  person: Person;
  /** Veces que ha tratado bien con el jugador, y si ya se ha presentado. */
  rapport: number;
  met: boolean;
  traits: Traits;
  /** Su vida fuera de este momento, y cómo lleva el día, de −1 a 1. */
  life: Life;
  humor: number;
  /** Entregas de su historia que ha contado, y si el jugador le hizo daño alguna vez. */
  told: number;
  wronged: boolean;
  /** Lo que le han quitado era una moto. */
  biker?: boolean;
  /** Recado que está haciendo dentro de un local que no se ve por dentro. */
  errands: LocalDef | null;
  /** Lo que le falta, lo que se ha propuesto y lo último que se propuso. */
  needs: Needs;
  plan: Plan | null;
  lastPlan: PlanId | null;
  /** A quién ha ido a buscar. */
  sought: Mind | null;
  /** Segundos con el jugador detrás, plantado delante o cortándole el paso, y los que faltan para volver a fijarse. */
  tailed: number;
  stared: number;
  blocked: number;
  ignore: number;
  /** Segundos que aprieta el paso. */
  quick: number;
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
  /** Dónde está dentro de su casa, si no ha salido. */
  lodging: Lodging | null;
  /** Ve al jugador; se comprueba unas pocas veces por segundo. */
  sees: boolean;
  sense: number;
  hush: number;
  health: number;
  blow: number;
  landed: boolean;
  knownDown: Set<NpcAgent>;
  /** Cuerpo que ha encontrado y por el que tiene que pedir una ambulancia. */
  mustAid: NpcAgent | null;
  /** Acaban de reanimarlo: aún tiene que situarse. */
  dazed: boolean;
  talk: Talk | null;
  line: number;
  /** Lleva mochila, y lo que le falta para volver a ponérsela. */
  pack: boolean;
  packing: number;
  /** Con quién va de paseo y cuánto le queda de compañía. */
  friend: Mind | null;
  friendLeft: number;
  fidget: number;
  /** Segundos en casa, fuera de la calle. */
  indoors: number;
  /** Está tras un portal, del que puede salir a la vista de cualquiera. */
  porch: boolean;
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
  /** Sitios seguidos a los que no ha ido por no cruzar por mitad de la calzada. */
  balks: number;
  target: Vec2 | null;
  wasDown: boolean;
  /** Autobús que le espera con las puertas abiertas. */
  coach: Coach | null;
  /** Rumbo fijo mientras posa. */
  posing: number | undefined;
  /** Hacia dónde se quedó vuelto al pararse; sin él, mira hacia donde anda. */
  turned: number | undefined;
}

/** Gritos: interrumpen lo que estuviera diciendo. */
const URGENT: ReadonlySet<LineKind> = new Set(['panic', 'shots', 'aimed']);

const TILL_S = 4;
const TILL_REACH = 3.4;
const TILL_CASH = [150, 210, 330] as const;
const FLEE_SPEED = 4.3;
/** Mientras el jugador esté a la vista y a menos de esto, el miedo que se le tiene no se pasa. */
const DREAD_M = 22;
/** Destinos que descarta antes de cruzar por donde sea. */
const MAX_BALKS = 5;
/** Con más miedo que este, al volver a verlo se echa a correr; con menos, se aparta. */
const DREAD_S = 45;
/** Lo que pasa ingresado quien se lleva la ambulancia, antes de que se le vuelva a ver. */
const HEAL_S = 420;
/** Lo que corre antes de sentirse a salvo de quien le asustó. */
const SAFE_M = 17;
const CALL_S = 4.5;
const TALK_LINE_S = 2.6;

const turnTo = (from: Vec2, to: Vec2): number => Math.atan2(to.x - from.x, to.z - from.z);
/** Los vecinos con los que se mide cuánta gente sale a cada hora. */
const SAMPLE: readonly number[] = Array.from({ length: 160 }, (_, i) => TOWN.first + i * 4);
const a0 = (m: Mind): number => m.self.who ?? m.self.id;
const gap = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);

/** A más de esto del jugador, el vecino se recicla en otro que esté más cerca. */
const KEEP_M = 62;
/** Más allá no queda nadie: sin sitio cerca del jugador al que mudarse, deja de existir. */
const VANISH_M = 78;
/** Un salto así entre dos recuentos es un traslado, no un paseo. */
const JUMP_M = 60;
/** Más lejos que esto del centro de lo estudiado, los sitios conocidos solo cubren una esquina de lo que se ve. */
const STALE_M = 34;
/** Puntos de acera que tocan a cada vecino: en una carretera de las afueras hay menos gente que en una plaza. */
const ROOM_EACH = 5;
/** Lo que saca gente a la calle, y los que hay aunque no haya nada de eso. */
const LURES: ReadonlySet<SpotKind> = new Set(['home', 'shop', 'window', 'work', 'bench', 'stop']);
const QUIET = 5;
const POPULATE_S = 0.5;
/** Delitos que no hacen ruido: hay que estar mirando. */
const QUIET_CRIMES: ReadonlySet<CrimeKind> = new Set(['trespass', 'theft', 'burglary', 'brandish']);
/** Corrillos a la vez, y cada cuánto se mira si se forma otro. */
const MOST_CIRCLES = 2;
const MINGLE_S = 1.5;

/** Vecinos y recuerdos que caben en una partida guardada. */
const KNOWN_KEPT = 150;
const GONE_KEPT = 400;
const DEEDS_KEPT = 4;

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
  /** Trabajadores que ya han pasado por la calle. */
  private shift = 0;
  private works: Spot[] = [];
  private places: Places = { spots: [], strolls: [], landmarks: [] };
  /** Los sitios, por clase: se consultan en cada decisión. */
  private readonly byKind = new Map<SpotKind, Spot[]>();
  private talks: Talk[] = [];
  /** Muy por encima de los números de los dependientes y de los agentes: con el mismo, a un vecino lo tomaban por el mecánico. */
  private nextId = 1_000_000;
  private census = 0;
  /** Sitios a los que no se ha sabido llegar, y quiénes: ellos no insisten, y si son dos, nadie. */
  private readonly shut = new Map<string, Set<number>>();
  /** Dónde estaba el jugador en el último recuento, y si acaba de llegar de lejos. */
  private lastCount: Vec2 | null = null;
  private arriving = true;
  /** Corros, partidas y visitas del barrio. */
  parties: Party[] = [];
  /** Coches con dueño, si los hay. */
  garage: Garage | null = null;
  /** Semáforos, si los hay: a pie también se respetan. */
  signals: Signals | null = null;
  /** Qué pasa por una parada; lo saben los autobuses. */
  timetable: ((stop: number) => StopNews) | null = null;
  private hour = 12;
  private look: PlayerLook | null = null;
  /** Lo último que ha dado que hablar, hasta que alguien se junte a comentarlo. */
  private stir: (Vec2 & { at: number }) | null = null;
  private mingleIn = MINGLE_S;
  /** Coche del jugador ante el que ya se ha parado la gente. */
  private gazed = '';
  /** Hay alguien en el suelo: solo entonces merece la pena mirar si se le ve. */
  private anyDown = false;
  /** Lo que recuerdan del jugador los vecinos que ahora no están en la calle, y los que ya no volverán. */
  private readonly memories = new Map<number, Memory>();
  private readonly gone = new Set<number>();
  /** Ingresados en el hospital, y hasta qué segundo de la partida. */
  private readonly healing = new Map<number, number>();
  /** Lo último que ha pasado en el barrio: corre de boca en boca. */
  private news: { text: string; age: number }[] = [];
  /** Frases recientes: no se repiten seguidas. */
  private readonly spoken: string[] = [];
  /** Extensión de la ciudad, para que cada uno pare por su barrio. */
  town: Bounded | null = null;
  /** Sucesos propios de cada hora. */
  readonly scenes: Scenes;
  /** Rincones con gente propia; vacío si la zona no tiene. */
  corners: Corners;
  private heist: Heist | null = null;
  private nextHeist = 55;
  private readonly tills = new Map<NpcAgent, Till>();
  /** Lo que dice el jugador, para su bocadillo. */
  playerSay: { text: string; left: number; loud: boolean } | undefined;

  /** Llueve lo bastante para notarlo. */
  raining = false;

  constructor(
    private readonly npcs: NpcManager,
    private readonly grid: PathGrid,
    private readonly hooks: CrowdHooks,
    seed = 5,
  ) {
    this.rnd = mulberry32(seed);
    this.corners = new Corners([], this.cornerHooks);
    this.scenes = new Scenes({
      minds: this.minds,
      places: () => this.places,
      near: (x, z, radius) => this.near(x, z, radius),
      police: (at, radius) => this.npcs.agents.find((o) => o.role === 'police' && o.active && o.alive && !o.seat && gap(o, at) < radius) ?? null,
      sees: hooks.sees,
      start: (m, act, left, gesture) => this.start(m, act, left, gesture),
      tell: (m, text, loud = false) => {
        this.tell(m, text);
        m.self.say!.loud = loud;
      },
      walk: (m, to, speed, step, near) => this.walk(m, to, speed, step, near),
      around: (m, least) => this.around(m, least),
      open: (from, to) => this.grid.straight(from, to),
      road: (m) => this.onRoad(m),
      kerb: (m) => this.kerb(m),
      scare: (m, from) => {
        this.threat(m, from.x, from.z);
        this.start(m, 'flee', 8);
      },
      goIndoors: (m, seconds) => this.goIndoors(m, seconds),
      fetch: (p) => this.fetch(p),
      bond: (m, o) => this.bond(m, o),
      hearsay: (text) => this.hearsay(text),
      cheer: (m, by) => this.cheer(m, by),
    }, seed);
  }

  /** Prepara los rincones de la zona; `known` son los que ya se han visitado. */
  setCorners(defs: readonly CornerDef[], known: readonly string[] = [], saved: SavedCorners | null = null, seed = 11): void {
    this.corners = new Corners(defs, this.cornerHooks, seed, known, saved);
  }

  private readonly cornerHooks: CornerHooks = {
    mindOf: (who) => this.roles.get(who) ?? null,
    roofed: (at, p = at) => this.hooks.indoors?.(at, p.x, p.z) === true,
    enrol: (who, at, p, afoot) => this.enrol(who, at, p, afoot),
    walk: (m, to, speed, step, near) => this.walk(m, to, speed, step, near),
    leave: (m) => {
      this.start(m, 'stroll', 60);
      m.target = this.around(m, 34);
    },
    watches: (m, p) => this.hooks.sees(m.self, p.x, p.z) && this.eyes(m, p),
    playerSays: (text) => { this.playerSay = { text, left: 1.4 + text.length * 0.04, loud: false }; },
    hearsay: (text) => this.hearsay(text),
  };
  // ------------------------------------------------------------------- citas

  /** Quién lleva las citas y a la gente del jugador. */
  guests: Guests | null = null;
  /** Citados que están en la calle: nadie ocupa su sitio ni su nombre. */
  private readonly cited = new Map<number, Mind>();

  /** El citado, si está en la calle y en pie. */
  guest(who: number): Mind | null {
    return this.cited.get(who) ?? null;
  }

  /** Hace venir a un vecino: desde donde esté, si ya andaba por aquí; si no, ya en su sitio o llegando a pie. */
  summon(who: number, at: Vec2, p: Presence, afoot: boolean): Mind | null {
    const old = [...this.minds.values()].find((m) => m.self.who === who && m.self.resident);
    if (old) {
      if (old.self.seat || !old.self.alive || old === this.hostage || this.heist?.thief === old) return null;
      if (!old.self.away) {
        if (!ROUTINE.has(old.act) || old.mustCall) return null;
        this.cited.set(who, old);
        this.start(old, 'deal', 1e9);
        return old;
      }
      this.erase(old);
    }
    const from = afoot ? this.entry(p, false) : at;
    if (!from || this.gone.has(who)) return null;
    const a = this.npcs.spawn(this.nextId, [{ x: from.x, z: from.z }], 0, 1.4, 'civilian');
    this.nextId += 1;
    a.resident = true;
    a.who = who;
    const m = this.mind(a);
    this.cited.set(who, m);
    this.start(m, 'deal', 1e9);
    return m;
  }

  /** Vuelve a lo suyo tras un susto. */
  recite(m: Mind): boolean {
    if (m.act === 'deal') return true;
    if (!ROUTINE.has(m.act) || m.mustCall || m.self.seat || m === this.hostage || m.self.down > 0 || !m.self.alive) return false;
    this.start(m, 'deal', 1e9);
    return true;
  }

  /** Ya no tiene nada que hacer con el jugador: sigue con su vida. */
  unsummon(who: number): void {
    const m = this.cited.get(who);
    if (!m) return;
    this.cited.delete(who);
    if (m.act !== 'deal') return;
    this.start(m, 'stroll', 60);
    m.target = this.around(m, 34);
  }

  /** Camina por la calle hasta un punto, rodeando lo que haya. */
  lead(m: Mind, to: Vec2, speed: number, dt: number, near?: number): boolean {
    return this.walk(m, to, speed, dt, near);
  }

  /** Sitio despejado más a mano de un punto. */
  footing(at: Vec2): Vec2 {
    return this.fit(at);
  }

  /** Ha muerto. */
  lost(who: number): boolean {
    if (this.gone.has(who)) return true;
    const m = this.cited.get(who);
    return m !== undefined && (!m.self.alive || m.health <= 0);
  }

  /** Está ingresado en el hospital. */
  ailing(who: number): boolean {
    return (this.healing.get(who) ?? 0) > this.clock;
  }

  /** Gente de los rincones que está en la calle. */
  private readonly roles = new Map<number, Mind>();

  private enrol(who: number, at: Vec2, p: Presence, afoot: boolean): boolean {
    // Quien estuvo en el hospital vuelve cuando lo dice su rincón.
    this.gone.delete(who);
    const from = afoot ? this.entry(p, false) : at;
    if (!from) return false;
    const a = this.npcs.spawn(this.nextId, [{ x: from.x, z: from.z }], 0, 1.4, 'civilian');
    this.nextId += 1;
    a.resident = true;
    a.who = who;
    const m = this.mind(a);
    this.roles.set(who, m);
    this.start(m, 'corner', 1e9);
    return true;
  }

  /** Delito del jugador que se comenta en la calle. */
  private rumour(kind: CrimeKind): void {
    const text = ({ assault: 'Un tipo va pegando a la gente.', run_over: 'Han atropellado a una persona y se han dado a la fuga.', robbery: 'Han atracado a alguien a plena luz.', theft: 'Han robado un coche en la calle de al lado.', brandish: 'Hay uno por ahí con una pistola en la mano.', burglary: 'Han forzado una casa del barrio.', police_assault: 'Se han liado a golpes con la policía.' } as Partial<Record<CrimeKind, string>>)[kind];
    if (text) this.hearsay(text);
  }

  /** Sitios de la parte del mapa en la que está el jugador. */
  setPlaces(places: Places): void {
    this.shut.clear();
    this.places = places;
    this.byKind.clear();
    for (const s of places.spots) {
      const list = this.byKind.get(s.kind);
      if (list) list.push(s);
      else this.byKind.set(s.kind, [s]);
    }
  }

  /** Prepara los sitios de reunión del barrio y las paradas de las visitas. */
  setGatherings(defs: readonly GatheringDef[], stops: readonly (Vec2 & { angle: number })[], works: readonly WorksDef[] = []): void {
    this.works = works.flatMap(worksSpots);
    this.parties = defs.map((def) => new Party(def, stops, this.fit, this.rnd));
  }

  private readonly fit = (p: Vec2): Vec2 => (this.grid.straight(p, p) && !this.grid.blocked(p) ? { x: p.x, z: p.z } : this.grid.refuge(p) ?? { x: p.x, z: p.z });

  /**
   * Mantiene `count` vecinos alrededor del jugador. Los que quedan lejos dejan su
   * sitio a otros más cercanos, así que el coste no crece con el tamaño del mapa.
   */
  populate(count: number, here: Presence, dt = POPULATE_S): void {
    this.census -= dt;
    if (this.census > 0) return;
    this.census = POPULATE_S;
    // Alrededor de donde va a estar, no de donde está: yendo deprisa, la gente saldría ya a su espalda.
    const p = here.ahead ? { ...here, ...here.ahead } : here;
    const left = (a: Vec2): boolean => gap(a, p) > KEEP_M && gap(a, here) > KEEP_M;
    // Recién llegado de golpe, la calle ya tiene gente; andando, van apareciendo sin que se les vea.
    if (!this.lastCount || gap(this.lastCount, p) > JUMP_M) this.arriving = true;
    const opening = !this.lastCount;
    this.lastCount = { x: p.x, z: p.z };
    this.clearFar(p, here);
    // La gente de los rincones ocupa el sitio de otros vecinos: el gasto es el mismo.
    count = Math.max(24, count - this.corners.crew);
    // Mientras se estudia el sitio nuevo no viene nadie: saldrían todos por la única esquina conocida.
    if (this.places.strolls.length === 0 || (this.places.center && gap(this.places.center, p) > STALE_M)) return;
    // Y junto a un descampado, con cuatro portales, no hay gente como en el centro.
    const lures = this.places.spots.reduce((n, s) => n + (LURES.has(s.kind) ? 1 : 0), 0);
    count = Math.min(count, Math.ceil(this.places.strolls.length / ROOM_EACH), Math.ceil(QUIET + lures * 1.2));
    this.staff(p);
    const residents = this.npcs.agents.filter((a) => a.resident && !serviceOf(a.who ?? 0) && this.cited.get(a.who ?? 0)?.self !== a);
    const first = residents.length === 0 && this.arriving;
    // Quien va al volante de su coche también cuenta; los conductores retirados se olvidan.
    let aboard = 0;
    for (const [a, m] of this.minds) {
      if (a.seat && a.resident && !serviceOf(a.who ?? 0)) aboard += 1;
      else if (!a.seat && !a.active && !a.away && a.role === 'civilian' && !this.npcs.agents.includes(a)) {
        this.release(m);
        this.minds.delete(a);
      }
    }
    for (let n = residents.length + aboard; n < count; n += 1) {
      const at = this.entry(p, first, opening);
      if (!at) break;
      this.arriving = false;
      const a = this.npcs.spawn(this.nextId, [at], 0, 1.4, 'civilian');
      this.nextId += 1;
      a.resident = true;
      a.who = this.newcomer(p);
      this.settleIn(this.mind(a));
    }
    this.relieve(residents, count, p);
    if (first && !this.arriving) this.seedParties(p.hour);
    // Conductores que se quedaron a pie: sobran cuando ya no se les ve.
    let spare = residents.length + aboard - count;
    for (const a of residents) {
      const m = this.mind(a);
      if (a.car || this.heist?.thief === m) continue;
      if (spare > 0 && a.alive && !m.mustCall && (a.away || left(a))) {
        this.erase(m);
        spare -= 1;
        continue;
      }
      if (!a.alive || m.mustCall || !left(a)) continue;
      const at = this.entry(p, false);
      if (!at) {
        if (gap(a, p) > VANISH_M) this.erase(m);
        continue;
      }
      Object.assign(a, { x: at.x, z: at.z, waypoints: [at], away: false, health: 100 });
      this.reborn(m, p);
    }
  }

  /** Quien está trabajando o durmiendo deja su sitio en la calle a otro que a esta hora anda por ella. */
  private relieve(residents: readonly NpcAgent[], count: number, p: Presence): void {
    if (residents.filter((a) => !a.away).length >= count * bustle(p.hour, SAMPLE)) return;
    const inside = residents.map((a) => this.mind(a)).find((m) => m.self.away && !m.self.car && !m.errands && !m.jailed && !m.mustCall && staysIn(m.phase) && this.heist?.thief !== m);
    if (!inside) return;
    const who = this.newcomer(p);
    const at = isOut(who, p.hour) ? this.entry(p, false) : null;
    if (!at) return;
    Object.assign(inside.self, { x: at.x, z: at.z, waypoints: [at], away: false, health: 100 });
    this.reborn(inside, p, who);
  }

  /** Nadie sigue con su vida donde no está el jugador: se recuerda lo vivido y se borra el resto. */
  private clearFar(p: Presence, here: Presence): void {
    for (const a of [...this.npcs.agents]) {
      if (!a.resident || a.seat || a.tended || Math.abs(a.x - p.x) + Math.abs(a.z - p.z) < VANISH_M || gap(a, p) < VANISH_M || gap(a, here) < VANISH_M) continue;
      const m = this.mind(a);
      // El ladrón y quien va a avisar a la policía acaban antes lo suyo.
      if (this.heist?.thief === m || m.mustCall) continue;
      // Quien aún tiene sitio cerca del jugador se muda, como siempre, con su cuerpo ya hecho.
      if (!m.person.service && this.cited.get(a.who ?? 0) !== m && !a.car && a.alive && this.places.strolls.some((s) => gap(s, p) < KEEP_M)) continue;
      this.erase(m);
    }
  }

  /** Deja su puesto, si tenía uno. */
  private strike(m: Mind): void {
    const { who } = m.self;
    if (who === undefined) return;
    if (this.roles.get(who) === m) this.roles.delete(who);
    if (this.cited.get(who) === m) this.cited.delete(who);
  }

  private erase(m: Mind): void {
    const a = m.self;
    this.strike(m);
    this.release(m);
    this.remember(m);
    for (const o of this.minds.values()) if (o.friend === m) o.friend = null;
    m.talk = null;
    a.car = undefined;
    a.active = false;
    this.minds.delete(a);
    this.npcs.remove(a);
  }

  /**
   * Turnos de trabajo: cada servicio con faena cerca pone a su gente, de uniforme
   * y aparte de los vecinos. Al acabar el turno, o al quedar lejos, se retiran.
   */
  private staff(p: Presence): void {
    const crew = [...this.minds.values()].filter((m) => m.person.service && m.self.role === 'civilian' && !m.self.seat);
    for (const m of crew) {
      const a = m.self;
      const far = gap(a, p);
      if (m.mustCall || a.tended || !(far > KEEP_M || (far > 28 && !(m.person.service === 'propio' ? this.corners.onDuty(m) : onShift(m.person.service!, p.hour))) || !a.alive && far > 28)) continue;
      this.erase(m);
      crew.splice(crew.indexOf(m), 1);
      break;
    }
    for (const service of Object.keys(SERVICES) as Service[]) {
      const mine = crew.filter((m) => m.person.service === service).length;
      if (mine >= SERVICES[service].crew || !onShift(service, p.hour)) continue;
      const stops = this.rounds(service, p);
      if (stops.length === 0) continue;
      // La primera vez ya están en faena; luego llegan por donde no se les vea.
      const at = this.npcs.agents.some((a) => a.resident) ? this.entry(p, false) : stops[Math.floor(this.rnd() * stops.length)]!;
      if (!at) return;
      this.shift += 1;
      const a = this.npcs.spawn(this.nextId, [{ x: at.x, z: at.z }], 0, 1.4, 'civilian');
      this.nextId += 1;
      a.resident = true;
      a.who = workerId(service, this.shift);
      this.mind(a);
    }
  }

  /** Paradas de un servicio alrededor de un punto. */
  private rounds(service: Service, at: Vec2): Spot[] {
    const { spots, strolls } = this.places;
    const close = (s: Vec2): boolean => gap(s, at) < 45;
    const work = (id: string, s: Vec2, face: number): Spot => ({ id: `work-${id}`, kind: 'work', x: s.x, z: s.z, face });
    switch (service) {
      case 'barrendero':
        return strolls.filter((s, i) => i % 5 === 0 && gap(s, at) < 30).map((s) => work(`${s.x.toFixed(1)}:${s.z.toFixed(1)}`, s, s.x * 7 + s.z * 3));
      case 'cartero':
        // Portales y telefonillos: la puerta de los locales y los tramos de fachada.
        return spots.filter((s) => (s.kind === 'sweep' || (s.kind === 'lean' && s.front)) && close(s)).map((s) => work(s.id, s.front ?? s, s.face + Math.PI));
      case 'obrero':
        return this.works.filter(close);
      case 'camarero':
        return this.parties.filter((q) => q.def.kind === 'terraza' && close(q.def)).flatMap((q) => [0, 1, 2, 3].map((i) => {
          const a = q.def.angle + Math.PI / 4 + (i * Math.PI) / 2;
          return work(`${q.def.x}:${q.def.z}:${i}`, { x: q.def.x + Math.sin(a) * 0.95, z: q.def.z + Math.cos(a) * 0.95 }, a + Math.PI);
        })).filter((s) => !this.grid.blocked(s));
      case 'conductor':
      case 'propio':
        return [];
    }
  }

  /** De servicio no se pasea ni se descansa: de una parada a la siguiente. */
  private serve(m: Mind, service: Service, p: Presence): void {
    const a = m.self;
    const taken = new Set([...this.minds.values()].map((o) => o.spot?.id));
    const stops = onShift(service, p.hour) ? this.rounds(service, a).filter((s) => !taken.has(s.id) && gap(s, a) > 1.2) : [];
    if (stops.length === 0) {
      this.start(m, 'stroll', 30);
      m.target = this.around(m, 30);
      return;
    }
    // El camarero atiende antes donde hay gente; los demás, lo que pille más cerca.
    const busy = (s: Vec2): number => (service === 'camarero' && this.parties.some((q) => q.size > 0 && gap(q.def, s) < 1.2) ? -20 : 0);
    stops.sort((s, o) => gap(s, a) + busy(s) - gap(o, a) - busy(o));
    this.begin(m, stops[Math.floor(this.rnd() * Math.min(service === 'camarero' ? 6 : 4, stops.length))]!);
  }

  /** Al empezar el día ya hay corros en marcha. */
  private seedParties(hour: number): void {
    const free = [...this.minds.values()].filter((m) => m.self.resident && !m.person.service && !m.friend && !m.traits.jogger && !posted(m));
    const open = this.parties.filter((q) => q.open(hour, this.raining)).map((q) => ({ q, r: this.rnd() })).sort((a, b) => a.r - b.r).map(({ q }) => q);
    for (const party of open) {
      const want = party.plan.least;
      if (free.length < want + 8) break;
      this.convene(party, want, free);
    }
  }

  /** Monta un grupo con gente ya en su sitio. */
  convene(party: Party, want = party.slots.length, free = [...this.minds.values()].filter((m) => m.self.resident && !m.person.service && m.self.active && !m.self.seat && !m.party && !posted(m) && !m.friend && !m.traits.jogger)): void {
    for (let i = 0; i < want && free.length > 0 && party.vacancy() >= 0; i += 1) {
      const elder = party.plan.elder > 1;
      const [m] = free.splice(Math.max(0, free.findIndex((o) => o.traits.elder === elder)), 1);
      this.enter(m!, party);
      const slot = party.slots[party.members.indexOf(m!)]!;
      Object.assign(m!.self, { x: slot.x, z: slot.z });
      m!.landed = true;
      m!.left = this.stayFor(party) * (m!.self.car ? 0.4 : 1);
    }
  }

  private stayFor(party: Party): number {
    const [least, most] = party.plan.seconds;
    return least + this.rnd() * (most - least);
  }

  /**
   * Alguien del censo que ahora mismo podría andar por aquí: vive cerca, es su
   * hora de salir y, si se puede, no repite nombre ni oficio con quien ya está.
   * Mejor aún si conoce a alguno.
   */
  private newcomer(p: Presence | null = null): number {
    const around = [...this.minds.values()].filter((m) => m.self.resident);
    const here = new Set(around.map((m) => m.self.who));
    let best = 0;
    let least = Infinity;
    for (let i = 0; i < 36; i += 1) {
      const who = TOWN.first + Math.floor(this.rnd() * TOWN.size);
      if (here.has(who) || this.gone.has(who) || this.guests?.expected(who) || (this.healing.get(who) ?? 0) > this.clock) continue;
      const person = personOf(who);
      let score = isOut(who, p?.hour ?? this.hour) ? 0 : 3;
      if (p && this.town) {
        const [u, v] = hauntOf(who);
        score += Math.min(6, gap(spotIn(this.town, u, v), p) / 45);
      }
      let known = 0;
      for (const { person: o, self } of around) {
        score += (o.name === person.name ? 6 : 0) + (o.job === person.job ? (o.female === person.female ? 1.6 : 0.8) : 0);
        const bond = bondOf(who, self.who ?? 0);
        if (bond && bond !== 'vecinos') known += 1;
      }
      score -= Math.min(3, known * 1.5);
      if (score >= least) continue;
      least = score;
      best = who;
    }
    return best || this.stranger();
  }

  /** Segundos de partida, para saber cuánto hace de cada recuerdo. */
  private clock = 0;

  /** Se va de la calle: guarda lo que ha vivido con el jugador por si vuelve. */
  private remember(m: Mind): void {
    const { who } = m.self;
    if (who === undefined || !(inTown(who) || this.roles.has(who) || roleOf(who))) return;
    if (m.health <= 0 || !m.self.alive) {
      this.gone.add(who);
      this.memories.delete(who);
    } else if (m.rapport > 0 || m.grudge > 0.3 || m.wronged || m.met || m.fear > 0 || m.deeds.length > 0) this.memories.set(who, { deeds: m.deeds, rapport: m.rapport, met: m.met, grudge: m.grudge, told: m.told, wronged: m.wronged, fear: m.fear, at: this.clock });
  }

  /** Lo que los vecinos recuerdan del jugador, para la partida guardada: primero, quien se ha presentado. */
  save(): SavedPeople {
    const known = new Map<number, Memory>(this.memories);
    const gone = new Set(this.gone);
    for (const { self, health, rapport, met, grudge, told, wronged, fear, deeds } of this.minds.values()) {
      const { who } = self;
      if (who === undefined || !(inTown(who) || this.roles.has(who) || roleOf(who))) continue;
      if (health <= 0 || !self.alive) gone.add(who);
      else if (met || wronged || rapport > 0 || grudge > 0.3) known.set(who, { rapport, met, grudge, told, wronged, fear, deeds, at: this.clock });
    }
    for (const who of gone) known.delete(who);
    const weight = (m: Memory): number => (m.met ? 4 : 0) + (m.wronged ? 2 : 0) + Math.min(1, m.rapport + m.grudge);
    return {
      clock: this.clock, gone: [...gone].slice(-GONE_KEPT),
      known: [...known].sort((a, b) => weight(b[1]) - weight(a[1])).slice(0, KNOWN_KEPT).map(([who, m]) => ({ who, ...m, deeds: m.deeds.slice(-DEEDS_KEPT).map((d) => ({ ...d, guise: { ...d.guise, ride: d.guise.ride ?? null } })) })),
    };
  }

  load({ clock, gone, known }: SavedPeople): void {
    this.clock = clock;
    for (const who of gone) this.gone.add(who);
    for (const { who, ...m } of known) this.memories.set(who, m as Memory);
    // A quien ya estaba en la calle al montar el barrio también le vuelve la memoria.
    for (const m of [...this.minds.values()]) {
      const { who } = m.self;
      if (who === undefined) continue;
      if (this.gone.has(who) && m.self.resident && !m.self.car) this.erase(m);
      else if (this.memories.has(who)) Object.assign(m, this.memoryOf(who));
    }
  }

  private memoryOf(who: number): Pick<Mind, 'rapport' | 'met' | 'grudge' | 'told' | 'wronged' | 'fear' | 'deeds'> {
    const old = this.memories.get(who);
    return { deeds: old ? fade(old.deeds, this.clock) : [], rapport: old?.rapport ?? 0, met: old?.met ?? false, grudge: old?.grudge ?? 0, told: old?.told ?? 0, wronged: old?.wronged ?? false, fear: old ? Math.max(old.wronged ? DREAD_S : 0, old.fear - (this.clock - old.at)) : 0 };
  }

  /** Lo que une a dos de la calle. */
  bond(m: Mind, o: Mind): Bond | null {
    return bondOf(m.self.who ?? 0, o.self.who ?? 0);
  }

  /** Algo de lo que se hablará un rato. */
  hearsay(text: string): void {
    this.news = [{ text, age: 0 }, ...this.news.filter((n) => n.text !== text)].slice(0, 3);
  }

  private cheer(m: Mind, by: number): void {
    m.humor = Math.max(-1, Math.min(1, m.humor + by));
  }

  /** Ficha de quien se ha presentado: cuanto más trato, más se sabe. */
  portrait(a: NpcAgent): string | null {
    const m = this.minds.get(a);
    return m?.met && m.person.service !== 'propio' ? portrait(a.who ?? a.id, m.told) : null;
  }

  /** Lo que se ve que está haciendo, en pocas palabras. */
  doing(a: NpcAgent): string | null {
    const m = this.minds.get(a);
    if (!m) return null;
    const mate = m.talk ? (m.talk.a === m ? m.talk.b : m.talk.a) : m.friend;
    if (m.person.service) return `${m.person.service === 'propio' ? '' : 'trabajando: '}${tradeOf(a0(m), m.person).title}`;
    if (m.talk) return m.talk.quarrel ? 'discutiendo' : `charlando${mate?.met ? ` con ${mate.person.name}` : ''}`;
    if (m.act === 'deal') return 'esperando a alguien';
    if (m.act === 'seek') return m.sought?.met ? `buscando a ${m.sought.person.name}` : 'buscando a alguien';
    // De camino se le nota a qué va.
    if (m.plan && (m.act === 'stroll' || m.act === 'idle' || (m.act === 'stay' && !m.landed && m.spot?.kind !== 'shop'))) return m.plan.def.goal;
    switch (m.act) {
      case 'stay': {
        const { spot } = m;
        if (spot?.local && spot.kind === 'shop') return `${m.landed ? 'en' : 'va a'} ${spot.local.name}`;
        if (spot?.local) return 'mirando escaparates';
        return spot ? ({ bench: 'descansando', view: 'mirando las vistas', lean: 'pasando el rato', sweep: 'barriendo la puerta', counter: 'de compras', home: 'de vuelta a casa', stop: 'esperando el autobús' } as Partial<Record<SpotKind, string>>)[spot.kind] ?? null : null;
      }
      case 'gather': return m.party?.def.kind === 'corrillo' ? 'en un corrillo' : m.party?.def.kind === 'mirones' ? 'curioseando' : 'con la gente';
      case 'lodge': return 'en su casa';
      case 'confront': case 'fight': return 'con cara de pocos amigos';
      case 'phone': return 'al teléfono';
      case 'board': case 'care': return 'con su coche';
      case 'flee': case 'cower': case 'scream': case 'held': return 'con el susto en el cuerpo';
      case 'follow': return mate?.met ? `de paseo con ${mate.person.name}` : 'de paseo, en compañía';
      default: return a.dog !== undefined && m.life.dog ? `paseando a ${m.life.dog}` : a.bag ? 'con la compra' : m.traits.jogger ? 'corriendo' : 'dando un paseo';
    }
  }

  /** Gente que se ha presentado al jugador: la que anda por la calle y la que se recuerda. */
  acquaintances(): Acquaintance[] {
    const out = new Map<number, Acquaintance>();
    for (const [who, { met, grudge }] of this.memories) if (met) out.set(who, { who, grudge, agent: null });
    for (const [agent, m] of this.minds) {
      const who = agent.who ?? agent.id;
      if (!m.met || m.person.service === 'propio') continue;
      if (agent.alive) out.set(who, { who, grudge: m.grudge, agent });
      else out.delete(who);
    }
    return [...out.values()];
  }

  /** Con quién hay trato de verdad: no basta con saber su nombre. */
  friends(): number[] {
    const warm = (m: Pick<Mind, 'rapport' | 'met' | 'grudge' | 'wronged'>): boolean => m.met && m.rapport >= 3 && m.grudge < 0.3 && !m.wronged;
    const out = new Set([...this.memories].filter(([, m]) => warm(m)).map(([who]) => who));
    for (const [agent, m] of this.minds) if (agent.who !== undefined && !m.person.service) { if (warm(m) && agent.alive) out.add(agent.who); else out.delete(agent.who); }
    return [...out].filter((who) => !this.gone.has(who));
  }

  /** Viene a casa del jugador y aparece ya en la puerta, sin que se le haya visto llegar. Nada, si anda metido en otra cosa. */
  usher(who: number, at: Vec2, p: Presence): Mind | null {
    const old = [...this.minds.values()].find((m) => m.self.who === who && m.self.resident);
    if (old) {
      if (old.self.seat || !old.self.alive || old === this.hostage || this.heist?.thief === old || this.cited.has(who) || (!old.self.away && (!ROUTINE.has(old.act) || old.mustCall))) return null;
      this.erase(old);
    }
    return this.summon(who, at, p, false);
  }

  /** Se va sin más: donde está no hay calle por la que seguir. */
  dismiss(who: number): void {
    const m = this.cited.get(who);
    if (m) this.erase(m);
  }

  /** Un detalle con alguien, aunque no esté delante. */
  favour(who: number): void {
    const m = [...this.minds.values()].find((o) => (o.self.who ?? o.self.id) === who);
    const kept = m ?? this.memories.get(who);
    if (!kept) return;
    kept.rapport += 2;
    kept.grudge = 0;
    kept.wronged = false;
    kept.fear = 0;
    kept.deeds = [];
  }

  /** Nombre de alguien que ya se ha presentado. */
  nameOf(a: NpcAgent): string | null {
    const m = this.minds.get(a);
    return m?.met ? m.person.name : null;
  }

  /** ¿Está ya la calle con su gente, tras llegar de golpe a otro barrio? */
  get gathered(): boolean {
    return !this.arriving || this.places.strolls.length === 0;
  }

  /** Dónde aparece alguien sin que se note: una casa o una calle fuera de la vista. */
  private entry(p: Presence, anywhere: boolean, opening = false): Vec2 | null {
    const { spots, strolls } = this.places;
    if (anywhere) {
      const around = opening ? strolls : strolls.filter((s) => gap(s, p) < KEEP_M);
      return this.roomiest(around);
    }
    const homes = spots.filter((s) => s.kind === 'home' && gap(s, p) > (s.portal ? 16 : 9) && gap(s, p) < KEEP_M);
    const far = strolls.filter((s) => gap(s, p) > 30 && gap(s, p) < KEEP_M * 0.9 && !p.sees?.(s));
    const from = far.length > 0 && (homes.length === 0 || this.rnd() < 0.5) ? far : homes;
    return this.roomiest(from);
  }

  /** De unos cuantos sitios al azar, el que tiene a la gente más lejos. */
  private roomiest(list: readonly Vec2[]): Vec2 | null {
    let best: Vec2 | null = null;
    let most = -1;
    for (let n = 0; n < 6 && list.length > 0; n += 1) {
      const at = list[Math.floor(this.rnd() * list.length)]!;
      let clear = 12;
      for (const a of this.npcs.agents) if (a.active && !a.away && !a.seat) clear = Math.min(clear, gap(a, at));
      // Mejor donde hay casas, tiendas o bancos que en la acera de un solar.
      if (this.places.spots.some((s) => LURES.has(s.kind) && gap(s, at) < 14)) clear += 5;
      if (clear <= most) continue;
      best = at;
      most = clear;
    }
    return best && { x: best.x, z: best.z };
  }

  /** Alguien que estaba en casa sale a la calle, por donde no se le vea aparecer. */
  private fetch(p: Presence): Mind | null {
    const at = this.entry(p, false);
    const m = [...this.minds.values()].find((o) => o.self.away && o.self.active && o.self.resident && !o.person.service && o.self.alive && !o.jailed && !o.self.car && !o.traits.jogger && !o.friend);
    if (!at || !m) return null;
    Object.assign(m.self, { x: at.x, z: at.z, away: false });
    m.indoors = 0;
    return m;
  }

  /** Detalles de quien acaba de llegar: la compra, un acompañante. */
  private settleIn(m: Mind): void {
    const a = m.self;
    a.bag = !m.traits.jogger && this.rnd() < 0.16;
    a.dogAt = undefined;
    a.dog = m.life.dog && !a.bag && !a.car && this.rnd() < 0.8 ? a.who : undefined;
    if (m.traits.jogger || this.rnd() > 0.32) return;
    const mates = [...this.minds.values()].filter((o) => o !== m && o.self.active && !o.friend && !o.traits.jogger && !o.person.service && o.self.role === 'civilian'
      && ROUTINE.has(o.act) && gap(o.self, a) < 25 && ![...this.minds.values()].some((x) => x.friend === o));
    // De paseo se sale con quien se conoce, si anda cerca.
    const mate = mates.find((o) => {
      const bond = this.bond(m, o);
      return bond !== null && bond !== 'renidos';
    }) ?? mates[Math.floor(this.rnd() * mates.length)];
    if (!mate) return;
    m.friend = mate;
    m.friendLeft = 90 + this.rnd() * 150;
  }

  mind(a: NpcAgent): Mind {
    let m = this.minds.get(a);
    if (!m) {
      this.people += 1;
      m = {
        emotion: calm(), wary: 0, uneasy: 0, judged: '', phase: phaseAt(a.who ?? a.id, this.hour), elsewhere: false,
        party: null, errand: false, carIdle: this.rnd() * 70, carHealth: 100, jailed: false, quarry: 'thief',
        person: personOf(a.who ?? a.id), traits: traitsOf(a.who ?? a.id), life: lifeOf(a.who ?? a.id), humor: NATURES[lifeOf(a.who ?? a.id).nature].humor, errands: null, act: 'idle', age: 0, left: this.rnd() * 2, spot: null, partner: null, self: a, ...this.memoryOf(a.who ?? a.id),
        needs: newNeeds(this.rnd), plan: null, lastPlan: null, sought: null, tailed: 0, stared: 0, blocked: 0, ignore: 0, quick: 0,
        threatX: 0, threatZ: 0, mustCall: false, lodging: null, sees: false, sense: this.rnd() * 0.3, hush: 0, health: a.health, blow: 0, landed: true,
        knownDown: new Set(), mustAid: null, dazed: false, pack: citizenLook(a.who ?? a.id).backpack !== undefined, packing: 0, talk: null, line: -1, friend: null, friendLeft: 0, fidget: 0, indoors: 0, porch: false, robbed: false, asked: 0, lastX: a.x, lastZ: a.z, heading: 0, pace: 0, glance: 0, chatRest: this.rnd() * 12, walker: new Walker(), balks: 0, target: null, wasDown: false, posing: undefined, turned: undefined, coach: null,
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
    this.informed();
    for (const m of this.minds.values()) {
      m.mustCall = false;
      m.fear *= 0.5;
      m.emotion.stress *= 0.5;
      if (m.act !== 'idle') this.start(m, 'idle', 1);
    }
  }

  // ----------------------------------------------------------------- estímulos

  /**
   * Quién se entera de un delito del jugador. Quien lo ve se queda con cómo iba;
   * `reported` es que la policía ya lo sabe por su cuenta. `gun`, que solo cuenta quien ve el arma en su mano.
   */
  observe(kind: CrimeKind, x: number, z: number, radius: number, heard = false, reported = false, gun = false): Mind[] {
    const at = { x, z };
    const quiet = QUIET_CRIMES.has(kind);
    return this.near(x, z, radius).filter((m) => {
      if (m.lodging?.asleep && kind === 'trespass') return false;
      const saw = this.hooks.sees(m.self, x, z) && (gun ? this.eyes(m, at) : !quiet || inView(this.sensor(m), at, 5));
      if (saw) this.memorise(m, kind, at, 'seen', Math.max(0.45, 1 - gap(m.self, at) / 45), reported);
      return saw || heard;
    });
  }

  private memorise(m: Mind, kind: CrimeKind, at: Vec2, how: Deed['how'], sure: number, reported = false): void {
    const { clothes, text, ride } = this.look ?? { clothes: '', text: 'ropa normal', ride: null };
    record(m.deeds, { kind, x: at.x, z: at.z, at: this.clock, times: 1, sure, guise: { clothes, text, ride }, how, reported });
  }

  /** La policía ya sabe todo lo que se había visto hasta ahora. */
  informed(): void {
    for (const { deeds } of [...this.minds.values(), ...this.memories.values()]) for (const d of deeds) d.reported = true;
  }

  /** Apunta un delito del que hay testigos; devuelve cuántos. */
  witness(kind: CrimeKind, x: number, z: number, radius: number, heard = false, gun = false): number {
    const seen = this.observe(kind, x, z, radius, heard, false, gun).filter((m) => !this.sides(m));
    if (seen.length === 0) return 0;
    const same = this.incidents.find((i) => i.kind === kind);
    if (same) {
      same.times += 1;
      same.witnesses = Math.max(same.witnesses, seen.length);
      same.age = 0;
      same.x = x;
      same.z = z;
    } else this.incidents.push({ kind, x, z, times: 1, witnesses: seen.length, age: 0 });
    this.rumour(kind);
    for (const m of seen) m.fear = 150;
    // Llama uno solo: quien está más lejos y tiene más cuajo.
    if (![...this.minds.values()].some((m) => m.mustCall && m.self.alive)) {
      const rank = (m: Mind): number => gap(m.self, { x, z }) / 12 + m.traits.brave + (m.act === 'fight' ? -5 : 0);
      seen.sort((a, b) => rank(b) - rank(a))[0]!.mustCall = true;
    }
    return seen.length;
  }

  // ------------------------------------------------------------ en su casa

  /** Pone a un vecino dentro de su casa, a lo suyo hasta que alguien se cuele. */
  lodge(p: Presence, lodging: Lodging): NpcAgent {
    const a = this.npcs.spawn(this.nextId, [{ x: lodging.front.x, z: lodging.front.z }], lodging.floor ?? 0, 1.4, 'civilian');
    this.nextId += 1;
    a.resident = true;
    a.who = this.newcomer(p);
    const m = this.mind(a);
    this.start(m, 'lodge', 1e9);
    m.lodging = lodging;
    return a;
  }

  private within(m: Mind, p: Presence): boolean {
    return p.floor === m.self.floor && !p.inCar && (this.hooks.indoors?.(m.self, p.x, p.z) ?? false);
  }

  private dwell(m: Mind): void {
    const a = m.self;
    const { lodging } = m;
    if (!lodging) {
      this.start(m, 'idle', 1);
      return;
    }
    a.face = lodging.face;
    if (lodging.seated) {
      a.pin = lodging.at;
      a.base = 'sit';
    }
    if (lodging.asleep) {
      a.pin = lodging.at;
      a.sleeps = true;
    }
    if (lodging.asleep || m.fidget > m.age) return;
    m.fidget = m.age + 5 + this.rnd() * 6;
    const doing = lodging.seated ? ([undefined, 'phone', 'drink'] as const) : (['reach', 'wipe', 'reach'] as const);
    a.gesture = doing[Math.floor(this.rnd() * doing.length)];
  }

  /** Descubre al intruso: el que tiene cuajo lo echa; el resto sale corriendo y llama. */
  startle(a: NpcAgent, p: Presence): void {
    const m = this.mind(a);
    if (m.act !== 'lodge') return;
    this.witness('trespass', a.x, a.z, 0.5, true);
    this.threat(m, p.x, p.z);
    Object.assign(m, { fear: 150, mustCall: true, hush: 0, grudge: 1.6 });
    stir(m.emotion, { stress: 0.6, anger: 0.3 });
    if (m.traits.brave + m.traits.temper > 1.1 && !m.traits.elder && p.weapon === 'none') {
      this.start(m, 'confront', 7);
      this.say(m, 'getOut');
    } else {
      this.start(m, 'flee', 10);
      this.say(m, 'burglar');
    }
  }

  /** Un disparo se oye aunque no se vea. Si es `mine`, del jugador, quien lo ve disparar se queda con su cara. */
  gunshot(x: number, z: number, mine = false): void {
    this.sense({ kind: 'shot', x, z, mine });
  }

  /** Pelea o atropello a la vista. */
  violence(x: number, z: number, radius = 13, victim: NpcAgent | null = null): void {
    this.sense({ kind: 'fight', x, z, mine: true }, victim, radius);
  }

  /** Lo que alcanza a percibir alguien ahora mismo. */
  private sensor(m: Mind): Sensor {
    const { gesture, face, x, z } = m.self;
    return { x, z, facing: face ?? m.turned ?? m.heading, asleep: m.lodging?.asleep === true, busy: m.talk !== null || gesture === 'phone' || gesture === 'read' || gesture === 'call', elder: m.traits.elder };
  }

  /** ¿Lo tiene en su campo de visión? Un arma no hace ruido: a la espalda no se nota ni pegado a él. */
  private eyes(m: Mind, at: Vec2): boolean {
    return inView(this.sensor(m), at, 0);
  }

  /** Gente suya al lado, que da valor. */
  private allies(m: Mind): number {
    let n = m.friend || m.party ? 1 : 0;
    for (const o of this.near(m.self.x, m.self.z, 4)) {
      const bond = o === m || o === m.friend ? null : this.bond(m, o);
      if (bond && bond !== 'renidos') n += 1;
    }
    return n;
  }

  private temper(m: Mind): Temper {
    return temperOf(m.traits, m.emotion, this.allies(m));
  }

  /** Algo pasa en la calle: le llega a quien lo ve o lo oye, y cada uno responde según es y según está. */
  sense(s: Stimulus, victim: NpcAgent | null = null, reach = Infinity): void {
    const { hear, see, danger, news } = STIMULI[s.kind];
    const grave = danger > 0.5;
    if (grave) this.calm = 0;
    if (news) this.hearsay(news);
    if (s.kind !== 'scream') this.stir = { x: s.x, z: s.z, at: this.clock };
    const air = { raining: this.raining, dark: this.hour > 21 || this.hour < 7 ? 1 : 0 };
    for (const m of this.near(s.x, s.z, Math.min(reach, Math.max(hear, see)))) {
      if (m.self === victim || (SERIOUS.has(m.act) && !(m.act === 'flee' && danger === 1))) continue;
      // Un golpe de chapa o un grito no sacan a nadie de lo que tiene entre manos.
      if (!grave && (!ROUTINE.has(m.act) || m.act === 'scene' || posted(m) || m.act === 'hop' || m.act === 'board')) continue;
      const percept = perceive(s, this.sensor(m), () => this.hooks.sees(m.self, s.x, s.z), air);
      if (percept) this.react(m, s, percept);
    }
  }

  private react(m: Mind, s: Stimulus, percept: Percept, scale = 1): Reaction {
    const { danger, news } = STIMULI[s.kind];
    const now = this.temper(m);
    stir(m.emotion, { stress: danger * scale * percept.clarity * (1.25 - m.traits.brave) * 0.6, thrill: news ? 0.05 : -0.04 });
    this.threat(m, s.x, s.z);
    m.elsewhere = s.kind === 'crash' || s.kind === 'scream';
    // Quien ve al que dispara, o lo tiene encima, no lo olvida.
    if (s.kind === 'shot' && s.mine && (percept.how === 'seen' || percept.dist < 8)) m.fear = Math.max(m.fear, 150);
    if (m.act === 'flee') return 'flee';
    const reaction = decide(now, { kind: s.kind, percept, scale, loud: m.traits.chatty, luck: this.rnd() });
    this.respond(m, reaction, s, percept);
    return reaction;
  }

  /** Pone en marcha lo que ha decidido. */
  private respond(m: Mind, reaction: Reaction, s: Stimulus, { dist }: Percept): void {
    const line: LineKind | null = s.kind === 'shot' || s.kind === 'blast' ? 'shots' : s.kind === 'fight' ? 'violence' : s.kind === 'body' ? 'body' : null;
    switch (reaction) {
      case 'ignore':
        // Al menos vuelve la cabeza.
        m.glance = 1.4 + this.rnd();
        m.self.look = { x: s.x, z: s.z };
        return;
      case 'scream':
        this.start(m, 'scream', 0.9 + this.rnd() * 0.8);
        this.say(m, 'panic');
        this.sense({ kind: 'scream', x: m.self.x, z: m.self.z }, m.self);
        return;
      case 'flee':
        this.start(m, 'flee', (STIMULI[s.kind].danger > 0.8 ? 9 : 6) + this.rnd() * 4.5);
        break;
      case 'cower':
        this.start(m, 'cower', 4 + this.rnd() * 4);
        break;
      case 'film':
        this.start(m, 'film', 8 + this.rnd() * 5);
        break;
      case 'watch':
        this.start(m, 'watch', 2.5 + this.rnd() * 2);
        break;
      case 'confront':
        this.start(m, 'confront', s.kind === 'weapon' ? 4.5 : 6);
        if (s.kind === 'weapon') this.say(m, 'confrontWeapon');
        break;
      case 'avoid':
        this.start(m, 'avoid', 5 + this.rnd() * 3);
        if (s.kind === 'weapon') this.say(m, 'seeWeapon', 0.6);
        break;
      case 'help':
        this.start(m, 'help', 14);
    }
    if (line) this.say(m, line, dist < 5 || line === 'body' ? 1 : 0.55);
  }

  /** Trabaja para él y no le ha hecho daño. */
  private ours(m: Mind): boolean {
    return m.self.who !== undefined && this.guests?.hired?.(m.self.who) === true && this.sides(m);
  }

  /** Ha quedado con el jugador y no le ha hecho daño: ni huye de él por lo que le ha visto hacer ni lo denuncia. */
  private sides(m: Mind): boolean {
    return !m.wronged && m.self.health >= m.health && m.self.who !== undefined && this.cited.get(m.self.who) === m;
  }

  /** ¿Sabe que es él? Con otra ropa y de lejos, no; a quien le hizo daño no se le despinta. */
  private knows(m: Mind, p: Presence, dist: number): boolean {
    if (this.sides(m)) return false;
    if (!p.look || m.wronged || m.met || m.deeds.length === 0) return true;
    return (recall(m.deeds, p.look, dist, this.clock)?.sure ?? 0) > 0.25;
  }

  /** Le han quitado el coche o lo ha dejado huyendo. */
  ousted(a: NpcAgent, x: number, z: number, robbed: boolean, car?: Vehicle): void {
    const m = this.mind(a);
    m.biker = car?.model.bike !== undefined;
    m.errand = false;
    if (a.car && !this.garage?.owned(a.car)) a.car = undefined;
    this.threat(m, x, z);
    m.fear = 150;
    const { courage, aggression } = this.temper(m);
    if (robbed) {
      Object.assign(m, { grudge: 2.5, wronged: true });
      this.memorise(m, 'theft', { x, z }, 'suffered', 1);
      stir(m.emotion, { stress: 0.4, anger: 0.6 });
    }
    if (robbed && courage + aggression > 1.2) {
      // Más rabia que miedo.
      m.fear = 0;
      m.quarry = 'player';
      this.start(m, 'pursue', 14);
      this.say(m, m.person.service === 'conductor' ? 'busThief' : 'thatsMine');
      return;
    }
    this.start(m, 'flee', 9);
    this.say(m, !robbed ? 'panic' : m.person.service === 'conductor' ? 'busTaken' : 'carjacked');
  }

  // ------------------------------------------------------------ coches propios

  /** Vecino que se queda con un coche sin dueño. */
  claimCar(): NpcAgent | null {
    const fits = [...this.minds.values()].filter((m) => {
      const a = m.self;
      return a.resident && !m.person.service && a.alive && !a.seat && !a.car && a.dog === undefined && !m.traits.jogger && !m.jailed && m !== this.heist?.thief && m.person.job !== 'turista' && m.person.job !== 'estudiante';
    });
    const m = fits[Math.floor(this.rnd() * fits.length)];
    if (!m) return null;
    m.carHealth = 100;
    return m.self;
  }

  /** Se ha bajado de su coche: acaba de aparcar o viene a ver un golpe. */
  arrived(a: NpcAgent, car: Vehicle, upset: boolean): void {
    const m = this.mind(a);
    a.active = true;
    Object.assign(m, { wasDown: false, health: a.health, lastX: a.x, lastZ: a.z, hush: 0 });
    if (upset) {
      a.car = car;
      m.errand = true;
      this.say(m, 'myCarHit');
      this.start(m, 'care', 30);
      return;
    }
    m.errand = false;
    this.start(m, 'idle', 1.3, 'knock');
    m.posing = turnTo(a, car);
    this.say(m, 'parked', 0.6);
  }

  /** Algo le pasa a un coche aparcado: si su dueño lo ve, reacciona. */
  carHarmed(car: Vehicle, how: 'bump' | 'shot' | 'taken' | 'burnt', p: Presence): void {
    const m = [...this.minds.values()].find((o) => o.self.car === car && !o.self.seat && o.self.active && o.self.alive && o.self.down <= 0);
    if (!m) return;
    const a = m.self;
    const far = gap(a, car);
    if (far > 28 || (how === 'taken' && !(far < 6 || this.hooks.sees(a, p.x, p.z)))) return;
    this.threat(m, how === 'burnt' ? car.x : p.x, how === 'burnt' ? car.z : p.z);
    if (how === 'burnt') {
      m.hush = 0;
      this.say(m, 'myCarGone');
      this.start(m, 'mourn', 14);
      return;
    }
    if (m.act === 'fight' || m.act === 'handsup' || m.act === 'cower' || (m.act === 'confront' && m.age < 3)) return;
    m.hush = 0;
    const { brave, temper } = m.traits;
    if (how === 'taken') {
      m.grudge = 2.6;
      m.quarry = 'player';
      this.say(m, 'carjacked');
      this.start(m, 'pursue', 9);
    } else if (how === 'shot') {
      m.grudge = Math.min(3, m.grudge + 1);
      this.say(m, 'myCarShot');
      if (m.act !== 'flee') this.start(m, brave > 0.7 ? 'confront' : 'flee', 7);
    } else {
      m.grudge = Math.min(3, m.grudge + 0.9);
      this.say(m, 'myCarHit');
      this.start(m, brave + temper > 0.5 ? 'confront' : 'scold', 7, 'fist');
    }
  }

  private boardCar(m: Mind, dt: number): void {
    const a = m.self;
    const car = a.car;
    const door = car && this.garage?.usable(car) ? this.garage.door(car) : null;
    if (!car || !door || m.walker.lost || (m.left <= 0 && !m.landed)) {
      m.errand = false;
      this.start(m, 'idle', 1);
      return;
    }
    if (!m.landed) {
      if (!this.walk(m, door, m.traits.pace, dt, 0.45)) return;
      m.landed = true;
      m.left = 0.9;
      a.gesture = 'knock';
    }
    a.face = turnTo(a, car);
    if (m.left > 0) return;
    if (!m.errand) this.say(m, 'board', 0.5);
    this.release(m);
    if (!this.garage!.board(a, car)) {
      this.start(m, 'idle', 1);
      return;
    }
    m.act = 'drive';
    m.carIdle = 0;
    m.errand = false;
    m.friend = null;
    for (const o of this.minds.values()) if (o.friend === m) o.friend = null;
    this.npcs.remove(a);
  }

  // ----------------------------------------------------------------- autobús

  /** Llega el autobús: quien lo esperaba va hacia la puerta. Devuelve cuántos. */
  hail(stop: number, coach: Coach): number {
    let n = 0;
    for (const m of this.minds.values()) {
      if (m.act !== 'stay' || !m.landed || m.spot?.stop !== stop || m.mustCall) continue;
      this.start(m, 'hop', 24);
      m.coach = coach;
      n += 1;
    }
    return n;
  }

  private boardBus(m: Mind, dt: number): void {
    const a = m.self;
    const door = m.coach?.door();
    if (!door || m.left <= 0 || m.walker.lost) {
      // Cerró cuando ya llegaba.
      if (m.coach && m.age > 1) this.say(m, 'missedBus');
      m.coach = null;
      this.start(m, 'idle', 2.5, 'hips');
      return;
    }
    if (!this.walk(m, door, m.traits.pace * 1.15, dt, 0.5)) return;
    const { coach } = m;
    this.start(m, 'drive', 0);
    m.coach = null;
    if (!coach!.board(a)) {
      this.start(m, 'idle', 1.5, 'hips');
      return;
    }
    m.friend = null;
    for (const o of this.minds.values()) if (o.friend === m) o.friend = null;
    this.npcs.remove(a);
  }

  /** Se ha bajado del autobús y sigue a lo suyo. */
  dropped(a: NpcAgent, face: number): void {
    this.npcs.adopt(a);
    a.resident = true;
    const m = this.mind(a);
    Object.assign(m, { wasDown: false, health: a.health, lastX: a.x, lastZ: a.z, hush: 0, heading: face });
    this.start(m, 'stroll', 40);
    m.target = this.around(m, 14);
  }

  /** Ha escapado de un autobús robado. */
  escaped(a: NpcAgent, face: number, x: number, z: number): void {
    this.dropped(a, face);
    this.ousted(a, x, z, false);
    const m = this.mind(a);
    m.hush = 0;
    this.say(m, 'busOut', 0.7);
  }

  /** Forastero: gente de paso para coches y autobuses, fuera del censo. */
  stranger(): number {
    this.people += 1;
    return 50_000 + this.people;
  }

  /** Delante de un paso con el muñeco en rojo se espera; si ya parpadea, se aprieta. */
  private heeds(m: Mind): boolean {
    const a = m.self;
    const { signals } = this;
    if (!signals || !a.goal) return false;
    const len = Math.hypot(a.goal.x - a.x, a.goal.z - a.z);
    if (len < 0.05) return false;
    const inside = signals.crossingAt(a);
    if (inside) {
      if (signals.walk(inside) !== 'go') a.goal.speed = Math.max(a.goal.speed, 2);
      return false;
    }
    const k = 0.75 / len;
    const ahead = signals.crossingAt({ x: a.x + (a.goal.x - a.x) * k, z: a.z + (a.goal.z - a.z) * k });
    if (!ahead || signals.walk(ahead) === 'go') return false;
    a.look = { x: ahead.zebra.x, z: ahead.zebra.z };
    return true;
  }

  /** Da una vuelta alrededor del coche: lo limpia o lamenta lo que le han hecho. */
  private careFor(m: Mind, p: Presence, dist: number, dt: number): void {
    const a = m.self;
    const car = a.car;
    if (!car || a.seat || car.occupied || m.walker.lost || (m.left <= 0 && !m.landed)) {
      this.start(m, 'idle', 1);
      return;
    }
    if (!m.target) {
      const [x, z] = ([[1.5, 0.9], [-1.5, 0.9], [1.5, -0.9], [-1.5, -0.9], [0, 2.75], [0, -2.75]] as const)[Math.floor(this.rnd() * 6)]!;
      const sin = Math.sin(car.heading);
      const cos = Math.cos(car.heading);
      const at = { x: car.x + x * cos + z * sin, z: car.z - x * sin + z * cos };
      m.target = this.grid.refuge(at) ?? at;
    }
    if (!m.landed) {
      if (!this.walk(m, m.target, m.traits.pace, dt, 0.4)) return;
      m.landed = true;
      m.carIdle *= 0.6;
      const hurt = car.health < m.carHealth - 2;
      m.left = hurt ? 3.6 : 6 + this.rnd() * 5;
      a.gesture = hurt ? 'mourn' : car.health < 70 ? 'hips' : 'wipe';
      if (hurt) m.hush = 0;
      this.say(m, hurt ? 'carDamaged' : 'carCare', hurt ? 1 : 0.7);
      m.carHealth = car.health;
    }
    a.face = turnTo(a, car);
    a.look = { x: car.x, z: car.z };
    if (m.left > 0) return;
    if (m.errand && dist < 11 && m.sees && p.alive) {
      // Aún está ahí quien le ha dado: se lo dice a la cara.
      m.hush = 0;
      this.say(m, 'carHit');
      this.start(m, 'scold', 2.8, 'fist');
    } else this.start(m, 'idle', 0.6);
  }

  // ------------------------------------------------------------------- tirones

  /** Ladrón que huye con lo robado: lo persigue quien pueda. */
  get fugitive(): NpcAgent | null {
    return this.heist?.taken ? this.heist.thief.self : null;
  }

  /** De vez en cuando alguien ve la ocasión de dar un tirón. */
  private plot(dt: number, p: Presence): void {
    const h = this.heist;
    if (h) {
      h.age += dt;
      const a = h.thief.self;
      if (!a.alive || a.down > 0) this.collar(a.accident ? 'neighbour' : 'player');
      else if (h.thief.act !== 'stalk' && h.thief.act !== 'getaway') this.heist = null;
      return;
    }
    this.nextHeist -= dt;
    if (this.nextHeist > 0) return;
    this.nextHeist = 20;
    if ((p.wanted ?? 0) > 0 || this.calm < 30) return;
    const spare = (m: Mind): boolean => !posted(m) && m.self.active && !m.self.away && m.self.alive && m.self.down <= 0 && m.self.role === 'civilian' && !m.self.seat && (m.act === 'idle' || m.act === 'stroll') && !m.talk;
    const guarded = (m: Mind): boolean => this.npcs.agents.some((o) => o.active && o.role === 'police' && gap(o, m.self) < 12);
    const thieves = [...this.minds.values()].filter((m) => spare(m) && m.self.resident && !m.person.service && !m.self.car && m.self.dog === undefined && !m.traits.elder && !m.traits.jogger && !m.friend && m.traits.brave > 0.3 && m.rapport === 0 && !guarded(m));
    const thief = thieves[Math.floor(this.rnd() * thieves.length)];
    if (!thief) return;
    const marks = [...this.minds.values()].filter((m) => m !== thief && !m.robbed && gap(m.self, thief.self) < 24 && (spare(m) || (m.act === 'phone' && m.self.active)) && !m.traits.jogger);
    const me = p.alive && !p.inCar && p.floor === 0 && p.weapon === 'none' && gap(p, thief.self) < 24 && gap(p, thief.self) > 6;
    if (marks.length === 0 && !me) return;
    const victim = me && (marks.length === 0 || this.rnd() < 0.3) ? null : marks[Math.floor(this.rnd() * marks.length)]!;
    this.beginHeist(thief, victim);
  }

  private beginHeist(thief: Mind, victim: Mind | null): void {
    this.nextHeist = 80 + this.rnd() * 110;
    this.heist = { thief, victim, loot: 0, taken: false, age: 0 };
    this.start(thief, 'stalk', 28);
  }

  /** Pone en marcha un tirón concreto (capturas y pruebas). */
  incite(thief: NpcAgent, victim: NpcAgent | null): void {
    this.beginHeist(this.mind(thief), victim ? this.mind(victim) : null);
  }

  private stalk(m: Mind, p: Presence, dt: number): void {
    const h = this.heist;
    const a = m.self;
    const v = h?.victim ? h.victim.self : p;
    const gone = !h || (h.victim ? !h.victim.self.active || !h.victim.self.alive || h.victim.self.seat !== undefined || SERIOUS.has(h.victim.act) : !p.alive || p.inCar || p.weapon !== 'none' || p.floor !== 0);
    if (gone || m.left <= 0 || m.walker.lost || this.npcs.agents.some((o) => o.active && o.role === 'police' && gap(o, a) < 6)) {
      this.heist = null;
      this.start(m, 'idle', 1.5, 'pockets');
      return;
    }
    const d = gap(a, v);
    if (d < 7) a.look = { x: v.x, z: v.z };
    if (!this.walk(m, v, d > 7 ? 2.1 : d > 2.5 ? 1.7 : 3.4, dt, 0.85)) return;
    h.loot = h.victim ? 12 + Math.floor(this.rnd() * 55) : this.hooks.purse?.() ?? 0;
    a.strikes = (a.strikes ?? 0) + 1;
    if (h.loot <= 0) {
      this.heist = null;
      this.start(m, 'flee', 5);
      return;
    }
    h.taken = true;
    this.hearsay(h.victim ? `Le han dado un tirón a ${h.victim.person.name}, el de la calle de arriba.`.replace('el de', h.victim.person.female ? 'la de' : 'el de') : 'Hay un ladrón suelto por la zona.');
    if (h.victim) this.cheer(h.victim, -0.8);
    if (h.victim?.self.bag) {
      h.victim.self.bag = false;
      a.bag = true;
    }
    this.threat(m, v.x, v.z);
    this.start(m, 'getaway', 55, 'snatch');
    this.hooks.snatched?.(a, h.victim?.self ?? null, h.loot);
    let runners = 0;
    if (h.victim) {
      const o = h.victim;
      o.robbed = true;
      o.hush = 0;
      this.threat(o, a.x, a.z);
      this.say(o, 'thief');
      if (o.traits.brave > 0.45 && !o.traits.elder) {
        this.chase(o);
        runners += 1;
      } else this.start(o, 'watch', 5, 'point');
    }
    for (const o of this.near(a.x, a.z, 15)) {
      if (o === m || o === h.victim || SERIOUS.has(o.act) || !this.hooks.sees(o.self, a.x, a.z)) continue;
      this.threat(o, a.x, a.z);
      if (o.traits.brave > 0.62 && !o.traits.elder && runners < 2) {
        runners += 1;
        this.chase(o);
      } else if (!o.party && this.rnd() < 0.5) this.start(o, o.traits.curious > 0.5 ? 'film' : 'watch', 4);
    }
  }

  private chase(m: Mind): void {
    m.quarry = 'thief';
    this.start(m, 'pursue', 11 + m.traits.brave * 6);
    this.say(m, 'pursue', 0.7);
  }

  /** Corre con el botín hasta que nadie lo sigue ni lo ve. */
  private getaway(m: Mind, p: Presence, dist: number, dt: number): void {
    const a = m.self;
    if (m.age > 0.5) a.gesture = undefined;
    if (!this.heist) {
      this.start(m, 'flee', 5);
      return;
    }
    const chasers = [...this.minds.values()].filter((o) => o.act === 'pursue' && o.quarry === 'thief' && gap(o.self, a) < 14);
    const lead = chasers.sort((x, y) => gap(x.self, a) - gap(y.self, a))[0];
    if (lead) this.threat(m, lead.self.x, lead.self.z);
    else if (dist < 8) this.threat(m, p.x, p.z);
    if (!m.target || m.walker.lost || gap(a, m.target) < 0.7) m.target = this.refuge(m);
    this.walk(m, m.target, 4.15, dt);
    if (m.age % 3 < 0.7) a.look = { x: m.threatX, z: m.threatZ };
    if ((m.age > 9 && chasers.length === 0 && !m.sees && dist > 15) || m.left <= 0) {
      this.heist = null;
      this.goIndoors(m, 70);
    }
  }

  private pursue(m: Mind, p: Presence, dist: number, dt: number): void {
    const a = m.self;
    const thief = m.quarry === 'thief' ? this.heist?.taken ? this.heist.thief.self : null : null;
    const to = m.quarry === 'player' ? (p.alive ? p : null) : thief;
    const far = m.quarry === 'player' ? dist : thief ? gap(a, thief) : Infinity;
    if (!to || far > 26 || m.left <= 0 || m.walker.lost) {
      if (to) this.say(m, 'winded');
      this.start(m, m.mustCall ? 'call' : 'idle', m.mustCall ? CALL_S : 2.5, 'hips');
      return;
    }
    a.look = { x: to.x, z: to.z };
    // Del susto tarda un momento en echar a correr.
    if (thief && m.age < 0.9) return;
    if (m.age > 2) this.say(m, m.quarry === 'player' ? 'thatsMine' : 'pursue', 0.012);
    if (m.quarry === 'player' && !p.inCar && dist < 1.6) {
      this.start(m, m.traits.brave > 0.5 && p.weapon === 'none' ? 'fight' : 'confront', 10);
      return;
    }
    if (m.quarry === 'player' && p.inCar && dist < 2.7) {
      // Pegado al coche no hay a dónde correr: lo aporrea y le grita.
      a.face = turnTo(a, to);
      a.gesture = m.age % 2.4 < 1.5 ? 'fist' : 'knock';
      return;
    }
    a.gesture = undefined;
    if (this.walk(m, to, 4.3 * (0.88 + m.traits.brave * 0.18), dt, m.quarry === 'player' ? 1.4 : 0.85) && thief) {
      m.hush = 0;
      this.say(m, 'gotcha');
      this.collar('neighbour');
      this.start(m, 'idle', 2.5, 'point');
      m.posing = turnTo(a, thief);
    }
  }

  /** El ladrón al alcance de la mano del jugador. */
  nabbable(p: Presence): NpcAgent | null {
    const a = this.fugitive;
    return a && !p.inCar && p.floor === a.floor && gap(a, p) < 1.9 ? a : null;
  }

  /** El jugador lo agarra. */
  nab(p: Presence): boolean {
    if (!this.nabbable(p)) return false;
    this.speakAs('playerNab');
    this.collar('player');
    return true;
  }

  /** Se acabó la carrera: suelta lo robado. */
  collar(by: 'player' | 'police' | 'neighbour'): void {
    const h = this.heist;
    if (!h) return;
    this.heist = null;
    const m = h.thief;
    m.self.bag = false;
    m.jailed = by === 'police';
    if (m.self.alive && m.self.down <= 0) {
      m.hush = 0;
      this.say(m, 'caught');
      this.start(m, 'handsup', by === 'police' ? 3.5 : 2);
    }
    if (!h.taken) return;
    if (h.victim && by !== 'player') {
      h.victim.robbed = false;
      h.victim.hush = 0;
      this.say(h.victim, 'thanks');
    }
    this.hooks.recovered?.(h.loot, h.victim?.self ?? null, by);
  }

  /** El jugador devuelve lo recuperado. */
  repaid(a: NpcAgent, p: Presence): void {
    const m = this.mind(a);
    m.robbed = false;
    m.rapport += 2;
    m.grudge = 0;
    m.fear = 0;
    m.met = true;
    m.hush = 0;
    this.say(m, 'thanks');
    this.pause(m, p, 3, 'clap');
  }

  /** El jugador paga una ronda: quien esté cerca se lo agradece. */
  treat(p: Presence): number {
    const guests = this.near(p.x, p.z, 13).filter((m) => ROUTINE.has(m.act));
    for (const m of guests) {
      m.rapport += 1;
      m.grudge = 0;
      m.fear = 0;
      m.deeds = [];
      m.met = true;
      m.hush = 0;
      this.say(m, 'cheers', 0.7);
    }
    return guests.length;
  }

  // --------------------------------------------------------------- carteristas

  /** A quién se le puede meter mano al bolsillo, sin arma, y si está de espaldas. */
  pocket(p: Presence): { agent: NpcAgent; behind: boolean } | null {
    if (p.inCar || p.floor !== 0 || p.weapon !== 'none') return null;
    const m = this.near(p.x, p.z, 1.55).filter((n) => ROUTINE.has(n.act) && n !== this.heist?.thief).sort((a, b) => gap(a.self, p) - gap(b.self, p))[0];
    if (!m) return null;
    const a = m.self;
    const facing = a.face ?? m.heading;
    const cos = ((p.x - a.x) * Math.sin(facing) + (p.z - a.z) * Math.cos(facing)) / (gap(a, p) || 1);
    return { agent: a, behind: cos < 0.1 };
  }

  /** Por detrás suele colar; de frente es un tirón. Devuelve lo que saca y si se ha dado cuenta. */
  pickpocket(p: Presence): { victim: NpcAgent; cash: number; noticed: boolean } | null {
    const mark = this.pocket(p);
    if (!mark) return null;
    const m = this.mind(mark.agent);
    const { brave, temper, elder } = m.traits;
    const risk = (mark.behind ? 0.16 : 0.92) + (p.speed > 2.4 ? 0.35 : 0) + (m.talk ? -0.1 : 0);
    const noticed = this.rnd() < risk;
    const gets = !m.robbed && (mark.behind || brave < 0.5 || elder);
    const cash = gets ? 6 + Math.floor(this.rnd() * (elder ? 38 : 28)) : 0;
    if (gets) m.robbed = true;
    if (noticed) {
      this.threat(m, p.x, p.z);
      m.hush = 0;
      m.grudge = Math.min(3, m.grudge + 1.6);
      this.say(m, 'pickpocket');
      if (brave + temper > 1.3) this.start(m, 'fight', 12);
      else if (brave + temper > 0.8) this.start(m, 'confront', 5);
      else {
        m.fear = 120;
        this.start(m, 'flee', 7);
      }
    }
    return { victim: mark.agent, cash, noticed };
  }

  // ------------------------------------------------------------------ comercios

  private tillOf(a: NpcAgent): Till {
    let till = this.tills.get(a);
    if (!till) {
      const full = TILL_CASH[a.id % 3]! + Math.floor(this.rnd() * 60);
      till = { cash: full, full, open: -1, alarmed: false, barred: 0 };
      this.tills.set(a, till);
    }
    return till;
  }

  /** Dependiente al que se puede obligar a abrir la caja. */
  clerkAt(p: Presence): NpcAgent | null {
    if (p.weapon === 'none' || p.inCar) return null;
    return this.npcs.agents.find((a) => a.role === 'clerk' && a.active && a.alive && a.floor === p.floor && gap(a, p) < TILL_REACH && this.serves(a, p) && this.tillOf(a).open < 0) ?? null;
  }

  private serves(a: NpcAgent, p: Vec2): boolean {
    return this.hooks.indoors?.(a, p.x, p.z) === true || this.hooks.sees(a, p.x, p.z);
  }

  /** Parte de la caja que ya ha entregado. */
  tillLeft(a: NpcAgent): number {
    const till = this.tillOf(a);
    return 1 - till.cash / till.full;
  }

  /** ¿Se niega a atender al jugador? */
  barred(a: NpcAgent): boolean {
    return this.tillOf(a).barred > 0;
  }

  /** Empieza el atraco; false si no queda nada en la caja. */
  holdUp(p: Presence): NpcAgent | null {
    const a = this.clerkAt(p);
    if (!a) return null;
    const till = this.tillOf(a);
    const m = this.mind(a);
    m.hush = 0;
    this.speakAs('playerTill');
    till.barred = 150;
    if (till.cash < 15) {
      this.say(m, 'tillEmpty');
      return null;
    }
    till.open = 0;
    till.alarmed = false;
    this.say(m, 'tillOpen');
    // Quien esté comprando sale corriendo.
    for (const o of this.near(p.x, p.z, 9)) {
      if (SERIOUS.has(o.act) || !this.hooks.sees(o.self, p.x, p.z)) continue;
      this.threat(o, p.x, p.z);
      this.start(o, o.traits.brave < 0.35 ? 'cower' : 'flee', 8);
      this.say(o, 'panic', 0.6);
    }
    return a;
  }

  /** Va sacando el dinero mientras lo tengan amenazado; en cuanto puede, da la alarma. */
  private emptyTill(m: Mind, till: Till, close: boolean, p: Presence, dt: number): void {
    const a = m.self;
    till.open += dt;
    if (!till.alarmed && (till.open > 2.4 || !close || p.weapon === 'none')) {
      till.alarmed = true;
      this.hooks.alarm?.(a);
    }
    if (!close || p.weapon === 'none') {
      till.open = -1;
      m.hush = 0;
      this.say(m, 'barred');
      return;
    }
    const part = Math.min(till.cash, (till.full / TILL_S) * dt);
    till.cash -= part;
    this.hooks.till?.(a, part);
    a.gesture = 'till';
    a.face = undefined;
    if (till.cash > 0.5) return;
    till.cash = 0;
    till.open = -1;
    m.hush = 0;
    this.say(m, 'tillDone');
  }

  /** Persona de la calle más cercana con la que se puede hablar. */
  approach(p: Presence, reach = 3.6): NpcAgent | null {
    return this.closest(p, reach)?.self ?? null;
  }

  private closest(p: Presence, reach: number): Mind | null {
    // Los vecinos están siempre en la calle: desde un piso no se les alcanza.
    if (p.floor !== 0) return null;
    return this.near(p.x, p.z, reach).filter((n) => !SERIOUS.has(n.act)).sort((a, b) => gap(a.self, p) - gap(b.self, p))[0] ?? null;
  }

  private speakAs(kind: LineKind): void {
    const lines = LINES[kind];
    this.playerSay = { text: lines[Math.floor(this.rnd() * lines.length)]!, left: 1.8, loud: kind === 'playerRob' };
  }

  /** Se vuelve hacia el jugador para contestar; false si no quiere tratos. */
  private attendTo(m: Mind, p: Presence): boolean {
    if (m.act === 'lodge') {
      // Nadie contesta con buenas maneras a un desconocido en su salón.
      this.startle(m.self, p);
      return false;
    }
    m.hush = 0;
    m.glance = 2.8;
    m.self.look = { x: p.x, z: p.z };
    if (m.fear > 0 && this.knows(m, p, gap(m.self, p))) {
      this.threat(m, p.x, p.z);
      this.say(m, 'recognise');
      this.start(m, 'avoid', 5);
      return false;
    }
    return true;
  }

  /** Se queda parado mirando a un punto mientras contesta. */
  private pause(m: Mind, toward: Vec2, seconds: number, gesture?: Gesture): void {
    if ((m.act === 'stay' || m.act === 'gather' || posted(m)) && m.landed) {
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
    if (m.wronged && m.grudge > 0.2) this.tell(m, 'De usted me acuerdo yo. Y no para bien.');
    else if (m.grudge > 0.5) this.say(m, 'annoyed');
    else {
      m.rapport += 1;
      if (m.rapport === 1) {
        this.say(m, this.greeting(p.hour));
        this.pause(m, p, 2.5, 'wave');
      } else {
        // Con confianza se presenta y después cuenta lo suyo, por entregas; al acabar, cosas del oficio.
        const { name, job, female } = m.person;
        const { lines, title: own } = tradeOf(a0(m), m.person);
        const { meets } = NATURES[m.life.nature];
        const { told } = m.life.story;
        if (!m.met) this.tell(m, `Soy ${name}, ${job === 'vecino' ? own : `${female ? 'la' : 'el'} ${own}`}. ${m.person.service ? '' : meets[(a0(m) + job.length) % meets.length]!}`.trim());
        else if (!m.person.service && m.told < told.length) {
          this.tell(m, told[m.told]!);
          m.told += 1;
        } else this.tell(m, lines[m.rapport % lines.length]!);
        this.cheer(m, 0.12);
        m.met = true;
        this.pause(m, p, 3.4, 'talk');
      }
    }
    m.grudge = Math.max(0, m.grudge - 0.35);
    stir(m.emotion, { anger: -0.15, stress: -0.08 });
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
    if (m.spot?.stop !== undefined && this.timetable) {
      this.pause(m, p, 3.4, 'talk');
      this.tell(m, stopAnswer(this.timetable(m.spot.stop), p.hour, m.asked));
      return m.self;
    }
    const mark = this.places.landmarks[(m.asked - 1) % Math.max(1, this.places.landmarks.length)];
    let text: string;
    if (mark && m.asked % 3 === 1) {
      const metres = Math.max(5, Math.round(gap(m.self, mark) / 5) * 5);
      text = metres <= 5 ? `¿${mark.name[0]!.toUpperCase()}${mark.name.slice(1)}? La tiene delante.` : `Para ${mark.name}, por ahí: unos ${metres} metros.`;
      this.pause(m, mark, 3.4, 'point');
    } else if (m.asked % 3 === 2) {
      const half = Math.floor((p.hour % 1) * 60);
      const hour = Math.floor(p.hour);
      text = `${hour === 1 ? 'Es la' : 'Son las'} ${hour}:${String(half).padStart(2, '0')}.`;
      this.pause(m, p, 2.6, 'phone');
    } else if (m.plan && m.asked % 2 === 1) {
      // Cuenta a qué va; lo retoma al acabar de hablar.
      text = m.plan.def.tell;
      this.pause(m, p, 3.2, 'talk');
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
    const { courage, aggression } = this.temper(m);
    stir(m.emotion, { anger: 0.35 });
    if (aggression * 0.7 + courage * 0.5 > 0.55 && p.weapon === 'none') {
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
    if (p.weapon === 'none' || p.inCar || p.floor !== 0) return null;
    const m = this.near(p.x, p.z, 2.3).filter((n) => !n.robbed && !this.ours(n) && n.act !== 'flee' && n.act !== 'fight' && (!surrendered || n.act === 'handsup' || n.act === 'cower')).sort((a, b) => gap(a.self, p) - gap(b.self, p))[0];
    return m?.self ?? null;
  }

  /** A quien lleva el jugador delante, a punta de arma. */
  private hostage: Mind | null = null;

  /** El que lleva cogido. */
  get held(): NpcAgent | null {
    return this.hostage?.self ?? null;
  }

  /** Quien ya se ha rendido y se dejaría llevar. */
  seizable(p: Presence): NpcAgent | null {
    if (this.hostage || p.weapon === 'none' || p.inCar || p.floor !== 0) return null;
    return this.near(p.x, p.z, 3.6).filter((m) => (m.act === 'handsup' || m.act === 'cower') && !m.jailed).sort((a, b) => gap(a.self, p) - gap(b.self, p))[0]?.self ?? null;
  }

  /** Se lo lleva: irá delante hasta que lo suelte. */
  seize(p: Presence): NpcAgent | null {
    const who = this.seizable(p);
    if (!who) return null;
    const m = this.mind(who);
    this.threat(m, p.x, p.z);
    m.fear = 180;
    m.hush = 0;
    m.mustCall = false;
    m.friend = null;
    this.memorise(m, 'kidnap', p, 'suffered', 1);
    stir(m.emotion, { stress: 0.9 });
    this.start(m, 'held', 1e9);
    this.hostage = m;
    this.say(m, 'seized');
    return who;
  }

  /** Lo suelta, o se le escapa: sale corriendo. */
  letGo(): void {
    const m = this.hostage;
    this.hostage = null;
    if (!m || !m.self.alive) return;
    m.fear = 160;
    m.mustCall = true;
    this.start(m, 'flee', 10);
    this.say(m, 'panic');
  }

  /** Deja de estar en la calle: va a la caja de una furgoneta. */
  handOver(): NpcAgent | null {
    const m = this.hostage;
    this.hostage = null;
    if (!m || !m.self.alive || m.self.down > 0) return null;
    this.start(m, 'drive', 0);
    for (const o of this.minds.values()) if (o.friend === m) o.friend = null;
    this.npcs.remove(m.self);
    return m.self;
  }

  /** Sale de la furgoneta en la que lo tenían, y corre a contarlo. */
  freed(a: NpcAgent, x: number, z: number): void {
    this.dropped(a, 0);
    const m = this.mind(a);
    this.threat(m, x, z);
    Object.assign(m, { fear: 170, hush: 0, mustCall: true });
    this.start(m, 'flee', 12);
    this.say(m, 'freed');
  }

  /** Va delante del jugador, con las manos en alto. */
  private marched(m: Mind, p: Presence, dist: number): void {
    const a = m.self;
    if (!p.alive || p.inCar || p.weapon === 'none' || dist > 7) {
      this.letGo();
      return;
    }
    a.gesture = 'handsup';
    a.look = undefined;
    const to = { x: p.x + p.dirX * 0.95, z: p.z + p.dirZ * 0.95 };
    a.face = Math.atan2(p.dirX, p.dirZ);
    if (gap(a, to) < 0.3) return;
    a.goal = { ...to, speed: Math.min(3.6, Math.max(1.3, p.speed + gap(a, to) * 1.6)) };
    if (gap(a, to) > 0.7) a.face = undefined;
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
    this.memorise(m, 'robbery', p, 'suffered', 1);
    stir(m.emotion, { stress: 0.5 });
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
      stir(m.emotion, { anger: 0.06, stress: 0.04 });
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
    this.hour = p.hour;
    this.look = p.look ?? null;
    this.calm += dt;
    this.clock += dt;
    this.searches = 1;
    if (this.playerSay && (this.playerSay.left -= dt) <= 0) this.playerSay = undefined;
    this.talks = this.talks.filter((t) => this.keepTalking(t, dt));
    this.incidents = this.incidents.filter((i) => (i.age += dt) < 75);
    if (this.news.length > 0) this.news = this.news.filter((n) => (n.age += dt) < 260);
    this.anyDown = this.npcs.agents.some((a) => a.active && (!a.alive || a.down > 0));
    this.plot(dt, p);
    this.corners.update(dt, p);
    this.scenes.update(dt, p, (p.wanted ?? 0) === 0 && this.calm > 30 && !this.heist);
    for (const a of [...this.npcs.agents]) {
      if (a.role === 'police' || a.temporary) continue;
      if (a.role === 'clerk') {
        if (a.active && a.alive) {
          const m = this.mind(a);
          this.attend(m, p, dt);
          a.mood = moodOf(m);
        }
        continue;
      }
      const m = this.mind(a);
      if (a.away) {
        m.indoors -= dt;
        m.phase = phaseAt(a0(m), p.hour, m.traits.owl);
        // Sale cuando su horario lo pone en la calle y nadie mira la puerta.
        if (m.indoors <= 0 && (m.errands !== null || m.person.service || !staysIn(m.phase)) && (m.errands !== null || gap(a, p) > (m.porch ? 2 : 12) || !this.hooks.sees(a, p.x, p.z))) {
          a.away = false;
          this.start(m, 'stroll', 40);
          m.target = this.around(m);
          if (m.errands) this.done(m, m.errands);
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
        a.mood = undefined;
        m.wasDown = true;
        // Sin sitio ni pareja no puede retomar lo que hacía.
        if (ROUTINE.has(m.act) && (m.act !== 'scene' || !a.alive)) {
          m.act = 'idle';
          m.left = 0.5;
        }
        if (!a.alive) {
          if (m === this.hostage) this.hostage = null;
          m.mustCall = false;
          m.act = 'idle';
          m.health = 0;
        }
        continue;
      }
      if (m.wasDown && a.health === 100 && a.dead === 0 && m.health === 0) this.reborn(m);
      this.live(m, p, dt);
      a.mood = moodOf(m);
    }
    for (const party of this.parties) party.update(dt);
    this.mingle(p, dt);
    this.recall();
  }

  /** Otra persona ocupa el sitio de quien murió: carácter nuevo y sin recuerdos. */
  private reborn(m: Mind, p: Presence | null = null, who = this.newcomer(p)): void {
    this.remember(m);
    // Quien ocupa el sitio de alguien de un rincón ya es otro vecino.
    this.strike(m);
    m.self.who = who;
    const life = lifeOf(m.self.who);
    Object.assign(m, { emotion: calm(), wary: 0, uneasy: 0, judged: '', phase: phaseAt(who, this.hour), person: personOf(m.self.who), pack: citizenLook(m.self.who!).backpack !== undefined, packing: 0, traits: traitsOf(m.self.who), ...this.memoryOf(m.self.who), life, humor: NATURES[life.nature].humor, errands: null, needs: newNeeds(this.rnd), plan: null, lastPlan: null, sought: null, mustCall: false, health: 100, wasDown: false, robbed: false, asked: 0, friend: null, indoors: 0, jailed: false, errand: false });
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
    if (m.dazed) {
      m.dazed = false;
      m.hush = 0;
      this.start(m, 'idle', 6, 'neck');
      this.say(m, 'revived');
    }
    m.age += dt;
    m.left -= dt;
    if (!a.goal) m.packing -= dt;
    m.hush -= dt;
    m.glance -= dt;
    m.chatRest -= dt;
    if (a.car) m.carIdle += dt;
    m.humor += (NATURES[m.life.nature].humor - m.humor) * Math.min(1, dt / 90);
    m.grudge = Math.max(0, m.grudge - dt * 0.012);
    relax(m.emotion, m.traits, dt);
    m.wary -= dt;
    m.sense -= dt;
    if (a.say && (a.say.left -= dt) <= 0) a.say = undefined;
    const went = Math.hypot(a.x - m.lastX, a.z - m.lastZ);
    m.pace += (went / dt - m.pace) * Math.min(1, dt * 6);
    if (went > 1e-3) m.heading = Math.atan2(a.x - m.lastX, a.z - m.lastZ);
    // Mira hacia donde se le ve vuelto; al echar a andar, hacia donde va.
    if (a.face !== undefined) m.turned = a.face;
    else if (went > 1e-3) m.turned = undefined;
    m.lastX = a.x;
    m.lastZ = a.z;
    a.goal = undefined;
    a.face = undefined;
    if (m.glance <= 0) a.look = undefined;
    const dist = p.alive && p.floor === a.floor ? gap(a, p) : Infinity;
    if (m === this.hostage) {
      this.marched(m, p, dist);
      return;
    }
    if (m.sense <= 0) {
      m.sense = 0.22 + this.rnd() * 0.1;
      m.sees = dist < 26 && this.hooks.sees(a, p.x, p.z);
      this.keepTime(m, p, dist);
      this.notice(m, p, dist);
    }
    // El miedo solo afloja cuando lo pierde de vista.
    if (!m.sees || dist > DREAD_M) m.fear = Math.max(0, m.fear - dt);
    this.feel(m, p, dist);
    // Con el coche mucho rato parado, deja la charla o el banco y se va a por él.
    if (a.car && m.carIdle > CAR_PATIENCE && ROUTINE.has(m.act) && m.act !== 'scene' && m.act !== 'board' && m.act !== 'care' && m.act !== 'deal' && this.garage?.usable(a.car) && gap(a.car, a) < 60) this.start(m, 'board', 60);
    if (m.mustCall && this.incidents.length === 0) m.mustCall = false;
    // Lo ha visto sin asustarse: se aparta un poco y llama igualmente.
    if (m.mustCall && ROUTINE.has(m.act) && m.posing === undefined) {
      const close = m.sees && dist < 7;
      if (close) this.threat(m, p.x, p.z);
      this.start(m, close ? 'avoid' : 'call', CALL_S);
    }
    grow(m.needs, dt);
    m.quick -= dt;
    if (ROUTINE.has(m.act) && m.act !== 'scene' && m.posing === undefined) {
      this.aware(m, p, dist, dt);
      this.lapse(m, dist);
    }
    this.act(m, p, dist, dt);
    if (m.talk) this.speak(m);
    const passing = a.goal && ROUTINE.has(m.act) ? p.cars?.find((car) => this.waits(m, car)) : undefined;
    if (passing) {
      a.goal = undefined;
      a.look = { x: passing.x, z: passing.z };
    }
    if (a.goal && ROUTINE.has(m.act) && this.heeds(m)) {
      a.face = turnTo(a, a.goal);
      a.goal = undefined;
      m.walker.hold();
      m.left += dt;
    }
    a.carriage = ROUTINE.has(m.act) && m.talk?.quarrel !== true ? (m.party?.def.kind === 'visita' && m.party.members[0] === m ? 'umbrella' : this.brolly(m) ? 'brolly' : m.person.carriage) : undefined;
    a.behavior = SERIOUS.has(m.act) && m.act !== 'fight' ? 'flee' : 'patrol';
  }

  // ------------------------------------------------------------------ horario

  /** Al cambiar lo que le toca, va cerrando lo que tenía entre manos: nadie se levanta de golpe a la hora en punto. */
  private keepTime(m: Mind, p: Presence, dist: number): void {
    if (m.person.service) return;
    const phase = phaseAt(a0(m), p.hour, m.traits.owl);
    if (phase === m.phase) return;
    m.phase = phase;
    if (!ROUTINE.has(m.act) || m.act === 'scene' || posted(m)) return;
    const duty = phase === 'work' || phase === 'sleep';
    if (duty || phase === 'home' || phase === 'meal') {
      if (m.landed && (m.act === 'gather' || (m.act === 'stay' && m.spot?.kind !== 'shop' && m.spot?.kind !== 'home'))) m.left = Math.min(m.left, 2.5 + this.rnd() * 9);
      if (m.friend) m.friendLeft = Math.min(m.friendLeft, 3 + this.rnd() * 9);
    }
    // Lo que se deja a medias por obligación ya no se retoma.
    if (duty && m.plan && m.plan.steps[m.plan.at]?.do !== 'home') m.plan = null;
    const lines = TURN_LINES[phase];
    if (!lines || m.hush > 0 || dist > 16 || this.rnd() > 0.55) return;
    this.tell(m, this.fresh(lines));
    if (duty && !m.self.goal && !m.talk) m.self.gesture = 'watch';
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
      if (this.heist?.thief === m) this.collar('player');
      m.health = a.health;
      m.wasDown = false;
      m.fear = 180;
      m.wronged = true;
      const { courage, aggression } = this.temper(m);
      this.memorise(m, p.inCar ? 'run_over' : 'assault', p, 'suffered', 1);
      stir(m.emotion, { stress: 0.5, anger: 0.35 });
      this.cheer(m, -1);
      m.grudge = Math.min(3, m.grudge + 1.5);
      this.threat(m, p.x, p.z);
      const nerve = courage * 0.6 + aggression * 0.6;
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
      stir(m.emotion, { stress: 0.35, anger: 0.2 });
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
        stir(m.emotion, { anger: 0.12 + m.traits.temper * 0.15 });
        this.cheer(m, -0.15);
        if (m.grudge > 1.5 && this.temper(m).aggression > 0.55 && p.weapon === 'none') this.start(m, 'confront', 5);
        this.say(m, m.grudge > 1 ? 'annoyed' : 'bump');
      }
    }
  }

  /** Lo que se ve de reojo, unas pocas veces por segundo. */
  private notice(m: Mind, p: Presence, dist: number): void {
    const a = m.self;
    // Los suyos lo han visto armado mil veces: ni que les apunte los altera. Un tiro cerca o un golpe, sí.
    const ours = (p.weapon !== 'none' || p.slung === true) && this.ours(m);
    if (m.sees && dist < 9 && p.aiming && p.weapon === 'gun' && !ours) {
      const len = Math.hypot(p.dirX, p.dirZ) || 1;
      const facing = ((a.x - p.x) * p.dirX + (a.z - p.z) * p.dirZ) / (len * (dist || 1));
      // Al ladrón que huye de espaldas se le da el alto de viva voz.
      const thief = this.heist?.thief === m;
      if (facing > 0.93 && m.act !== 'handsup' && m.act !== 'cower' && (thief || this.eyes(m, p))) {
        this.threat(m, p.x, p.z);
        m.fear = 150;
        if (thief) {
          this.collar('player');
          return;
        }
        this.witness('threat', p.x, p.z, 14, false, true);
        this.start(m, 'handsup', 3 + this.rnd() * 2);
        this.say(m, 'aimed');
        return;
      }
    }
    if (m.mustAid) this.aid(m, dist);
    if (m.act === 'lodge') {
      // A quien duerme lo despiertan las carreras o que se le echen encima.
      const range = !m.lodging?.asleep ? 9 : p.speed > 2.5 ? 5 : 1.3;
      if (m.sees && dist < range && this.within(m, p)) this.startle(m.self, p);
      return;
    }
    if (SERIOUS.has(m.act)) return;

    if (this.anyDown || m.knownDown.size > 0) for (const other of this.npcs.agents) {
      // Quien anda metido en un suceso no se distrae con sus caídos.
      if (other === a || !other.active || (m.act === 'scene' && other.alive)) continue;
      const fallen = !other.alive || other.down > 0;
      if (!fallen) {
        m.knownDown.delete(other);
        continue;
      }
      if (m.knownDown.has(other) || gap(a, other) > (other.alive ? 9 : 15) || !this.hooks.sees(a, other.x, other.z)) continue;
      m.knownDown.add(other);
      if (!other.alive && this.hooks.needsMedic?.(other)) m.mustAid = other;
      m.target = other;
      // Un muerto impresiona más que alguien que se queja.
      this.react(m, { kind: 'body', x: other.x, z: other.z }, { how: 'seen', clarity: 1, dist: gap(a, other) }, other.alive ? 0.6 : 1);
      return;
    }

    if (!m.sees) return;
    if (a.car?.occupied && p.inCar && dist < 16 && m.act !== 'pursue' && gap(a.car, p) < 1) {
      // Pasa por delante con el coche que le quitó.
      m.quarry = 'player';
      m.hush = 0;
      this.threat(m, p.x, p.z);
      this.say(m, 'thatsMine');
      this.start(m, 'pursue', 7);
      return;
    }
    // A quien teme lo reconoce al verlo; de espaldas y con un arma en la mano, no se entera.
    const known = this.knows(m, p, dist) && (p.weapon === 'none' || p.inCar || this.eyes(m, p));
    if (known && m.fear > DREAD_S && dist < 14 && m.act !== 'confront' && m.act !== 'help' && (dist < 7 || (m.act !== 'film' && m.act !== 'watch'))) {
      // Sabe de lo que es capaz: no espera a ver qué quiere.
      this.threat(m, p.x, p.z);
      if (p.weapon === 'gun' && !p.inCar && dist < 10) this.witness('brandish', p.x, p.z, 10, false, true);
      this.say(m, 'recognise');
      this.start(m, 'flee', 7);
      return;
    }
    if (p.weapon !== 'none' && dist < (p.weapon === 'gun' ? 10 : 5) && !p.inCar && !ours) {
      if (m.act === 'confront' || m.act === 'avoid' || m.act === 'film') return;
      if (!this.eyes(m, p)) return;
      this.react(m, { kind: 'weapon', x: p.x, z: p.z, mine: true }, { how: 'seen', clarity: 1, dist }, p.weapon === 'gun' ? 1 : 0.7);
      if (p.weapon === 'gun') this.witness('brandish', p.x, p.z, 10, false, true);
      return;
    }
    if (known && (m.fear > 0 || (m.wronged && ROUTINE.has(m.act) && dist < 6)) && dist < 9 && m.act !== 'avoid' && m.act !== 'confront') {
      this.threat(m, p.x, p.z);
      this.say(m, 'recognise');
      this.start(m, 'avoid', 6);
      return;
    }
    if (this.identify(m, p, dist) || (p.slung && !ours && this.eyeGun(m, p, dist)) || this.judge(m, p, dist)) return;
    // Vecinos que se cruzan: una mirada y, si es de hablar, un saludo.
    if (m.glance <= -9 && m.pace > 0.5 && !m.talk) {
      for (const o of this.minds.values()) {
        if (o === m || !o.self.active || !o.self.alive || o.friend === m || m.friend === o || gap(o.self, a) > 2.2) continue;
        m.glance = 1.1;
        a.look = { x: o.self.x, z: o.self.z };
        const bond = this.bond(m, o);
        if (bond) {
          // Conocidos: por el nombre, y el otro también se vuelve.
          if (m.hush <= 0 && !o.talk) {
            this.tell(m, passing(a0(m), a0(o), bond, this.rnd));
            if (bond !== 'renidos') a.gesture ??= 'wave';
            this.cheer(m, bond === 'renidos' ? -0.1 : 0.08);
            o.self.look = { x: a.x, z: a.z };
            o.glance = 1.4;
          }
        } else if (m.traits.chatty > 0.6) this.say(m, this.greeting(p.hour), 0.4);
        break;
      }
    }
    // Miradas de paso y algún saludo.
    if (dist < 3.6 && m.glance <= -6 && !p.inCar) {
      m.glance = 1.2 + this.rnd() * 1.4;
      a.look = { x: p.x, z: p.z };
      if (m.met && m.grudge < 0.3) {
        if (m.hush <= 0 && this.rnd() < 0.7) this.tell(m, m.told > 0 && this.rnd() < 0.5 ? `¡Hombre! ¿Sabe lo mío? ${m.life.story.told[Math.min(m.told, m.life.story.told.length) - 1]!}` : LINES.friend[Math.floor(this.rnd() * LINES.friend.length)]!);
      } else if (m.rapport > 1 && m.grudge < 0.3) this.say(m, 'friend', 0.7);
      else if (m.traits.chatty > 0.45 && m.grudge < 0.3) this.say(m, this.greeting(p.hour), 0.5);
      else if (m.grudge > 1) this.say(m, 'annoyed', 0.7);
    }
  }

  /** Le suena esa cara, o esa ropa: lo vio hacer algo o se lo han contado. */
  private identify(m: Mind, p: Presence, dist: number): boolean {
    if (!p.look || m.wary > 0 || m.deeds.length === 0 || this.sides(m) || dist > 13 || !ROUTINE.has(m.act) || m.act === 'scene' || posted(m) || !inView(this.sensor(m), p)) return false;
    m.wary = 6;
    const found = recall(m.deeds, p.look, dist, this.clock, m.met);
    if (!found || found.sure < 0.3) return false;
    const { deed, sure } = found;
    const told = deed.how === 'told';
    // De quien se ha portado bien no se cree lo que cuentan.
    if (told && m.rapport > 1) return false;
    m.wary = 40;
    m.hush = 0;
    this.tell(m, this.fresh(told ? MEMORY_LINES.told : MEMORY_LINES.culprit));
    // Lo que nadie llegó a contar a la policía, se cuenta ahora.
    if (!told && !deed.reported && sure > 0.5 && gravity(deed.kind) >= 30 && !this.incidents.some((i) => i.kind === deed.kind)) {
      this.incidents.push({ kind: deed.kind, x: p.x, z: p.z, times: 1, witnesses: 1, age: 0 });
      m.mustCall = true;
    }
    this.react(m, { kind: 'culprit', x: p.x, z: p.z, mine: true }, { how: 'seen', clarity: sure, dist }, 0.6 + (gravity(deed.kind) / 90) * (told ? 0.4 : 0.8));
    return true;
  }

  /** Ve un arma larga sin licencia colgada: la mira, lo comenta y, según sea, se aparta. No huye ni llama a nadie. */
  private eyeGun(m: Mind, p: Presence, dist: number): boolean {
    if (this.clock < m.uneasy || m.talk || !ROUTINE.has(m.act) || m.act === 'scene' || posted(m) || p.inCar || dist > 8 || !inView(this.sensor(m), p)) return false;
    m.uneasy = this.clock + 40 + this.rnd() * 20;
    const way = unease({ courage: this.temper(m).courage, elder: m.traits.elder, posted: !!m.person.service || !!m.self.base || m.act === 'gather' || m.act === 'board' || m.act === 'hop' }, this.rnd());
    m.glance = 2.8;
    m.self.look = { x: p.x, z: p.z };
    stir(m.emotion, { stress: way === 'cross' ? 0.16 : way === 'step' ? 0.08 : 0.03 });
    this.say(m, 'seeSlung', way === 'look' ? 0.4 + m.traits.chatty * 0.4 : 0.55);
    if (way !== 'look') {
      this.threat(m, p.x, p.z);
      this.start(m, 'avoid', way === 'cross' ? 5 + this.rnd() * 2 : 1.8);
    }
    return true;
  }

  /** Se fija en cómo va: en la ropa o en lo que conduce. Una vez por cada pinta. */
  private judge(m: Mind, p: Presence, dist: number): boolean {
    const { look } = p;
    const riding = look?.rideClass != null;
    if (!look || m.hush > 0 || m.talk || m.glance > 0 || !ROUTINE.has(m.act) || m.act === 'scene' || posted(m) || dist > (riding ? 13 : 5.5) || p.speed > (riding ? 6 : 5) || !inView(this.sensor(m), p)) return false;
    const key = `${look.rideClass ?? look.style}:${look.ride ?? look.clothes}`;
    if (m.judged === key) return false;
    m.judged = key;
    const { curiosity, courage } = this.temper(m);
    if (this.rnd() > 0.2 + curiosity * 0.4 + m.traits.chatty * 0.25) return false;
    const view = impressionOf(look, { nature: m.life.nature, curiosity, courage, elder: m.traits.elder, young: m.life.age < 30 }, this.rnd());
    if (!view) return false;
    m.glance = 2.6;
    m.self.look = { x: p.x, z: p.z };
    this.tell(m, this.fresh(view.lines));
    if (view.view === 'admire') this.cheer(m, 0.06);
    if (view.view === 'wary') {
      stir(m.emotion, { stress: 0.08 });
      if (courage < 0.4) m.quick = 6;
    }
    if (view.photo && dist > 5 && m.act !== 'gather') {
      this.threat(m, p.x, p.z);
      this.start(m, 'film', 4 + this.rnd() * 3);
    } else if (!m.self.goal && !m.self.base && m.act !== 'gather') m.self.gesture = view.view === 'admire' ? 'point' : view.view === 'mock' ? 'hips' : undefined;
    return true;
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
        if (this.walk(m, m.target!, m.traits.jogger ? 3 : this.stride(m), dt) || m.left <= 0 || m.walker.lost) {
          this.reached(m, 'wander');
          this.loiter(m);
        }
        return;
      case 'stay':
        this.stay(m, dist, dt);
        return;
      case 'follow':
        this.accompany(m, dt);
        return;
      case 'scene':
        this.scenes.perform(m, p, dt);
        return;
      case 'gather':
        this.takePart(m, p, dist, dt);
        return;
      case 'lodge':
        this.dwell(m);
        return;
      case 'deal':
        if (this.guests) this.guests.perform(m, p, dt);
        else this.start(m, 'idle', 1);
        return;
      case 'corner':
        this.corners.perform(m, p, dt);
        return;
      case 'board':
        this.boardCar(m, dt);
        return;
      case 'hop':
        this.boardBus(m, dt);
        return;
      case 'care':
        this.careFor(m, p, dist, dt);
        return;
      case 'mourn': {
        // Se queda mirando lo que queda de su coche, sin acercarse al fuego.
        const wreck = a.car ?? here;
        if (gap(a, wreck) > 8 && !m.walker.lost && this.walk(m, wreck, 3, dt, 7.5) === false && m.age < 7) return;
        a.goal = undefined;
        a.face = turnTo(a, wreck);
        a.look = { x: wreck.x, z: wreck.z };
        a.gesture = 'mourn';
        this.say(m, 'myCarGone', 0.006);
        if (m.left <= 0) this.start(m, 'idle', 1);
        return;
      }
      case 'stalk':
        this.stalk(m, p, dt);
        return;
      case 'getaway':
        this.getaway(m, p, dist, dt);
        return;
      case 'pursue':
        this.pursue(m, p, dist, dt);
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
        if (!this.grid.between(a, other.self)) {
          // Con un pilar en medio, uno espera y el otro lo rodea.
          if (a.id < other.self.id) this.walk(m, other.self, m.traits.pace, dt, 0.6);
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
        // Si acaban en la calzada, lo dejan y se apartan.
        if (!talk || m.left <= 0 || (m.age > 1 && this.onRoad(m))) {
          m.chatRest = 25 + this.rnd() * 30;
          if (m.plan?.def.gift && m.plan.did && m.sought) {
            // Le da lo que lleva en la bolsa.
            m.hush = 0;
            this.tell(m, this.fresh(NOTICED.gift));
            m.self.bag = false;
            m.sought.self.bag = true;
            this.cheer(m.sought, 0.6);
            m.sought = null;
            this.start(m, 'idle', 2.4, 'reach');
            return;
          }
          this.start(m, 'idle', 0.8, this.rnd() < 0.5 ? 'wave' : undefined);
          return;
        }
        a.face = turnTo(a, (talk.a === m ? talk.b : talk.a).self);
        return;
      }
      case 'seek':
        this.seek(m, dt);
        return;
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
          else if (m.elsewhere && !(m.traits.curious > 0.7 && gap(a, here) > 5)) this.start(m, 'idle', 1);
          else if (m.traits.curious > 0.7 && gap(a, here) > (m.elsewhere ? 5 : 8)) this.start(m, 'film', 6);
          else if (gap(a, here) > 11) this.start(m, 'idle', 1);
          else this.start(m, 'flee', 6);
        }
        return;
      case 'film': {
        // Graba guardando las distancias.
        const point = m.sees && !m.elsewhere ? p : here;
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
          else if (!p.inCar && dist < 3 && m.grudge > 1.4 && m.traits.temper > 0.6) {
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
        if (m.jailed) {
          // Se lo llevan.
          if (m.left <= 0) this.goIndoors(m, 260);
          return;
        }
        // En cuanto deja de encañonarlo, corre.
        if (!p.aiming && m.age > 0.8) m.left = Math.min(m.left, 0.4);
        if (m.left <= 0) this.start(m, p.aiming && dist < 9 ? 'cower' : 'flee', 7);
        return;
      case 'scream':
        // Se lleva las manos a la cabeza y grita; luego echa a correr.
        a.face = turnTo(a, here);
        a.gesture = 'mourn';
        if (m.left <= 0) this.start(m, 'flee', 7 + this.rnd() * 3);
        return;
      case 'cower':
        a.gesture = 'cower';
        if (m.left <= 0) this.start(m, 'flee', 8);
        return;
      case 'flee':
        // Si lo persiguen, cambia de rumbo y no para hasta dejarlo atrás.
        if ((m.sees || dist < 5) && dist < (m.fear > 0 ? SAFE_M : 6)) {
          this.threat(m, p.x, p.z);
          if (m.target && gap(p, m.target) < gap(a, m.target)) m.target = null;
          if (m.fear > 0) m.left = Math.max(m.left, 2.5);
          // Acorralado: ni un paso más.
          if (m.fear > 0 && m.age > 2 && m.pace < 0.4 && dist < 2.2) {
            this.start(m, 'cower', 3);
            return;
          }
        }
        if (!m.target || m.walker.lost) m.target = this.refuge(m);
        if (this.walk(m, m.target, FLEE_SPEED * (0.9 + m.traits.brave * 0.15), dt)) {
          const inside = this.places.spots.find((s) => s.kind === 'home' && gap(s, m.target!) < 0.1);
          // Se ha metido en una casa: no sale hasta que se calma todo.
          if (inside && !m.mustCall && (!m.sees || inside.portal)) {
            this.goIndoors(m, 25 + this.rnd() * 30);
            return;
          }
          m.left = Math.min(m.left, 0.3);
          m.target = null;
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
    const own = NATURES[m.life.nature].habits;
    this.start(m, 'idle', 2.5 + this.rnd() * 3, this.rnd() < 0.4 ? own[Math.floor(this.rnd() * own.length)] : m.person.habits[this.rnd() < 0.65 ? 0 : 1]);
    this.mutter(m, 0.25);
  }

  /** Va a un sitio y hace allí lo que toque: sentarse, apoyarse, barrer, comprar… */
  private stay(m: Mind, dist: number, dt: number): void {
    const a = m.self;
    const spot = m.spot!;
    const { base, fidgets, seconds } = activity(m.person, spot.kind);
    const front = spot.front ?? spot;
    if (!m.landed) {
      if (this.walk(m, front, this.stride(m), dt)) {
        m.landed = true;
        m.age = 0;
        const [least, most] = spot.kind === 'shop' ? errandOf(spot.local!.kind).seconds : seconds;
        m.left = least + this.rnd() * (most - least);
        m.fidget = 0;
        // Llega y se le acaba de ir.
        if (spot.stop !== undefined && this.timetable?.(spot.stop).gone && dist < 18) {
          m.hush = 0;
          this.grumble(m, spot.stop, 0.8);
        }
        if (spot.stop !== undefined) m.chatRest = Math.min(m.chatRest, 3 + this.rnd() * 8);
      } else if (m.walker.lost) {
        this.shut.set(spot.id, (this.shut.get(spot.id) ?? new Set()).add(a.id));
        this.start(m, 'idle', 1);
      } else if (m.plan?.def.haste && m.plan.def.haste > 1.5 && m.age % 6 < 1.1 && !m.talk) a.gesture = 'watch';
      else if (m.plan) a.gesture = undefined;
      return;
    }
    a.face = spot.face;
    if (spot.kind === 'shop') {
      this.shop(m, spot, dt);
      return;
    }
    if (spot.portal) {
      // Mete la llave, empuja y entra.
      const step = Math.max(0, m.age - 1.5) / 0.6;
      a.gesture = step > 0 ? undefined : 'pry';
      if (step > 0) a.pin = { x: spot.x + Math.sin(spot.face) * 0.55 * Math.min(1, step), z: spot.z + Math.cos(spot.face) * 0.55 * Math.min(1, step) };
      if (step < 1) return;
      a.pin = undefined;
      this.goIndoors(m, m.left);
      Object.assign(a, { x: spot.x, z: spot.z });
      return;
    }
    if (spot.kind === 'home' && (!m.sees || dist > 12)) {
      // Ya dentro y sin nadie que lo vea: deja de estar en la calle.
      this.goIndoors(m, m.left);
      return;
    }
    // Se da la vuelta, se acomoda y, al acabar, se levanta.
    const load = m.pack && (spot.sit || base === 'sit' || base === 'lean') ? PACK_S : 0;
    a.unload = load > 0 && m.left > 0.6;
    const down = Math.min(1, Math.max(0, (m.age - load) / 0.7), Math.max(0, m.left / 0.6));
    if (spot.front) a.pin = { x: front.x + (spot.x - front.x) * down, z: front.z + (spot.z - front.z) * down };
    a.base = m.left > 0.6 && m.age >= load ? (spot.sit ? 'sit' : base) : undefined;
    m.fidget -= dt;
    if (m.fidget <= 0) {
      m.fidget = 5 + this.rnd() * 7;
      a.gesture = fidgets[Math.floor(this.rnd() * fidgets.length)];
      // Con alguien al lado en el banco, se charla.
      const mate = (spot.kind === 'bench' || spot.kind === 'stop') && !m.talk && m.chatRest <= 0 ? this.neighbour(m, spot.kind) : null;
      if (mate) this.converse(m, mate);
      if (spot.kind === 'counter') this.say(m, 'shopping');
      else if (dist < 14 && !(spot.stop !== undefined && this.grumble(m, spot.stop, 0.7))) this.mutter(m, 0.22);
    }
    if (this.raining && spot.kind === 'bench') this.takeCover(m, dist);
    // Ya no pasan más: se dan cuenta y se van.
    if (spot.stop !== undefined && !inService(this.hour) && m.left > 4) {
      m.left = 1.5 + this.rnd() * 2.5;
      m.hush = 0;
      if (!m.talk) this.grumble(m, spot.stop, 0.8);
    }
    if (m.left > 0.6) return;
    if (!m.talk) a.gesture = undefined;
    if (m.left > 0) return;
    if (spot.kind === 'counter') a.bag = true;
    this.reached(m, 'spot');
    this.start(m, 'idle', 0.4);
  }

  /** Cruza la puerta de un local, hace lo suyo dentro y vuelve a salir. Se le ve por el escaparate. */
  private shop(m: Mind, spot: Spot, dt: number): void {
    const a = m.self;
    const local = spot.local!;
    const inside = this.hooks.doorway?.(local) ?? null;
    if (!inside) {
      if (m.age < 0.55) {
        // Un paso hasta el umbral.
        const step = 0.5 * (m.age / 0.55);
        a.pin = { x: spot.x + Math.sin(spot.face) * step, z: spot.z + Math.cos(spot.face) * step };
        a.gesture = undefined;
        return;
      }
      if (m.left <= 0.05 || m.age > 1.2) {
        // Han cerrado con él dentro, o ya ha acabado.
        this.done(m, local);
        return;
      }
      // Detrás del cristal opaco no se le ve.
      const { left } = m;
      this.goIndoors(m, left);
      m.errands = local;
      this.tie(m, spot);
      return;
    }
    this.tie(m, spot);
    const walk = gap(spot, inside) / 1.05;
    // Hasta que no ha llegado dentro no cuenta el tiempo, y al acabar deshace el camino.
    const way = Math.min(1, m.age / walk, Math.max(0, m.left / walk));
    const leaving = m.left < walk;
    a.pin = { x: spot.x + (inside.x - spot.x) * way, z: spot.z + (inside.z - spot.z) * way, ...(way > 0.12 ? { y: inside.y } : {}) };
    a.lit = way > 0.45 ? inside.lit : 0;
    a.face = leaving ? spot.face + Math.PI : way < 1 ? spot.face : spot.face + (m.self.id % 2 ? 0.7 : -0.7);
    m.fidget -= dt;
    if (way < 1) a.gesture = undefined;
    else if (m.fidget <= 0) {
      const { fidgets } = ACTIVITIES.shop;
      m.fidget = 2.5 + this.rnd() * 3;
      a.gesture = fidgets[Math.floor(this.rnd() * fidgets.length)];
      this.say(m, 'shopping', 0.35);
    }
    if (leaving && errandOf(local.kind).bag) a.bag = true;
    if (m.left <= 0) this.done(m, local);
  }

  /** El perro espera sentado junto a la puerta. */
  private tie(m: Mind, spot: Spot): void {
    if (m.self.dog === undefined || m.self.dogAt) return;
    m.self.dogAt = { x: spot.x + Math.cos(spot.face) * 0.95, z: spot.z - Math.sin(spot.face) * 0.95, loose: false };
  }

  /** Recado hecho: sale con lo suyo y lo comenta. */
  private done(m: Mind, local: LocalDef): void {
    const { after, bag } = errandOf(local.kind);
    m.errands = null;
    m.self.dogAt = undefined;
    this.reached(m, 'shop');
    if (m.act === 'stay') this.start(m, 'idle', 0.8);
    if (bag) m.self.bag = true;
    this.cheer(m, 0.1);
    if (m.hush <= 0) this.tell(m, this.fresh(after));
    m.hush = 9;
  }

  /** Un recado de los que hay cerca: comercios abiertos, mejor si no lleva ya bolsas. */
  private errand(m: Mind, free: (kind: SpotKind) => Spot[], hour: number): Spot | null {
    const doors = free('shop').filter((s) => isOpen(s.local!.kind, hour) && !(m.self.bag && errandOf(s.local!.kind).bag));
    return doors[Math.floor(this.rnd() * doors.length)] ?? null;
  }

  /** Comenta cómo va lo del autobús. */
  private grumble(m: Mind, stop: number, chance: number): boolean {
    if (!this.timetable || m.hush > 0 || m.talk || this.rnd() > chance) return false;
    this.tell(m, stopLine(this.timetable(stop), this.hour, this.rnd));
    m.hush = 11;
    return true;
  }

  /** Entra en un grupo y ocupa el primer puesto libre. */
  private enter(m: Mind, party: Party): boolean {
    const i = party.vacancy();
    if (i < 0) return false;
    this.start(m, 'gather', 999);
    m.party = party;
    party.members[i] = m;
    m.fidget = 0;
    return true;
  }

  /** Va a su puesto y se queda; los gestos los marca el grupo. */
  private takePart(m: Mind, p: Presence, dist: number, dt: number): void {
    const a = m.self;
    const party = m.party;
    const slot = party?.slots[party.members.indexOf(m)];
    if (!party || !slot) {
      this.start(m, 'idle', 1);
      return;
    }
    const { seated } = party.plan;
    const front = slot.front ?? slot;
    if (!m.landed) {
      if (this.raining && !party.open(p.hour, true)) {
        this.start(m, 'idle', 0.5);
        return;
      }
      a.pin = undefined;
      a.base = undefined;
      m.fidget += dt;
      if (this.walk(m, front, party.def.kind === 'visita' ? 1.3 : m.traits.pace, dt, seated ? 0.35 : 0.22)) {
        m.landed = true;
        m.age = 0;
        m.fidget = 0;
        m.walker.reset();
        // A quien tiene el coche fuera no le dan las tantas.
        if (m.left > 600) m.left = this.stayFor(party) * (a.car ? 0.4 : 1);
      } else if (m.walker.lost || m.fidget > 45) this.start(m, 'idle', 1);
      return;
    }
    a.face = slot.face;
    if (this.raining && !party.open(p.hour, true)) this.takeCover(m, dist);
    else if (!party.open(p.hour) || party.lonely > 40) m.left = Math.min(m.left, 0.6);
    if (seated) {
      const load = m.pack ? PACK_S : 0;
      a.unload = load > 0 && m.left > 0.6;
      const down = Math.min(1, Math.max(0, (m.age - load) / 0.7), Math.max(0, m.left / 0.6));
      a.pin = { x: front.x + (slot.x - front.x) * down, z: front.z + (slot.z - front.z) * down };
      a.base = m.left > 0.6 && m.age >= load ? 'sit' : undefined;
    }
    if (party.def.kind === 'terraza' && !m.talk && m.chatRest <= 0 && m.left > 8) {
      const mate = (party.members as (Mind | null)[]).find((o) => o && o !== m && o.landed && !o.talk && o.left > 8);
      if (mate) this.converse(m, mate);
    }
    if (m.left > 0) return;
    this.start(m, 'idle', 0.8, this.rnd() < 0.4 ? 'wave' : undefined);
  }

  /** Le está lloviendo encima: recoge y se levanta, no todos a la vez. */
  private takeCover(m: Mind, dist: number): void {
    const wait = 0.8 + (a0(m) % 7) * 0.7;
    if (m.left <= wait) return;
    m.left = wait;
    if (dist < 20 && !m.talk) this.say(m, 'rain', 0.5);
  }

  /** Grupo que más apetece ahora: se completan los empezados antes de abrir otro. */
  private invitation(m: Mind, p: Presence): { party: Party; weight: number } | null {
    const { elder, jogger } = m.traits;
    if (jogger || m.self.bag || this.parties.length === 0) return null;
    let best: Party | null = null;
    let bestScore = 0.12;
    const started = this.parties.filter((q) => q.size > 0 && q.size < q.plan.least).length;
    for (const party of this.parties) {
      if (!party.open(p.hour, this.raining) || party.vacancy() < 0 || gap(party.def, m.self) > (party.spontaneous ? 14 : 60)) continue;
      if (party.size === 0 && started > 1) continue;
      // Con el grupo formado, cada hueco que queda atrae menos.
      const fresh = Math.max(0.1, 1 - party.age / 110);
      const crowdPull = party.size === 0 ? 1.2 + Math.min(3, party.vacant / 25) : party.size < party.plan.least ? 4 * fresh : (1.1 * (1 - party.size / party.slots.length) + 0.2) * fresh;
      const score = party.plan.weight * (elder ? party.plan.elder : 1) * crowdPull * (0.4 + this.rnd());
      if (score <= bestScore) continue;
      bestScore = score;
      best = party;
    }
    return best ? { party: best, weight: 2.6 + (best.size > 0 && best.size < best.plan.least ? 2.5 : 0) } : null;
  }

  private goIndoors(m: Mind, seconds: number): void {
    m.indoors = Math.max(8, seconds);
    m.porch = m.spot?.portal === true;
    if (m.spot?.kind === 'home') {
      this.reached(m, 'home');
      this.reached(m, 'job');
    }
    m.self.away = true;
    // Con el susto se mete en casa, y desde allí llama.
    if (m.mustAid && this.hooks.needsMedic?.(m.mustAid)) this.hooks.medicCalled?.(m.mustAid, m.self);
    m.mustAid = null;
    m.self.bag = false;
    m.errands = null;
    this.release(m);
    m.act = 'idle';
    m.self.gesture = undefined;
    m.self.say = undefined;
    m.self.goal = undefined;
  }

  /** Quien ocupa la otra plaza del mismo banco, ya sentado. */
  private neighbour(m: Mind, kind: SpotKind): Mind | null {
    for (const o of this.minds.values()) {
      if (o !== m && o.act === 'stay' && o.landed && o.spot?.kind === kind && !o.talk && o.left > 6 && gap(o.self, m.self) < (kind === 'stop' ? 2.6 : 1.3)) return o;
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
    if (lead.party && lead.party.vacancy() >= 0) {
      this.enter(m, lead.party);
      return;
    }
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
      // Por el bordillo no va de la mano por la calzada: se pone detrás.
      if (this.places.road?.(side.x, side.z) && !this.places.road(to.x, to.z)) Object.assign(side, { x: to.x - Math.sin(lead.heading) * 1.5, z: to.z - Math.cos(lead.heading) * 1.5 });
      const behind = (to.x - a.x) * Math.sin(lead.heading) + (to.z - a.z) * Math.cos(lead.heading);
      this.walk(m, dist < 5 ? { x: side.x + Math.sin(lead.heading) * 0.8, z: side.z + Math.cos(lead.heading) * 0.8 } : to, dist > 4 ? 2.4 : Math.max(0.5, lead.pace + behind * 0.9), dt, 0.1);
    } else if (dist > 1.3) this.walk(m, to, m.traits.pace, dt, 1.1);
    else a.face = turnTo(a, to);
    if (!m.talk && !lead.talk && m.chatRest <= 0 && dist < 1.8 && this.grid.between(a, to)) this.converse(m, lead);
  }

  /** Empieza una conversación; dos con mal genio pueden acabar discutiendo. */
  private converse(m: Mind, other: Mind): void {
    if (this.bond(m, other) !== 'renidos') this.gossip([m, other]);
    const quarrel = m.act === 'chat' && this.bond(m, other) !== 'pareja' && m.traits.temper > 0.5 && other.traits.temper > 0.5 && this.rnd() < 0.5;
    const bond = this.bond(m, other);
    const pool = quarrel ? QUARRELS : this.calm < 120 ? TALKS_AFTER : TALKS;
    const stop = quarrel ? undefined : m.spot?.stop;
    const lines = stop !== undefined && other.spot?.stop === stop && this.timetable ? stopTalk(this.timetable(stop), this.hour, this.rnd) : !quarrel && bond && this.rnd() < 0.8 ? smallTalk(a0(m), a0(other), bond, this.news[0]?.text ?? null, this.rnd) : pool[Math.floor(this.rnd() * pool.length)]!;
    for (const each of [m, other]) this.cheer(each, quarrel || bond === 'renidos' ? -0.4 : 0.15);
    const talk: Talk = { a: m, b: other, lines, quarrel, age: 0, extra: quarrel ? 0 : 1 + this.rnd() * 6 };
    this.talks.push(talk);
    for (const each of [m, other]) {
      each.talk = talk;
      each.line = -1;
      each.chatRest = 18 + this.rnd() * 25;
    }
  }

  /** Lo que uno sabe del jugador, al acabar lo saben todos. */
  private gossip(group: readonly Mind[]): void {
    const told = group.map((m) => hearsayOf(m.deeds, this.clock));
    group.forEach((m, i) => told.forEach((deed, j) => {
      if (deed && i !== j && !m.deeds.some((d) => d.kind === deed.kind && d.how !== 'told')) record(m.deeds, { ...deed });
    }));
    for (const m of group) stir(m.emotion, { stress: -0.06, anger: -0.05 });
  }

  /** ¿Está libre para pararse con otros? */
  private idler(m: Mind): boolean {
    const a = m.self;
    return a.active && !a.away && a.alive && a.down <= 0 && !a.seat && a.floor === 0 && a.role === 'civilian' && !m.person.service && !m.traits.jogger && !m.friend && !m.talk && !m.party && !m.mustCall && m.fear <= 0
      && (m.act === 'idle' || m.act === 'stroll' || m.act === 'phone' || m.act === 'watch') && m.posing === undefined && !staysIn(m.phase);
  }

  /** Se juntan solos: a comentar lo que ha pasado, a hablar con conocidos o a mirar un coche que lo merece. */
  private mingle(p: Presence, dt: number): void {
    this.mingleIn -= dt;
    if (this.mingleIn > 0) return;
    this.mingleIn = MINGLE_S;
    this.parties = this.parties.filter((q) => !q.spontaneous || q.size > 0);
    const formed = this.parties.filter((q) => q.spontaneous);
    for (const q of formed) if (q.def.kind === 'mirones' && (!p.inCar || gap(q.def, p) > 2.5)) q.over = true;
    if (this.raining || formed.length >= MOST_CIRCLES) return;
    const free = [...this.minds.values()].filter((m) => this.idler(m));
    const { look } = p;
    if (look?.ride && p.inCar && p.speed < 0.6 && look.ride !== this.gazed && (look.rideClass === 'lujo' || look.rideClass === 'clasico')) {
      const fans = free.filter((m) => gap(m.self, p) < 16 && this.temper(m).curiosity > 0.4 && this.hooks.sees(m.self, p.x, p.z)).slice(0, 4);
      const kerb = this.places.strolls.filter((s) => gap(s, p) < 6.5 && gap(s, p) > 2 && !this.grid.blocked(s)).sort((a, b) => gap(a, p) - gap(b, p));
      const spots: Vec2[] = [];
      for (const s of kerb) if (spots.length < 5 && spots.every((o) => gap(o, s) > 0.9)) spots.push(s);
      if (fans.length >= 2 && spots.length >= 2) {
        this.gazed = look.ride;
        const party = this.form('mirones', p, fans.slice(0, spots.length), RIDE_TALK);
        party.slots = party.slots.map((_, i) => {
          const s = spots[i % spots.length]!;
          return { x: s.x, z: s.z, face: turnTo(s, p) };
        });
        // Sin acera para más, no cabe nadie más.
        party.members.length = Math.min(party.members.length, spots.length);
        return;
      }
    }
    if (this.stir && this.clock - this.stir.at > 80) this.stir = null;
    if (this.stir && this.calm > 9 && this.clock - this.stir.at > 4) {
      const at = this.stir;
      const shaken = free.filter((m) => gap(m.self, at) < 30 && m.emotion.stress > 0.04).slice(0, 4);
      const circle = shaken.length >= 3 ? this.circle(shaken[0]!.self) : null;
      if (circle) {
        this.stir = null;
        const [deed] = shaken.flatMap((m) => m.deeds).filter((d) => d.how !== 'told' && vividness(d, this.clock) > 0.4).sort((a, b) => gravity(b.kind) - gravity(a.kind));
        const what = deed && DEED_TEXT[deed.kind];
        this.gossip(shaken);
        this.form('corrillo', circle, shaken, deed && what ? [accusation(deed.guise, what), ...AFTERMATH] : AFTERMATH);
        return;
      }
    }
    if (this.rnd() > 0.5) return;
    // A dos que ya están charlando de pie se les arrima quien los conoce; si no, empieza alguien libre.
    const pairs = this.talks.filter((t) => !t.quarrel && t.a.act === 'chat' && t.b.act === 'chat' && !t.a.spot && !t.b.spot).map((t) => [t.a, t.b]);
    // Más a la hora de estar con la gente que a la de los recados.
    const hosts = free.filter((m) => m.phase === 'social' || (m.phase === 'leisure' && this.rnd() < 0.4)).map((m) => [m]);
    for (const seed of [...pairs, ...hosts].slice(0, 8)) {
      const [host] = seed as [Mind];
      const group = [...seed];
      for (const m of [...free].sort((a, b) => gap(a.self, host.self) - gap(b.self, host.self))) {
        if (group.length >= 4 || gap(m.self, host.self) > 20) break;
        if (group.includes(m)) continue;
        const bonds = group.map((o) => this.bond(o, m));
        if (bonds.includes('renidos')) continue;
        // Quien es de hablar con todo el mundo se apunta aunque no conozca a nadie.
        if (bonds.some(Boolean) || (m.traits.chatty > 0.6 && gap(m.self, host.self) < 10)) group.push(m);
      }
      const circle = group.length >= 3 ? this.circle(host.self) : null;
      if (!circle) continue;
      this.talks = this.talks.filter((t) => !group.includes(t.a) && !group.includes(t.b));
      for (const m of group) m.talk = null;
      this.gossip(group);
      this.form('corrillo', circle, group, CIRCLE);
      return;
    }
  }

  /** Sitio en la acera donde cabe un corro sin cortar el paso ni pisar la calzada. */
  private circle(near: Vec2): Vec2 | null {
    const { strolls, road, spots } = this.places;
    const fits = (s: Vec2): boolean => !spots.some((o) => gap(o, s) < 1.2) && [0, 1, 2, 3, 4].every((i) => {
      const at = { x: s.x + Math.sin((i * Math.PI * 2) / 5) * 0.85, z: s.z + Math.cos((i * Math.PI * 2) / 5) * 0.85 };
      return !this.grid.blocked(at) && this.grid.straight(s, at) && !road?.(at.x, at.z);
    });
    return strolls.filter((s) => gap(s, near) < 9).sort((a, b) => gap(a, near) - gap(b, near)).slice(0, 14).find(fits) ?? null;
  }

  private form(kind: 'corrillo' | 'mirones', at: Vec2, group: readonly Mind[], talks: readonly (readonly string[])[]): Party {
    const party = new Party({ kind, x: at.x, z: at.z, angle: 0 }, [], this.fit, this.rnd);
    party.spontaneous = true;
    // La primera conversación es la del motivo; después, una más y se acabó.
    party.topic = talks[talks === AFTERMATH || talks === CIRCLE || talks === RIDE_TALK ? Math.floor(this.rnd() * talks.length) : 0]!;
    let more = 1;
    party.next = () => {
      more -= 1;
      const rest = talks.filter((t) => t !== party.topic);
      return more < 0 || rest.length === 0 ? null : rest[Math.floor(this.rnd() * rest.length)]!;
    };
    this.parties.push(party);
    for (const m of group) this.enter(m, party);
    return party;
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
      else if (m.act === 'follow' || m.act === 'gather') m.self.gesture = undefined;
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

  /** Ha encontrado un cuerpo: en cuanto se repone del susto, pide una ambulancia. Con que llame uno basta. */
  private aid(m: Mind, dist: number): void {
    const body = m.mustAid!;
    if (!this.hooks.needsMedic?.(body) || gap(m.self, body) > 60) {
      m.mustAid = null;
      return;
    }
    const free = ROUTINE.has(m.act) || m.act === 'watch' || m.act === 'film' || m.act === 'help' || m.act === 'avoid';
    if (!free || m.posing !== undefined || m.age < 1.6 || (m.sees && dist < (m.fear > 0 ? 9 : 5))) return;
    // Otro ya lo está haciendo: si cuelga sin acabar, le tocará a este.
    for (const o of this.minds.values()) if (o !== m && o.act === 'call' && o.mustAid === body && o.self.active && o.self.alive) return;
    this.start(m, 'call', CALL_S);
  }

  /** Ingresa en el hospital. Sigue vivo y sabe quién se lo hizo, pero tardará en salir. */
  admitted(a: NpcAgent): void {
    const m = this.minds.get(a);
    if (!m) return;
    Object.assign(m, { health: 65, mustAid: null, mustCall: false, dazed: true, lastX: a.x, lastZ: a.z });
    m.emotion.stress = 0.5;
    // Si no fue un accidente, sabe muy bien quién se lo hizo.
    if (!a.accident) {
      Object.assign(m, { wronged: true, grudge: Math.min(3, m.grudge + 2) });
      this.memorise(m, 'assault', a, 'suffered', 1);
    }
    a.accident = false;
    if (a.who !== undefined) this.healing.set(a.who, this.clock + HEAL_S);
    // Vive: cuando le den el alta se acordará de todo.
    a.alive = true;
    this.remember(m);
    a.active = false;
  }

  private call(m: Mind, p: Presence, dist: number): void {
    const a = m.self;
    if (m.landed) {
      m.landed = false;
      this.say(m, m.mustAid && !m.mustCall ? 'callMedic' : 'call');
      if (m.mustCall || !m.mustAid) this.hooks.calling(a);
    }
    a.gesture = 'call';
    a.look = m.sees ? { x: p.x, z: p.z } : undefined;
    // Si el jugador se le echa encima, cuelga y corre.
    if (m.sees && dist < (m.fear > 0 ? 9 : 5)) {
      this.threat(m, p.x, p.z);
      this.start(m, 'flee', 7);
      return;
    }
    if (m.left > 0) return;
    const { mustAid: body, mustCall } = m;
    m.mustCall = false;
    m.mustAid = null;
    if (body && this.hooks.needsMedic?.(body)) {
      this.hooks.medicCalled?.(body, a);
      this.say(m, 'calledMedic');
    }
    if (this.incidents.length > 0 && (mustCall || !body)) {
      const told = this.incidents;
      this.incidents = [];
      this.informed();
      this.hooks.reported(told, a);
      this.say(m, 'called');
    }
    this.start(m, 'watch', 3);
  }

  private fight(m: Mind, p: Presence, dist: number, dt: number): void {
    const a = m.self;
    if (p.alive && p.inCar && m.quarry === 'player' && m.grudge > 1.4 && dist < 11) {
      // Se ha metido en su coche: a por él.
      this.start(m, 'pursue', 10);
      return;
    }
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
    const close = dist < 5 && this.serves(a, p);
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
    const till = this.tillOf(a);
    till.barred = Math.max(0, till.barred - dt);
    if (till.open >= 0) {
      this.emptyTill(m, till, close, p, dt);
      return;
    }
    till.cash = Math.min(till.full, till.cash + dt * 0.5);
    if (close && m.glance <= 0) this.say(m, till.barred > 0 ? 'barred' : 'shop');
    if (close) m.glance = 20;
  }

  // ---------------------------------------------------------------- decisiones

  /** Qué hacer cuando no pasa nada. */
  private choose(m: Mind, p: Presence): void {
    const { traits } = m;
    const { car } = m.self;
    if (m.errand) {
      if (car && this.garage?.usable(car)) {
        this.start(m, 'board', 30);
        return;
      }
      m.errand = false;
      if (car && !this.garage?.owned(car)) m.self.car = undefined;
    }
    if (m.person.service === 'propio' && this.corners.onDuty(m)) {
      this.start(m, 'corner', 1e9);
      return;
    }
    if (m.person.service) {
      this.serve(m, m.person.service, p);
      return;
    }
    const barred = new Set([...this.shut].filter(([, who]) => who.size > 1 || who.has(m.self.id)).map(([id]) => id));
    const taken = new Set<string>(barred);
    for (const o of this.minds.values()) if (o !== m && o.spot) taken.add(o.spot.id);
    // Casi siempre se queda en su lado de la calle, o en el que tenga paso.
    const { ward } = this.places;
    const home = ward && this.rnd() < 0.92 ? ward(m.self) : 0;
    const free = (kind: SpotKind): Spot[] => (this.raining && kind === 'bench' ? [] : this.byKind.get(kind) ?? []).filter((s) => gap(s, m.self) < 45 && !taken.has(s.id) && (!home || ward!(s.front ?? s) === home));
    m.phase = phaseAt(a0(m), p.hour, traits.owl);
    const frayed = m.emotion.stress > FRAYED;
    if (m.phase === 'sleep' || ((m.phase === 'home' || frayed) && !m.plan)) {
      // Varios pueden vivir en la misma casa.
      const homes = this.places.spots.filter((s) => s.kind === 'home' && !barred.has(s.id)).sort((a, b) => gap(a, m.self) - gap(b, m.self));
      if (homes.length > 0) {
        m.plan = null;
        this.begin(m, homes[m.self.id % Math.min(3, homes.length)]!);
        if (frayed && m.hush <= 0) this.tell(m, this.fresh(FRAYED_LINES));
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
    const { likes: tastes } = NATURES[m.life.nature];
    if (m.chatRest <= 0 && (m.plan?.def.haste ?? 1) < 1.2 && this.rnd() < (0.2 + traits.chatty * 0.3) * (tastes.talk ?? 1)) {
      const other = this.company(m);
      if (other) {
        this.start(m, 'meet', 14);
        this.start(other, 'meet', 14);
        m.partner = other;
        other.partner = m;
        return;
      }
    }
    if (this.carryOut(m, p, free)) return;
    // Sin nada que hacer: sorteo con pesos entre pasear, mirar el móvil y lo que ofrezca el barrio.
    const options: { weight: number; go: () => void }[] = [
      { weight: 2.4 * (tastes.stroll ?? 1) * (m.self.dog === undefined ? 1 : 2), go: () => {
        this.start(m, 'stroll', 40);
        m.target = this.around(m);
      } },
      { weight: 0.9 * (JOBS[m.person.job].phone ?? 1) * (tastes.phone ?? 1), go: () => {
        const talking = this.rnd() < 0.45 || this.onRoad(m);
        this.start(m, 'phone', 7 + this.rnd() * 9, talking ? 'call' : 'phone');
        m.target = talking ? this.around(m) : null;
        if (talking) this.say(m, 'phone', 0.6);
      } },
    ];
    const party = this.invitation(m, p);
    const shop = this.errand(m, free, p.hour);
    if (shop) options.push({ weight: 1.5 * (tastes.shop ?? 1), go: () => {
      this.begin(m, shop);
      if (m.hush <= 0 && this.rnd() < 0.6) this.tell(m, this.fresh(errandOf(shop.local!.kind).why));
    } });
    if (party) options.push({ weight: party.weight * (tastes.party ?? 1) * (car && m.carIdle > 60 ? 0.4 : 1), go: () => this.enter(m, party.party) });
    if (car && this.garage?.usable(car) && gap(car, m.self) < 60) {
      options.push({ weight: 0.8 + Math.min(7, m.carIdle / 14), go: () => this.start(m, 'board', 60) }, { weight: car.health < m.carHealth - 2 ? 6 : 0.6 + Math.min(3, m.carIdle / 35), go: () => this.start(m, 'care', 60) });
    }
    let seated = 0;
    let waiting = 0;
    for (const o of this.minds.values()) {
      if (o.spot?.kind === 'bench') seated += 1;
      else if (o.spot?.kind === 'stop') waiting += 1;
    }
    for (const kind of Object.keys(ACTIVITIES) as SpotKind[]) {
      const { weight, hours } = ACTIVITIES[kind];
      if (hours && (p.hour < hours[0] || p.hour > hours[1])) continue;
      // Nunca más de un tercio de la calle sentada a la vez.
      if (kind === 'bench' && seated * 3 >= this.minds.size - 2) continue;
      if (kind === 'counter' && m.self.bag) continue;
      if (kind === 'stop' && (car || m.self.dog !== undefined || waiting >= 7)) continue;
      const places = free(kind);
      if (places.length === 0) continue;
      const bias = m.self.bag && kind === 'home' ? 3 : 1;
      const likes = JOBS[m.person.job].likes?.[kind] ?? 1;
      if (likes > 0) options.push({ weight: weight * bias * likes * (tastes[kind] ?? 1), go: () => this.begin(m, places[Math.floor(this.rnd() * places.length)]!) });
    }
    let roll = this.rnd() * options.reduce((n, o) => n + o.weight, 0);
    for (const option of options) {
      roll -= option.weight;
      if (roll > 0) continue;
      option.go();
      return;
    }
  }

  /** Hace lo siguiente de su plan, o se busca uno. False si prefiere dejarse llevar. */
  private carryOut(m: Mind, p: Presence, free: (kind: SpotKind) => Spot[]): boolean {
    // Con el coche esperando, primero el coche.
    if (m.self.car && (m.carIdle > 60 || (!m.plan && this.rnd() < 0.6))) return false;
    // De vez en cuando no va a nada en concreto.
    if (!m.plan && this.rnd() < 0.25) return false;
    const plan = m.plan ??= this.intend(m, p, free);
    if (!plan) return false;
    if (plan.did) Object.assign(plan, { at: plan.at + 1, tries: 0, did: false });
    for (; plan.at < plan.steps.length; plan.at += 1) {
      const step = plan.steps[plan.at]!;
      if (plan.tries < 3 && this.embark(m, step, p, free)) {
        if (plan.at === 0 && plan.tries === 0 && m.hush <= 0 && this.rnd() < 0.6) this.tell(m, this.fresh(plan.def.why));
        plan.tries += 1;
        return true;
      }
      plan.tries = 0;
      if (step.maybe) continue;
      // No se puede: lo dice y piensa otra cosa.
      m.plan = null;
      this.start(m, 'idle', 2 + this.rnd(), 'scratch');
      if (m.hush <= 0) this.tell(m, this.fresh(NOTICED.closed));
      return true;
    }
    m.plan = null;
    m.needs[plan.def.need] = 0;
    this.cheer(m, 0.15);
    this.start(m, 'idle', 1.6 + this.rnd() * 2, m.person.habits[0]);
    if (m.hush <= 0 && plan.def.done[0]) this.tell(m, this.fresh(plan.def.done));
    return true;
  }

  /** Lo que más falta le hace de lo que se puede hacer por aquí a esta hora. */
  private intend(m: Mind, p: Presence, free: (kind: SpotKind) => Spot[]): Plan | null {
    const known = new Map<SpotKind, Spot[]>();
    const cached = (kind: SpotKind): Spot[] => {
      let list = known.get(kind);
      if (!list) known.set(kind, list = free(kind));
      return list;
    };
    const day = pullAt(a0(m), p.hour, m.traits.owl);
    let best: PlanId | null = null;
    let most = 0.22;
    for (const id of PLAN_IDS) {
      if (!suits(id, m.person, m.life, m.self.dog !== undefined, p.hour)) continue;
      const score = appeal(id, a0(m), m.life.nature, m.needs, this.rnd(), day) * (id === m.lastPlan ? 0.35 : 1);
      if (score <= most || !newPlan(id).steps.every((step) => step.maybe || this.possible(m, step, p, cached))) continue;
      most = score;
      best = id;
    }
    if (!best) return null;
    m.lastPlan = best;
    const dreamy = m.life.nature === 'sonador' || m.life.nature === 'nervioso';
    return newPlan(best, m.person.job !== 'turista' && best !== 'casa' && best !== 'mesa' && best !== 'trabajo' && this.rnd() < (dreamy ? 0.22 : 0.08) && cached('home').length > 0);
  }

  /** Cada cual va siempre a los mismos sitios: el que le pilla cerca, salvo que tenga su preferido. */
  private favourite(m: Mind, spots: readonly Spot[]): Spot | null {
    let best: Spot | null = null;
    let least = Infinity;
    for (const s of spots) {
      const taste = mulberry32(a0(m) * 31 + Math.round(s.x * 7 + s.z * 13))();
      const score = gap(s, m.self) + taste * 30;
      if (score < least) [best, least] = [s, score];
    }
    return best;
  }

  private spotFor(m: Mind, step: Step, free: (kind: SpotKind) => Spot[]): Spot | null {
    if (step.do === 'home' || step.do === 'job') return this.favourite(m, free('home'));
    if (step.do === 'shop') {
      // Por un recado sí se cruza la calle.
      const busy = new Set([...this.minds.values()].map((o) => o.spot?.id));
      return this.favourite(m, (this.byKind.get('shop') ?? []).filter((s) => step.kinds.includes(s.local!.kind) && isOpen(s.local!.kind, this.hour) && gap(s, m.self) < 60 && !busy.has(s.id) && !this.shut.has(s.id)));
    }
    if (step.do !== 'spot') return null;
    const { kind } = step;
    const { hours } = ACTIVITIES[kind];
    if (hours && (this.hour < hours[0] || this.hour > hours[1])) return null;
    if (kind === 'stop' && (m.self.car || m.self.dog !== undefined)) return null;
    let same = 0;
    for (const o of this.minds.values()) if (o.spot?.kind === kind) same += 1;
    if ((kind === 'bench' && same * 3 >= this.minds.size - 2) || (kind === 'stop' && same >= 7)) return null;
    return this.favourite(m, free(kind));
  }

  private possible(m: Mind, step: Step, p: Presence, free: (kind: SpotKind) => Spot[]): boolean {
    if (step.do === 'find') return this.dear(m) !== null;
    if (step.do === 'party') return this.invitation(m, p) !== null;
    return step.do === 'pause' || step.do === 'wander' || this.spotFor(m, step, free) !== null;
  }

  /** Se pone a dar un paso del plan. */
  private embark(m: Mind, step: Step, p: Presence, free: (kind: SpotKind) => Spot[]): boolean {
    switch (step.do) {
      case 'pause':
        this.start(m, 'idle', step.seconds, step.gesture);
        m.plan!.did = true;
        return true;
      case 'wander':
        this.start(m, 'stroll', 40);
        m.target = this.around(m, 14);
        return true;
      case 'party': {
        const invited = this.invitation(m, p);
        if (!invited || !this.enter(m, invited.party)) return false;
        m.plan!.did = true;
        return true;
      }
      case 'find': {
        const other = this.dear(m);
        if (!other) return false;
        this.start(m, 'seek', 50);
        m.sought = other;
        return true;
      }
      default: {
        const spot = this.spotFor(m, step, free);
        if (!spot) return false;
        this.begin(m, spot);
        return true;
      }
    }
  }

  /** Da por hecho el paso en curso si es de esa clase. */
  private reached(m: Mind, what: Step['do']): void {
    if (m.plan && m.plan.steps[m.plan.at]?.do === what) m.plan.did = true;
  }

  /** ¿Se le puede ir a buscar? */
  private reachable(o: Mind): boolean {
    const { self } = o;
    return self.active && !self.away && self.alive && self.down <= 0 && !self.seat && self.floor === 0 && !o.person.service && !o.traits.jogger && !o.talk && !o.friend && !o.party && !o.mustCall
      && (o.act === 'idle' || o.act === 'stroll' || o.act === 'phone' || (o.act === 'stay' && o.spot?.kind !== 'shop' && o.spot?.kind !== 'home'));
  }

  /** Alguien a quien quiere ver y que anda por aquí: antes la pareja, luego la familia y los amigos. */
  private dear(m: Mind): Mind | null {
    let best: Mind | null = null;
    let least = Infinity;
    for (const o of this.minds.values()) {
      const d = gap(o.self, m.self);
      if (o === m || d > 55 || d < 4 || !this.reachable(o)) continue;
      const bond = this.bond(m, o);
      if (!bond || bond === 'renidos') continue;
      const score = d + { pareja: 0, familia: 20, amigos: 30, vecinos: 60 }[bond];
      if (score < least) [best, least] = [o, score];
    }
    return best;
  }

  /** Va hacia quien busca, lo llama al verlo y se juntan. */
  private seek(m: Mind, dt: number): void {
    const other = m.sought;
    if (!other || !this.reachable(other) || m.left <= 0 || m.walker.lost) {
      m.sought = null;
      m.plan = null;
      this.start(m, 'idle', 3, 'phone');
      if (m.hush <= 0) this.tell(m, this.fresh(NOTICED.lost));
      return;
    }
    if (gap(m.self, other.self) > 7 || !this.grid.between(m.self, other.self)) {
      this.walk(m, other.self, this.stride(m), dt, 1.15);
      return;
    }
    this.reached(m, 'find');
    this.start(m, 'meet', 14);
    this.start(other, 'meet', 14);
    m.partner = other;
    other.partner = m;
    m.sought = other;
    this.tell(m, this.fresh(NOTICED.hail).replace('{n}', other.person.name));
    if (!m.plan?.def.together || m.friend || [...this.minds.values()].some((o) => o.friend === other)) return;
    // Deja lo suyo y se va con él.
    other.plan = null;
    other.needs.company = 0;
    other.friend = m;
    other.friendLeft = 70 + this.rnd() * 60;
  }

  /** A media calle se acuerda de lo que se ha dejado en casa, y vuelve. */
  private lapse(m: Mind, dist: number): void {
    const { plan } = m;
    if (!plan?.slip || m.age < 4 || m.talk || !(m.act === 'stroll' || (m.act === 'stay' && !m.landed)) || dist > 40) return;
    plan.slip = false;
    if (plan.did || plan.steps[plan.at]?.do === 'home') return;
    plan.steps.splice(plan.at, 0, { do: 'home', maybe: true });
    plan.tries = 0;
    this.start(m, 'idle', 2, 'scratch');
    m.hush = 0;
    this.tell(m, this.fresh(NOTICED.forgot));
  }

  /** Con lluvia, tres de cada cuatro llevan paraguas; quien va con las manos ocupadas o de uniforme, no. */
  private brolly(m: Mind): boolean {
    const a = m.self;
    return this.raining && !m.person.service && !a.seat && a.floor === 0 && (m.indoors ?? 0) <= 0 && m.act !== 'corner' && m.act !== 'board' && m.person.carriage !== 'sign' && (a.who ?? a.id) % 4 !== 1;
  }

  /** Paso que lleva: el suyo, más vivo si tiene prisa o le está cayendo encima. */
  private stride(m: Mind): number {
    return Math.min(2.35, m.traits.pace * (m.plan?.def.haste ?? 1) * (m.quick > 0 ? 1.3 : 1) * (this.raining ? (this.brolly(m) ? 1.1 : 1.35) : 1) * (1 + m.emotion.stress * 0.25));
  }

  /** Se da cuenta de lo que el jugador hace con él: seguirle, plantársele delante o no dejarle pasar. */
  private aware(m: Mind, p: Presence, dist: number, dt: number): void {
    const a = m.self;
    m.ignore -= dt;
    const calm = m.ignore <= 0 && !m.talk && !p.inCar && !m.person.service && p.weapon === 'none' && m.fear <= 0 && dist < 9;
    const [dx, dz] = [p.x - a.x, p.z - a.z];
    const ahead = (dx * Math.sin(m.heading) + dz * Math.cos(m.heading)) / (dist || 1);
    const behind = calm && dist < 6.5 && dist > 0.8 && m.pace > 0.6 && p.speed > 0.4 && ahead < -0.35;
    m.tailed = behind ? m.tailed + dt : Math.max(0, m.tailed - dt * 1.5);
    m.stared = calm && dist < 1.7 && p.speed < 0.2 && m.pace < 0.25 && !a.goal && m.act !== 'idle' ? m.stared + dt : Math.max(0, m.stared - dt * 2);
    m.blocked = calm && dist < 1 && p.speed < 0.2 && m.pace < 0.3 && ahead > 0.4 && (m.act === 'stroll' || (m.act === 'stay' && !m.landed)) ? m.blocked + dt : 0;
    if (!calm) return;
    const kind = m.grudge < 0.3 && (m.met || m.rapport > 0);
    const bold = m.traits.brave * 0.6 + m.traits.temper * 0.5 > 0.5;
    const answer = (lines: { kind: readonly string[]; bold: readonly string[]; shy: readonly string[] }): void => {
      m.hush = 0;
      this.tell(m, this.fresh(kind ? lines.kind : bold ? lines.bold : lines.shy));
    };
    if (m.blocked > 1.3) {
      m.blocked = 0;
      m.ignore = 9;
      m.glance = 1.6;
      a.look = { x: p.x, z: p.z };
      m.hush = 0;
      this.tell(m, this.fresh(NOTICED.blocked));
      return;
    }
    // Primero mira de reojo; si sigue ahí, reacciona según es.
    if (m.tailed > 5 && m.glance <= -2.5) {
      m.glance = 0.9;
      a.look = { x: p.x, z: p.z };
      if (!kind) m.quick = 5;
    }
    if (m.tailed > 11) {
      m.tailed = 0;
      m.ignore = 45;
      answer({ kind: NOTICED.followedKind, bold: NOTICED.followedBold, shy: NOTICED.followedShy });
      if (kind || bold) {
        this.pause(m, p, 3.2, kind ? 'wave' : 'hips');
        if (!kind) m.grudge = Math.min(3, m.grudge + 0.2);
      } else {
        m.quick = 14;
        this.threat(m, p.x, p.z);
        if (m.act === 'stroll') m.target = this.refuge(m);
      }
      return;
    }
    if (m.stared <= 6) return;
    m.stared = 0;
    m.ignore = 30;
    m.glance = 3;
    a.look = { x: p.x, z: p.z };
    answer({ kind: NOTICED.staredKind, bold: NOTICED.staredBold, shy: NOTICED.staredShy });
    // Al que le incomoda, se levanta y se va.
    if (!kind && !bold && m.landed) m.left = Math.min(m.left, 2.5);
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
      if (o === m || o.person.service || !o.self.active || o.self.away || !o.self.alive || o.self.down > 0 || o.self.role !== 'civilian' || o.self.floor !== m.self.floor) continue;
      if (o.chatRest > 0 || o.traits.chatty < 0.25 || !(o.act === 'idle' || o.act === 'stroll' || (o.act === 'stay' && o.landed && o.spot?.kind === 'view')) || o.friend || o.talk) continue;
      // Antes con un conocido, aunque esté algo más lejos.
      const d = gap(o.self, m.self) - (this.bond(m, o) ? 5 : 0);
      if (d < bestDist) {
        bestDist = d;
        best = o;
      }
    }
    return best;
  }

  /** En mitad de la calzada. Los que se juntan a hablar lo hacen en la acera. */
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

  /** Sitio para dos en la acera, sin asomar a la calzada. */
  private kerb(m: Mind): readonly [Vec2, Vec2] {
    const { strolls, road } = this.places;
    const around = (c: Vec2, r: number): Vec2[] => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ x: c.x + Math.sin((i * Math.PI) / 4) * r, z: c.z + Math.cos((i * Math.PI) / 4) * r }));
    const clear = (at: Vec2): boolean => !road?.(at.x, at.z) && !this.grid.blocked(at);
    for (const s of [...strolls].sort((a, b) => gap(a, m.self) - gap(b, m.self)).slice(0, 12)) {
      if (!clear(s) || !around(s, 0.45).every((at) => !road?.(at.x, at.z))) continue;
      const beside = around(s, 0.7).find((at) => clear(at) && this.grid.straight(s, at));
      if (beside) return [s, beside];
    }
    const at = this.curb(m);
    return [at, { x: at.x + 0.7, z: at.z }];
  }

  /** Destino de paseo por las calles cercanas. */
  private around(m: Mind, least = 6): Vec2 {
    const { strolls, ward } = this.places;
    const home = ward && this.rnd() < 0.92 ? ward(m.self) : 0;
    let best: Vec2 = m.self;
    for (let i = 0; i < (home ? 30 : 12) && strolls.length > 0; i += 1) {
      const to = strolls[Math.floor(this.rnd() * strolls.length)]!;
      const d = gap(to, m.self);
      if (home && ward!(to) !== home) continue;
      best = to;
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
      if (a.active && !a.away && !a.seat && a.alive && a.role === 'civilian' && a.down <= 0 && !a.fling && a.floor === 0 && Math.hypot(a.x - x, a.z - z) <= radius) out.push(m);
    }
    return out;
  }

  private threat(m: Mind, x: number, z: number): void {
    m.threatX = x;
    m.threatZ = z;
  }

  private release(m: Mind): void {
    if (m.lodging) {
      Object.assign(m.self, { x: m.lodging.front.x, z: m.lodging.front.z, sleeps: false });
      m.lodging = null;
    }
    if (m.partner) {
      const other = m.partner;
      m.partner = null;
      if (other.partner === m) {
        other.partner = null;
        if (other.act === 'meet' || other.act === 'chat') this.start(other, 'idle', 1);
      }
    }
    if (m.party) {
      const i = m.party.members.indexOf(m);
      if (i >= 0) m.party.members[i] = null;
      m.party = null;
    }
    m.self.beat = undefined;
    m.self.lit = 0;
    if (m.spot?.kind === 'shop' && !m.errands) m.self.dogAt = undefined;
    if (m.spot?.kind === 'shop' && m.self.pin && m.landed) Object.assign(m.self, { x: m.spot.x, z: m.spot.z });
    m.spot = null;
    m.self.pin = undefined;
    m.self.base = undefined;
    if (m.self.unload) m.packing = PACK_S;
    m.self.unload = undefined;
  }

  private start(m: Mind, act: Act, left: number, gesture?: NpcAgent['gesture']): void {
    this.release(m);
    if (m.talk) {
      if (!ROUTINE.has(act) || act === 'stroll') m.self.say = undefined;
      m.talk = null;
    }
    const keep = act === 'help' ? m.target : null;
    // Un susto de verdad le quita los planes; con lo demás, los retoma.
    if (SERIOUS.has(act)) m.plan = null;
    m.act = act;
    m.age = 0;
    m.left = left;
    m.target = keep;
    m.feels = undefined;
    m.landed = act === 'call' || act === 'fight';
    m.self.gesture = gesture;
    m.walker.reset();
    m.posing = undefined;
  }

  private say(m: Mind, kind: LineKind, chance = 1): void {
    const urgent = URGENT.has(kind);
    if ((m.hush > 0 && !urgent) || this.rnd() > chance) return;
    m.self.say = { text: this.fresh(((m.biker || (m.self.seat ?? m.self.car)?.model.bike) && BIKE_LINES[kind]) || LINES[kind]), left: 2.4, loud: urgent };
    m.hush = 3.2 + this.rnd() * 2;
  }

  /** Una frase de la lista que no se haya oído hace nada. */
  private fresh(lines: readonly string[]): string {
    const unheard = lines.filter((l) => !this.spoken.includes(l));
    const pool = unheard.length > 0 ? unheard : lines;
    const text = pool[Math.floor(this.rnd() * pool.length)]!;
    this.spoken.push(text);
    if (this.spoken.length > 24) this.spoken.shift();
    return text;
  }

  /** Frase propia, sin sorteo. */
  private tell(m: Mind, text: string): void {
    m.self.say = { text, left: 3.6, loud: false };
    m.hush = 4;
  }

  /** De vez en cuando comenta algo de lo suyo. */
  private mutter(m: Mind, chance: number): void {
    if (m.hush > 0 || m.talk || this.rnd() > chance) return;
    const { lines } = tradeOf(a0(m), m.person);
    let text = this.fresh(lines);
    if (!m.person.service && this.rnd() < 0.72) {
      text = thought(a0(m), this.hour, m.humor, this.rnd);
      if (this.spoken.includes(text)) return;
      this.spoken.push(text);
    }
    this.tell(m, text);
    m.hush = 14;
  }

  private greeting(hour: number): LineKind {
    if (this.rnd() < 0.5) return 'greet';
    return hour < 6 || hour >= 21.5 ? 'greetNight' : hour < 13 ? 'greetMorning' : 'greetEvening';
  }

  /** Camina hacia el punto; true si ya está a menos de `near` metros. */
  private walk(m: Mind, to: Vec2, speed: number, dt: number, near = 0.35): boolean {
    if (gap(m.self, to) <= near) {
      m.balks = 0;
      return true;
    }
    // Primero se pone la mochila; con prisa la agarra y se va.
    if (m.packing > 0 && speed < 2.4) {
      m.self.goal = undefined;
      return false;
    }
    m.packing = 0;
    m.walker.civic = speed < 2.4 && !SERIOUS.has(m.act);
    // Paseando se va a otro lado; si en la zona no hay paso que valga, acaba cruzando.
    m.walker.wary = m.balks < MAX_BALKS && (m.act === 'stroll' || m.act === 'stay');
    m.walker.barred = false;
    const next = m.walker.next(this.grid, m.self, to, dt, 1.6, () => (this.searches -= 1) >= 0);
    if (m.walker.barred) m.balks += 1;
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
