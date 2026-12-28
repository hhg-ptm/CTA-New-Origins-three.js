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
}

const SIGHT = 24;
/** De espaldas solo se entera de lo que tiene pegado. */
const BEHIND = 5;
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
  halt: ['¡Alto! ¡Policía!', '¡Quieto ahí!', '¡Que se pare!'],
  chase: ['¡Va corriendo hacia allí!', '¡Córtale por el otro lado!', '¡No lo pierdas!', '¡Se nos va!'],
  cover: ['¡A cubierto!', '¡Cúbreme!', '¡Yo por la derecha!'],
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

  /** Un delito visto por alguien: ya saben dónde está. */
  tip(x: number, z: number): void {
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
    crew.forEach((a, rank) => {
      if (this.act(a, rank, sees(a), deadly, suspect, dt)) result.arrest = true;
    });
    this.reinforce(dt, wanted, suspect, crew.length);
    return result;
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
    if (dist > (hot ? SIGHT : suspect.sight ?? SIGHT)) return false;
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
    if (!hot && heading !== undefined && dist > BEHIND && ((suspect.x - a.x) * Math.sin(heading) + (suspect.z - a.z) * Math.cos(heading)) / dist < VIEW) return false;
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

  /** De ronda. Tras una persecución vuelve por el camino, no en línea recta contra las paredes. */
  private patrol(a: NpcAgent, dt: number): void {
    if (a.waypoints.length === 0 || a.down > 0 || a.floor > 0 || a.pin || a.seat) return;
    const duty = this.duty(a);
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
        winded: 0, sprint: 2 + (a.id % 4), probe: null, probes: 0, stare: 0, hurt: false, glance: 0, saw: false, beat: 0, astray: false,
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
  private act(a: NpcAgent, rank: number, sees: boolean, deadly: boolean, suspect: Suspect, dt: number): boolean {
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
      if (dist > 9) this.walk(a, duty, suspect, 1.7, dt);
      if (this.ready(duty)) this.fire(a, duty);
      // Un compañero o un vecino en medio: se echa a un lado.
      if (duty.barred && !a.goal && !indoors) this.sidestep(a, suspect);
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
    this.walk(a, duty, sees ? this.cutOff(rank, suspect, dist) : this.lastSeen ?? suspect, this.stride(a, duty, dt), dt);
    return false;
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

  private sidestep(a: NpcAgent, suspect: Suspect): void {
    const dist = gap(a, suspect) || 1;
    const way = a.id % 2 ? 1 : -1;
    const to = { x: a.x + ((suspect.z - a.z) / dist) * way * 1.6, z: a.z - ((suspect.x - a.x) / dist) * way * 1.6 };
    if (this.grid.straight(a, to)) a.goal = { ...to, speed: 1.8 };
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
    // Buscar cuesta: uno cada vez.
    if (duty.rethink > 0 || this.scout > 0) return;
    this.scout = 0.12;
    duty.nook = this.nook(a, suspect, duty.hurt ? 9 : 5.5);
    duty.rethink = duty.nook ? 0.7 : 2.5;
    duty.out = false;
    duty.phase = 0.4;
    if (duty.nook) this.tell(a, 'cover');
  }

  /** Punto cercano que el sospechoso no ve, con otro al lado desde el que sí se le ve. */
  private nook(a: NpcAgent, suspect: Suspect, least: number): Nook | null {
    const { grid } = this;
    const open = this.hooks.open!;
    let best: Nook | null = null;
    let score = Infinity;
    const taken = [...this.duties].filter(([id]) => id !== a.id).flatMap(([, d]) => (d.nook ? [d.nook.hide] : []));
    for (const r of [0, 1.6, 3.2, 5, 7]) {
      if (r > score) break;
      for (let i = 0; i < (r ? 12 : 1); i += 1) {
        const angle = (i / 12) * Math.PI * 2 + r;
        const hide = { x: a.x + Math.sin(angle) * r, z: a.z + Math.cos(angle) * r };
        const far = gap(hide, suspect);
        const cost = r + Math.abs(far - 9) * 0.35;
        if (cost >= score || far < least || far > RANGE || grid.blocked(hide) || taken.some((t) => gap(t, hide) < 1.2) || open(hide, suspect)) continue;
        const [ux, uz] = [(suspect.x - hide.x) / far, (suspect.z - hide.z) / far];
        for (const side of [0.9, -0.9, 1.5, -1.5]) {
          const peek = { x: hide.x + uz * side, z: hide.z - ux * side };
          if (grid.blocked(peek) || !open(peek, suspect) || !grid.straight(hide, peek)) continue;
          best = { hide, peek };
          score = cost;
          break;
        }
      }
    }
    return best;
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
      if (duty.phase > 0 || (sees && duty.aimed < 0.7)) return;
      duty.out = false;
      duty.phase = (duty.hurt ? 2.6 : 1) + ((a.id * 31 + gun.shots * 17) % 10) / 10 + duty.wait * 0.6;
      return;
    }
    duty.aimed = 0;
    gun.aiming = false;
    a.face = off < 0.6 ? Math.atan2(suspect.x - a.x, suspect.z - a.z) : undefined;
    if (off < 0.3) a.gesture = 'squat';
    if (duty.phase <= 0 && off < 0.6) {
      duty.out = true;
      duty.phase = 2.6;
    }
  }

  /** Perdido de vista: se reparten la zona, miran a los lados en cada rincón y siguen. */
  private search(a: NpcAgent, duty: Duty, speed: number, dt: number): void {
    const centre = this.lastSeen!;
    if (a.gun) a.gun.aiming = false;
    if (!duty.probe) {
      // Cada uno lleva su propio abanico, cada vez más lejos.
      for (let i = 0; i < 6 && !duty.probe; i += 1) {
        const n = duty.probes + i;
        const angle = a.id * 2.4 + n * 2.1;
        const r = Math.min(34, 4 + this.unseen * 0.55 + (n % 3) * 4);
        const at = { x: centre.x + Math.sin(angle) * r, z: centre.z + Math.cos(angle) * r };
        if (!this.grid.blocked(at)) duty.probe = at;
      }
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
    duty.probe = null;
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
