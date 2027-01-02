import type { Vec2 } from '../core/geom';
import type { Storeys, Upstairs } from './upstairs';
import { Walker, type PathGrid } from '../core/path';
import type { NpcAgent, NpcManager } from './npc';

/** Lo que la policía sabe del jugador en cada fotograma. */
export interface Suspect {
  x: number;
  z: number;
  floor: number;
  speed: number;
  /** Lleva un arma en la mano. */
  armed: boolean;
  inCar: boolean;
  alive: boolean;
  /** Está en el suelo. */
  down?: boolean;
  /** Se entrega, con las manos en alto. */
  yields?: boolean;
  /** Metros a los que lo reconocen; menos si va cambiado. */
  sight?: number;
  /** Va agachado: no hace ruido y cuesta más verlo. */
  crouched?: boolean;
  /** Hacia dónde apunta con un arma de fuego, si la tiene en alto. */
  aims?: { dx: number; dz: number } | undefined;
}

export interface PoliceHooks {
  /** ¿Hay línea de visión limpia entre dos puntos de la misma planta? */
  sees(from: NpcAgent, to: Suspect): boolean;
  /** Lo mismo entre dos puntos de la calle: sirve para buscar dónde cubrirse. */
  open?(from: Vec2, to: Vec2): boolean;
  /** Dispara; el que llama resuelve la bala. `false` si al final no ha apretado el gatillo. */
  shoot(officer: NpcAgent): boolean | void;
  /** Da el alto, una vez por persecución. */
  warn(officer: NpcAgent): void;
  /** Se le echa encima corriendo y lo tira al suelo. */
  tackle?(officer: NpcAgent): void;
  /** Le han pedido que pare y se marcha. */
  resist?(officer: NpcAgent): void;
  /** Ladrón al que persigue la calle, si lo hay. */
  quarry?(): NpcAgent | null;
  /** Un agente lo alcanza. */
  collar?(officer: NpcAgent): void;
  /** Agentes que van en coche: también ven. */
  aboard?(): readonly NpcAgent[];
  /** Puerta del coche patrulla de un agente, si puede volver a él. */
  ride?(officer: NpcAgent): Vec2 | null;
  /** Se sube a su coche. */
  embark?(officer: NpcAgent): void;
  /** Escaleras de los edificios: sin esto no suben. */
  upstairs?: Upstairs;
  /** En calma, adónde va quien ha bajado por un recado; `direct`, en línea recta. */
  task?(officer: NpcAgent): (Vec2 & { direct: boolean }) | null;
  /** Ya vienen en coche y llegan hasta la puerta: no hacen falta los de a pie. */
  motorised?(): boolean;
  /** Sitio que no se ve por el que llegan los de a pie; sin esto, por las bocacalles de la zona. */
  entry?(suspect: Suspect): Vec2 | null;
  /** ¿Está fuera de la vista? */
  hidden?(x: number, z: number): boolean;
}

/** Sitio en el que cubrirse y, a un paso, desde dónde asomarse a disparar. */
interface Nook {
  hide: Vec2;
  peek: Vec2;
  /** El otro lado, si también se puede asomar por ahí. */
  other: Vec2 | null;
}

interface Duty {
  aimed: number;
  wait: number;
  /** Algo se cruza en su línea de tiro. */
  barred: boolean;
  rounds: number;
  walker: Walker;
  cuff: number;
  /** Hacia dónde mira, por lo que anda. */
  heading: number | undefined;
  x: number;
  z: number;
  nook: Nook | null;
  /** Segundos hasta que vuelve a buscar dónde cubrirse. */
  rethink: number;
  /** Asomado, y lo que le queda de estar asomado o a cubierto. */
  out: boolean;
  phase: number;
  /** Descanso entre placaje y placaje. */
  winded: number;
  /** Lo que le queda de esprint, o de recuperar el aliento si es negativo. */
  sprint: number;
  /** Rincón que está registrando y lo que lleva mirando. */
  probe: Vec2 | null;
  probes: number;
  stare: number;
  hurt: boolean;
  /** Segundos hasta volver a mirar, y lo que vio la última vez. */
  glance: number;
  saw: boolean;
  /** Segundos hasta volver a mirar si llega en línea recta a su ronda, y si no llega. */
  beat: number;
  astray: boolean;
  /** Sitio por el que lo rodea, y lo que le queda de intentarlo o, si es negativo, hasta volver a probar. */
  flank: Vec2 | null;
  flanking: number;
  /** Segundos que se queda parado mirando a quien ha avisado. */
  heed: number;
  /** Segundos que lleva encañonado. */
  covered: number;
}

const SIGHT = 24;
/** De espaldas solo se entera de lo que tiene pegado. */
const BEHIND = 5;
/** Al que corre se le oye desde más lejos; al que va agachado, casi nada. */
const HEARD_RUNNING = 8;
const HEARD_CROUCHED = 1.7;
/** Agachado se le distingue a esta parte de la distancia. */
const LOW_SIGHT = 0.6;
/** Coseno de medio campo de visión. */
const VIEW = -0.1;
const RANGE = 13;
const CHASE_SPEED = 4.5;
/** Los que están de ronda acuden si les pilla cerca. */
const BEAT_M = 75;
/** Tiempo que da para soltar el arma antes de abrir fuego. */
export const WARNING_S = 1.6;
/** Lo que tarda en poner las esposas: hasta el final se puede echar a correr. */
export const CUFF_S = 1.2;
/** Charla de una infracción leve antes de la multa. */
const LECTURE_S = 3.2;
/** Lo que aguanta que no le hagan caso. */
const PATIENCE_S = 2.6;
/** Entre todos no disparan más seguido que esto. */
const VOLLEY_S = 0.34;
const MAGAZINE = 10;
/** Lo que insisten en buscarlo por la casa en la que lo han visto entrar. */
const SIEGE_S = 45;
const RELOAD_S = 2.2;
/** Lo que llevan sin poder con él, atrincherado, antes de mandar a uno a rodearlo. */
const STANDOFF_S = 3;
/** Anillos en los que busca dónde cubrirse, sitios que prueba en total y miradas por fotograma. */
const NOOK_RINGS = [1.6, 3.2, 5, 7];
const NOOK_SPOTS = 1 + NOOK_RINGS.length * 12;
const NOOK_LOOKS = 6;
/** Lo que se tarda como mucho en rodearlo, y lo que se espera para repetirlo. */
const FLANK_S = 9;
const FLANK_REST_S = 6;
/** Si en este tiempo no ha encontrado por dónde ir, lo deja. */
const NO_WAY_S = 2;
/** Coseno del ángulo entre dos agentes a partir del cual queda entre ambos. */
const SURROUNDED = -0.3;
/** Segundos de huida que calculan al perderlo, y metros a pie y en coche. */
const HUNCH_S = 7;
const HUNCH_M = 26;
const HUNCH_CAR_M = 75;
/** Lo que dan por bueno un rincón ya registrado. */
const COMBED_S = 40;
/** Agentes a la vez según el nivel de búsqueda. */
export const FORCE_BY_LEVEL = [1, 1, 2, 3, 4, 5] as const;
/** De ellos, los que llegan a pie aunque vengan coches: los que andaban por el barrio. */
export const FOOT_BY_LEVEL = [0, 1, 1, 2, 2, 3] as const;
const REINFORCE_S = 5;
/** Con coches en camino, el que viene andando tarda algo más: que no llegue siempre el primero. */
const AMBLE_S = 7;
/** Si en este tiempo no ha llegado nadie, buscan desde donde estén. */
const LATE_S = 45;

const LINES = {
  hail: ['¡Oiga! Un momento, por favor.', 'Perdone, ¿puede parar un momento?', 'A ver, usted. Venga aquí.'],
  lecture: ['Esto lleva multa, ya se lo digo.', '¿Le parece a usted normal?', 'Documentación. Y sin prisas.'],
  drop: ['Guarde eso. Ahora.', 'Eso, al bolsillo. Despacio.'],
  carry: ['Esa arma no se pasea. Guárdela en el coche.', 'Licencia tendrá, pero a la vista no se lleva.', 'Oiga, esa arma, guardada. No se lo repito.'],
  halt: ['¡Alto! ¡Policía!', '¡Quieto ahí!', '¡Que se pare!'],
  chase: ['¡Va corriendo hacia allí!', '¡Córtale por el otro lado!', '¡No lo pierdas!', '¡Se nos va!'],
  cover: ['¡A cubierto!', '¡Cúbreme!', '¡Yo por la derecha!'],
  flank: ['¡Entretenlo, voy por detrás!', '¡Lo rodeo, cúbreme!', '¡Voy por el costado!'],
  backup: ['¡Necesito refuerzos!', '¡Estoy solo aquí, mandad a alguien!'],
  hurt: ['¡Me han dado!', '¡Agente herido!'],
  upstairs: ['¡Está arriba!', '¡Subo yo!', '¡Por la escalera!'],
  lost: ['¿Dónde se ha metido?', 'Lo he perdido.', 'Mirad por ahí detrás.'],
  clear: ['Aquí no hay nadie.', 'Despejado.', 'Por aquí no está.'],
  found: ['¡Ahí está!', '¡Lo tengo a la vista!'],
  cuffs: ['Las manos a la espalda.', 'Queda usted detenido.'],
  yields: ['Muy bien. No se mueva.', 'Las manos donde las vea.'],
  over: ['Falsa alarma. Volvemos.', 'Nada, a seguir con la ronda.'],
} as const;

const gap = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * Patrulla, persecución y tiroteo. Con nivel 1 un agente se acerca y pone una multa;
 * con 2 vienen a detener, y desde el 3, si el jugador lleva un arma en la mano o huye
 * en coche, dan el alto y disparan desde donde puedan cubrirse. Guardar el arma, o
 * levantar las manos, permite que lo detengan sin tiros.
 */
export class PoliceForce {
  /** Último sitio donde lo vieron; hacia ahí van si lo pierden. */
  lastSeen: Vec2 | null = null;
  /** Segundos que llevan sin verlo. */
  unseen = 0;
  /** Alguno ha llegado ya a donde les dijeron que estaba. Hasta entonces no hay nada que peinar. */
  arrived = false;
  private warned = false;
  private warning = 0;
  private callIn = REINFORCE_S;
  /** Los que han llegado andando, sin coche al que volver. */
  private readonly afoot = new Set<number>();
  private nextId = 9000;
  private readonly duties = new Map<number, Duty>();
  /** Velocidad del jugador, para cortarle el paso en vez de ir detrás. */
  private vel = { x: 0, z: 0 };
  private at: Vec2 | null = null;
  private volley = 0;
  private hush = 0;
  private said = 0;
  private scout = 0;
  /** Búsqueda de refugio a medias. */
  private hunt: { id: number; x: number; z: number; next: number; best: Nook | null; oneSided: boolean; score: number } | null = null;
  /** Velocidad que llevaba la última vez que lo vieron: por ahí lo buscan. */
  private fled = { x: 0, z: 0 };
  private fledByCar = false;
  /** Rincones ya registrados entre todos. */
  private combed: { x: number; z: number; left: number }[] = [];
  /** Segundos que lleva atrincherado. */
  private standoff = 0;
  /** Infracción leve: si ya le han hablado, lo que lleva escuchando y lo que lleva sin hacer caso. */
  private hailed = false;
  private lecture = 0;
  private defiance = 0;

  constructor(
    private readonly npcs: NpcManager,
    private readonly grid: PathGrid,
    private readonly entries: readonly Vec2[],
    private readonly hooks: PoliceHooks,
  ) {}

  get officers(): NpcAgent[] {
    return this.npcs.agents.filter((a) => a.active && a.alive && a.role === 'police');
  }

  /** Hacia dónde mira un agente, si se sabe. */
  headingOf(a: NpcAgent): number | undefined {
    return a.face ?? this.duties.get(a.id)?.heading;
  }

  /** Dónde calculan que está: lo último que vieron y, si escapaba, lo que habrá avanzado desde entonces. */
  get hunch(): Vec2 | null {
    const from = this.lastSeen;
    const pace = Math.hypot(this.fled.x, this.fled.z);
    if (!from || pace < 1.5 || this.unseen < 0.5) return from;
    const far = Math.min(pace * Math.min(this.unseen, HUNCH_S), this.fledByCar ? HUNCH_CAR_M : HUNCH_M);
    return { x: from.x + (this.fled.x / pace) * far, z: from.z + (this.fled.z / pace) * far };
  }

  /** Un delito visto por alguien: ya saben dónde está. */
  tip(x: number, z: number): void {
    this.fled = { x: 0, z: 0 };
    this.combed = [];
    if (!this.lastSeen || Math.hypot(x - this.lastSeen.x, z - this.lastSeen.z) > 6) this.arrived = false;
    this.lastSeen = { x, z };
    this.unseen = 0;
    for (const duty of this.duties.values()) duty.probe = null;
  }

  /** Vuelve a la calma: se retiran los refuerzos. */
  standDown(): void {
    this.lastSeen = null;
    this.warned = false;
    this.warning = 0;
    this.unseen = 0;
    this.callIn = REINFORCE_S;
    this.hailed = false;
    this.lecture = 0;
    this.defiance = 0;
    this.standoff = 0;
    this.combed = [];
    this.duties.clear();
    for (const a of this.npcs.agents) if (a.role === 'police') this.release(a);
  }

  /** Deja lo que estuviera haciendo y sigue con su ronda. */
  private release(a: NpcAgent): void {
    a.gun = undefined;
    a.face = undefined;
    a.look = undefined;
    a.gesture = undefined;
    // Si no se olvida del sitio al que iba, se queda allí plantado para siempre.
    a.goal = undefined;
    if (a.alive && a.behavior !== 'patrol') a.behavior = 'patrol';
  }

  /** Avanza un fotograma. `seen` frena el olvido, `arrest` detiene al jugador y `fine` lo multa. */
  update(dt: number, wanted: number, suspect: Suspect): { seen: boolean; arrest: boolean; fine: boolean } {
    const result = { seen: false, arrest: false, fine: false };
    const all = this.officers;
    this.observe(all, dt);
    const officers = all.filter((a) => !this.comeDown(a, wanted, suspect, dt));
    if (wanted < 1 || !suspect.alive) {
      if (this.lastSeen || this.warned) {
        const last = officers[0];
        if (suspect.alive && this.unseen > 4 && last) this.tell(last, 'over');
        this.standDown();
      }
      for (const a of officers) {
        // El susto o un golpe no convierten a un agente en fugitivo.
        if (a.behavior !== 'patrol') a.behavior = 'patrol';
        if (!a.temporary && a !== this.runner) this.patrol(a, dt);
      }
      this.chaseThief(dt);
      this.retire(suspect, dt);
      return result;
    }

    this.track(suspect, dt);
    const hot = this.unseen < 1.5 && this.lastSeen !== null;
    const sight = officers.map((a) => a.down <= 0 && a.floor === suspect.floor && this.notices(a, suspect, hot, dt));
    const watched = sight.includes(true) || (this.hooks.aboard?.() ?? []).some((a) => suspect.floor === 0
      // Un coche a la fuga se ve de lejos.
      && gap(a, suspect) < (suspect.sight ?? SIGHT) * (suspect.inCar ? 1.9 : 1) && this.hooks.sees(a, suspect));
    if (watched || !this.lastSeen) {
      if (this.unseen > 4) {
        const finder = officers[sight.indexOf(true)];
        if (finder) this.tell(finder, 'found', true);
      }
      this.tip(suspect.x, suspect.z);
      if (watched) {
        this.fled = { ...this.vel };
        this.fledByCar = suspect.inCar;
      }
    } else this.unseen += dt;
    this.arrived ||= this.unseen > LATE_S || officers.some((a) => gap(a, this.lastSeen!) < 12) || (this.hooks.aboard?.() ?? []).some((a) => gap(a, this.lastSeen!) < 22);
    // A cubierto se le pierde de vista un instante: no cuenta.
    result.seen = watched || (this.unseen < 0.8 && officers.some((a) => gap(a, suspect) < SIGHT));

    const crew = officers.filter((a, i) => {
      if (a.temporary || sight[i] || gap(a, this.lastSeen!) < BEAT_M) return true;
      if (a.behavior !== 'patrol' || a.goal) this.release(a);
      return false;
    }).sort((a, b) => gap(a, suspect) - gap(b, suspect));
    const sees = (a: NpcAgent): boolean => sight[officers.indexOf(a)]!;

    if (wanted < 2) {
      this.caution(crew, sees, suspect, dt, result);
      this.reinforce(dt, wanted, suspect, crew.length);
      return result;
    }
    this.hailed = false;
    const deadly = wanted >= 3 && !suspect.yields && (suspect.armed || (suspect.inCar && suspect.speed > 1.5));
    this.command(crew, sees, deadly, suspect, dt);
    crew.forEach((a, rank) => {
      if (this.act(a, rank, sees(a), deadly, suspect, dt, crew)) result.arrest = true;
    });
    this.reinforce(dt, wanted, suspect, crew.length);
    return result;
  }

  /** Reparte papeles: mientras unos lo tienen entretenido, otro lo rodea. El que está solo pide ayuda y no se la juega. */
  private command(crew: readonly NpcAgent[], sees: (a: NpcAgent) => boolean, deadly: boolean, suspect: Suspect, dt: number): void {
    const fit = crew.filter((a) => a.down <= 0 && a.floor === 0);
    for (const a of crew) {
      const duty = this.duty(a);
      duty.flanking -= dt;
      duty.covered = this.inSights(a, suspect) && sees(a) ? duty.covered + dt : Math.max(0, duty.covered - dt * 2);
    }
    const near = fit.filter((a) => gap(a, suspect) < RANGE + 6);
    if (!deadly || suspect.inCar || suspect.floor > 0 || this.unseen > 6) {
      this.standoff = 0;
      for (const a of crew) this.duty(a).flank = null;
      return;
    }
    if (near.length === 1 && this.warned) {
      this.tell(near[0]!, 'backup');
      this.callIn -= dt;
    }
    this.standoff = suspect.speed < 2.5 && near.length > 0 ? this.standoff + dt : 0;
    if (this.standoff < STANDOFF_S || near.length < 2 || !this.hooks.open || near.some((a) => this.duty(a).flank)) return;
    // Con uno a cada lado ya lo tienen cercado: moverse solo los pondría a tiro.
    const around = near.map((a) => Math.atan2(a.x - suspect.x, a.z - suspect.z));
    if (around.some((a) => around.some((b) => Math.cos(a - b) < SURROUNDED))) return;
    // Va el que esté más entero y no tenga ya el arma del otro encima.
    const free = near.filter((a) => a.health >= 50 && this.duty(a).flanking < -FLANK_REST_S && !this.inSights(a, suspect));
    const scout = free[free.length - 1];
    if (!scout) return;
    const duty = this.duty(scout);
    duty.flanking = 0;
    duty.flank = this.wayRound(scout, near.find((a) => a !== scout)!, suspect);
    if (!duty.flank) return;
    duty.flanking = FLANK_S;
    duty.nook = null;
    this.tell(scout, 'flank', true);
  }

  /** ¿Lo tiene encañonado? */
  private inSights(a: NpcAgent, suspect: Suspect): boolean {
    if (!suspect.aims) return false;
    const dist = gap(a, suspect);
    if (dist < 0.5) return true;
    const ahead = ((a.x - suspect.x) * suspect.aims.dx + (a.z - suspect.z) * suspect.aims.dz) / dist;
    return ahead > 0 && dist < SIGHT && dist * Math.sqrt(Math.max(0, 1 - ahead * ahead)) < 1.1;
  }

  /** Punto al costado o a la espalda del sospechoso, visto desde el que lo entretiene, con tiro limpio. */
  private wayRound(a: NpcAgent, holder: NpcAgent, suspect: Suspect): Vec2 | null {
    const from = Math.atan2(holder.x - suspect.x, holder.z - suspect.z);
    const own = Math.atan2(Math.sin(Math.atan2(a.x - suspect.x, a.z - suspect.z) - from), Math.cos(Math.atan2(a.x - suspect.x, a.z - suspect.z) - from));
    const way = own >= 0 ? 1 : -1;
    for (const side of [way, -way]) for (const turn of [1.9, 1.5, 2.4, 1.2]) for (const r of [8, 6, 10.5]) {
      const to = { x: suspect.x + Math.sin(from + side * turn) * r, z: suspect.z + Math.cos(from + side * turn) * r };
      if (!this.grid.blocked(to) && this.hooks.open!(to, suspect)) return to;
    }
    return null;
  }

  /** Saben en qué casa se ha encerrado: los coches paran allí en vez de peinar las calles. */
  besieging(suspect: Suspect): Storeys | null {
    return this.lair(suspect);
  }

  /** El edificio en el que está encerrado el sospechoso, si los agentes lo han visto entrar. */
  private lair(suspect: Suspect): Storeys | null {
    const house = suspect.floor > 0 && !suspect.inCar ? this.hooks.upstairs?.houseAt(suspect) ?? null : null;
    if (!house || !this.lastSeen || this.unseen > SIEGE_S) return null;
    const { x0, z0, x1, z1 } = house.bounds;
    const { x, z } = this.lastSeen;
    return x > x0 - 3 && x < x1 + 3 && z > z0 - 3 && z < z1 + 3 ? house : null;
  }

  /** Quien se ha quedado arriba sin nada que hacer allí baja a la calle. */
  private comeDown(a: NpcAgent, wanted: number, suspect: Suspect, dt: number): boolean {
    const up = this.hooks.upstairs;
    if (!up || (a.floor === 0 && !up.climbing(a))) return false;
    const house = wanted >= 2 && suspect.alive ? this.lair(suspect) : null;
    if (house && up.houseAt(a) === house) return false;
    a.gesture = undefined;
    a.look = undefined;
    if (a.gun) a.gun.aiming = false;
    if (a.down <= 0) up.toFloor(a, 0, wanted >= 2 ? 3.6 : 1.8, dt);
    return true;
  }

  /** Rumbo de cada uno y lo que les queda por decir. */
  private observe(officers: readonly NpcAgent[], dt: number): void {
    this.hush -= dt;
    this.volley -= dt;
    this.scout -= dt;
    if (this.combed.length > 0) this.combed = this.combed.filter((c) => (c.left -= dt) > 0);
    for (const a of officers) {
      if (a.say && (a.say.left -= dt) <= 0) a.say = undefined;
      const duty = this.duty(a);
      const [dx, dz] = [a.x - duty.x, a.z - duty.z];
      if (Math.hypot(dx, dz) > 0.008) duty.heading = Math.atan2(dx, dz);
      duty.x = a.x;
      duty.z = a.z;
    }
  }

  private track(suspect: Suspect, dt: number): void {
    if (this.at && dt > 0) {
      const [vx, vz] = [(suspect.x - this.at.x) / dt, (suspect.z - this.at.z) / dt];
      const t = 1 - Math.exp(-5 * dt);
      // Un salto de sitio no es velocidad.
      if (Math.hypot(vx, vz) < 40) {
        this.vel.x += (vx - this.vel.x) * t;
        this.vel.z += (vz - this.vel.z) * t;
      }
    }
    this.at = { x: suspect.x, z: suspect.z };
  }

  /** ¿Lo ve? Por la espalda solo si está muy cerca, salvo que ya fueran a por él. */
  private notices(a: NpcAgent, suspect: Suspect, hot: boolean, dt: number): boolean {
    const dist = gap(a, suspect);
    if (dist > (hot ? SIGHT : (suspect.sight ?? SIGHT) * (suspect.crouched ? LOW_SIGHT : 1))) return false;
    const duty = this.duty(a);
    duty.glance -= dt;
    if (duty.glance > 0) return duty.saw;
    // Mirar cuesta: unas cuantas veces por segundo bastan.
    duty.glance = 0.09 + (a.id % 4) * 0.015;
    duty.saw = this.spots(a, suspect, hot, dist);
    return duty.saw;
  }

  private spots(a: NpcAgent, suspect: Suspect, hot: boolean, dist: number): boolean {
    const heading = this.headingOf(a);
    const heard = suspect.crouched ? HEARD_CROUCHED : !suspect.inCar && suspect.speed > 3.5 ? HEARD_RUNNING : BEHIND;
    if (!hot && heading !== undefined && dist > heard && ((suspect.x - a.x) * Math.sin(heading) + (suspect.z - a.z) * Math.cos(heading)) / dist < VIEW) return false;
    return this.hooks.sees(a, suspect);
  }

  private lastLine: keyof typeof LINES | null = null;

  private tell(a: NpcAgent, kind: keyof typeof LINES, urgent = false): void {
    // No repiten a coro lo que acaba de decir un compañero.
    if (this.hush > 0 && (!urgent || kind === this.lastLine)) return;
    this.lastLine = kind;
    const lines = LINES[kind];
    this.said += 1;
    const text = lines[(a.id + this.said) % lines.length]!;
    this.hush = 2.6;
    a.say = { text, left: 1.5 + text.length * 0.04, loud: urgent };
  }

  /** Avisa a quien lleva un arma larga colgada, y se para un momento a mirarlo. */
  admonish(a: NpcAgent, at: Vec2): void {
    this.tell(a, 'carry', true);
    a.look = { x: at.x, z: at.z };
    if (a.behavior !== 'patrol' || a.pin || a.seat || a.down > 0) return;
    this.duty(a).heed = 3.2;
    a.goal = undefined;
    a.face = Math.atan2(at.x - a.x, at.z - a.z);
    a.gesture = 'point';
  }

  /** De ronda. Tras una persecución vuelve por el camino, no en línea recta contra las paredes. */
  private patrol(a: NpcAgent, dt: number): void {
    if (a.waypoints.length === 0 || a.down > 0 || a.floor > 0 || a.pin || a.seat) return;
    const duty = this.duty(a);
    if (duty.heed > 0) {
      duty.heed -= dt;
      if (duty.heed > 0) {
        // Así no da un paso de su ronda.
        a.behavior = 'chase';
        return;
      }
      this.release(a);
    }
    duty.beat -= dt;
    if (duty.beat <= 0) {
      duty.beat = 1;
      // Un extremo de la ronda que está ocupado no se alcanza nunca: va al siguiente.
      if (this.grid.blocked(a.waypoints[a.waypointIndex]!)) a.waypointIndex = (a.waypointIndex + 1) % a.waypoints.length;
      const astray = !this.grid.straight(a, a.waypoints[a.waypointIndex]!);
      if (duty.astray && !astray) a.goal = undefined;
      duty.astray = astray;
    }
    if (duty.astray) this.walk(a, duty, a.waypoints[a.waypointIndex]!, a.speed, dt);
  }

  /** Sin nada más grave, el agente más cercano corre tras el ladrón. */
  private chaseThief(dt: number): void {
    const thief = this.hooks.quarry?.() ?? null;
    const near = thief ? this.officers.filter((a) => !a.temporary && a.down <= 0 && gap(a, thief) < 22) : [];
    const runner = near.sort((a, b) => gap(a, thief!) - gap(b, thief!))[0];
    if (this.runner && this.runner !== runner) this.runner.goal = undefined;
    this.runner = runner ?? null;
    if (!runner || !thief) return;
    runner.look = { x: thief.x, z: thief.z };
    if (gap(runner, thief) < 1.1) {
      runner.goal = undefined;
      runner.look = undefined;
      this.hooks.collar?.(runner);
    } else {
      if (gap(runner, thief) > 4) this.tell(runner, 'halt');
      this.walk(runner, this.duty(runner), thief, CHASE_SPEED + 0.2, dt);
    }
  }

  private runner: NpcAgent | null = null;

  private duty(a: NpcAgent): Duty {
    let duty = this.duties.get(a.id);
    if (!duty) {
      duty = {
        aimed: 0, wait: 0, barred: false, rounds: MAGAZINE, walker: new Walker(), cuff: 0, heading: undefined, x: a.x, z: a.z, nook: null, rethink: 0, out: false, phase: 0,
        winded: 0, sprint: 2 + (a.id % 4), probe: null, probes: 0, stare: 0, hurt: false, glance: 0, saw: false, beat: 0, astray: false, flank: null, flanking: 0, heed: 0, covered: 0,
      };
      this.duties.set(a.id, duty);
    }
    return duty;
  }

  /** Infracción leve: el más cercano se acerca, le echa la charla y pone la multa. */
  private caution(crew: readonly NpcAgent[], sees: (a: NpcAgent) => boolean, suspect: Suspect, dt: number, result: { fine: boolean }): void {
    const lead = crew.find((a) => a.down <= 0 && sees(a)) ?? crew.find((a) => a.down <= 0);
    for (const a of crew) {
      a.behavior = 'chase';
      a.gun = undefined;
      const duty = this.duty(a);
      if (a.down > 0) {
        a.goal = undefined;
        continue;
      }
      const dist = gap(a, suspect);
      if (a !== lead || !sees(a)) {
        a.gesture = undefined;
        a.face = undefined;
        if (sees(a)) {
          // El compañero se queda a un lado, pendiente.
          a.goal = undefined;
          a.look = { x: suspect.x, z: suspect.z };
          if (dist > 4.5) this.walk(a, duty, suspect, 1.9, dt);
          else a.gesture = 'hips';
        } else this.search(a, duty, 1.9, dt);
        continue;
      }
      a.look = { x: suspect.x, z: suspect.z };
      const leaves = suspect.inCar ? suspect.speed > 2 : suspect.speed > 3;
      if (dist < 10 && !this.hailed) {
        this.hailed = true;
        this.tell(a, suspect.armed ? 'drop' : 'hail', true);
      }
      if (this.hailed) this.defiance = Math.max(0, this.defiance + (leaves || suspect.armed ? dt : -dt * 0.5));
      if (this.defiance > PATIENCE_S) {
        this.defiance = 0;
        this.lecture = 0;
        this.tell(a, 'halt', true);
        this.hooks.resist?.(a);
        return;
      }
      if (dist < (suspect.inCar ? 2.6 : 1.7) && !leaves) {
        a.goal = undefined;
        a.face = Math.atan2(suspect.x - a.x, suspect.z - a.z);
        a.gesture = 'talk';
        if (suspect.speed < 1 && !suspect.armed) {
          if (this.lecture === 0) this.tell(a, 'lecture', true);
          this.lecture += dt;
        }
        if (this.lecture > LECTURE_S) result.fine = true;
      } else {
        a.gesture = undefined;
        a.face = undefined;
        this.lecture = 0;
        this.walk(a, duty, suspect, leaves ? CHASE_SPEED : 2.7, dt);
      }
    }
  }

  /** Devuelve true cuando este agente detiene al jugador. */
  private act(a: NpcAgent, rank: number, sees: boolean, deadly: boolean, suspect: Suspect, dt: number, crew: readonly NpcAgent[]): boolean {
    a.behavior = 'chase';
    a.gesture = undefined;
    const duty = this.duty(a);
    if (a.down > 0) {
      a.goal = undefined;
      duty.aimed = 0;
      duty.nook = null;
      return false;
    }
    const dx = suspect.x - a.x;
    const dz = suspect.z - a.z;
    const dist = Math.hypot(dx, dz);
    const gun = (a.gun ??= { aiming: false, shots: 0, reloads: 0 });
    duty.wait = Math.max(0, duty.wait - dt);
    duty.winded = Math.max(0, duty.winded - dt);
    duty.rethink -= dt;
    a.look = sees ? { x: suspect.x, z: suspect.z } : undefined;
    if (a.health < 50 && !duty.hurt) {
      duty.hurt = true;
      duty.rethink = 0;
      this.tell(a, 'hurt', true);
    }

    const up = this.hooks.upstairs;
    const house = this.lair(suspect);
    if (up && house && (a.floor !== suspect.floor || up.climbing(a))) {
      gun.aiming = false;
      a.face = undefined;
      duty.nook = null;
      duty.aimed = duty.cuff = 0;
      if (this.unseen < 6) this.tell(a, 'upstairs');
      if (up.houseAt(a) === house) up.toFloor(a, suspect.floor, 3.4, dt);
      else this.walk(a, duty, house.flights[0]!.foot, this.stride(a, duty, dt), dt);
      return false;
    }
    const indoors = a.floor > 0;

    // Si se escapa en coche, vuelven al suyo.
    const door = suspect.inCar && suspect.speed > 2 && dist > 9 ? this.hooks.ride?.(a) : null;
    if (door) {
      gun.aiming = false;
      a.face = undefined;
      duty.nook = null;
      this.toCar(a, duty, door, CHASE_SPEED, dt);
      return false;
    }

    // Rodeándolo: corre sin parar a tirar, y si lo descubren se cubre donde pueda.
    if (duty.flank) {
      const stuck = !a.goal && duty.flanking < FLANK_S - NO_WAY_S;
      if (duty.flanking > 0 && !stuck && gap(a, duty.flank) > 1.2 && duty.covered < 0.35 && !duty.walker.lost && gap(duty.flank, suspect) > 4) {
        gun.aiming = false;
        a.face = undefined;
        this.walk(a, duty, duty.flank, CHASE_SPEED + 0.6, dt);
        return false;
      }
      duty.flank = null;
      duty.flanking = 0;
      duty.rethink = 0;
      duty.walker.reset();
    }

    // Con tiros de por medio, primero dónde ponerse.
    if (deadly && !indoors && !suspect.inCar && this.unseen < 4 && dist < RANGE + 4) {
      this.settle(a, duty, suspect);
      if (duty.nook) {
        this.fromCover(a, duty, sees, suspect, dt);
        return false;
      }
    } else duty.nook = null;

    if (deadly && sees && dist < RANGE) {
      this.level(a, duty, suspect, dt);
      // Planta los pies; de lejos avanza mientras apunta.
      a.goal = undefined;
      if (dist > 9 && duty.covered < 0.2) this.walk(a, duty, suspect, 1.7, dt);
      // Al descubierto y encañonado no se queda quieto.
      else if (duty.covered > 0.2 && !indoors) this.sidestep(a, suspect, 3);
      if (this.ready(duty)) this.fire(a, duty);
      // Un compañero o un vecino en medio: se echa a un lado.
      if (duty.barred && !a.goal && !indoors) this.sidestep(a, suspect);
      return false;
    }
    // Ya casi a tiro de alguien armado y plantado: se acerca con el arma en alto, no a la carrera.
    if (deadly && sees && !indoors && !suspect.inCar && suspect.speed < 2.5 && dist < RANGE + 6) {
      this.level(a, duty, suspect, dt);
      this.walk(a, duty, suspect, 2.5, dt);
      return false;
    }
    duty.aimed = 0;

    // Detener: hay que tenerlo al lado y quieto mientras le pone las esposas.
    const reach = suspect.inCar ? 2.3 : suspect.down ? 1.5 : 1.05;
    const still = suspect.inCar ? suspect.speed < 0.6 : suspect.down || suspect.speed < 1.2;
    if (sees && still && dist < reach) {
      a.goal = undefined;
      a.face = Math.atan2(dx, dz);
      gun.aiming = false;
      if (duty.cuff === 0) this.tell(a, 'cuffs', true);
      a.gun = undefined;
      a.gesture = 'reach';
      duty.cuff += dt;
      return duty.cuff > CUFF_S;
    }
    duty.cuff = 0;
    // A quien se entrega lo apuntan mientras se acercan despacio.
    if (sees && suspect.yields) {
      gun.aiming = dist > 2;
      a.face = Math.atan2(dx, dz);
      if (dist < 8) this.tell(a, 'yields');
      this.walk(a, duty, suspect, rank === 0 ? 2 : 1.4, dt);
      if (rank > 0 && dist < 3.5) a.goal = undefined;
      return false;
    }
    gun.aiming = false;
    a.face = undefined;
    if (sees && !suspect.inCar && !suspect.down && suspect.speed > 2.4 && dist < 1.25 && duty.winded <= 0 && this.hooks.tackle) {
      duty.winded = 7;
      this.hooks.tackle(a);
      return false;
    }
    // El primero lo detiene; los demás le cierran la salida.
    if (rank > 0 && sees && !indoors && !suspect.inCar && !suspect.down && dist < 5 && Math.hypot(this.vel.x, this.vel.z) < 1.2) {
      const post = this.ring(rank, crew[0]!, suspect);
      if (post) {
        a.face = Math.atan2(dx, dz);
        a.goal = undefined;
        if (gap(a, post) > 0.35) this.walk(a, duty, post, 3, dt);
        return false;
      }
    }
    if (indoors) {
      // Arriba hay pocas habitaciones: las mira una a una.
      this.walk(a, duty, suspect, sees ? 3.4 : 2.2, dt);
      return false;
    }
    if (!sees && this.unseen > 1.2 && ((this.unseen > 5 && this.arrived) || gap(a, this.lastSeen ?? suspect) < 2.5 || duty.probe)) {
      if (this.unseen < 3) this.tell(a, 'lost');
      this.search(a, duty, this.unseen < 12 ? 3.2 : 2.1, dt);
      return false;
    }
    duty.probe = null;
    if (sees && !suspect.inCar && suspect.speed > 3 && dist > 4) this.tell(a, rank === 0 ? 'halt' : 'chase');
    this.walk(a, duty, sees ? this.cutOff(rank, suspect, dist) : this.trail(rank) ?? suspect, this.stride(a, duty, dt), dt);
    return false;
  }

  /** Sitio alrededor de él, frente al compañero que lo está deteniendo. */
  private ring(rank: number, lead: NpcAgent, suspect: Suspect): Vec2 | null {
    const from = Math.atan2(lead.x - suspect.x, lead.z - suspect.z);
    const angle = from + Math.PI + (rank === 1 ? 0 : (rank % 2 ? 1 : -1) * 1.15 * Math.ceil((rank - 1) / 2));
    const to = { x: suspect.x + Math.sin(angle) * 1.8, z: suspect.z + Math.cos(angle) * 1.8 };
    return this.grid.blocked(to) ? null : to;
  }

  /** Recién perdido: el primero va a donde lo vio y los demás, a donde habrá llegado. */
  private trail(rank: number): Vec2 | null {
    const to = this.hunch;
    return rank === 0 || !to || this.grid.blocked(to) ? this.lastSeen : to;
  }

  /** Corre a ratos: nadie aguanta un esprint entero. */
  private stride(a: NpcAgent, duty: Duty, dt: number): number {
    duty.sprint -= dt;
    if (duty.sprint < -4 - (a.id % 3)) duty.sprint = 4;
    return CHASE_SPEED + (a.id % 3) * 0.15 + (duty.sprint > 0 ? 0.75 : 0);
  }

  /** El primero va detrás; los demás, a donde va a estar, uno por cada lado. */
  private cutOff(rank: number, suspect: Suspect, dist: number): Vec2 {
    const pace = Math.hypot(this.vel.x, this.vel.z);
    if (pace < 1 || dist < 3) return suspect;
    const ahead = rank === 0 ? Math.min(0.5, dist / 10) : Math.min(2.4, dist / 4);
    const side = rank === 0 ? 0 : (rank % 2 ? 1 : -1) * Math.min(4, dist / 3);
    const to = { x: suspect.x + this.vel.x * ahead + (this.vel.z / pace) * side, z: suspect.z + this.vel.z * ahead - (this.vel.x / pace) * side };
    // Si ahí hay una pared, directo a por él.
    return this.grid.blocked(to) || !this.grid.straight(suspect, to) ? suspect : to;
  }

  /** Levanta el arma hacia él y, la primera vez, da el alto. */
  private level(a: NpcAgent, duty: Duty, suspect: Suspect, dt: number): void {
    a.gun!.aiming = true;
    a.face = Math.atan2(suspect.x - a.x, suspect.z - a.z);
    duty.aimed += dt;
    if (!this.warned) {
      this.warned = true;
      this.tell(a, 'halt', true);
      this.hooks.warn(a);
    }
    this.warning += dt;
  }

  private ready(duty: Duty): boolean {
    return this.warning > WARNING_S && duty.aimed > 0.55 && duty.wait <= 0 && this.volley <= 0;
  }

  private fire(a: NpcAgent, duty: Duty): boolean {
    const gun = a.gun!;
    duty.barred = this.hooks.shoot(a) === false;
    if (duty.barred) {
      duty.wait = 0.25;
      return false;
    }
    this.volley = VOLLEY_S;
    gun.shots += 1;
    duty.rounds -= 1;
    duty.wait = 0.62 + ((a.id * 37 + gun.shots * 53) % 40) / 100;
    if (duty.rounds <= 0) {
      duty.rounds = MAGAZINE;
      duty.wait = RELOAD_S;
      gun.reloads += 1;
    }
    return true;
  }

  private sidestep(a: NpcAgent, suspect: Suspect, speed = 1.8): void {
    const dist = gap(a, suspect) || 1;
    const way = a.id % 2 ? 1 : -1;
    // Si por su lado hay algo, por el otro.
    for (const side of [way, -way]) {
      const to = { x: a.x + ((suspect.z - a.z) / dist) * side * 1.6, z: a.z - ((suspect.x - a.x) / dist) * side * 1.6 };
      if (!this.grid.straight(a, to)) continue;
      a.goal = { ...to, speed };
      return;
    }
  }

  /** Comprueba que el sitio en el que se cubre sigue sirviendo y, si no, busca otro. */
  private settle(a: NpcAgent, duty: Duty, suspect: Suspect): void {
    const { open } = this.hooks;
    if (!open) return;
    if (duty.nook) {
      const far = gap(duty.nook.hide, suspect);
      if (far > 4 && far < RANGE + 2 && !(duty.rethink <= 0 && open(duty.nook.hide, suspect))) {
        if (duty.rethink <= 0) duty.rethink = 0.7;
        return;
      }
      duty.nook = null;
      duty.rethink = 0;
    }
    // Buscar cuesta: uno cada vez, y el que empieza termina.
    if (duty.rethink > 0 || (this.scout > 0 && this.hunt?.id !== a.id)) return;
    this.scout = 0.12;
    const nook = this.nook(a, suspect, duty.hurt ? 9 : 5.5);
    if (nook === undefined) return;
    duty.nook = nook;
    duty.rethink = duty.nook ? 0.7 : 2.5;
    duty.out = false;
    duty.phase = 0.4;
    if (duty.nook) this.tell(a, 'cover');
  }

  /**
   * Punto cercano que el sospechoso no ve, con otro al lado desde el que sí se le ve. Son muchas
   * miradas: se hacen unas pocas por fotograma, y hasta terminar devuelve `undefined`.
   */
  private nook(a: NpcAgent, suspect: Suspect, least: number): Nook | null | undefined {
    const { grid } = this;
    const open = this.hooks.open!;
    if (this.hunt?.id !== a.id || gap(a, this.hunt) > 2.5) this.hunt = { id: a.id, x: a.x, z: a.z, next: 0, best: null, oneSided: true, score: Infinity };
    const hunt = this.hunt;
    let looks = 0;
    const clear = (from: Vec2): boolean => {
      looks += 1;
      return open(from, suspect);
    };
    const taken = [...this.duties].filter(([id]) => id !== a.id).flatMap(([, d]) => (d.nook ? [d.nook.hide] : []));
    const lean = (hide: Vec2, sides: readonly number[]): Vec2 | null => {
      const far = gap(hide, suspect);
      const [ux, uz] = [(suspect.x - hide.x) / far, (suspect.z - hide.z) / far];
      for (const side of sides) {
        const peek = { x: hide.x + uz * side, z: hide.z - ux * side };
        if (!grid.blocked(peek) && clear(peek) && grid.straight(hide, peek)) return peek;
      }
      return null;
    };
    for (; hunt.next < NOOK_SPOTS; hunt.next += 1) {
      if (looks >= NOOK_LOOKS) return undefined;
      // El primero, donde está; los demás, en anillos de doce cada vez más lejos.
      const r = hunt.next ? NOOK_RINGS[Math.floor((hunt.next - 1) / 12)]! : 0;
      if (r > hunt.score) break;
      const angle = (((hunt.next + 11) % 12) / 12) * Math.PI * 2 + r;
      const hide = { x: hunt.x + Math.sin(angle) * r, z: hunt.z + Math.cos(angle) * r };
      const far = gap(hide, suspect);
      // Mejor desde otro ángulo que los compañeros: así no se cubre de todos a la vez.
      const bearing = Math.atan2(hide.x - suspect.x, hide.z - suspect.z);
      const crowded = taken.filter((t) => Math.cos(Math.atan2(t.x - suspect.x, t.z - suspect.z) - bearing) > 0.88).length;
      const cost = r + Math.abs(far - 9) * 0.35 + crowded * 1.6;
      if (cost >= hunt.score || far < least || far > RANGE || grid.blocked(hide) || taken.some((t) => gap(t, hide) < 1.2) || clear(hide)) continue;
      const right = lean(hide, [0.9, 1.5]);
      const peek = right ?? lean(hide, [-0.9, -1.5]);
      if (!peek) continue;
      hunt.best = { hide, peek, other: null };
      hunt.oneSided = !right;
      hunt.score = cost;
    }
    this.hunt = null;
    // El otro lado solo se mira en el sitio elegido.
    if (hunt.best && !hunt.oneSided) hunt.best.other = lean(hunt.best.hide, [-0.9, -1.5]);
    return hunt.best;
  }

  /** Se cubre, se asoma, dispara un par de veces y se vuelve a meter. */
  private fromCover(a: NpcAgent, duty: Duty, sees: boolean, suspect: Suspect, dt: number): void {
    const { hide, peek } = duty.nook!;
    const gun = a.gun!;
    duty.phase -= dt;
    const to = duty.out ? peek : hide;
    const off = gap(a, to);
    a.goal = undefined;
    if (off > 2.2) this.walk(a, duty, to, CHASE_SPEED, dt);
    else if (off > 0.12) a.goal = { x: to.x, z: to.z, speed: duty.out ? 1.8 : 2.8 };
    if (duty.out) {
      if (sees) this.level(a, duty, suspect, dt);
      if (sees && this.ready(duty) && this.fire(a, duty) && gun.shots % (2 + (a.id % 2)) === 0) duty.phase = 0;
      // Le apuntan justo a él: se mete ya, no espera a recibir.
      const pinned = duty.covered > 0.45;
      if (!pinned && (duty.phase > 0 || (sees && duty.aimed < 0.7))) return;
      duty.out = false;
      duty.phase = (duty.hurt ? 2.6 : 1) + ((a.id * 31 + gun.shots * 17) % 10) / 10 + duty.wait * 0.6;
      return;
    }
    duty.aimed = 0;
    gun.aiming = false;
    a.face = off < 0.6 ? Math.atan2(suspect.x - a.x, suspect.z - a.z) : undefined;
    if (off < 0.3) a.gesture = 'squat';
    if (duty.phase <= 0 && off < 0.6) {
      // Se turnan: mientras la mitad se cubre, la otra mitad lo tiene a tiro.
      const mates = [...this.duties].filter(([id, d]) => id !== a.id && d.nook && (this.npcs.agents.find((o) => o.id === id)?.alive ?? false)).map(([, d]) => d);
      if (mates.filter((d) => d.out).length > mates.length / 2) {
        duty.phase = 0.3;
        return;
      }
      // Y no siempre por el mismo lado.
      const nook = duty.nook!;
      if (nook.other && (duty.covered > 0 || (gun.shots + a.id) % 2)) [nook.peek, nook.other] = [nook.other, nook.peek];
      duty.covered = 0;
      duty.out = true;
      duty.phase = 2.6;
    }
  }

  /** Perdido de vista: se reparten la zona, miran a los lados en cada rincón y siguen. */
  private search(a: NpcAgent, duty: Duty, speed: number, dt: number): void {
    const centre = this.hunch!;
    if (a.gun) a.gun.aiming = false;
    if (!duty.probe) {
      duty.probe = this.corner(a, duty, centre);
      duty.probes += 1;
      duty.stare = 0;
      duty.walker.reset();
      if (!duty.probe) duty.probe = { ...centre };
    }
    if (gap(a, duty.probe) > 1.4 && !duty.walker.lost) {
      a.face = undefined;
      this.walk(a, duty, duty.probe, speed, dt);
      return;
    }
    a.goal = undefined;
    duty.stare += dt;
    // Barre con la mirada a un lado y a otro.
    a.face = (duty.heading ?? 0) + Math.sin(duty.stare * 2.1) * 1.3;
    if (duty.stare < 2.4) return;
    a.face = undefined;
    if (duty.probes % 2 === 0) this.tell(a, 'clear');
    this.combed.push({ ...duty.probe, left: COMBED_S });
    duty.probe = null;
  }

  /** El rincón que más merece la pena mirar: hacia donde huía, que no se viera desde donde lo perdieron y que nadie haya registrado ni vaya a registrar. */
  private corner(a: NpcAgent, duty: Duty, centre: Vec2): Vec2 | null {
    const claimed = [...this.duties].flatMap(([id, d]) => (id !== a.id && d.probe ? [d.probe] : []));
    const reach = Math.min(34, 5 + this.unseen * 0.6);
    let best: Vec2 | null = null;
    let score = Infinity;
    for (let i = 0; i < 9; i += 1) {
      const n = duty.probes * 9 + i;
      const angle = a.id * 2.4 + n * 2.4;
      const r = reach * Math.sqrt(((n * 7 + a.id * 3) % 10) / 10 + 0.05);
      const at = { x: centre.x + Math.sin(angle) * r, z: centre.z + Math.cos(angle) * r };
      if (this.grid.blocked(at)) continue;
      const hidden = this.hooks.open ? !this.hooks.open(this.lastSeen!, at) : false;
      const cost = r * 0.6 + gap(a, at) * 0.4 - (hidden ? 8 : 0)
        + this.combed.filter((c) => gap(c, at) < 6).length * 9 + claimed.filter((c) => gap(c, at) < 8).length * 9;
      if (cost >= score) continue;
      score = cost;
      best = at;
    }
    return best;
  }

  private toCar(a: NpcAgent, duty: Duty, door: Vec2, speed: number, dt: number): void {
    if (gap(a, door) < 0.7) this.hooks.embark?.(a);
    else this.walk(a, duty, door, speed, dt);
  }

  private walk(a: NpcAgent, duty: Duty, to: Vec2, speed: number, dt: number): void {
    if (a.floor > 0 && this.hooks.upstairs) {
      this.hooks.upstairs.walk(a, to, speed, dt);
      return;
    }
    if (this.hooks.upstairs?.through(a, to, speed, dt)) return;
    duty.walker.far = true;
    const next = duty.walker.next(this.grid, a, to, dt, 0.7 + (a.id % 5) * 0.07);
    a.goal = next ? { x: next.x, z: next.z, speed } : undefined;
  }

  /** Acuden agentes a pie, cada uno por una calle: unos pocos si vienen coches, y todos si no pueden llegar. */
  private reinforce(dt: number, wanted: number, suspect: Suspect, count: number): void {
    const walkers = this.npcs.agents.filter((a) => this.afoot.has(a.id) && a.active && a.alive).length;
    const driven = this.hooks.motorised?.() ?? false;
    if (driven ? walkers >= FOOT_BY_LEVEL[wanted]! : count >= FORCE_BY_LEVEL[wanted]!) return;
    this.callIn -= dt;
    if (this.callIn > (driven ? -AMBLE_S : 0)) return;
    const entry = this.hooks.entry ? this.hooks.entry(suspect) : [...this.entries].sort((a, b) =>
      Math.hypot(a.x - suspect.x, a.z - suspect.z) - Math.hypot(b.x - suspect.x, b.z - suspect.z))
      .find((e) => Math.hypot(e.x - suspect.x, e.z - suspect.z) > 17);
    if (!entry) return;
    this.callIn = REINFORCE_S;
    const agent = this.npcs.spawn(this.nextId, [{ ...entry }], 0, 1.8, 'police');
    this.nextId += 1;
    agent.temporary = true;
    this.afoot.add(agent.id);
    // En lo grave llegan mezclados los dos cuerpos, como los coches.
    if (wanted >= 3) agent.national = agent.id % 2 === 0;
  }

  /** Los refuerzos vuelven a su coche, o a su bocacalle, y desaparecen. */
  private retire(suspect: Suspect, dt: number): void {
    for (const a of [...this.npcs.agents]) {
      if (!a.temporary || a.role !== 'police' || a.tended) continue;
      const home = a.waypoints[0]!;
      const away = Math.hypot(a.x - suspect.x, a.z - suspect.z);
      const task = a.alive && a.down <= 0 ? this.hooks.task?.(a) : null;
      if (task) {
        if (!task.direct) this.walk(a, this.duty(a), task, 3.2, dt);
        else a.goal = gap(a, task) < 0.3 ? undefined : { x: task.x, z: task.z, speed: 1.9 };
        continue;
      }
      const door = a.alive && a.down <= 0 ? this.hooks.ride?.(a) : null;
      if (door) {
        if (away > 30) this.hooks.embark?.(a);
        else this.toCar(a, this.duty(a), door, 1.9, dt);
        continue;
      }
      if ((away > 22 && (this.hooks.hidden?.(a.x, a.z) ?? true)) || (a.alive && Math.hypot(a.x - home.x, a.z - home.z) < 0.6)) {
        a.active = false;
        this.hooks.upstairs?.drop(a);
        this.npcs.remove(a);
      } else if (a.floor > 0 || this.hooks.upstairs?.climbing(a)) continue;
      else if (a.alive && !this.grid.straight(a, home)) {
        // Si la vuelta no es recta, va por el camino.
        const duty = this.duty(a);
        this.walk(a, duty, home, a.speed, dt);
      } else a.goal = undefined;
    }
  }
}
