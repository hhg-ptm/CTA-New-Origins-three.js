import { Walker, type PathGrid } from '../core/path';
import type { Vec2 } from '../core/geom';
import { nearestOnRoad, type RoadNet } from '../core/roads';
import { nearestWard, type Ward } from '../world/zones/caceres-hospitales';
import { BedPath } from './bedPath';
import type { NpcAgent, NpcManager } from './npc';
import type { Rescue, Traffic, TrafficCar } from './traffic';
import type { Vehicle } from './vehicle';

/** Cómo ha quedado un cuerpo en el suelo: el pecho y hacia dónde cae la cabeza. */
export interface Lie extends Vec2 {
  dx: number;
  dz: number;
}

export interface MedicHooks {
  /** ¿Se ven? De esto depende que un agente encuentre un cuerpo. */
  sees(from: NpcAgent, x: number, z: number): boolean;
  hidden(x: number, z: number): boolean;
  /** Punto de la calzada más cercano desde el que se llega andando. */
  landing?(goal: Vec2): Vec2 | null;
  /** ¿Llega algún coche cerca? */
  roads?(goal: Vec2): boolean;
  /** Demasiado lejos del jugador para seguir con ello. */
  away?(x: number, z: number): boolean;
  /** Tiros o alguien armado encima: así no se trabaja. */
  danger?(a: NpcAgent): boolean;
  lie?(a: NpcAgent): Lie | null;
  landed(medic: NpcAgent, car: Vehicle): void;
  gone(medic: NpcAgent, car: Vehicle): void;
  /** Primer aviso de un suceso. */
  called?(from: NpcAgent | null): void;
  /** Un herido entra en el hospital: ya no está en la calle. */
  admitted?(patient: NpcAgent, ward: Ward | null): void;
  /** Se lo llevan en la ambulancia. */
  taken?(patient: NpcAgent, ward: Ward | null): void;
  /** Deja libre la plaza de la que va a salir; `false` si allí no hay ambulancia. */
  vacate?(bay: Vec2): boolean;
}

/** La camilla cuando está fuera: su centro y hacia dónde queda la cabecera. */
export interface Bed extends Vec2 {
  yaw: number;
  /** Patas extendidas, de 0 a 1. */
  high: number;
  /** Cuánto está metida en la ambulancia, de 0 a 1. */
  inside: number;
  patient: NpcAgent | null;
}

/** Lo que se está haciendo con la camilla. */
type Step = 'take' | 'slideOut' | 'bring' | 'wait' | 'lift' | 'admit' | 'return' | 'slideIn';

interface Case {
  /** Segundos desde el aviso. */
  age: number;
  /** Lo que llevan atendiéndolo. */
  care: number;
}

interface Hand {
  a: NpcAgent;
  walker: Walker;
  patient: NpcAgent | null;
  /** Lado del cuerpo en el que se pone: 1 o −1. */
  side: number;
  /** Lo que le queda agachado por miedo. */
  fear: number;
  /** Veces seguidas que no ha encontrado camino. */
  tries: number;
  say: number;
  /** Rumbo con el que empuja la camilla. */
  yaw: number;
}

/** Lo que tarda en salir desde que cuelgan. */
export const DISPATCH_S = 6;
/** Estabilizar a alguien antes de moverlo, con uno; entre dos se acaba antes. */
export const CARE_S = 11;
const PAIR = 1.35;
/** Nadie contesta: el aviso se da por perdido. */
const GIVE_UP_S = 170;
/** Los heridos de alrededor se atienden en la misma visita. */
const SCENE_M = 32;
const HURRY = 3.3;
const COP_M = 15;
const LEFT_S = 45;
/** De dónde se arrodilla al pecho del herido. */
const BESIDE_M = 0.62;
/** De quien empuja al centro de la camilla, y de los portones a ese centro. */
const PUSH_M = 1.32;
const REAR_M = 1.2;
/** Lo que la encara más atrás antes de arrimarla, para no rozar los portones al girar. */
const DOCK_M = 0.3;
/** Lo que entra la camilla en la caja. */
const DEEP_M = 2.75;
/** Segundos de meterla o sacarla, de pasar a alguien a ella y de entrar por la puerta de urgencias. */
const SLIDE_S = 1.7;
const LIFT_S = 2;
const ADMIT_S = 1.1;
/** Hasta aquí sale de su plaza del hospital; de más lejos, viene ya por la calle. */
const NEAR_WARD_M = 330;
/** Si la camilla no avanza en este rato, se da el paso por hecho. */
const STUCK_S = 22;
/** Con los portones tapados: lo que esperan a que se aparte el de atrás, lo que avanza la ambulancia para hacerse sitio y lo que aguantan como mucho. */
const BLOCKED_S = 4;
const CREEP_M = 4.5;
const CREEP_S = 7;
const GIVE_WAY_S = 40;
/** Con lo que se queda en el suelo un herido al que dejan a medias. */
const FRESH_S = 3;

const pick = (lines: readonly string[], n: number): string => lines[Math.floor(n) % lines.length]!;
const LINES = {
  cop: ['Central, manden una ambulancia.', 'Necesito una ambulancia aquí, ya.', 'Hay un herido grave. Envíen sanitarios.'],
  arrive: ['¡Paso, por favor! ¡Emergencias!', '¡Déjennos sitio!', '¡Vamos, vamos! ¿Dónde está?'],
  care: ['¿Me oye? Quédese conmigo.', 'Uno, dos, tres, cuatro…', 'Tiene pulso, pero débil.', 'Aguante, que ya estamos aquí.', 'Pásame las gasas.'],
  lift: ['A la de tres. Una, dos… ¡y tres!', 'Está estable. Nos lo llevamos.', 'Con cuidado con el cuello. ¡Arriba!'],
  ward: ['¡Abran paso! ¡Viene crítico!', '¡Un box, rápido!', 'Lo hemos estabilizado por el camino.'],
  fear: ['¡Que somos sanitarios!', '¡No disparen!', '¡Al suelo!'],
} as const;

/**
 * La ambulancia. Quien encuentra un cuerpo llama, o lo pide por radio un agente;
 * sale una con la sirena puesta, para lo más cerca que puede y bajan los dos
 * paramédicos. Uno lo estabiliza en el suelo mientras el otro saca la camilla; lo
 * suben entre los dos, lo meten por los portones y se lo llevan con la sirena al
 * hospital más cercano, donde lo entran por la puerta de urgencias. Va uno en cada
 * viaje: si hay más heridos, vuelven.
 */
export class Medics {
  readonly unit: TrafficCar | null;
  private readonly cases = new Map<NpcAgent, Case>();
  /** Por estos ya no se puede hacer nada: no se vuelve a avisar. */
  private readonly lost = new WeakSet<NpcAgent>();
  private crew: Hand[] = [];
  private due = DISPATCH_S;
  private look = 0;
  private patrol = 0;
  private idle = 0;
  private mark: Vec2 = { x: 0, z: 0 };
  private clock = 0;
  /** El que va dentro de la ambulancia, y a qué hospital. */
  private load: NpcAgent | null = null;
  private ward: Ward | null = null;
  bed: Bed | null = null;
  private step: Step | null = null;
  /** Han bajado ya en el hospital con el herido. */
  private arrived = false;
  /** Lo que lleva el paso, de 0 a 1, y segundos que hace que empezó. */
  private done = 0;
  private since = 0;
  /** De dónde se levanta al herido, y para quién es la camilla. */
  private floor: Lie | null = null;
  private target: NpcAgent | null = null;
  /** Del herido a la camilla, para ponerse cada uno a un lado, y lo que llevan colocándose. */
  private across: Vec2 = { x: 1, z: 0 };
  private poised = 0;
  private readonly way: BedPath;
  /** Segundos con los portones tapados y avanzando para destaparlos. */
  private shut = 0;
  private creep = 0;
  /** Quien vuelve al volante para adelantar la ambulancia, y veces que se ha hecho. */
  private mover: Hand | null = null;
  private moves = 0;
  /** No hay camino con holgura para la camilla: pasa por donde quepa una persona. */
  private tight = false;
  /** Segundos parado porque un paso más metería la camilla en algo. */
  private pressed = 0;
  /** Lo más cerca que ha llegado de donde la lleva. */
  private nearest = Infinity;

  constructor(private readonly traffic: Traffic, private readonly net: RoadNet, private readonly grid: PathGrid, private readonly npcs: NpcManager, private readonly hooks: MedicHooks, private readonly wards: readonly Ward[] = []) {
    this.unit = traffic.cars.find((t) => t.medic) ?? null;
    this.way = new BedPath(grid, PUSH_M, (x, z, r) => traffic.passing(x, z, r));
  }

  /** ¿Han avisado ya por este cuerpo, o no tiene remedio? */
  known(a: NpcAgent): boolean {
    return !this.unit || this.cases.has(a) || this.lost.has(a);
  }

  /** Avisos sin resolver. */
  get open(): number {
    return this.cases.size;
  }

  /** ¿Llevan a alguien, dentro o en la camilla? */
  get carrying(): NpcAgent | null {
    return this.load ?? this.bed?.patient ?? null;
  }

  /** Donde están trabajando: la camilla o, si aún no ha llegado, el herido al que atienden. */
  get scene(): Vec2 | null {
    return this.bed ?? this.crew.find((h) => h.patient && this.settled.has(h))?.patient ?? null;
  }

  private treatable(a: NpcAgent): boolean {
    return a.active && !a.alive && !a.seat && !a.litter && !a.fling && a.floor === 0 && a.dead > 0.6 && !this.known(a);
  }

  /** Alguien avisa de un caído. */
  report(body: NpcAgent, from: NpcAgent | null = null): boolean {
    if (!this.treatable(body)) return false;
    if (this.cases.size === 0) {
      this.due = DISPATCH_S;
      this.hooks.called?.(from);
    }
    this.take(body);
    return true;
  }

  private take(a: NpcAgent): void {
    this.cases.set(a, { age: 0, care: 0 });
    a.tended = true;
  }

  private drop(a: NpcAgent, hopeless = false): void {
    this.cases.delete(a);
    a.tended = false;
    if (hopeless) this.lost.add(a);
    for (const hand of this.crew) if (hand.patient === a) hand.patient = null;
  }

  /** Paramédicos dentro de la ambulancia. */
  get aboard(): NpcAgent[] {
    return this.unit ? [this.unit.driver, this.unit.mate].filter((a) => a !== null) : [];
  }

  update(dt: number): void {
    const t = this.unit;
    if (!t || dt <= 0) return;
    this.clock += dt;
    for (const [a, c] of this.cases) {
      // Con otro ya en la ambulancia, los demás saben que tienen que esperar.
      if (!this.carrying) c.age += dt;
      if (a.alive || !a.active) this.drop(a);
      else if ((c.age > GIVE_UP_S && !this.crew.some((h) => h.patient === a)) || this.hooks.away?.(a.x, a.z)) this.drop(a);
    }
    this.radio(dt);
    if (t.out) this.run(t, dt);
    else {
      this.crew = [];
      this.abandon();
      if (this.cases.size > 0 && (this.due -= dt) <= 0) this.send(t);
    }
    this.warn();
  }

  /** Un agente que da con un cuerpo lo pide por radio. */
  private radio(dt: number): void {
    this.patrol -= dt;
    if (this.patrol > 0) return;
    this.patrol = 0.7;
    for (const body of this.npcs.agents) {
      if (body.alive || body.dead < 2 || !this.treatable(body)) continue;
      const cop = this.npcs.agents.find((a) => a.role === 'police' && a.active && a.alive && !a.seat && a.down <= 0 && a.floor === 0
        && Math.hypot(a.x - body.x, a.z - body.z) < COP_M && this.hooks.sees(a, body.x, body.z));
      if (!cop) continue;
      cop.say = { text: pick(LINES.cop, this.clock), left: 3, loud: false };
      this.report(body, cop);
    }
  }

  private nearestCase(from: Vec2, but: (a: NpcAgent) => boolean = () => false): NpcAgent | null {
    let best: NpcAgent | null = null;
    let least = Infinity;
    for (const a of this.cases.keys()) {
      const far = Math.hypot(a.x - from.x, a.z - from.z);
      if (far < least && !but(a)) [best, least] = [a, far];
    }
    return best;
  }

  private send(t: TrafficCar): void {
    this.due = 0.8;
    const [body] = this.cases.keys();
    if (!body) return;
    if (this.hooks.roads && !this.hooks.roads(body)) {
      this.drop(body, true);
      return;
    }
    const stop = this.hooks.landing?.(body) ?? body;
    const ward = this.ward = nearestWard(this.wards, body);
    const bay = ward?.lane ? ward.bays[0] : undefined;
    // Cerca del hospital sale de su plaza; si no, aparece ya de camino, por el lado del que viene.
    const own = bay !== undefined && Math.hypot(bay.x - body.x, bay.z - body.z) < NEAR_WARD_M && !this.hooks.away?.(bay.x, bay.z) && (this.hooks.vacate?.(bay) ?? true) && this.traffic.depart(t, bay);
    if (!own && !this.traffic.launch(t, false, { x: stop.x, z: stop.z, r: 170 }, ward ?? undefined)) return;
    this.crew = [t.driver!, t.mate!].map((a, i) => ({ a: Object.assign(a, { led: true }), walker: Object.assign(new Walker(), { far: true }), patient: null, side: i ? -1 : 1, fear: 0, tries: 0, say: 0, yaw: 0 }));
    Object.assign(this, { look: 0, idle: 0, shut: 0, creep: 0, mover: null, moves: 0, mark: { x: t.car.x, z: t.car.z } });
  }

  private readonly marks: Rescue[] = [];

  /** Le dice al tráfico dónde están la camilla y los suyos, para que no los toque. */
  private warn(): void {
    const { rescue } = this.traffic;
    rescue.length = 0;
    const mark = (x: number, z: number, r: number, keep: number): void => {
      const m = this.marks[rescue.length] ??= { x, z, r, keep };
      Object.assign(m, { x, z, r, keep });
      rescue.push(m);
    };
    const { bed } = this;
    if (bed && bed.inside < 0.5) for (let s = -0.7; s < 1; s += 0.7) mark(bed.x + Math.sin(bed.yaw) * s, bed.z + Math.cos(bed.yaw) * s, 0.35, s === 0 ? 1.7 : 0.8);
    for (const { a } of this.crew) if (a.active && a.alive && !a.seat && a.floor === 0) mark(a.x, a.z, 0.3, 0.7);
  }

  /** ¿Hay sitio detrás de los portones para la camilla y quien la empuja? */
  private clear({ car }: TrafficCar): boolean {
    return [0.45, REAR_M, 1.95, REAR_M + PUSH_M].every((d) => {
      const p = car.behind(d);
      return !this.grid.hit(p.x, p.z, 0.3);
    });
  }

  /** Cuenta lo que llevan tapados y pide que se aparten. Dice si ya se puede usar la parte de atrás, o no queda más remedio. */
  private rear(t: TrafficCar, dt: number): boolean {
    if (this.clear(t)) {
      this.shut = 0;
      return true;
    }
    this.traffic.clearBehind(t);
    this.shut += dt;
    return this.shut > (this.mover ? GIVE_WAY_S * 3 : this.moves > 1 ? BLOCKED_S : GIVE_WAY_S);
  }

  /** Parada con algo pegado a los portones: si no se aparta, avanza un poco. Dice si ya pueden bajar. */
  private settle(t: TrafficCar, dt: number): boolean {
    if (this.rear(t, dt) || this.creep > CREEP_S) return true;
    if (this.shut < BLOCKED_S) return false;
    if (this.creep === 0) t.berth = { ...t.route.at(CREEP_M), link: t.route.link, along: t.route.along + CREEP_M, off: 0 };
    this.creep += dt;
    t.halt = false;
    return false;
  }

  private run(t: TrafficCar, dt: number): void {
    const { car } = t;
    if (Math.hypot(car.x - this.mark.x, car.z - this.mark.z) > 4) Object.assign(this, { mark: { x: car.x, z: car.z }, idle: 0 });
    else this.idle += dt;
    const outside = this.crew.filter(({ a }) => a.active && !a.seat);
    // De los demás caídos de alrededor también se hacen cargo.
    if (outside.length > 0 && !(this.load && this.ward)) for (const a of this.npcs.agents) if (this.treatable(a) && Math.hypot(a.x - car.x, a.z - car.z) < SCENE_M) this.take(a);
    const able = outside.filter(({ a }) => a.alive);
    // Sin nadie que la lleve, o sin ambulancia a la que volver, el herido se queda donde esté.
    if (this.bed && (able.length === 0 || !this.usable(t))) this.abandon();
    if (this.load && !this.usable(t)) this.spill(t);
    this.since += dt;
    if (this.mover && !this.mover.a.alive) this.mover = null;
    // El que se sube a mover la ambulancia sigue siendo quien lleva la camilla.
    if (!this.mover || this.mover !== this.porter) this.porter = able.find((h) => h === this.porter) ?? able[able.length - 1] ?? null;
    for (const hand of able) if (hand.a.down <= 0 && !hand.a.leaving) this.work(t, hand, dt);
    const goal = this.load ? this.ward?.stop ?? null : this.nearestCase(car);
    if (car.occupied || car.wrecked || !t.driver?.alive) {
      t.siren = false;
      if (!car.occupied && t.mate?.alive && Math.abs(car.speed) < 0.3) this.ousted();
      if (!car.occupied) car.beacons = !car.wrecked && outside.some(({ a }) => a.alive);
      this.sweep(t, outside);
      return;
    }
    if (car.fuse >= 0) {
      this.deploy(t);
      return;
    }
    if (this.mover && outside.length > 0) {
      // Solo se mueve hasta destapar los portones; luego vuelve a bajarse.
      t.siren = false;
      car.beacons = true;
      this.idle = 0;
      t.halt = true;
      if (this.settle(t, dt) && Math.abs(car.speed) < 0.3) {
        this.moves += 1;
        this.deploy(t);
      }
      return;
    }
    if (outside.length > 0) {
      this.idle = 0;
      // Mientras falte uno por volver, no se va.
      t.halt = true;
      t.siren = false;
      this.sweep(t, outside);
      return;
    }
    t.siren = car.beacons = goal !== null || this.load !== null;
    if (!goal) {
      t.halt = false;
      t.berth = null;
      t.route.head(null);
      if (this.hooks.hidden(car.x, car.z) || this.hooks.away?.(car.x, car.z)) this.retire(t);
      return;
    }
    const far = Math.hypot(goal.x - car.x, goal.z - car.z);
    // Con un herido dentro solo se pierde de vista al alejarse: se da por llegado.
    const lost = this.load ? this.hooks.away?.(car.x, car.z) === true : far > 320;
    if (lost || (this.traffic.jammed(t) && this.hooks.hidden(car.x, car.z))) {
      this.retire(t);
      return;
    }
    const stop = this.load ? goal : this.hooks.landing?.(goal) ?? null;
    this.look -= dt;
    if (this.look <= 0 && this.creep === 0) {
      this.look = 0.8;
      t.berth = nearestOnRoad(this.net, stop ?? goal, true);
      t.route.head(t.berth);
    }
    const there = Math.hypot((stop ?? goal).x - car.x, (stop ?? goal).z - car.z) < (this.load ? (t.halt ? 9 : 3.2) : t.halt ? 15 : 8);
    // Atascada detrás de otro, lo que queda lo hacen a pie.
    const jammed = (t.wait > 5 && far < (this.load ? 25 : 35)) || (this.idle > 6 && far < (this.load ? 40 : 60));
    t.halt = there || jammed || this.creep > 0;
    if (t.halt && (this.creep > 0 || Math.abs(car.speed) < 0.3) && this.settle(t, dt) && Math.abs(car.speed) < 0.3) this.deploy(t);
  }

  /** Desaparece de la calle; a quien llevara lo dejan en el hospital. */
  private retire(t: TrafficCar): void {
    if (this.load) this.hooks.admitted?.(this.load, this.ward);
    this.load = null;
    this.traffic.retire(t);
  }

  private go(step: Step | null): void {
    Object.assign(this, { step, done: 0, since: 0, tight: false, pressed: 0, nearest: Infinity });
    for (const hand of this.crew) hand.walker.reset();
  }

  /** Dejan la camilla: el herido cae al suelo y habrá que volver a avisar. */
  private abandon(): void {
    const patient = this.bed?.patient ?? (this.step === 'lift' ? this.target : null);
    if (patient) {
      Object.assign(patient, { litter: undefined, tended: false, dead: Math.min(patient.dead, FRESH_S) });
      this.cases.delete(patient);
    }
    this.bed = null;
    this.target = null;
    if (this.step) this.go(null);
  }

  /** Se han quedado sin ambulancia con alguien dentro: aparece tras los portones. */
  private spill(t: TrafficCar): void {
    const patient = this.load!;
    this.load = null;
    const at = t.car.behind(0.9);
    // Como recién caído: si contara lo que lleva, se daría por retirado antes de que avisen otra vez.
    Object.assign(patient, { x: at.x, z: at.z, active: true, litter: undefined, tended: false, dead: Math.min(patient.dead, FRESH_S) });
    this.npcs.adopt(patient);
    t.car.openBack(5);
  }

  /** Bajan los que sigan vivos; un muerto se queda en su asiento. */
  deploy(t = this.unit): void {
    if (!t) return;
    this.arrived = this.load !== null && this.ward !== null;
    Object.assign(this, { shut: 0, creep: 0, mover: null, since: 0 });
    for (const a of this.traffic.unload(t)) {
      this.hooks.landed(a, t.car);
      a.say = { text: pick(this.load ? LINES.ward : LINES.arrive, this.clock + a.id), left: 2.6, loud: true };
    }
    t.siren = false;
  }

  /** Los han sacado a la fuerza de la ambulancia. */
  ousted(): void {
    this.deploy();
    for (const hand of this.crew) Object.assign(hand, { fear: 6, patient: null });
  }

  /** ¿Pueden volver a ella? */
  private usable({ car, out, driver }: TrafficCar): boolean {
    return out && driver?.alive !== false && !car.occupied && !car.wrecked && car.fuse < 0 && car.flat.filter(Boolean).length < 2;
  }

  /** Recoge a quien se ha quedado sin ambulancia, y la ambulancia que se ha quedado sin nadie, cuando no se ven. */
  private sweep(t: TrafficCar, outside: readonly Hand[]): void {
    const { car } = t;
    const stranded = !this.usable(t);
    for (const { a } of outside) if ((stranded || !a.alive) && !a.tended && (a.alive || a.dead > LEFT_S) && this.hooks.hidden(a.x, a.z)) {
      a.active = false;
      this.hooks.gone(a, car);
    }
    if (outside.length === 0 && !car.occupied && !t.driver?.alive && !t.mate?.alive && t.left > LEFT_S && this.hooks.hidden(car.x, car.z)) this.retire(t);
  }

  private work(t: TrafficCar, hand: Hand, dt: number): void {
    const { a } = hand;
    a.goal = a.look = a.face = undefined;
    if (a.say && (a.say.left -= dt) <= 0) a.say = undefined;
    hand.say -= dt;
    if (this.hooks.danger?.(a)) {
      if (hand.fear <= 0) this.tell(hand, 'fear', true);
      hand.fear = 4;
    }
    if (hand.fear > 0) {
      hand.fear -= dt;
      Object.assign(a, { gesture: 'cower', unload: false });
      hand.walker.hold();
      return;
    }
    if (hand === this.mover) {
      this.leave(t, hand, dt);
      return;
    }
    if (hand === this.porter ? this.push(t, hand, dt) : this.assist(hand, dt)) return;
    const kept = hand.patient && this.cases.has(hand.patient) ? hand.patient : null;
    const other = this.crew.find((h) => h !== hand && h.a.alive && !h.a.seat);
    // Cada uno al suyo; si solo queda uno, entre los dos.
    const patient = kept ?? this.nearestCase(a, (p) => other?.patient === p) ?? this.nearestCase(a);
    if (patient !== hand.patient) {
      hand.patient = patient;
      hand.walker.reset();
      hand.tries = 0;
      if (patient) hand.side = other?.patient === patient ? -other.side : this.nearSide(a, patient);
    }
    if (patient && !this.load) this.treat(hand, patient, other?.patient === patient ? other : null, dt);
    else this.leave(t, hand, dt);
  }

  /** Espera quieto a que se destapen los portones; si nadie se aparta, el otro adelanta la ambulancia. */
  private stall(t: TrafficCar, hand: Hand): void {
    hand.walker.hold();
    hand.a.face = t.car.heading;
    this.since = 0;
    const other = this.crew.find((h) => h !== hand && h.a.alive && !h.a.seat);
    // Antes, que acabe de estabilizar al herido.
    const busy = other?.patient && (this.cases.get(other.patient)?.care ?? CARE_S) < CARE_S;
    if (this.shut < BLOCKED_S || this.mover || t.driver) return;
    // Si aún no ha sacado la camilla, sube el que esté más cerca; con ella en la mano, el otro.
    const at = (h: Hand): number => Math.hypot(h.a.x - t.car.x, h.a.z - t.car.z);
    if (this.step === 'take' && (!other || busy || at(hand) < at(other))) this.mover = hand;
    else if (other && !busy) this.mover = other;
  }

  private lie(a: NpcAgent): Lie {
    return this.hooks.lie?.(a) ?? { x: a.x, z: a.z, dx: a.hit?.dx || 0, dz: a.hit?.dz || 1 };
  }

  private nearSide(a: NpcAgent, patient: NpcAgent): number {
    const at = this.lie(patient);
    return (a.x - at.x) * at.dz - (a.z - at.z) * at.dx >= 0 ? 1 : -1;
  }

  /** Sitio donde arrodillarse, a un lado del pecho. */
  private beside(at: Lie, side: number): Vec2 {
    const spot = (s: number): Vec2 => ({ x: at.x + at.dz * s * BESIDE_M, z: at.z - at.dx * s * BESIDE_M });
    // Contra una pared, por el otro lado o por la cabeza.
    return [spot(side), spot(-side), { x: at.x + at.dx * 0.8, z: at.z + at.dz * 0.8 }].find((p) => !this.grid.hit(p.x, p.z, 0.24)) ?? this.grid.refuge(at) ?? at;
  }

  private treat(hand: Hand, patient: NpcAgent, mate: Hand | null, dt: number): void {
    const { a } = hand;
    const at = this.lie(patient);
    const spot = this.beside(at, hand.side);
    const reached = Math.hypot(spot.x - a.x, spot.z - a.z) < (a.unload ? 0.5 : 0.28);
    if (!reached) {
      this.settled.delete(hand);
      Object.assign(a, { gesture: undefined, unload: false });
      this.walk(hand, spot, HURRY, dt);
      if (hand.walker.lost) {
        hand.walker.reset();
        // Ahí no se puede llegar.
        if ((hand.tries += 1) >= 3) this.drop(patient, true);
      }
      return;
    }
    hand.tries = 0;
    const lead = !mate || !mate.a.unload || mate.a.gesture !== 'pump';
    a.unload = true;
    a.face = Math.atan2(at.x - a.x, at.z - a.z);
    a.look = { x: at.x, z: at.z };
    a.gesture = lead ? 'pump' : 'kneel';
    this.tell(hand, 'care');
    const c = this.cases.get(patient)!;
    c.care = Math.min(CARE_S, c.care + dt * (mate?.a.unload ? PAIR / 2 : 1));
    // Estable: queda sujetarle la cabeza hasta que esté la camilla.
    if (c.care >= CARE_S) a.gesture = 'kneel';
    this.settled.add(hand);
  }

  /** Quienes están ya arrodillados junto a su herido. */
  private readonly settled = new WeakSet<Hand>();
  /** Quien se encarga de la camilla. */
  private porter: Hand | null = null;

  /** Los pasos de la camilla, de los portones al herido y de vuelta; `false` si no hay nada que hacer con ella. */
  private push(t: TrafficCar, hand: Hand, dt: number): boolean {
    const { a } = hand;
    const { car } = t;
    const { bed } = this;
    if (!this.step) {
      if (!this.usable(t) || (this.load && !this.arrived)) return false;
      this.target = this.load ? null : this.nearestCase(car);
      if (!this.load && (!this.target || Math.hypot(this.target.x - car.x, this.target.z - car.z) > SCENE_M * 2)) return false;
      this.go('take');
    }
    // A quien iba a buscar ya no hace falta: la guarda.
    if (this.target && !this.cases.has(this.target) && (this.step === 'bring' || this.step === 'wait')) {
      this.target = null;
      this.go('return');
    }
    if (this.target && this.step === 'take' && !this.cases.has(this.target)) {
      this.target = null;
      this.go(null);
      return false;
    }
    const late = this.since > STUCK_S;
    Object.assign(a, { gesture: undefined, unload: false });
    switch (this.step) {
      case 'take': {
        const spot = car.behind(REAR_M + PUSH_M);
        const near = Math.hypot(spot.x - a.x, spot.z - a.z);
        // Con un coche encima del sitio no se llega: espera cerca, aunque sea junto a la cabina.
        if (!this.rear(t, dt) && near < 8) {
          this.stall(t, hand);
          return true;
        }
        if (!late && near > 0.45) {
          this.walk(hand, spot, HURRY, dt);
          return true;
        }
        this.way.reset();
        const patient = this.load;
        this.load = null;
        if (patient) {
          Object.assign(patient, { active: true });
          this.npcs.adopt(patient);
        }
        this.bed = { ...car.behind(-DEEP_M + REAR_M), yaw: car.heading, high: 0, inside: 1, patient };
        // Ya va en ella: si no, lo tomarían por otro caído y volverían a por él.
        this.carry();
        car.openBack(SLIDE_S + 1.4);
        hand.yaw = car.heading;
        this.go('slideOut');
        return true;
      }
      case 'slideOut':
      case 'slideIn': {
        const out = this.step === 'slideOut';
        this.done = Math.min(1, this.done + dt / SLIDE_S);
        const u = out ? 1 - this.done : this.done;
        Object.assign(bed!, { ...car.behind(REAR_M - DEEP_M * u), yaw: car.heading, inside: Math.min(1, u * 1.6), high: Math.max(0, 1 - u * 1.6) });
        a.face = car.heading;
        a.gesture = 'push';
        this.carry();
        if (this.done < 1) return true;
        if (out) this.go('bring');
        else {
          const { patient } = bed!;
          this.bed = null;
          this.target = null;
          this.go(null);
          if (patient) {
            this.load = patient;
            this.arrived = false;
            patient.litter = undefined;
            this.npcs.remove(patient);
            this.hooks.taken?.(patient, this.ward);
          }
        }
        return true;
      }
      case 'bring': {
        const at = this.target ? this.lie(this.target) : null;
        const goal: Vec2 = at ?? this.ward ?? a;
        const far = Math.hypot(goal.x - a.x, goal.z - a.z);
        this.wheel(hand, goal, bed!.patient ? 1.7 : 2.3, dt);
        if (far < (at ? 1.75 : PUSH_M + 1.1) || late || hand.walker.lost) this.go(at ? 'wait' : 'admit');
        return true;
      }
      case 'wait': {
        const patient = this.target!;
        const at = this.floor = this.lie(patient);
        // Se queda al lado del herido, bajada, con la cabecera para el mismo lado.
        this.done = Math.min(1, this.done + dt / 1.1);
        const healer = this.crew.find((h) => h !== hand && h.a.alive && !h.a.seat && h.patient === patient);
        const side = healer ? -healer.side : this.nearSide(a, patient);
        this.across = { x: at.dz * side, z: -at.dx * side };
        const beside = { x: at.x - at.dx * 0.35 + at.dz * side * 0.62, z: at.z - at.dz * 0.35 - at.dx * side * 0.62 };
        const along = Math.atan2(at.dx, at.dz);
        // Entre coches aparcados, si al lado no cabe se queda donde la ha traído.
        if (this.way.fits(beside, along) || !this.way.fits(bed!, bed!.yaw)) this.ease(beside, along, dt);
        bed!.high = Math.max(0, bed!.high - dt / 1.1);
        a.gesture = 'push';
        if (this.done < 1) return true;
        if ((this.cases.get(patient)?.care ?? 0) >= CARE_S) {
          // Uno a cada lado; si algo estorba, se apañan desde donde estén.
          this.poised += dt;
          if (!this.flank(hand) && this.poised < 2.2) return true;
          this.poised = 0;
          this.tell(hand, 'lift', true);
          this.go('lift');
          return true;
        }
        // Mientras el otro lo atiende, espera con la camilla lista; si está solo, lo atiende él.
        if (healer) {
          a.gesture = 'kneel';
          a.look = { x: at.x, z: at.z };
          return true;
        }
        return false;
      }
      case 'lift': {
        const patient = this.target!;
        const from = this.floor!;
        this.done = Math.min(1, this.done + dt / LIFT_S);
        const u = this.done * this.done * (3 - 2 * this.done);
        const yaw = Math.atan2(from.dx, from.dz);
        const start = { x: from.x - from.dx * 0.35, z: from.z - from.dz * 0.35 };
        Object.assign(patient, { x: start.x + (bed!.x - start.x) * u, z: start.z + (bed!.z - start.z) * u });
        patient.litter = { yaw, rest: Math.max(0, Math.min(1, u * 1.15)), lift: Math.sin(u * Math.PI) * 0.16, bed: false };
        a.gesture = this.done < 0.85 ? 'kneel' : 'push';
        a.face = Math.atan2(bed!.x - a.x, bed!.z - a.z);
        if (this.done < 1) return true;
        this.cases.delete(patient);
        for (const h of this.crew) h.patient = null;
        bed!.patient = patient;
        this.target = null;
        this.carry();
        hand.yaw = Math.atan2(bed!.x - a.x, bed!.z - a.z);
        this.go('return');
        return true;
      }
      case 'admit': {
        this.done = Math.min(1, this.done + dt / ADMIT_S);
        a.gesture = 'push';
        if (this.done < 1) return true;
        const { patient } = bed!;
        bed!.patient = null;
        if (patient) {
          patient.litter = undefined;
          this.hooks.admitted?.(patient, this.ward);
          this.npcs.remove(patient);
        }
        this.go('return');
        return true;
      }
      case 'return': {
        const spot = car.behind(REAR_M + PUSH_M + DOCK_M);
        const near = Math.hypot(spot.x - a.x, spot.z - a.z);
        if (this.done === 0 && !this.rear(t, dt) && near < 5) {
          this.stall(t, hand);
          Object.assign(a, { face: hand.yaw, gesture: 'push' });
          return true;
        }
        const turn = car.heading - hand.yaw;
        const skew = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
        if (near < 0.5 && skew > 0.35 && !late && this.done === 0) {
          // Ya en su sitio, la encara sin moverse de él; si no gira más, el resto lo endereza al arrimarla.
          const { yaw } = hand;
          this.aim(hand, car.heading, dt);
          if (skew > 0.5 || Math.abs(hand.yaw - yaw) > 1e-4) return true;
        }
        if (near >= 0.5 && !late && this.done === 0) {
          this.wheel(hand, spot, bed!.patient ? 1.7 : 2.1, dt);
          if (hand.walker.lost && (hand.tries += 1) > 3) this.since = STUCK_S + 1;
          return true;
        }
        // Encarada con los portones.
        hand.tries = 0;
        this.done = Math.min(1, this.done + dt / 0.9);
        this.ease(car.behind(REAR_M), car.heading, dt);
        a.goal = { ...car.behind(REAR_M + PUSH_M), speed: 0.8 };
        a.face = car.heading;
        a.gesture = 'push';
        if (this.done < 1) return true;
        car.openBack(SLIDE_S + 1.2);
        this.go('slideIn');
        return true;
      }
      default:
        return false;
    }
  }

  /** Se arrima a su lado: quien trae la camilla, por fuera de ella; el otro, por el del herido. Dice si ya está. */
  private flank(hand: Hand): boolean {
    const { a } = hand;
    const by = hand === this.porter ? 0.66 : -1.18;
    const spot = { x: this.bed!.x + this.across.x * by, z: this.bed!.z + this.across.z * by };
    a.face = Math.atan2(this.bed!.x - a.x, this.bed!.z - a.z);
    if (Math.hypot(spot.x - a.x, spot.z - a.z) < 0.22) return true;
    Object.assign(a, { gesture: undefined, unload: false, goal: { ...spot, speed: 1.4 } });
    return false;
  }

  /** El otro: ayuda a levantarlo y va a su lado hasta la ambulancia. */
  private assist(hand: Hand, dt: number): boolean {
    const { a } = hand;
    const { bed } = this;
    if (!bed) return false;
    if (this.step === 'lift') {
      Object.assign(a, { unload: false, gesture: this.done < 0.85 ? 'kneel' : 'push', face: Math.atan2(bed.x - a.x, bed.z - a.z) });
      return true;
    }
    if (this.step === 'wait' && this.poised > 0) {
      if (this.flank(hand)) Object.assign(a, { gesture: 'kneel', unload: false });
      return true;
    }
    if (!bed.patient) return false;
    Object.assign(a, { unload: false, gesture: undefined, look: { x: bed.x, z: bed.z } });
    const side = (a.x - bed.x) * Math.cos(bed.yaw) - (a.z - bed.z) * Math.sin(bed.yaw) >= 0 ? 1 : -1;
    const spot = { x: bed.x + Math.cos(bed.yaw) * side * 0.72 + Math.sin(bed.yaw) * 0.35, z: bed.z - Math.sin(bed.yaw) * side * 0.72 + Math.cos(bed.yaw) * 0.35 };
    if (Math.hypot(spot.x - a.x, spot.z - a.z) > 0.3) this.walk(hand, spot, 2.2, dt);
    else a.face = bed.yaw;
    return true;
  }

  /** Empuja la camilla por delante: gira poco a poco y ella va con él. */
  private wheel(hand: Hand, to: Vec2, speed: number, dt: number): void {
    const { a } = hand;
    // Con holgura para ella mientras se pueda; al llegar, o si no hay por dónde, como uno a pie.
    const left = Math.hypot(to.x - a.x, to.z - a.z);
    if (left < this.nearest - 1) {
      // Avanza: por lejos que esté, no es que se haya quedado atascado.
      this.nearest = left;
      this.since = 0;
    }
    const roomy = left > 2.2 && !this.tight;
    this.walk(hand, to, speed, dt, roomy ? this.way.roomy : this.grid);
    if (roomy && hand.walker.lost) {
      this.tight = true;
      hand.walker.reset();
    }
    // Viene un coche: espera a que pase o a que pare.
    if (a.goal && this.crossed(this.bed!, a.goal, 1)) {
      a.goal = undefined;
      hand.walker.hold();
      a.face = hand.yaw;
      a.gesture = 'push';
      return;
    }
    const next = a.goal ?? to;
    // Al llegar a los portones ya va encarándola.
    const want = this.step === 'return' && left < 1.3 ? this.unit!.car.heading : Math.atan2(next.x - a.x, next.z - a.z);
    // Con la camilla atravesada, primero la endereza.
    if (a.goal && Math.abs(Math.atan2(Math.sin(want - hand.yaw), Math.cos(want - hand.yaw))) > 0.9) a.goal.speed = 0.5;
    this.aim(hand, want, dt);
    // Un paso más y la metería en algo: se queda girándola, pero no para siempre.
    if (a.goal && this.way.bumps(a, a.goal, hand.yaw) && this.pressed < 2.5) {
      this.pressed += dt;
      a.goal = undefined;
      hand.walker.hold();
    } else this.pressed = Math.max(0, this.pressed - dt * 0.5);
  }

  /** ¿Va a pasar un coche por donde está o por donde pisará yendo hacia `to`? */
  private crossed(at: Vec2, to: Vec2, ahead: number): boolean {
    const far = Math.hypot(to.x - at.x, to.z - at.z) || 1;
    const by = Math.min(far, ahead) / far;
    return this.traffic.passing(at.x + (to.x - at.x) * by, at.z + (to.z - at.z) * by, ahead > 0.9 ? 0.8 : 0.35);
  }

  /** Gira la camilla hacia un rumbo sin meterla en nada, y la lleva delante. */
  private aim(hand: Hand, want: number, dt: number): void {
    const { a } = hand;
    hand.yaw = this.way.turn(a, hand.yaw, want, 2.4 * dt);
    a.face = hand.yaw;
    a.gesture = 'push';
    const bed = this.bed!;
    this.ease({ x: a.x + Math.sin(hand.yaw) * PUSH_M, z: a.z + Math.cos(hand.yaw) * PUSH_M }, hand.yaw, dt, 16);
    bed.high = Math.min(1, bed.high + dt / 0.9);
    bed.inside = 0;
  }

  private ease(to: Vec2, yaw: number, dt: number, rate = 5): void {
    const bed = this.bed!;
    const k = 1 - Math.exp(-rate * dt);
    const turn = yaw - bed.yaw;
    bed.x += (to.x - bed.x) * k;
    bed.z += (to.z - bed.z) * k;
    bed.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * k;
    this.carry();
  }

  /** El herido va con la camilla. */
  private carry(): void {
    const { bed } = this;
    if (!bed?.patient) return;
    Object.assign(bed.patient, { x: bed.x, z: bed.z, litter: { yaw: bed.yaw, rest: 1, lift: 0, bed: true } });
  }

  /** De vuelta a la ambulancia. */
  private leave(t: TrafficCar, hand: Hand, dt: number): void {
    const { a } = hand;
    // Recoge la mochila antes de echar a andar.
    Object.assign(a, { gesture: undefined, unload: false });
    const door = this.usable(t) ? this.traffic.door(t.car, t.driver !== null) : null;
    if (!door) {
      a.gesture = 'call';
      return;
    }
    if (Math.hypot(door.x - a.x, door.z - a.z) > 0.7) {
      this.walk(hand, door, this.load ? HURRY : 1.7, dt);
      if (!hand.walker.lost) return;
      hand.walker.reset();
      if (Math.hypot(door.x - a.x, door.z - a.z) > 3) return;
    }
    this.hooks.gone(a, t.car);
    this.traffic.embark(t, a);
    hand.walker.reset();
  }

  private walk(hand: Hand, to: Vec2, speed: number, dt: number, grid = this.grid): void {
    const next = hand.walker.next(grid, hand.a, to, dt);
    if (!next) return;
    if (this.crossed(hand.a, next, 0.8) && !this.traffic.passing(hand.a.x, hand.a.z, 0.3)) hand.walker.hold();
    else hand.a.goal = { x: next.x, z: next.z, speed };
  }

  private tell(hand: Hand, kind: keyof typeof LINES, now = false): void {
    if (!now && hand.say > 0) return;
    hand.say = 5 + (hand.a.id % 3);
    hand.a.say = { text: pick(LINES[kind], this.clock * 0.7 + hand.a.id), left: 2.8, loud: kind === 'fear' };
  }
}
