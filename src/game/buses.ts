import { from } from '../core/level';
import type { Vec2 } from '../core/geom';
import { mulberry32 } from '../core/rng';
import { laneEnds, Route, type RoadNet } from '../core/roads';
import type { CollisionWorld } from '../player/player';
import { BUS_DOORS, BUS_FLOOR, BUS_SEATS, createBus, type BusParts } from '../render/busModel';
import type { Materials } from '../render/materials';
import type { BusLineDef, BusNetwork, BusStopDef } from '../world/zone';
import { LINES } from './lines';
import type { NpcAgent } from './npc';
import { workerId } from './persona';
import type { PlayerBody, RoadUser, Traffic, TrafficCar } from './traffic';
import type { StopNews } from './stopTalk';
import { Schedule, type Trip } from './schedule';
import { FIRST_BUS, inService, LAST_BUS } from './timetable';
import { Vehicle, type Struck, type VehicleInput } from './vehicle';

const HALF = 1.27;
const BASE = 5.9;
/** Hueco que deja con el bordillo y con el poste por delante de la puerta. */
const KERB_GAP = 0.35;
const POLE_M = 0.6;
/** Metros en los que se arrima a la parada, o se aparta de ella. */
const EASE_M = 13;
const DOOR_S = 0.9;
const DWELL_S = 7;
const MOST_DWELL_S = 20;
const AISLE_SPEED = 1.15;
/** Segundos durante los que se comenta que se acaba de ir. */
const JUST_S = 25;
/**
 * Metros al jugador: hasta dónde se traen a la calle los que vienen por el horario, desde dónde pueden aparecer aunque se
 * mire hacia allí, y a los que vuelven al papel, sin que se note o en cualquier caso.
 */
const NEAR_M = 26;
const OPEN_M = 165;
const REACH_M = 240;
const KEEP_M = 135;
const LOSE_M = 290;
/** Segundos entre dos repasos del horario. */
const LOOK_S = 0.5;
const FIRST_ID = 7000;
/** Parada que no está en la red: donde se acaba el mapa. */
const LAST = -1;

/** Alguien a bordo, en ejes del autobús. */
export interface Aboard {
  x: number;
  y: number;
  z: number;
  yaw: number;
  sit: boolean;
  /** m/s por el pasillo. */
  pace: number;
}

interface Rider {
  /** `null` es el jugador. */
  agent: NpcAgent | null;
  at: Aboard;
  seat: number;
  path: Vec2[];
  /** Paradas que le quedan; −1, no se baja. */
  left: number;
  leaving: boolean;
  /** Le han robado el autobús con él dentro. */
  scared?: boolean;
}

/** Lo que ofrece un autobús con las puertas abiertas a quien espera en la parada. */
export interface Coach {
  /** Dónde ponerse para subir, o `null` si ya cierra. */
  door(): Vec2 | null;
  board(a: NpcAgent): boolean;
}

export interface BusHooks {
  hidden(x: number, z: number): boolean;
  /** Más allá no puede ir el jugador: ahí acaba su viaje. */
  outside?(x: number, z: number): boolean;
  /** Metros de calzada desde un punto hacia un rumbo. */
  kerb?(x: number, z: number, way: number): number | null;
  struck(hits: readonly Struck<NpcAgent | PlayerBody>[], bus: Vehicle): void;
  honk(bus: Vehicle): void;
  /** Se abren las puertas: devuelve cuántos vienen a subir. */
  opened(stop: number, coach: Coach): number;
  /** Alguien se ha bajado en ese punto. */
  alight(a: NpcAgent, at: Vec2, face: number): void;
  /** Viajeros que ya venían dentro: quiénes son. */
  stranger(): number;
  /** El autobús se retira con esta gente dentro. */
  gone(a: NpcAgent): void;
  /** Suenan las puertas. */
  doors?(bus: Vehicle, open: boolean): void;
  /** Sale corriendo de un autobús robado. */
  fled?(a: NpcAgent, face: number): void;
  /** Alguien de dentro ha avisado a la policía. */
  called?(bus: Bus): void;
  /** Vuelve a estar libre para otra línea. */
  retired?(bus: Bus): void;
  /** El jugador ha bajado, o no le queda más remedio. */
  dropped(at: Vec2): void;
}

/** Autobús: va por su línea como por raíles, con el eje delantero en el carril y el trasero siguiéndolo. */
export class Bus extends Vehicle {
  readonly parts: BusParts;
  line: BusLineDef;
  route: Route;
  /** Metros recorridos por el eje delantero y longitud del recorrido. */
  s = 0;
  total = 0;
  /** Paradas del recorrido, con el punto en el que se detiene el eje delantero. */
  halts: { stop: number; s: number; shift: number }[] = [];
  next = 0;
  /** 0 cerradas, 1 abiertas. */
  open = 0;
  stage: 'run' | 'open' | 'dwell' | 'close' | 'end' = 'run';
  dwell = 0;
  coming = 0;
  /** Segundos con las puertas abiertas. */
  stay = 0;
  /** Viaje del horario que está haciendo. */
  trip: Trip | null = null;
  /** Ha acabado el servicio: en la próxima parada bajan todos y se va vacío. */
  off = false;
  /** Va de vacío a las cocheras. */
  home = false;
  rear: Vec2 = { x: 0, z: 0 };
  readonly riders: Rider[] = [];
  /** Metros que se aparta del carril para no rozar con lo aparcado, y a los que va. */
  dodge = 0;
  berth = 0;
  look = 0;
  /** Lleva un rato sin poder moverse. */
  jam = 0;
  horn = 0;
  private spin = 0;
  private blinkAt = 0;

  constructor(mats: Materials, line: BusLineDef, route: Route) {
    super({ x: 0, z: 0, heading: 0 }, 'bus');
    this.line = line;
    this.route = route;
    this.seat.set(0.62, 0.02, 4.15);
    this.parts = createBus(mats);
    this.body.add(this.parts.body);
    this.root.add(this.body, ...this.parts.wheels);
  }

  /** Robado: ya no hace su línea. */
  free = false;
  /** Le han disparado a alguien de dentro: en cuanto pare, todos fuera. */
  shaken = false;
  /** Segundos que le tienen que quedar las puertas abiertas, y si las ha dejado abiertas quien conduce. */
  gate = 0;
  ajar = false;
  /** El jugador va a por el conductor: no arranca. */
  held = 0;
  /** Segundos abandonado, y hasta el próximo grito y la próxima llamada a la policía. */
  alone = 0;
  cry = 0;
  call = 0;

  /** De línea es de todos: ni se abolla. Robado sí, aunque nunca llega a arder. */
  override hurt(amount = 0): void {
    if (!this.free) return;
    super.hurt(amount);
    if (this.fuse < 0) return;
    this.fuse = -1;
    this.health = 8;
  }

  /** Se sube por la puerta de delante. */
  override entryGap(x: number, z: number): number {
    const door = this.toWorld({ x: STREET_X, z: BUS_DOORS.front });
    return Math.hypot(door.x - x, door.z - z);
  }

  override get doorAhead(): number {
    return BUS_DOORS.front;
  }

  override canEnter(x: number, z: number): boolean {
    return !this.occupied && this.entryGap(x, z) < 3;
  }

  override doorway(world: CollisionWorld): Vec2 | null {
    const spots = [[STREET_X, BUS_DOORS.front], [STREET_X - 0.3, BUS_DOORS.front - 0.7], [STREET_X, BUS_DOORS.middle], [-STREET_X, BUS_DOORS.front], [0, 6.7], [0, -6.7]] as const;
    return spots.map(([x, z]) => this.toWorld({ x, z })).find((p) => !world.collide(p.x, p.z, 0.24, 0)) ?? null;
  }

  override openDoor(_right: boolean, seconds: number): void {
    this.gate = Math.max(this.gate, seconds);
  }

  /** Lo conduce el jugador. */
  override update<T extends { x: number; z: number; active: boolean; alive?: boolean; down?: number; pin?: { y?: number } | undefined }>(dt: number, input: VehicleInput, world: CollisionWorld, pedestrians: readonly T[] = []): Struck<T>[] {
    const before = this.speed;
    const struck = super.update(dt, input, world, pedestrians);
    this.spin += (this.speed * dt) / 0.48;
    this.parts.wheels.forEach((wheel, i) => wheel.rotation.set(this.spin, i < 2 ? this.steerAngle : 0, 0));
    this.signal(dt, input.brake || Math.abs(this.speed) < Math.abs(before) - 1e-4, false);
    return struck;
  }

  /** Puertas que se abren y cierran a mano, fuera de las paradas. */
  swing(dt: number): void {
    this.gate = Math.max(0, this.gate - dt);
    const open = this.gate > 0 || this.ajar;
    this.open = Math.max(0, Math.min(1, this.open + ((open ? 1 : -1) * dt) / (DOOR_S * 0.45)));
    this.parts.doors(this.open);
  }

  /** Punto de la calle o de dentro, en el mundo. */
  toWorld(p: Vec2): Vec2 {
    const [sin, cos] = [Math.sin(this.heading), Math.cos(this.heading)];
    return { x: this.x + cos * p.x + sin * p.z, z: this.z - sin * p.x + cos * p.z };
  }

  /** Lo que se arrima al bordillo a esa altura del recorrido (negativo: hacia la derecha). */
  shiftAt(s: number): number {
    let shift = 0;
    for (const halt of this.halts) {
      const far = Math.abs(s - halt.s);
      if (far >= EASE_M) continue;
      const k = 1 - far / EASE_M;
      const smooth = Math.min(1, k * 1.25);
      shift = Math.max(shift, halt.shift * smooth * smooth * (3 - 2 * smooth));
    }
    return -shift;
  }

  /** Coloca el autobús según su eje delantero y gira ruedas y puertas. */
  follow(dt: number, world: Pick<CollisionWorld, 'groundAt'>, fresh = false): void {
    const f = this.route.at(0, this.shiftAt(this.s) + this.dodge);
    if (fresh) this.rear = { x: f.x - f.dx * BASE, z: f.z - f.dz * BASE };
    const len = Math.hypot(f.x - this.rear.x, f.z - this.rear.z) || 1;
    const dx = (f.x - this.rear.x) / len;
    const dz = (f.z - this.rear.z) / len;
    this.rear = { x: f.x - dx * BASE, z: f.z - dz * BASE };
    const heading = Math.atan2(dx, dz);
    const turn = Math.atan2(f.dx, f.dz) - heading;
    const steer = Math.max(-0.75, Math.min(0.75, Math.atan2(Math.sin(turn), Math.cos(turn))));
    this.glide(dt, { x: f.x - (dx * BASE) / 2, z: f.z - (dz * BASE) / 2, heading, steer }, this.speed, world);
    this.spin += (this.speed * dt) / 0.48;
    this.parts.wheels.forEach((wheel, i) => wheel.rotation.set(this.spin, i < 2 ? steer : 0, 0));
    this.parts.doors(this.open);
  }

  signal(dt: number, braking: boolean, blink: boolean): void {
    this.blinkAt = (this.blinkAt + dt) % 0.8;
    this.parts.lights(braking, blink && this.blinkAt < 0.42);
  }

  freeSeat(): number {
    const taken = new Set(this.riders.map((r) => r.seat));
    const free = BUS_SEATS.flatMap((_, i) => (taken.has(i) ? [] : [i]));
    return free.length === 0 ? -1 : free[(this.riders.length * 7 + this.next * 3) % free.length]!;
  }
}

/** Los que puede haber a la vista a esa hora. */
export function busesAt(hour: number): number {
  if (!inService(hour)) return 0;
  return hour < FIRST_BUS + 1 || hour >= LAST_BUS - 1 ? 2 : 4;
}

/** Fondo del número cuando no hace ninguna línea, y metros a los que deja de seguírsele camino de las cocheras. */
const OUT_OF_SERVICE = 0x5b6066;
const HOME_M = 90;

const STREET_X = -HALF - 0.45;

/**
 * Líneas de autobús de la zona. Toda la red circula por horario; a la calle solo
 * salen los que pasan cerca del jugador, en el punto en el que les toca ir, y al
 * alejarse siguen su viaje en el papel, así que da igual lo grande que sea el mapa.
 */
export class Buses {
  readonly fleet: { bus: Bus; t: TrafficCar }[] = [];
  private readonly rnd: () => number;
  readonly schedule: Schedule;
  private lastAt: Vec2 | null = null;
  /** Segundos que llevan esperando los que no han podido salir porque se les vería. */
  private readonly waiting = new Map<string, number>();
  private wait = 1;
  private hour = 12;
  private ids = 0;
  private time = 0;
  /** Última salida de cada parada. */
  private readonly departed = new Map<number, { ref: string; at: number }>();

  constructor(
    most: number,
    private readonly net: RoadNet,
    private readonly network: BusNetwork,
    private readonly traffic: Traffic,
    private readonly world: CollisionWorld,
    mats: Materials,
    private readonly hooks: BusHooks,
    seed = 21,
  ) {
    this.rnd = mulberry32(seed);
    this.schedule = new Schedule(net, network);
    if (network.lines.length === 0) return;
    for (let i = 0; i < most; i += 1) {
      const bus = new Bus(mats, network.lines[0]!, new Route(net, 0, this.rnd));
      this.fleet.push({ bus, t: traffic.enlist(bus) });
    }
  }

  get running(): Bus[] {
    return this.fleet.filter((f) => f.t.out).map((f) => f.bus);
  }

  /** Conductores y viajeros, para dibujarlos. */
  get people(): NpcAgent[] {
    return this.fleet.flatMap(({ bus, t }) => (t.out ? bus.riders.flatMap((r) => r.agent ?? []) : []));
  }

  stopOf(i: number): BusStopDef {
    return this.network.stops[i]!;
  }

  /** Próxima parada de un autobús. */
  nextStop(bus: Bus): BusStopDef | null {
    const halt = bus.halts[bus.next];
    return halt && halt.stop !== LAST ? this.stopOf(halt.stop) : null;
  }

  /** Lo que se sabe en una parada: cuál viene, cuánto le falta y cuál acaba de irse. */
  news(stop: number): StopNews {
    let next: StopNews['next'] = null;
    for (const bus of this.running) {
      if (bus.off || bus.free) continue;
      for (let i = bus.next; i < bus.halts.length; i += 1) {
        const halt = bus.halts[i]!;
        // En la que está cerrando ya no cuenta.
        if (halt.stop !== stop || (i === bus.next && bus.stage === 'close')) continue;
        const seconds = i === bus.next && bus.stage !== 'run' ? 0 : (halt.s - bus.s) / 5.5 + (i - bus.next) * (DWELL_S + 4);
        if (!next || seconds < next.seconds) next = { ref: bus.line.ref, seconds };
        break;
      }
    }
    // Y los que aún no se ven, por el horario.
    const best = new Map<string, number>();
    const seen = this.running.flatMap((b) => b.trip ?? []);
    for (const { ref, seconds } of [...(next ? [next] : []), ...this.schedule.arrivals(stop, this.hour, seen)]) best.set(ref, Math.min(seconds, best.get(ref) ?? Infinity));
    const coming = [...best].map(([ref, seconds]) => ({ ref, seconds })).sort((a, b) => a.seconds - b.seconds);
    next = coming[0] ?? null;
    const gone = this.departed.get(stop);
    return { lines: this.stopOf(stop).lines, next, coming, gone: gone && this.time - gone.at < JUST_S ? gone.ref : null };
  }

  // -------------------------------------------------------------- recorridos

  /** Pone en marcha un autobús de una línea a cierta altura del recorrido. */
  launch(index: number, line: BusLineDef, path: number, s: number): boolean {
    const { bus, t } = this.fleet[index]!;
    const { links, stops } = line.paths[path]!;
    const lengths = links.map((l) => this.lengthOf(l));
    let first = 0;
    let left = s;
    while (first < links.length - 1 && left > lengths[first]!) {
      left -= lengths[first]!;
      first += 1;
    }
    bus.route = new Route(this.net, links[first]!, this.rnd, links.slice(first + 1));
    bus.route.travel(left);
    bus.line = line;
    bus.trip = null;
    bus.s = s;
    bus.total = lengths.reduce((n, l) => n + l, 0);
    bus.halts = [];
    let base = 0;
    const pending = [...stops];
    links.forEach((link, i) => {
      while (pending.length > 0 && this.stopOf(pending[0]!).link === link) {
        const stop = pending.shift()!;
        const def = this.stopOf(stop);
        // El poste queda junto a la puerta de delante.
        const at = Math.min(bus.total - 0.5, base + def.along - (BUS_DOORS.front - BASE / 2) - POLE_M);
        if (at > s + EASE_M + 2) bus.halts.push({ stop, s: at, shift: Math.max(0, def.kerb - HALF - KERB_GAP) });
      }
      base += lengths[i]!;
    });
    Object.assign(bus, { next: 0, open: 0, stage: 'run', dwell: 0, coming: 0, jam: 0, dodge: 0, berth: 0, look: 0, stay: 0, off: false, home: false, speed: 5, free: false, shaken: false, gate: 0, ajar: false, held: 0, alone: 0, health: 100, occupied: false, boarding: false });
    bus.riders.length = 0;
    const driver = this.person(workerId('conductor', (this.ids += 1)));
    driver.seat = bus;
    Object.assign(t, { out: true, driver, route: bus.route, hold: 0, side: 0, red: false });
    for (let n = 2 + Math.floor(this.rnd() * 5); n > 0; n -= 1) {
      const agent = this.person(this.hooks.stranger());
      const seat = bus.freeSeat();
      const { x, z } = BUS_SEATS[seat]!;
      bus.riders.push({ agent, seat, at: { x, y: BUS_FLOOR, z, yaw: 0, sit: true, pace: 0 }, path: [], left: this.rnd() < 0.5 ? 1 + Math.floor(this.rnd() * 2) : -1, leaving: false });
      Object.assign(agent, { seat: bus, aboard: bus.riders.at(-1)!.at });
    }
    bus.parts.show(line.ref, line.name, line.color);
    bus.parts.roof.visible = true;
    bus.root.visible = true;
    bus.follow(1, this.world, true);
    bus.settle(this.world);
    return true;
  }

  private person(who: number): NpcAgent {
    this.ids += 1;
    return {
      id: FIRST_ID + this.ids, active: true, alive: true, health: 100, role: 'civilian', x: 0, z: 0, y: 0, floor: 0, speed: 1.4, behavior: 'patrol',
      waypoints: [], waypointIndex: 0, down: 0, panic: 0, dead: 0, who, led: true,
    };
  }

  private lengthOf(link: number): number {
    const [a, b] = laneEnds(this.net, link);
    return Math.hypot(b.x - a.x, b.z - a.z);
  }

  /** Saca a la calle los que según el horario van por aquí cerca. */
  private dispatch(player: Vec2, hour: number, dt: number): void {
    // Recién llegado de golpe, ya están en la calle.
    const jumped = !this.lastAt || Math.hypot(this.lastAt.x - player.x, this.lastAt.z - player.z) > 60;
    this.lastAt = { x: player.x, z: player.z };
    const out = new Set(this.running.flatMap((b) => (b.trip ? `${b.trip.service}:${b.trip.number}` : [])));
    for (const { trip, s } of this.schedule.running(hour)) {
      if (out.has(`${trip.service}:${trip.number}`)) continue;
      const p = this.schedule.where(trip, s);
      const far = Math.hypot(p.x - player.x, p.z - player.z);
      if (far > REACH_M) continue;
      const { total, line, path } = this.schedule.services[trip.service]!;
      if (s < 7 || s > total - 40) continue;
      const idle = this.fleet.findIndex((f) => !f.t.out);
      const [sin, cos] = [Math.sin(p.heading), Math.cos(p.heading)];
      // De punta a punta: mide doce metros.
      const key = `${trip.service}:${trip.number}`;
      const waited = this.waiting.get(key) ?? 0;
      const ready = idle >= 0 && this.running.length < busesAt(hour) && far > NEAR_M && this.clear(p)
        && (jumped || far > OPEN_M - waited * 4 || [-6, 0, 6].every((d) => this.hooks.hidden(p.x + sin * d, p.z + cos * d)));
      // Mientras no pueda salir espera ahí: nunca pasa por delante sin que se le vea.
      if (!ready) {
        if (far < OPEN_M) {
          this.schedule.hold(trip, dt);
          // Con sitio para él, cuanto más espera, más de cerca se le deja salir.
          if (idle >= 0) this.waiting.set(key, Math.min(18, waited + dt));
        }
        continue;
      }
      this.waiting.delete(key);
      this.launch(idle, line, path, s);
      this.fleet[idle]!.bus.trip = trip;
    }
  }

  private clear(p: Vec2): boolean {
    return !this.traffic.cars.some((t) => t.out && Math.hypot(t.car.x - p.x, t.car.z - p.z) < 14);
  }

  /** Nadie lo ve de punta a punta. */
  private unseen(bus: Bus): boolean {
    return [-4.5, 0, 4.5].every((z) => {
      const p = bus.toWorld({ x: 0, z });
      return this.hooks.hidden(p.x, p.z);
    });
  }

  /** Acabado el servicio y sin nadie dentro, pone «FS» y se va a las cocheras. */
  private goHome(bus: Bus): void {
    bus.home = true;
    bus.parts.show('FS', 'FUERA DE SERVICIO', OUT_OF_SERVICE);
    const left = this.network.depot === undefined ? null : bus.route.divert(this.network.depot);
    if (left !== null) Object.assign(bus, { halts: [], next: 0, total: bus.s + left });
  }

  private retire({ bus, t }: { bus: Bus; t: TrafficCar }): void {
    if (bus.trip) {
      if (bus.free || bus.off || bus.stage === 'end') this.schedule.drop(bus.trip);
      else this.schedule.resume(bus.trip, bus.s);
      bus.trip = null;
    }
    for (const { agent } of bus.riders) {
      if (!agent) continue;
      Object.assign(agent, { seat: undefined, aboard: undefined, active: false });
      this.hooks.gone(agent);
    }
    bus.riders.length = 0;
    bus.root.visible = false;
    Object.assign(t, { out: false, driver: null });
    this.hooks.retired?.(bus);
  }

  // ----------------------------------------------------------------- a bordo

  /** Punto de la acera junto a la puerta de delante, si está abierta. */
  doorOf(bus: Bus): Vec2 | null {
    return bus.stage === 'dwell' && bus.open >= 1 ? bus.toWorld({ x: STREET_X, z: BUS_DOORS.front }) : null;
  }

  /** Autobús al que puede subir quien esté en ese punto. */
  at(x: number, z: number): Bus | null {
    return this.running.find((bus) => {
      const door = bus.off || bus.free ? null : this.doorOf(bus);
      return door !== null && Math.hypot(door.x - x, door.z - z) < 1.9;
    }) ?? null;
  }

  /** Sube alguien; el jugador es `null`. */
  board(bus: Bus, agent: NpcAgent | null): Aboard | null {
    const seat = bus.freeSeat();
    if (seat < 0 || bus.off || !this.doorOf(bus)) return null;
    const { x, z } = BUS_SEATS[seat]!;
    const at: Aboard = { x: STREET_X, y: 0, z: BUS_DOORS.front, yaw: Math.PI / 2, sit: false, pace: 0 };
    const stops = bus.halts.length - bus.next - 1;
    bus.riders.push({ agent, seat, at, path: [{ x: -0.75, z: BUS_DOORS.front }, { x: 0, z: 4.1 }, { x: 0, z }, { x, z }], left: agent && stops > 0 ? 1 + Math.floor(this.rnd() * stops) : -1, leaving: false });
    if (agent) Object.assign(agent, { seat: bus, aboard: at, goal: undefined, face: undefined, look: undefined, gesture: undefined, base: undefined, pin: undefined });
    bus.dwell = Math.max(bus.dwell, 1.6);
    return at;
  }

  /** Con el jugador dentro, la línea acaba antes de salirse del mapa. */
  private shorten(bus: Bus): void {
    const { outside, kerb } = this.hooks;
    if (!outside) return;
    for (let s = 0; s < bus.route.known; s += 3) {
      const p = bus.route.at(s + 6);
      if (!outside(p.x, p.z)) continue;
      if (s < 12 || bus.halts.some((h) => Math.abs(h.s - bus.s - s) < 1)) return;
      const way = Math.atan2(p.dx, p.dz);
      const at = bus.route.at(s);
      const width = kerb?.(at.x, at.z, way - Math.PI / 2) ?? null;
      bus.halts = [...bus.halts.filter((h) => h.s < bus.s + s - EASE_M), { stop: LAST, s: bus.s + s, shift: width === null ? 0 : Math.max(0, width - HALF - KERB_GAP) }];
      return;
    }
  }

  /** El jugador ha sacado al conductor: se acabó la línea y cunde el pánico. */
  seize(bus: Bus): void {
    const entry = this.fleet.find((f) => f.bus === bus);
    if (!entry || bus.free) return;
    Object.assign(bus, { free: true, stage: 'run', speed: 0, halts: [], next: 0, dodge: 0, cry: 0.3, call: 9, alone: 0, ajar: true });
    Object.assign(entry.t, { hold: 0, red: false, side: 0 });
    for (const rider of bus.riders) {
      rider.scared = true;
      if (rider.agent) rider.agent.mood = 'afraid';
    }
  }

  /** Han disparado a alguien de dentro: se detiene, y al parar abre y salen todos huyendo. */
  shotAt(bus: Bus): void {
    if (!bus.free) bus.shaken = true;
  }

  /** Abre o cierra las puertas del autobús robado. */
  toggleDoors(bus: Bus): boolean {
    bus.ajar = !bus.ajar;
    this.hooks.doors?.(bus, bus.ajar);
    return bus.ajar;
  }

  /** Robado: quien pueda se escapa, y quien no, se encoge en su asiento. */
  private hijacked(bus: Bus, dt: number, player: Vec2): void {
    const still = Math.abs(bus.speed) < 0.4;
    if (!bus.occupied) {
      bus.rest(dt);
      bus.signal(dt, false, false);
      if (!bus.boarding) bus.ajar = true;
    } else if (Math.abs(bus.speed) > 1 && bus.ajar) this.toggleDoors(bus);
    bus.alone = bus.occupied || bus.boarding ? 0 : bus.alone + dt;
    bus.parts.roof.visible = !bus.occupied;
    bus.swing(dt);
    const trapped = bus.riders.filter((r) => r.agent?.alive);
    if (trapped.length === 0) return;
    const out = bus.open >= 1 && still;
    for (const rider of trapped) {
      const agent = rider.agent!;
      agent.mood = 'afraid';
      if (out && !rider.leaving) this.stand(bus, rider);
      agent.gesture = rider.at.pace > 0 ? undefined : rider.at.sit ? (agent.id % 3 === 0 ? 'handsup' : 'huddle') : 'handsup';
    }
    bus.cry -= dt;
    const hit = bus.crash > 1.5;
    if (bus.cry <= 0 || (hit && bus.cry < 2.5)) {
      const near = Math.hypot(bus.x - player.x, bus.z - player.z) < 40;
      const quiet = trapped.filter((r) => !r.agent!.say);
      const who = quiet[Math.floor(this.rnd() * quiet.length)]?.agent;
      const lines = LINES[hit ? 'busCrash' : still && !out ? 'busShut' : 'busStolen'];
      if (who && near) who.say = { text: lines[Math.floor(this.rnd() * lines.length)]!, left: 2.2, loud: true };
      bus.cry = hit ? 3 : 0.9 + this.rnd() * 1.8;
    }
    // Siempre hay alguno con el móvil.
    bus.call -= dt;
    if (bus.call <= 0) {
      bus.call = 14;
      this.hooks.called?.(bus);
    }
  }

  /** El jugador se levanta para bajar; `false` si las puertas están cerradas. */
  leave(bus: Bus): boolean {
    const rider = bus.riders.find((r) => r.agent === null);
    if (!rider || (bus.stage !== 'dwell' && bus.stage !== 'end') || bus.open < 1 || rider.leaving) return false;
    this.stand(bus, rider);
    return true;
  }

  /** Saca al jugador de golpe, sin animación. */
  drop(bus: Bus): void {
    const i = bus.riders.findIndex((r) => r.agent === null);
    if (i >= 0) bus.riders.splice(i, 1);
    bus.parts.roof.visible = true;
  }

  private stand(bus: Bus, rider: Rider): void {
    const { at } = rider;
    if (rider.agent && !rider.agent.alive) return;
    at.sit = false;
    rider.leaving = true;
    rider.path = [{ x: 0, z: at.z }, { x: 0, z: BUS_DOORS.middle }, { x: -0.75, z: BUS_DOORS.middle }, { x: STREET_X - 0.1, z: BUS_DOORS.middle }];
    bus.dwell = Math.max(bus.dwell, 3);
  }

  private moveRiders(bus: Bus, dt: number, near: boolean): void {
    for (const rider of [...bus.riders]) {
      const { at, path, agent } = rider;
      const dead = agent !== null && !agent.alive;
      const goal = dead ? undefined : path[0];
      at.pace = 0;
      if (goal) {
        // De uno en uno por la puerta: el que va detrás espera.
        const queued = bus.riders.some((o) => o !== rider && o.agent?.alive !== false && o.path.length > 0 && o.leaving === rider.leaving && o.path.length <= path.length && Math.hypot(o.at.x - at.x, o.at.z - at.z) < 0.5 && bus.riders.indexOf(o) < bus.riders.indexOf(rider));
        const far = Math.hypot(goal.x - at.x, goal.z - at.z);
        // Robado, si se cierran las puertas se queda dentro.
        const shut = bus.free && goal.x < -0.8 && at.x > -0.8 && (bus.open < 1 || Math.abs(bus.speed) > 0.4);
        if (!queued && !shut && far > 1e-3) {
          const pace = rider.scared ? AISLE_SPEED * 2 : AISLE_SPEED;
          const step = Math.min(far, pace * dt);
          at.x += ((goal.x - at.x) / far) * step;
          at.z += ((goal.z - at.z) / far) * step;
          const turn = Math.atan2(goal.x - at.x, goal.z - at.z) - at.yaw;
          if (far > step) at.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-10 * dt));
          at.pace = pace;
        }
        if (Math.hypot(goal.x - at.x, goal.z - at.z) < 0.03) path.shift();
        // El escalón, de la acera al piso.
        at.y = BUS_FLOOR * Math.max(0, Math.min(1, (at.x - STREET_X) / 0.55));
        if (path.length === 0) {
          if (rider.leaving) {
            this.getOff(bus, rider);
            continue;
          }
          at.sit = true;
          at.yaw = 0;
        }
      }
      if (agent) {
        const p = bus.toWorld(at);
        Object.assign(agent, { x: p.x, z: p.z, y: bus.y + at.y, active: near });
        if (agent.say && (agent.say.left -= dt) <= 0) agent.say = undefined;
      }
    }
  }

  private getOff(bus: Bus, rider: Rider): void {
    bus.riders.splice(bus.riders.indexOf(rider), 1);
    let at = bus.toWorld({ x: STREET_X - 0.1, z: BUS_DOORS.middle });
    for (const x of [0, -0.4, -0.8, -1.3]) {
      const p = bus.toWorld({ x: STREET_X - 0.1 + x, z: BUS_DOORS.middle });
      if (this.world.collide(p.x, p.z, 0.27, 0)) continue;
      at = p;
      break;
    }
    const { agent } = rider;
    if (!agent) {
      bus.parts.roof.visible = true;
      this.hooks.dropped(at);
      return;
    }
    Object.assign(agent, { x: at.x, z: at.z, y: this.world.groundAt(at.x, at.z), seat: undefined, aboard: undefined, active: true, waypoints: [at] });
    if (rider.scared && this.hooks.fled) this.hooks.fled(agent, bus.heading - Math.PI / 2);
    else this.hooks.alight(agent, at, bus.heading - Math.PI / 2);
  }

  // ------------------------------------------------------------------ marcha

  update(dt: number, hour: number, people: readonly NpcAgent[], player: RoadUser): void {
    if (dt <= 0) return;
    this.time += dt;
    this.hour = hour;
    this.schedule.advance(dt);
    this.wait -= dt;
    if (this.wait <= 0) {
      this.wait = LOOK_S;
      this.dispatch(player, hour, LOOK_S);
      if (this.waiting.size > 60) this.waiting.clear();
      this.schedule.tidy();
    }
    for (const entry of this.fleet) {
      if (!entry.t.out) continue;
      const { bus } = entry;
      const far = Math.hypot(bus.x - player.x, bus.z - player.z);
      const mine = bus.riders.some((r) => r.agent === null);
      if (bus.free) {
        if (!bus.occupied && !bus.boarding && (far > LOSE_M || (far > KEEP_M && this.unseen(bus)) || (bus.alone > 40 && bus.riders.length === 0 && far > 30 && this.unseen(bus)))) this.retire(entry);
        else {
          this.hijacked(bus, dt, player);
          this.moveRiders(bus, dt, far < 55);
          if (entry.t.driver) Object.assign(entry.t.driver, { x: bus.x, z: bus.z, y: bus.y, active: far < 55, say: undefined });
        }
        continue;
      }
      bus.held = Math.max(0, bus.held - dt);
      if (bus.stage === 'run' && (bus.open > 0 || bus.gate > 0)) bus.swing(dt);
      const over = (bus.stage === 'end' && bus.dwell <= 0) || (bus.off && bus.riders.length === 0 && bus.stage === 'run' && far > HOME_M);
      if (!mine && (far > LOSE_M || ((far > KEEP_M || over || bus.jam > 45) && this.unseen(bus)))) {
        this.retire(entry);
        continue;
      }
      if (!inService(hour) && !bus.off) {
        bus.off = true;
        // Vacío no tiene a quién dejar: se retira sin parar más.
        if (bus.stage === 'run' && bus.riders.length === 0) bus.halts.length = bus.next;
      }
      if (bus.off && !bus.home && !mine && bus.riders.length === 0 && bus.stage === 'run' && Math.abs(bus.shiftAt(bus.s)) < 0.03) this.goHome(bus);
      if (mine && bus.stage === 'run' && bus.halts.at(-1)?.stop !== LAST) this.shorten(bus);
      from(bus.y, () => this.drive(entry, dt, people, player));
      this.moveRiders(bus, dt, far < 55);
      const { driver } = entry.t;
      if (bus.shaken && bus.speed === 0) {
        if (driver?.alive) this.traffic.evict(bus);
        this.seize(bus);
        continue;
      }
      if (driver) {
        Object.assign(driver, { x: bus.x, z: bus.z, y: bus.y, active: far < 55 });
        if (driver.say && (driver.say.left -= dt) <= 0) driver.say = undefined;
      }
    }
  }

  private drive({ bus, t }: { bus: Bus; t: TrafficCar }, dt: number, people: readonly NpcAgent[], player: RoadUser): void {
    if (bus.stage !== 'run') this.atStop(bus, t, dt);
    const halt = bus.halts[bus.next];
    const left = halt ? halt.s - bus.s : Infinity;
    let target = 0;
    if (bus.stage === 'run') {
      this.sidestep(bus, dt);
      t.side = bus.shiftAt(bus.s) + bus.dodge;
      const limits = this.traffic.pace(t, people, player, { cruise: Math.min(9, bus.route.speed) * 0.92, corner: 2.7, margin: 1.4 });
      target = Math.min(limits.target, Math.sqrt(2 * 1.5 * Math.max(0, left)) + 0.12);
      // Con una sirena detrás se para donde quepa el otro; en la parada, no arranca.
      if (this.traffic.listen(t, dt) === 'stop' || this.brushing(bus) || bus.held > 0 || bus.open > 0 || bus.shaken) target = 0;
      if (target < 0.3 && left > 0.5) {
        bus.jam = t.red ? 0 : bus.jam + dt;
        // Si no puede salir, deja que lo rodeen: a veces se esperan el uno al otro.
        t.hold = bus.jam > 3 ? 2 : 0;
        bus.horn -= dt;
        if (limits.alive && !t.red && bus.jam > 3 && bus.horn <= 0) {
          bus.horn = 6 + this.rnd() * 4;
          this.hooks.honk(bus);
        }
      } else {
        bus.jam = 0;
        t.hold = 0;
      }
    }
    const before = bus.speed;
    // Frena con suavidad, salvo que se le crucen.
    bus.speed += Math.max(-(target < 0.2 && bus.speed > 1 ? 6 : 3.4) * dt, Math.min(1.15 * dt, target - bus.speed));
    if (bus.speed < 0.02 && target === 0) bus.speed = 0;
    if (target === 0 && bus.speed < 1.5 && this.brushing(bus)) bus.speed = 0;
    const step = Math.min(bus.speed * dt, Math.max(0, left));
    bus.s += step;
    if (!bus.route.travel(step) && bus.stage === 'run') Object.assign(bus, { stage: 'end', speed: 0, dwell: 6 });
    bus.follow(dt, this.world);
    bus.signal(dt, bus.speed < before - 0.4 * dt || bus.speed === 0, bus.stage !== 'run' || left < 24);
    if (bus.stage === 'run' && left < 0.06) {
      Object.assign(bus, { stage: 'open', speed: 0, dwell: 0 });
      this.hooks.doors?.(bus, true);
    }
    if (bus.speed > 0.2) {
      const body: PlayerBody = { id: -1, x: player.x, z: player.z, active: player.onFoot };
      const hits = bus.strike<NpcAgent | PlayerBody>([...people, body]);
      if (hits.length > 0) this.hooks.struck(hits, bus);
    }
  }

  /** Si sigue, roza a un coche con alguien dentro: lo deja pasar. */
  private brushing(bus: Bus): boolean {
    const ahead = 0.3 + bus.speed * 0.35;
    return this.traffic.cars.some(({ car, out, driver }) => {
      if (car === bus || !out || !(driver || car.occupied) || Math.hypot(car.x - bus.x, car.z - bus.z) > 10) return false;
      const deep = bus.overlap(car, ahead);
      return deep > 0 && deep > bus.overlap(car) + 0.01;
    });
  }

  /** Se separa lo justo de los coches aparcados que asoman a su carril. */
  private sidestep(bus: Bus, dt: number): void {
    bus.look -= dt;
    if (bus.look <= 0) {
      bus.look = 0.35;
      const parked = this.traffic.cars.filter((o) => o.out && !o.bus && Math.abs(o.car.speed) < 0.2 && (!o.driver || o.stage !== 'drive') && Math.hypot(o.car.x - bus.x, o.car.z - bus.z) < 24);
      let [left, right] = [0, 0];
      for (const { car } of parked) {
        for (let s = -BASE; s < 15; s += 1.5) {
          const p = bus.route.at(s, bus.shiftAt(bus.s + s));
          for (const k of car.bulk.spine) {
            const dx = car.x + Math.sin(car.heading) * k - p.x;
            const dz = car.z + Math.cos(car.heading) * k - p.z;
            if (Math.abs(dx * p.dx + dz * p.dz) > 0.8) continue;
            // Positivo, a la izquierda del autobús.
            const side = dx * p.dz - dz * p.dx;
            const need = HALF + car.bulk.half + 0.18 - Math.abs(side);
            // Lo que está en medio no se esquiva: se espera.
            if (need <= 0 || Math.abs(side) < 1.1) continue;
            if (side > 0) right = Math.max(right, need);
            else left = Math.max(left, need);
          }
        }
      }
      bus.berth = Math.min(1.1, left) - Math.min(1.1, right);
    }
    const rate = Math.min(0.55, Math.abs(bus.speed) * 0.3 + 0.05) * dt;
    bus.dodge += Math.max(-rate, Math.min(rate, bus.berth - bus.dodge));
  }

  /** Alguien lo está adelantando: no arranca hasta que pasa. */
  private overtaken(bus: Bus): boolean {
    const [sin, cos] = [Math.sin(bus.heading), Math.cos(bus.heading)];
    return this.traffic.cars.some(({ car, out, bus: other }) => {
      if (!out || other || Math.abs(car.speed) < 0.3) return false;
      const [dx, dz] = [car.x - bus.x, car.z - bus.z];
      const side = dx * cos - dz * sin;
      const along = dx * sin + dz * cos;
      return side > 0.5 && side < 5 && along > -11 && along < 11 && Math.sin(car.heading) * sin + Math.cos(car.heading) * cos > 0.5;
    });
  }

  /** Abre, espera a que suban y bajen, y cierra. */
  private atStop(bus: Bus, t: TrafficCar, dt: number): void {
    t.hold = 5;
    bus.jam = 0;
    if (bus.stage === 'open') {
      bus.open = Math.min(1, bus.open + dt / DOOR_S);
      if (bus.open < 1) return;
      Object.assign(bus, { stage: 'dwell', dwell: DWELL_S, coming: 0 });
      for (const rider of bus.riders) if (rider.agent && rider.at.sit && rider.left > 0 && (rider.left -= 1) === 0) this.stand(bus, rider);
      const { next } = bus;
      const open = (): boolean => bus.stage === 'dwell' && bus.next === next && t.out;
      const seats = BUS_SEATS.length - bus.riders.length;
      const { stop } = bus.halts[next]!;
      if (stop === LAST) this.leave(bus);
      if (bus.off) {
        // Hasta aquí: bajan todos, también el jugador, y no sube nadie.
        for (const rider of bus.riders) if (!rider.leaving) this.stand(bus, rider);
        if (bus.riders.length > 0 && t.driver) t.driver.say = { text: LINES.busEnds[Math.floor(this.rnd() * LINES.busEnds.length)]!, left: 4, loud: true };
        bus.halts.length = next + 1;
      }
      bus.coming = seats <= 0 || stop === LAST || bus.off ? 0 : this.hooks.opened(stop, {
        door: () => (open() ? this.doorOf(bus) : null),
        board: (a) => {
          if (!open()) return false;
          bus.coming -= 1;
          return this.board(bus, a) !== null;
        },
      });
      return;
    }
    if (bus.stage === 'dwell') {
      bus.dwell -= dt;
      t.red = false;
      this.linger(bus, dt);
      return;
    }
    if (bus.stage === 'end') {
      bus.dwell -= dt;
      bus.open = Math.min(1, bus.open + dt / DOOR_S);
      if (bus.open >= 1) this.leave(bus);
      return;
    }
    bus.open = Math.max(0, bus.open - dt / DOOR_S);
    bus.stay += dt;
    if (bus.open > 0 || (bus.stay < 14 && this.overtaken(bus))) return;
    bus.stay = 0;
    bus.stage = 'run';
    bus.next += 1;
    t.hold = 0;
  }

  /** Mientras haya alguien en la puerta o viniendo, no se va, hasta un límite. */
  private linger(bus: Bus, dt: number): void {
    if (bus.held > 0) return;
    bus.stay += dt;
    const moving = bus.riders.some((r) => (r.leaving || Math.abs(r.at.x) > 0.4 && r.at.z > 4) && r.path.length > 0);
    if (moving || bus.dwell > 0 || (bus.coming > 0 && bus.stay < MOST_DWELL_S)) return;
    bus.stay = 0;
    bus.stage = 'close';
    const { stop } = bus.halts[bus.next]!;
    if (stop !== LAST) this.departed.set(stop, { ref: bus.line.ref, at: this.time });
    this.hooks.doors?.(bus, false);
  }
}
