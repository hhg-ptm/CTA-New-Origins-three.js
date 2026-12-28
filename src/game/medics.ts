import { Walker, type PathGrid } from '../core/path';
import type { Vec2 } from '../core/geom';
import { nearestOnRoad, type RoadNet } from '../core/roads';
import type { NpcAgent, NpcManager } from './npc';
import type { Traffic, TrafficCar } from './traffic';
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
  /** Alguien ha vuelto en sí. */
  revived?(patient: NpcAgent, medic: NpcAgent): void;
}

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
}

/** Lo que tarda en salir desde que cuelgan. */
export const DISPATCH_S = 6;
/** Reanimar a alguien, con uno; entre dos se acaba antes. */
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

const pick = (lines: readonly string[], n: number): string => lines[Math.floor(n) % lines.length]!;
const LINES = {
  cop: ['Central, manden una ambulancia.', 'Necesito una ambulancia aquí, ya.', 'Hay un herido grave. Envíen sanitarios.'],
  arrive: ['¡Paso, por favor! ¡Emergencias!', '¡Déjennos sitio!', '¡Vamos, vamos! ¿Dónde está?'],
  care: ['¿Me oye? Quédese conmigo.', 'Uno, dos, tres, cuatro…', 'Tiene pulso, pero débil.', 'Aguante, que ya estamos aquí.', 'Pásame las gasas.'],
  back: ['¡Ha vuelto! Despacio, no se levante de golpe.', 'Ya está, ya está. Respire hondo.', 'Bien. Ha tenido usted mucha suerte.'],
  fear: ['¡Que somos sanitarios!', '¡No disparen!', '¡Al suelo!'],
} as const;

/**
 * La ambulancia. Quien encuentra un cuerpo llama, o lo pide por radio un agente;
 * sale una con la sirena puesta, para lo más cerca que puede y bajan los dos
 * paramédicos. Atienden uno por uno a los caídos de alrededor, que se levantan
 * por su pie, y se vuelven a marchar.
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

  constructor(private readonly traffic: Traffic, private readonly net: RoadNet, private readonly grid: PathGrid, private readonly npcs: NpcManager, private readonly hooks: MedicHooks) {
    this.unit = traffic.cars.find((t) => t.medic) ?? null;
  }

  /** ¿Han avisado ya por este cuerpo, o no tiene remedio? */
  known(a: NpcAgent): boolean {
    return !this.unit || this.cases.has(a) || this.lost.has(a);
  }

  /** Avisos sin resolver. */
  get open(): number {
    return this.cases.size;
  }

  private treatable(a: NpcAgent): boolean {
    return a.active && !a.alive && !a.seat && !a.fling && a.floor === 0 && a.dead > 0.6 && !this.known(a);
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
      c.age += dt;
      if (a.alive || !a.active) this.drop(a);
      else if ((c.age > GIVE_UP_S && !this.crew.some((h) => h.patient === a)) || this.hooks.away?.(a.x, a.z)) this.drop(a);
    }
    this.radio(dt);
    if (t.out) this.run(t, dt);
    else {
      this.crew = [];
      if (this.cases.size > 0 && (this.due -= dt) <= 0) this.send(t);
    }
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
    if (!this.traffic.launch(t, false, { x: stop.x, z: stop.z, r: 170 })) return;
    this.crew = [t.driver!, t.mate!].map((a, i) => ({ a: Object.assign(a, { led: true }), walker: Object.assign(new Walker(), { far: true }), patient: null, side: i ? -1 : 1, fear: 0, tries: 0, say: 0 }));
    Object.assign(this, { look: 0, idle: 0, mark: { x: t.car.x, z: t.car.z } });
  }

  private run(t: TrafficCar, dt: number): void {
    const { car } = t;
    if (Math.hypot(car.x - this.mark.x, car.z - this.mark.z) > 4) Object.assign(this, { mark: { x: car.x, z: car.z }, idle: 0 });
    else this.idle += dt;
    const outside = this.crew.filter(({ a }) => a.active && !a.seat);
    // Los demás caídos de alrededor entran en la misma visita.
    if (outside.length > 0) for (const a of this.npcs.agents) if (this.treatable(a) && Math.hypot(a.x - car.x, a.z - car.z) < SCENE_M) this.take(a);
    for (const hand of outside) if (hand.a.alive && hand.a.down <= 0 && !hand.a.leaving) this.work(t, hand, dt);
    const goal = this.nearestCase(car);
    if (car.occupied || car.wrecked || !t.driver) {
      t.siren = false;
      if (!car.occupied) car.beacons = !car.wrecked && outside.some(({ a }) => a.alive);
      this.sweep(t, outside);
      return;
    }
    if (car.fuse >= 0) {
      this.deploy(t);
      return;
    }
    if (outside.length > 0) {
      // Mientras falte uno por volver, no se va.
      t.halt = true;
      t.siren = false;
      this.sweep(t, outside);
      return;
    }
    t.siren = car.beacons = goal !== null;
    if (!goal) {
      t.halt = false;
      t.route.head(null);
      if (this.hooks.hidden(car.x, car.z) || this.hooks.away?.(car.x, car.z)) this.traffic.retire(t);
      return;
    }
    const far = Math.hypot(goal.x - car.x, goal.z - car.z);
    if (far > 320 || (this.traffic.jammed(t) && this.hooks.hidden(car.x, car.z))) {
      this.traffic.retire(t);
      return;
    }
    const stop = this.hooks.landing?.(goal) ?? null;
    this.look -= dt;
    if (this.look <= 0) {
      this.look = 0.8;
      t.route.head(nearestOnRoad(this.net, stop ?? goal));
    }
    const there = Math.hypot((stop ?? goal).x - car.x, (stop ?? goal).z - car.z) < (t.halt ? 15 : 8);
    // Atascada detrás de otro, lo que queda lo hacen a pie.
    const jammed = (t.wait > 5 && far < 35) || (this.idle > 6 && far < 60);
    t.halt = there || jammed;
    if (t.halt && Math.abs(car.speed) < 0.3) this.deploy(t);
  }

  /** Bajan los que haya dentro. */
  deploy(t = this.unit): void {
    if (!t) return;
    for (const a of [this.traffic.mateOut(t), this.traffic.stepOut(t)]) if (a) {
      this.hooks.landed(a, t.car);
      a.say = { text: pick(LINES.arrive, this.clock + a.id), left: 2.6, loud: true };
    }
    t.siren = false;
  }

  /** Los han sacado a la fuerza de la ambulancia. */
  ousted(): void {
    this.deploy();
    for (const hand of this.crew) Object.assign(hand, { fear: 6, patient: null });
  }

  /** ¿Pueden volver a ella? */
  private usable({ car, out }: TrafficCar): boolean {
    return out && !car.occupied && !car.wrecked && car.fuse < 0 && car.flat.filter(Boolean).length < 2;
  }

  /** Recoge a quien se ha quedado sin ambulancia, y la ambulancia que se ha quedado sin nadie, cuando no se ven. */
  private sweep(t: TrafficCar, outside: readonly Hand[]): void {
    const { car } = t;
    const stranded = !this.usable(t);
    for (const { a } of outside) if ((stranded || !a.alive) && !a.tended && (a.alive || a.dead > LEFT_S) && this.hooks.hidden(a.x, a.z)) {
      a.active = false;
      this.hooks.gone(a, car);
    }
    if (outside.length === 0 && !car.occupied && !t.driver && t.left > LEFT_S && this.hooks.hidden(car.x, car.z)) this.traffic.retire(t);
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
    if (patient) this.treat(hand, patient, other?.patient === patient ? other : null, dt);
    else this.leave(t, hand, dt);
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
    return [spot(side), spot(-side), { x: at.x + at.dx * 0.8, z: at.z + at.dz * 0.8 }].find((p) => !this.grid.blocked(p)) ?? this.grid.refuge(at) ?? at;
  }

  private treat(hand: Hand, patient: NpcAgent, mate: Hand | null, dt: number): void {
    const { a } = hand;
    const at = this.lie(patient);
    const spot = this.beside(at, hand.side);
    const reached = Math.hypot(spot.x - a.x, spot.z - a.z) < (a.unload ? 0.5 : 0.28);
    if (!reached) {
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
    c.care += dt * (mate?.a.unload ? PAIR / 2 : 1);
    if (c.care < CARE_S) return;
    this.drop(patient);
    this.npcs.revive(patient);
    this.tell(hand, 'back', true);
    this.hooks.revived?.(patient, a);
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
      this.walk(hand, door, 1.7, dt);
      if (!hand.walker.lost) return;
      hand.walker.reset();
      if (Math.hypot(door.x - a.x, door.z - a.z) > 3) return;
    }
    this.hooks.gone(a, t.car);
    this.traffic.embark(t, a);
    hand.walker.reset();
  }

  private walk(hand: Hand, to: Vec2, speed: number, dt: number): void {
    const next = hand.walker.next(this.grid, hand.a, to, dt);
    if (next) hand.a.goal = { x: next.x, z: next.z, speed };
  }

  private tell(hand: Hand, kind: keyof typeof LINES, now = false): void {
    if (!now && hand.say > 0) return;
    hand.say = 5 + (hand.a.id % 3);
    hand.a.say = { text: pick(LINES[kind], this.clock * 0.7 + hand.a.id), left: 2.8, loud: kind === 'fear' };
  }
}
