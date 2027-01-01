import { BOARD_S, DON_S, HAUL_S, PUSH } from '../core/ride';
import { blindAlley, costsTo, laneEnds, linksNear, narrow, nearestOnRoad, reverseOf, Route, type OnRoad, type RoadNet } from '../core/roads';
import { apart, from } from '../core/level';
import { mulberry32 } from '../core/rng';
import type { Vec2 } from '../core/geom';
import type { CollisionWorld } from '../player/player';
import { Bike, createVehicle } from './bike';
import { isNational, STREET_KINDS, unitKind } from './carModels';
import { LINES } from './lines';
import type { NpcAgent } from './npc';
import { personOf } from './persona';
import type { Signals } from '../core/signals';
import { road, steerLimit, WHEELBASE, type Struck, type Vehicle, type VehicleInput } from './vehicle';

/** El jugador visto por los conductores. */
export interface RoadUser {
  x: number;
  /** Su altura, por si va por un puente o por debajo. */
  y?: number;
  z: number;
  /** A pie en la calle y con vida. */
  onFoot: boolean;
  /** Encañona hacia (dirX, dirZ). */
  aiming: boolean;
  dirX: number;
  dirZ: number;
}

export interface TrafficHooks {
  honk(car: Vehicle): void;
  /** El conductor sale a la calle: deja de ir en el coche y pasa a ser un vecino más. */
  bail(driver: NpcAgent, car: Vehicle): void;
  /** Lo han matado cuando empezaba a bajarse: vuelve a ser de los de dentro. */
  stayed?(who: NpcAgent, car: Vehicle): void;
  /** Golpes a peatones y al jugador (`who.id` −1). */
  struck(hits: readonly Struck<NpcAgent | PlayerBody>[], car: Vehicle): void;
  crashed(car: Vehicle): void;
  /** ¿Puede aparecer o desaparecer un coche aquí sin que se vea? */
  hidden(x: number, z: number): boolean;
  /** ¿Está lo bastante cerca del jugador para que merezca la pena que exista? `slack` da margen a lo que ya circula. */
  inRange?(x: number, z: number, slack: boolean): boolean;
  /** El conductor se baja por su pie: ha aparcado o quiere ver un golpe. */
  alight?(driver: NpcAgent, car: Vehicle, upset: boolean): void;
  /** Vecino que se queda con un coche sin dueño. */
  claim?(car: Vehicle): NpcAgent | null;
  /** ¿Está ocupada esa plaza por un coche de adorno? */
  taken?(at: Vec2): boolean;
  /** ¿Tiene ya su modelo? Sin él sería un coche invisible con el que se choca. */
  ready?(car: Vehicle): boolean;
  /** Lleva algo dentro: no se retira de la calle aunque quede lejos. */
  kept?(car: Vehicle): boolean;
  /** Deja un coche como de fábrica. */
  renew(car: Vehicle, at: { x: number; z: number; heading: number }): void;
}

export interface PlayerBody {
  id: -1;
  x: number;
  y?: number;
  z: number;
  active: boolean;
}

/** Plaza en línea junto a un carril. */
export interface Bay extends Vec2 {
  heading: number;
  link: number;
  /** Metros desde el principio del tramo y distancia al carril (izquierda, positiva). */
  along: number;
  side: number;
  /** Sin sitio para la maniobra: quien aparca aquí no sale por su cuenta. */
  still?: boolean;
}

export type Way = 'none' | 'edge' | 'stop' | 'go';

export interface TrafficCar {
  readonly car: Vehicle;
  /** Es de un vecino: aparca, espera a su dueño y nunca se retira. */
  readonly owned: boolean;
  owner: NpcAgent | null;
  stage: 'drive' | 'parked' | 'leave' | 'park';
  /** Plaza que ocupa o a la que va; −1 si ninguna. */
  bay: number;
  /** Metros de maniobra: 0 en la plaza, `SWING` ya en el carril. */
  swing: number;
  /** Diferencia entre el sitio donde paró y el principio exacto de la maniobra. */
  off: { x: number; z: number; heading: number };
  /** Segundos de paseo que faltan antes de buscar sitio. */
  trip: number;
  /** Le han dado un golpe: para y se baja a mirarlo. */
  upset: boolean;
  /** Está en la calle; si no, espera turno fuera de la vista. */
  out: boolean;
  driver: NpcAgent | null;
  /** Número de coche patrulla, o 0. Los dirige `Patrols`. */
  readonly unit: number;
  /** Es la ambulancia: la dirige `Medics`. */
  readonly medic: boolean;
  /** Es un autobús de línea: lo lleva `Buses` y aquí solo cuenta para los demás. */
  readonly bus: boolean;
  /** Lo tiene parado un semáforo. */
  red: boolean;
  /** Compañero del agente que conduce. */
  mate: NpcAgent | null;
  /** Va con las luces y la sirena: le dejan paso. */
  siren: boolean;
  /** Tiene que detenerse donde está. */
  halt: boolean;
  /** Punto del recorrido en el que tiene que quedarse: frena para no pasarse. */
  berth: OnRoad | null;
  /** Lo que hace por la sirena que oye: arrimarse, parar o, si no caben los dos, seguir hasta donde quepan. */
  way: Way;
  /** Segundos que lleva apartado, y los que ya no hace caso por si la sirena no avanza. */
  aside: number;
  deaf: number;
  /** A quién sigue de cerca, por donde vaya; `null` si va por su carril. */
  prey: Prey | null;
  route: Route;
  /** Desvío lateral para rodear algo parado, y el que busca. */
  side: number;
  wanted: number;
  look: number;
  /** Segundos de huida que le quedan. */
  panic: number;
  /** Segundos encañonado, parado por algo y sin avanzar aunque acelera. */
  held: number;
  wait: number;
  stuck: number;
  /** Segundos que le quedan de marcha atrás. */
  back: number;
  horn: number;
  /** Desde dónde y cuánto lleva sin avanzar, y las veces que ha dado marcha atrás ahí. */
  mark: Vec2;
  jam: number;
  tries: number;
  /** Lo que se encoge para salir de un enganche con una farola o una señal; con `LOOSE` no topa con nada fijo. */
  pinch: number;
  /** Dónde se enganchó y las veces que lleva ahí: recular no es haber salido. */
  snag: { x: number; z: number; times: number } | null;
  /** Lo que lleva girado en el mismo enlace, el enlace y el último rumbo: así se nota si da vueltas sin llegar al carril. */
  spun: number;
  lane: number;
  faced: number;
  /** Segundos durante los que rodea a quien no se aparta. */
  round: number;
  /** Segundos abandonado. */
  left: number;
  nerve: number;
  /** Segundos que se queda parado mientras alguien sube. */
  hold: number;
  /** Veces que ha intentado rodear al jugador, y segundos de embestida. */
  rounds: number;
  ram: number;
  /** A quién espera para seguir, y si es solo por cortesía en un cruce. */
  waits: TrafficCar | null;
  polite: boolean;
  /** Segundos que lleva en un corro en el que todos se esperan. */
  knot: number;
  /** A quién deja pasar tras echarse atrás, y segundos que le quedan de espera. */
  cede: TrafficCar | null;
  ceding: number;
  /** Segundos durante los que pasa el cruce sin ceder. */
  first: number;
}

/** Vehículo o persona a la que persigue una patrulla. */
export interface Prey extends Vec2 {
  vx: number;
  vz: number;
  /** Lo toca por detrás para que pierda el control. */
  ram: boolean;
  /** Si no es a él sino a un punto de su rastro, la velocidad a la que se va. */
  haste?: number;
}

/** Media anchura con la que circula un turismo. */
const HALF = 0.95;
/** A cuántos metros del cruce se espera para ceder el paso. */
const YIELD_LINE = 5.5;
/** Un tramo más corto no da para parar dentro. */
const SHORT_LINK = 8;
/** Llegada a un cruce: tramo, el que sigue si se sabe, y metros que faltan. */
interface Approach { link: number; next: number | undefined; left: number }
/** Lo que espera a que alguien se aparte antes de rodearlo, y lo que tarda en darse por bloqueado. */
const PATIENCE_S = 12;
const JAM_S = 25;
/** Lo que aguanta detrás de un coche averiado o sin conductor antes de maniobrar. */
const STALLED_S = 6;
/** Lo que tardan dos que se cierran el paso en deshacer el nudo, y lo que espera quien se aparta. */
const KNOT_S = 2.2;
const CEDE_S = 7;
/** Marcha atrás más corta que sirve de algo, y la más larga, en metros. */
const BACK_LEAST = 0.8;
const BACK_MOST = 6;
/** Mal genio a partir del cual embiste a quien no se aparta, y a qué velocidad. */
const RAM_NERVE = 0.6;
const RAM_SPEED = 6;
const COMFORT_BRAKE = 3.5;
/** Lo que cede de ancho en cada intento fallido contra algo fijo; agotados, deja de topar. */
const PINCH = [0, 0.2, 0.5] as const;
const LOOSE = Infinity;
/** Lo que tiene que dejar atrás el enganche para darlo por salvado. */
const PAST_M = 3;
/** Giro en un mismo enlace que solo se da rondando un punto al que no llega. */
const ORBIT = 4.5;
/** Lo que se deja libre detrás de una ambulancia que atiende: la camilla y quien la empuja. */
const BED_ROOM = [0.9, 1.75, 2.6] as const;
const BED_HALF = 0.85;
/** Alguien o algo del rescate en la calle: lo que ocupa y lo que se le deja alrededor. */
export interface Rescue {
  x: number;
  z: number;
  r: number;
  keep: number;
}
/** Lo que avanza de lado por cada metro al cambiar de carril. */
const DRIFT = 0.45;
/** Al llegar a donde se queda, algo menos: con prisa, pero sin pasarse. */
const BERTH_BRAKE = 2.6;
/** Metros que recorre el eje trasero al entrar o salir de una plaza en línea, y a qué paso. */
export const SWING = 6.2;
const SWING_SPEED = 1.5;
const PANIC_SPEED = 9;
const SIREN_SPEED = 14.5;
/** A cuántos metros se empieza a hacer sitio a una sirena, y a cuántos hay que estar ya parado a un lado. */
const HEAR_M = 60;
const ASIDE_M = 32;
/** Lo que se espera apartado a quien no acaba de llegar. */
const ASIDE_S = 14;
/** Lo más que corre una patrulla detrás de alguien (m/s), y el agarre que se permite apurar. */
export const HUNT_MS = 42;
const HUNT_GRIP = 7;

/** Gas para ir a `target` m/s: por la ciudad se conduce a medio gas, y solo pisa quien necesita correr. */
function pedal(car: Vehicle, target: number, steer: number, brake: boolean): VehicleInput {
  const room = 1 - 0.32 * Math.abs(steer);
  const top = Math.max((target > 6.5 ? 11 : 7) * car.model.top, target > 11 ? target / room : 0);
  return { throttle: brake ? 0 : clamp(target / (top * room), 0, 1), steer, brake, top };
}
const ABANDON_S = 35;
/** Al bajarse, hasta que le falta esta parte del gesto sigue en el asiento. */
const SEATED_P = 0.6;
const SIDES = [0, 1, -1, 1.7, -1.7, 2.4, -2.4, 3, -3] as const;
/** Metros hasta donde hay que esperar, y a quién. */
interface Turn { room: number; by: TrafficCar | null }
const OPEN: Turn = { room: Infinity, by: null };
/** Sin esperar a nadie. */
const FREE = { way: 'none', aside: 0, deaf: 0, waits: null, polite: false, knot: 0, cede: null, ceding: 0, first: 0, berth: null, pinch: 0, snag: null, spun: 0, lane: -1, faced: 0 } as const;
/** Conductores: identificadores y personas aparte de los vecinos a pie. */
const FIRST_ID = 5000;

/**
 * Metros del punto del recorrido en el que va el vehículo hasta su parachoques:
 * un coche se mide desde el centro; el autobús, que va sobre raíles, desde el eje delantero.
 */
/** Lo que tarda en ponerse el casco quien coge una moto. */
const donning = (car: Vehicle): number => (car instanceof Bike && car.spare ? DON_S : 0);
const noseOf = (car: Vehicle): number => (car.kind === 'bus' ? car.bulk.nose - car.bulk.base / 2 : car.bulk.nose);

/** Hasta dónde se busca la calle de una plaza en batería. */
const LOT_M = 60;

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** Encaja una plaza en el tramo de calle que tiene al lado, o `null` si no hay ninguno. */
export function bayOf(net: RoadNet, at: Vec2 & { heading: number }): Bay | null {
  let best: Bay | null = null;
  for (const link of linksNear(net, at, 9)) {
    const [a, b] = laneEnds(net, link);
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const dx = (b.x - a.x) / length;
    const dz = (b.z - a.z) / length;
    if (dx * Math.sin(at.heading) + dz * Math.cos(at.heading) < 0.97) continue;
    const along = (at.x - a.x) * dx + (at.z - a.z) * dz;
    const side = (at.x - a.x) * dz - (at.z - a.z) * dx;
    if (along < 0 || along > length || Math.abs(side) < 1.9 || Math.abs(side) > 9 || (best && Math.abs(side) >= Math.abs(best.side))) continue;
    // En un tramo corto o en curva, o lejos del carril, no hay sitio para la maniobra: el coche se queda aparcado.
    best = { x: at.x, z: at.z, heading: Math.atan2(dx, dz), link, along, side, still: along < 3 || along + SWING > length - 3 || Math.abs(side) > 3.1 };
  }
  return best ?? lotOf(net, at);
}

/** Plaza en batería o de un aparcamiento: cuelga de la calle más próxima, pero el coche no sale de ella solo. */
function lotOf(net: RoadNet, at: Vec2 & { heading: number }): Bay | null {
  let best: Bay | null = null;
  let near = LOT_M;
  for (const link of linksNear(net, at, LOT_M)) {
    const [a, b] = laneEnds(net, link);
    if (Math.min(a.x, b.x) > at.x + near || Math.max(a.x, b.x) < at.x - near || Math.min(a.z, b.z) > at.z + near || Math.max(a.z, b.z) < at.z - near) continue;
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const [dx, dz] = [(b.x - a.x) / length, (b.z - a.z) / length];
    const along = clamp((at.x - a.x) * dx + (at.z - a.z) * dz, 0, length);
    const gap = Math.hypot(at.x - a.x - dx * along, at.z - a.z - dz * along);
    if (gap >= near) continue;
    near = gap;
    best = { ...at, link, along, side: (at.x - a.x) * dz - (at.z - a.z) * dx, still: true };
  }
  return best;
}

/**
 * Pose a `s` metros de la plaza: el eje trasero sigue una curva suave hasta el
 * carril. Se sale hacia delante y se entra por el mismo camino, marcha atrás.
 */
export function swingPose(bay: Bay, s: number): { x: number; z: number; heading: number; steer: number } {
  const u = clamp(s / SWING, 0, 1);
  const shift = -bay.side * u * u * u * (10 - 15 * u + 6 * u * u);
  const slope = (-bay.side * 30 * u * u * (1 - u) * (1 - u)) / SWING;
  const bend = (-bay.side * 60 * u * (1 - u) * (1 - 2 * u)) / (SWING * SWING);
  const sin = Math.sin(bay.heading);
  const cos = Math.cos(bay.heading);
  const half = WHEELBASE / 2;
  const heading = bay.heading + Math.atan(slope);
  return {
    x: bay.x + sin * (s - half) + cos * shift + Math.sin(heading) * half,
    z: bay.z + cos * (s - half) - sin * shift + Math.cos(heading) * half,
    heading,
    steer: Math.atan(WHEELBASE * bend / (1 + slope * slope) ** 1.5),
  };
}

/** Coches que hay a la vez según la hora: de noche apenas uno. */
export function trafficAt(hour: number, most: number): number {
  if (hour < 6 || hour >= 23) return Math.max(Math.min(1, most), Math.round(most / 4));
  return hour < 7.5 || hour >= 21 ? Math.ceil(most / 2) : most;
}

/**
 * Coches que circulan solos por la red de calles. La reserva es fija: el que se
 * roba, se abandona o arde vuelve a la circulación cuando nadie lo ve.
 */
export class Traffic {
  readonly cars: TrafficCar[];
  private readonly rnd: () => number;
  private people = 0;
  private census = 0;
  private fresh = true;
  readonly bays: readonly Bay[];
  /** Semáforos de la zona, si los hay. */
  signals: Signals | null = null;
  /** La camilla y los paramédicos que estén en la calle: se para a `keep` metros de cada uno y no los toca. */
  readonly rescue: Rescue[] = [];

  /** `fleet` da todos los coches de la calle, también el del jugador. */
  constructor(
    count: number,
    private readonly net: RoadNet,
    private readonly world: CollisionWorld,
    private readonly fleet: () => readonly Vehicle[],
    private readonly hooks: TrafficHooks,
    seed = 9,
    parking: { bays: readonly (Vec2 & { heading: number })[]; owned: number } = { bays: [], owned: 0 },
    units = 0,
    /** Por qué modelo se empieza a repartir: así no circulan siempre los mismos. */
    first = 0,
    /** ¿Hay ambulancia? Es la última de las unidades. */
    ambulance = false,
  ) {
    this.rnd = mulberry32(seed);
    this.bays = parking.bays.flatMap((at) => bayOf(net, at) ?? []);
    const owned = Math.min(parking.owned, this.bays.length - 1);
    const civil = count + Math.max(0, owned);
    this.cars = Array.from({ length: net.links.length > 0 ? civil + units + (ambulance ? 1 : 0) : 0 }, (_, i) => ({
      car: createVehicle({ x: 0, z: 0, heading: 0 }, i < civil ? STREET_KINDS[(i + first) % STREET_KINDS.length]! : i < civil + units ? unitKind(i - civil + 1) : 'ambulancia'), owned: i >= count && i < civil,
      unit: Math.max(0, i - civil + 1), medic: i >= civil + units, bus: false, red: false, mate: null, siren: false, halt: false, prey: null, owner: null, stage: 'drive', bay: -1, swing: 0,
      off: { x: 0, z: 0, heading: 0 }, trip: 0, upset: false, out: false, driver: null, route: new Route(net, 0, this.rnd), side: 0, wanted: 0, look: 0,
      panic: 0, held: 0, wait: 0, stuck: 0, back: 0, mark: { x: 0, z: 0 }, jam: 0, tries: 0, round: 0, horn: 0, left: 0, nerve: this.rnd(), hold: 0, rounds: 0, ram: 0, ...FREE,
    }));
    for (const { car } of this.cars) car.root.visible = false;
  }

  /** Añade un vehículo que se mueve por su cuenta, para que los demás le cedan el paso y lo esquiven. */
  enlist(car: Vehicle): TrafficCar {
    const t: TrafficCar = {
      car, owned: false, unit: 0, medic: false, bus: true, red: false, mate: null, siren: false, halt: false, prey: null, owner: null, stage: 'drive', bay: -1, swing: 0, off: { x: 0, z: 0, heading: 0 }, trip: 0, upset: false,
      out: false, driver: null, route: new Route(this.net, 0, this.rnd), side: 0, wanted: 0, look: 0, panic: 0, held: 0, wait: 0, stuck: 0, back: 0, mark: { x: 0, z: 0 }, jam: 0, tries: 0, round: 0,
      horn: 0, left: 0, nerve: 0.2, hold: 0, rounds: 0, ram: 0, ...FREE,
    };
    car.root.visible = false;
    this.cars.push(t);
    return t;
  }

  get drivers(): NpcAgent[] {
    return this.cars.flatMap((t) => [t.driver, t.mate].filter((a) => a !== null));
  }

  of(car: Vehicle): TrafficCar | undefined {
    return this.cars.find((t) => t.car === car);
  }

  /** Quien conduce un coche, si no es el jugador. */
  /** Quienes van sentados delante. */
  seated(car: Vehicle): NpcAgent[] {
    const t = this.of(car);
    return [t?.driver, t?.mate].filter((a): a is NpcAgent => !!a);
  }

  driverOf(car: Vehicle): NpcAgent | null {
    return this.of(car)?.driver ?? null;
  }

  private newDriver(car: Vehicle, role: 'civilian' | 'police' | 'medic' = 'civilian'): NpcAgent {
    // Nadie conduce en chándal de correr.
    do this.people += 1; while (personOf(FIRST_ID + this.people).jogger);
    const id = FIRST_ID + this.people;
    return {
      id, who: id, active: true, alive: true, health: 100, role, x: car.x, z: car.z, y: car.y, floor: 0, speed: role === 'civilian' ? 1.4 : 1.8, behavior: 'patrol',
      waypoints: [{ x: car.x, z: car.z }], waypointIndex: 0, down: 0, panic: 0, dead: 0, seat: car,
      ...(role === 'civilian' ? {} : { temporary: true }),
    };
  }

  /** Pone un coche en circulación en un punto libre y fuera de la vista. */
  launch(t: TrafficCar, anywhere: boolean, near?: Vec2 & { r: number }, base?: Vec2): boolean {
    if (this.hooks.ready?.(t.car) === false) return false;
    // Quien acude a un sitio sale de la calle desde la que antes se llega, no de una cualquiera de los alrededores.
    const from = near ? this.waysTo(near, t.medic, base) : null;
    // En un mapa grande la mayoría de las calles quedan lejos: se sortea entre las de alrededor.
    const pool = from || !this.hooks.inRange || this.nearby.length === 0 ? null : this.nearby;
    for (let i = 0; i < (from ? from.length : this.hooks.inRange ? 24 : 6); i += 1) {
      const link = from ? from[i]! : pool ? pool[Math.floor(this.rnd() * pool.length)]! : Math.floor(this.rnd() * this.net.links.length);
      if ((this.net.links[link]!.bus && !t.medic) || blindAlley(this.net, link)) continue;
      const route = new Route(this.net, link, this.rnd);
      route.along = route.length() * (0.12 + this.rnd() * 0.7);
      const at = route.at(0);
      if (near && Math.hypot(at.x - near.x, at.z - near.z) > near.r) continue;
      // En un puente no se sabría si va por arriba o por abajo.
      if (this.world.bridged?.(at.x, at.z)) continue;
      // Quien acude a un aviso puede salir de más lejos: donde no entran coches, la calle más cercana queda a manzanas.
      if (!near && this.hooks.inRange?.(at.x, at.z, false) === false) continue;
      if (!anywhere && !this.hooks.hidden(at.x, at.z)) continue;
      // `fleet` puede no incluir aún a los que han salido en este mismo instante.
      const close = (c: Vehicle): boolean => c !== t.car && Math.hypot(c.x - at.x, c.z - at.z) < 8;
      const busy = this.fleet().some(close) || this.cars.some((o) => o.out && close(o.car));
      if (busy || [-1.1, 0, 1.1].some((s) => this.world.collide(at.x + at.dx * s, at.z + at.dz * s, HALF, 0))) continue;
      this.enter(t, route, { x: at.x, z: at.z, heading: Math.atan2(at.dx, at.dz) });
      if (near) this.sorties = [...this.sorties.slice(-3), { x: at.x, z: at.z }];
      return true;
    }
    return false;
  }

  /** Sale de la plaza que tiene junto a la calle, aunque se le vea; `false` si hay algo en ella. */
  depart(t: TrafficCar, bay: Vec2 & { heading: number }): boolean {
    if (this.hooks.ready?.(t.car) === false) return false;
    const { link, along, off } = nearestOnRoad(this.net, bay, t.medic);
    if (off > 6 || this.fleet().some((c) => c !== t.car && Math.hypot(c.x - bay.x, c.z - bay.z) < 5)) return false;
    const route = new Route(this.net, link, this.rnd);
    route.along = along;
    this.enter(t, route, { x: bay.x, z: bay.z, heading: bay.heading });
    return true;
  }

  /** Un coche del fondo llega a donde ya circulan los de verdad: sigue por su carril uno de los que esperan turno. */
  adopt(route: Route, hour: number): boolean {
    const passing = this.cars.filter((t) => !t.owned && !t.unit && !t.bus);
    const t = passing.find((o) => !o.out && !this.hooks.kept?.(o.car) && this.hooks.ready?.(o.car) !== false);
    if (!t || passing.filter((o) => o.driver).length >= trafficAt(hour, passing.length)) return false;
    const at = route.at(0);
    if (this.world.bridged?.(at.x, at.z) || this.cars.some((o) => o.out && Math.hypot(o.car.x - at.x, o.car.z - at.z) < 9)) return false;
    this.enter(t, route, { x: at.x, z: at.z, heading: Math.atan2(at.dx, at.dz) });
    t.car.speed = Math.min(route.speed, 7);
    return true;
  }

  /** De dónde han salido los últimos que acudían a un aviso: el siguiente sale por otro lado. */
  private sorties: Vec2[] = [];

  /** Tramos de los alrededores de un sitio, primero los que menos calzada tienen hasta él. */
  private waysTo(to: Vec2 & { r: number }, buses = false, base?: Vec2): number[] {
    const goal = nearestOnRoad(this.net, to, buses);
    if (goal.off > to.r) return [];
    const cost = costsTo(this.net, goal);
    const near: number[] = [];
    this.net.links.forEach((_, i) => {
      const [a, b] = laneEnds(this.net, i);
      if (i !== goal.link && cost[i]! < Infinity && Math.hypot((a.x + b.x) / 2 - to.x, (a.z + b.z) / 2 - to.z) < to.r + Math.hypot(b.x - a.x, b.z - a.z) / 2) near.push(i);
    });
    // Con azar y sin repetir calle, para que no lleguen todos en fila del mismo sitio.
    const again = (i: number): number => {
      const [a, b] = laneEnds(this.net, i);
      const [x, z] = [(a.x + b.x) / 2, (a.z + b.z) / 2];
      return this.sorties.some((s) => Math.hypot(s.x - x, s.z - z) < 55) ? 160 : 0;
    };
    // Quien viene de su base llega por el lado en el que está, no por el más corto.
    const astray = (i: number): number => {
      if (!base) return 0;
      const [a, b] = laneEnds(this.net, i);
      return Math.hypot((a.x + b.x) / 2 - base.x, (a.z + b.z) / 2 - base.z) * 1.6;
    };
    const late = new Map(near.map((i) => [i, cost[i]! + this.rnd() * 90 + again(i) + astray(i)]));
    return near.sort((a, b) => late.get(a)! - late.get(b)!);
  }

  private enter(t: TrafficCar, route: Route, at: Vec2 & { heading: number }): void {
    this.hooks.renew(t.car, at);
    t.car.root.visible = true;
    route.buses = t.medic;
    Object.assign(t, { out: true, route, side: 0, wanted: 0, look: 0, panic: 0, held: 0, wait: 0, stuck: 0, back: 0, left: 0, nerve: this.rnd(), hold: 0, rounds: 0, ram: 0, prey: null, ...FREE, driver: this.newDriver(t.car, t.medic ? 'medic' : t.unit > 0 ? 'police' : 'civilian') });
    if (t.unit > 0) t.mate = Object.assign(this.newDriver(t.car, t.medic ? 'medic' : 'police'), { mate: true });
    // Los de otro cuerpo visten distinto.
    if (isNational(t.car.kind)) for (const a of [t.driver, t.mate]) a!.national = true;
  }

  /** Cruza un coche patrulla en la calle, si cabe y nadie lo ve llegar. */
  barricade(t: TrafficCar, link: number, along: number): (Vec2 & { heading: number }) | null {
    const route = new Route(this.net, link, this.rnd);
    if (route.length() < 6 || this.hooks.ready?.(t.car) === false) return null;
    route.along = Math.max(2, Math.min(route.length() - 2, along));
    const at = route.at(0);
    if (!this.hooks.hidden(at.x, at.z) || this.world.bridged?.(at.x, at.z)) return null;
    const across = Math.atan2(at.dx, at.dz) + Math.PI / 2;
    const near = (c: Vehicle): boolean => c !== t.car && Math.hypot(c.x - at.x, c.z - at.z) < 7;
    if (this.fleet().some(near) || [-1.4, 0, 1.4].some((s) => this.world.collide(at.x + Math.sin(across) * s, at.z + Math.cos(across) * s, HALF, 0))) return null;
    this.enter(t, route, { x: at.x, z: at.z, heading: across });
    return { x: at.x, z: at.z, heading: Math.atan2(at.dx, at.dz) };
  }

  retire(t: TrafficCar): void {
    t.out = false;
    for (const a of [t.driver, t.mate]) if (a) Object.assign(a, { seat: undefined, car: undefined, active: false });
    Object.assign(t, { driver: null, mate: null, siren: false, halt: false, prey: null, ...FREE });
    t.car.root.visible = false;
  }

  /** Tramos con algún punto al alcance del jugador. */
  private nearby: number[] = [];

  private lookAround(): void {
    const { inRange } = this.hooks;
    if (!inRange) return;
    this.nearby = [];
    for (let i = 0; i < this.net.links.length; i += 1) {
      const [a, b] = laneEnds(this.net, i);
      if (inRange((a.x + b.x) / 2, (a.z + b.z) / 2, false)) this.nearby.push(i);
    }
  }

  /** Mantiene en la calle los coches que tocan a esta hora. */
  private keepUp(hour: number): void {
    const passing = this.cars.filter((t) => !t.owned && !t.unit && !t.bus);
    const most = trafficAt(hour, passing.length);
    let running = passing.filter((t) => t.driver).length;
    if (running < most) this.lookAround();
    this.closeBays = null;
    for (const t of this.cars) {
      if (t.unit || t.bus || (!t.driver && this.hooks.kept?.(t.car))) continue;
      const seen = t.out && !this.hooks.hidden(t.car.x, t.car.z);
      if (this.jammed(t) && !seen) {
        if (t.owned) this.stow(t);
        else {
          this.retire(t);
          running -= 1;
        }
        continue;
      }
      const gone = t.out && !seen && !t.car.occupied && this.hooks.inRange?.(t.car.x, t.car.z, true) === false;
      if (gone) {
        // Se ha quedado atrás: volverá a salir cerca del jugador.
        if (t.driver && !t.owned) running -= 1;
        this.retire(t);
        if (t.owner) t.owner.car = undefined;
        Object.assign(t, { owner: null, stage: 'drive', bay: -1 });
      }
      if (t.owned) {
        this.keepOwned(t, seen && !gone);
        continue;
      }
      if (t.out && !t.driver && !t.car.occupied && t.left > ABANDON_S && !seen) this.retire(t);
      else if (t.driver && running > most && !seen) {
        this.retire(t);
        running -= 1;
      }
      if (!t.out && running < most && this.launch(t, this.fresh)) running += 1;
    }
    this.fresh = false;
  }

  /** Lleva tanto sin avanzar que ya no saldrá solo: si no se ve, se quita de en medio. */
  jammed(t: TrafficCar): boolean {
    return t.out && t.driver !== null && t.stage === 'drive' && t.jam > JAM_S;
  }

  /** Coche de un vecino: que tenga dueño y, si se perdió, que vuelva a una plaza. */
  private keepOwned(t: TrafficCar, seen: boolean): void {
    if (t.owner && (!t.owner.alive || t.owner.car !== t.car)) {
      if (t.owner.car === t.car) t.owner.car = undefined;
      t.owner = null;
    }
    const lost = !t.out || (t.stage === 'drive' && !t.driver && !t.car.occupied && t.left > ABANDON_S * (t.car.wrecked ? 1 : 3) && !seen);
    if (lost && !this.stow(t)) return;
    if (!t.owner && !t.car.occupied && !t.car.wrecked) {
      t.owner = this.hooks.claim?.(t.car) ?? null;
      if (t.owner) t.owner.car = t.car;
    }
  }

  /** Plazas al alcance del jugador en este repaso. */
  private closeBays: number[] | null = null;

  /** Lo deja como nuevo en una plaza que no se vea. */
  private stow(t: TrafficCar): boolean {
    if (this.hooks.ready?.(t.car) === false) return false;
    // Hay miles de plazas en la ciudad: las de alrededor se apartan una vez por repaso, y si para uno no hay sitio, para el resto tampoco.
    const near = this.closeBays ??= this.bays.flatMap((bay, i) => (this.hooks.inRange?.(bay.x, bay.z, false) === false ? [] : [i]));
    const from = Math.floor(this.rnd() * near.length);
    for (let i = 0; i < near.length; i += 1) {
      const index = near[(from + i) % near.length]!;
      const bay = this.bays[index]!;
      if (!this.vacant(index, t) || (!this.fresh && !this.hooks.hidden(bay.x, bay.z))) continue;
      this.hooks.renew(t.car, bay);
      t.car.root.visible = true;
      Object.assign(t, { out: true, stage: 'parked', bay: index, swing: 0, panic: 0, upset: false, left: 0, jam: 0, nerve: this.rnd() });
      return true;
    }
    this.closeBays = [];
    return false;
  }

  private vacant(index: number, self: TrafficCar): boolean {
    const bay = this.bays[index]!;
    if (this.hooks.taken?.(bay) || this.cars.some((o) => o !== self && o.out && o.bay === index)) return false;
    const sin = Math.sin(bay.heading);
    const cos = Math.cos(bay.heading);
    // Quien espera en el carril de al lado no la ocupa.
    const near = (c: Vehicle): boolean => {
      const dx = c.x - bay.x;
      const dz = c.z - bay.z;
      return c !== self.car && Math.abs(c.speed) < 1 && Math.abs(dx * sin + dz * cos) < 4.3 && Math.abs(dx * cos - dz * sin) < 1.7;
    };
    return !this.fleet().some(near) && !this.cars.some((o) => o.out && near(o.car));
  }

  /** ¿Puede cogerlo ahora su dueño? */
  usable(car: Vehicle): boolean {
    const t = this.of(car);
    return t !== undefined && t.out && !t.driver && !car.occupied && !car.boarding && !car.wrecked && car.fuse < 0 && Math.abs(car.speed) < 0.1 && !(t.stage === 'parked' && this.bays[t.bay]?.still);
  }

  /** Se queda con el coche quien lo robó: el tráfico sigue con `fresh` en su lugar. */
  surrender(car: Vehicle, fresh: Vehicle): void {
    const t = this.of(car);
    if (!t) return;
    if (t.owner?.car === car) t.owner.car = undefined;
    fresh.root.visible = false;
    Object.assign(t, { car: fresh, owner: null, driver: null, mate: null, out: false, stage: 'drive', bay: -1, trip: 0, left: 0, upset: false, halt: false, siren: false });
  }

  owned(car: Vehicle): boolean {
    return this.of(car)?.owned ?? false;
  }

  /** Por dónde se sube. */
  door(car: Vehicle, right = false): Vec2 | null {
    return car.doorway(this.around(car), right);
  }

  /** Alguien se pone al volante de un coche parado; desde una plaza, empieza a salir. */
  board(driver: NpcAgent, car: Vehicle): boolean {
    const t = this.of(car);
    if (!t || !this.usable(car)) return false;
    Object.assign(driver, { seat: car, x: car.x, z: car.z, y: car.y, goal: undefined, gesture: undefined, look: undefined, pin: undefined, base: undefined, boards: true });
    this.settleIn(t, false);
    if (!t.owned) driver.resident = false;
    Object.assign(t, { driver, left: 0, held: 0, wait: 0, stuck: 0, back: 0, panic: 0, upset: false, trip: 25 + this.rnd() * 45 });
    if (t.stage === 'parked') {
      t.stage = 'leave';
      t.swing = 0;
      t.off = { x: 0, z: 0, heading: 0 };
    } else this.rejoin(t);
    return true;
  }

  /** Espera a que quien sube se siente y cierre. */
  private settleIn(t: TrafficCar, right: boolean): void {
    t.car.openDoor(right, BOARD_S * 0.68);
    t.hold = Math.max(t.hold, BOARD_S + 0.4 + donning(t.car));
  }

  /** El jugador ya tiene la mano en el tirador: no arranca. */
  detain(car: Vehicle): void {
    const t = this.of(car);
    if (t) t.hold = Math.max(t.hold, 0.3);
  }

  /** Retoma la calle más cercana desde donde esté. */
  private rejoin(t: TrafficCar): void {
    t.stage = 'drive';
    t.bay = -1;
    let best = Infinity;
    for (let link = 0; link < this.net.links.length; link += 1) {
      if (!t.medic && this.net.links[link]!.bus) continue;
      const route = new Route(this.net, link, this.rnd);
      route.buses = t.medic;
      route.advance(t.car, -Infinity);
      const at = route.at(0);
      const turn = 1 - (at.dx * Math.sin(t.car.heading) + at.dz * Math.cos(t.car.heading));
      const score = Math.hypot(at.x - t.car.x, at.z - t.car.z) + turn * 3;
      if (score >= best) continue;
      best = score;
      t.route = route;
      t.side = clamp((t.car.x - at.x) * at.dz - (t.car.z - at.z) * at.dx, -3, 3);
      t.wanted = 0;
    }
  }

  /** Pone al conductor en la calle, junto a su puerta. */
  stepOut(t: TrafficCar): NpcAgent | null {
    const { car, driver } = t;
    const door = driver ? car.doorway(this.around(car)) : null;
    if (!driver || !door) return null;
    t.driver = null;
    t.left = 0;
    t.upset = false;
    car.hazard = false;
    Object.assign(driver, { x: door.x, z: door.z, y: from(car.y, () => this.world.groundAt(door.x, door.z)), seat: undefined, ...(t.unit ? {} : { resident: true }), say: undefined, look: undefined });
    driver.waypoints = [door];
    // En moto, además, se quita el casco y lo deja en el asiento; huyendo, se va con él.
    Object.assign(driver, { leaving: BOARD_S * (1 + PUSH) + (t.panic > 0 ? 0 : car.model.bike ? DON_S : 0), from: { car, mate: false } });
    this.exits.push({ t, a: driver, right: false });
    const side = car.sideOf(door.x, door.z);
    if (side) car.openDoor(side === 'right', BOARD_S);
    return driver;
  }

  /** El compañero se baja por el otro lado. */
  mateOut(t: TrafficCar): NpcAgent | null {
    const { car, mate } = t;
    const door = mate ? car.doorway(this.around(car), true) : null;
    if (!mate || !door) return null;
    t.mate = null;
    Object.assign(mate, { x: door.x, z: door.z, y: from(car.y, () => this.world.groundAt(door.x, door.z)), seat: undefined, mate: undefined, waypoints: [door] });
    Object.assign(mate, { leaving: BOARD_S * (1 + PUSH), from: { car, mate: true } });
    this.exits.push({ t, a: mate, right: true });
    const side = car.sideOf(door.x, door.z);
    if (side) car.openDoor(side === 'right', BOARD_S);
    return mate;
  }

  /** Bajan los dos de delante, si siguen vivos. Devuelve a los que han salido. */
  unload(t: TrafficCar): NpcAgent[] {
    return [t.mate?.alive ? this.mateOut(t) : null, t.driver?.alive ? this.stepOut(t) : null].filter((a) => a !== null);
  }

  /** Quienes están saliendo de un coche. */
  private exits: { t: TrafficCar; a: NpcAgent; right: boolean }[] = [];

  /** Los que ya se bajan pero aún no se han levantado del asiento. */
  rising(car: Vehicle): NpcAgent[] {
    return this.exits.filter(({ t, a }) => t.car === car && !a.hauled && (a.leaving ?? 0) > BOARD_S * SEATED_P).map(({ a }) => a);
  }

  /** A quien matan sin haber llegado a levantarse se queda en el asiento; si ya estaba fuera, cae junto a la puerta. */
  private felled(): void {
    this.exits = this.exits.filter(({ t, a, right }) => {
      if (!a.active || !a.leaving || a.hauled || a.fling) return false;
      if (a.alive) return true;
      const seat = right ? 'mate' : 'driver';
      if (a.leaving > BOARD_S * SEATED_P && t.out && !t[seat] && !t.car.occupied && !t.car.boarding && !t.car.model.bike) {
        t[seat] = a;
        if (right) a.mate = true;
        if (!t.unit && !t.owned) a.resident = false;
        Object.assign(a, { seat: t.car, x: t.car.x, z: t.car.z, y: t.car.y, from: undefined, down: 0 });
        this.hooks.stayed?.(a, t.car);
      }
      a.leaving = undefined;
      return false;
    });
  }

  /** Un agente vuelve a su coche: conduce si no hay nadie al volante. */
  embark(t: TrafficCar, a: NpcAgent): void {
    const { car } = t;
    Object.assign(a, { seat: car, x: car.x, z: car.z, y: car.y, goal: undefined, face: undefined, look: undefined, gun: undefined, behavior: 'patrol', boards: true });
    this.settleIn(t, t.driver !== null);
    if (t.driver) {
      t.mate = a;
      a.mate = true;
      return;
    }
    Object.assign(t, { driver: a, left: 0, held: 0, wait: 0, stuck: 0, back: 0 });
    this.rejoin(t);
  }

  /** Saca al conductor a la calle, por su puerta si está libre. Devuelve quién era. */
  evict(car: Vehicle, haul = false): NpcAgent | null {
    const t = this.of(car);
    const driver = t && this.stepOut(t);
    if (!t || !driver) return null;
    if (haul) this.throwOut(driver, car);
    if (t.stage !== 'parked') {
      t.stage = 'drive';
      t.bay = -1;
    }
    this.hooks.bail(driver, car);
    return driver;
  }

  /** A tirones: cae al suelo un poco más atrás, para dejar libre la puerta. */
  private throwOut(a: NpcAgent, car: Vehicle): void {
    const world = this.around(car);
    const out = car.sideOf(a.x, a.z) === 'right' ? -1 : 1;
    const sin = Math.sin(car.heading);
    const cos = Math.cos(car.heading);
    const spot = ([[2, -1.5], [1.7, -1.7], [1.7, 1.7], [2.4, 0]] as const)
      .map(([side, back]) => [side, back + car.doorAhead] as const)
      .map(([side, along]) => ({ x: car.x + cos * side * out + sin * along, z: car.z - sin * side * out + cos * along }))
      .find((p) => !world.collide(p.x, p.z, 0.24, 0) && Math.abs(this.world.groundAt(p.x, p.z) - car.y) < 0.4);
    if (spot) Object.assign(a, { ...spot, y: this.world.groundAt(spot.x, spot.z) });
    a.hauled = { dx: cos * out, dz: -sin * out };
    a.leaving = HAUL_S;
  }

  // --------------------------------------------------------------- maniobras

  /** Entra o sale de la plaza al paso; se detiene si alguien se cruza. */
  private manoeuvre(t: TrafficCar, dt: number, people: readonly NpcAgent[], player: RoadUser): void {
    const bay = this.bays[t.bay]!;
    const { car } = t;
    const way = t.stage === 'leave' ? 1 : -1;
    const rest = way > 0 ? SWING - t.swing : t.swing;
    car.hazard = true;
    const blocked = t.hold > 0 || this.hindered(t, way, people, player) || (way > 0 && t.swing < 0.05 && this.laneBusy(t));
    const goal = blocked ? 0 : Math.min(SWING_SPEED, 0.3 + rest * 1.4, 0.4 + (SWING - rest) * 1.4);
    const pace = Math.abs(car.speed) + clamp(goal - Math.abs(car.speed), -6 * dt, 1.8 * dt);
    t.wait = blocked ? t.wait + dt : 0;
    t.swing = clamp(t.swing + way * pace * dt, 0, SWING);
    const pose = swingPose(bay, t.swing);
    // Lo que se desvió al parar se corrige por el camino.
    const keep = t.swing / SWING;
    car.glide(dt, {
      x: pose.x + t.off.x * keep, z: pose.z + t.off.z * keep, heading: pose.heading + t.off.heading * keep, steer: pose.steer,
    }, way * pace, this.world);
    if (way > 0 && t.swing >= SWING) {
      const route = new Route(this.net, bay.link, this.rnd);
      route.advance(car, -Infinity);
      Object.assign(t, { stage: 'drive', bay: -1, route, side: 0, wanted: 0, look: 0, wait: 0 });
      car.hazard = false;
    } else if (way < 0 && t.swing <= 0) {
      t.stage = 'parked';
      car.speed = 0;
    } else if (way < 0 && t.wait > 9 && t.swing > SWING * 0.7) {
      // No le dejan sitio: sigue y ya encontrará otro.
      this.rejoin(t);
      t.trip = 12;
      car.hazard = false;
    }
  }

  /** ¿Se acerca a alguien o a algo si sigue la maniobra? */
  private hindered(t: TrafficCar, way: number, people: readonly NpcAgent[], player: RoadUser): boolean {
    const bay = this.bays[t.bay]!;
    const parts = (p: { x: number; z: number; heading: number }): Vec2[] =>
      [-1.25, 0, 1.25].map((s) => ({ x: p.x + Math.sin(p.heading) * s, z: p.z + Math.cos(p.heading) * s }));
    const now = parts(t.car);
    const next = [0.6, 1.3].map((s) => parts(swingPose(bay, clamp(t.swing + way * s, 0, SWING))));
    const reach = (list: readonly Vec2[], at: Vec2): number => Math.min(...list.map((p) => Math.hypot(p.x - at.x, p.z - at.z)));
    const closing = (at: Vec2, room: number): boolean => Math.hypot(at.x - t.car.x, at.z - t.car.z) < 6
      && next.some((list) => reach(list, at) < room && reach(list, at) < reach(now, at) - 0.02);
    if (player.onFoot && closing(player, HALF + 0.4)) return true;
    if (people.some((a) => a.active && a.floor === 0 && closing(a, HALF + 0.35))) return true;
    return this.fleet().some((c) => c !== t.car && Math.hypot(c.x - t.car.x, c.z - t.car.z) < 8 && parts(c).some((p) => closing(p, HALF * 2 - 0.12)));
  }

  /** Mira por el retrovisor antes de salir. */
  private laneBusy(t: TrafficCar): boolean {
    const bay = this.bays[t.bay]!;
    const sin = Math.sin(bay.heading);
    const cos = Math.cos(bay.heading);
    // De uno en uno: si salen a la vez dos de enfrente, se traban.
    if (this.cars.some((o) => {
      const other = this.bays[o.bay];
      return o !== t && o.out && other !== undefined && other.link === bay.link && Math.abs(other.along - bay.along) < 11
        && (o.stage === 'park' || (o.stage === 'leave' && o.swing > 0.05));
    })) return true;
    return this.fleet().some((c) => {
      if (c === t.car || Math.abs(c.speed) < 0.4) return false;
      const along = (c.x - bay.x) * sin + (c.z - bay.z) * cos;
      const side = (c.x - bay.x) * cos - (c.z - bay.z) * sin + bay.side;
      return Math.abs(side) < 1.6 && along > -4 - Math.abs(c.speed) * 2.2 && along < 9;
    });
  }

  /** Cumplido el paseo, se fija en la primera plaza libre que tenga por delante. */
  private seekBay(t: TrafficCar): void {
    let best = Infinity;
    this.bays.forEach((bay, i) => {
      const ahead = bay.along + SWING - t.route.along;
      if (bay.still || bay.link !== t.route.link || ahead < 9 || ahead >= best || !this.vacant(i, t)) return;
      best = ahead;
      t.bay = i;
    });
  }

  /** Un disparo, una explosión o un golpe asusta a quien conduce cerca. */
  alarm(x: number, z: number, reach = 22): void {
    for (const t of this.cars) {
      if (!t.driver?.alive || t.unit || t.bus || Math.hypot(t.car.x - x, t.car.z - z) > reach) continue;
      if (t.panic <= 0) this.say(t, 'panic');
      t.panic = 9 + t.nerve * 5;
    }
  }

  /** Topetazo sin tiros: protesta. */
  bumped(car: Vehicle, force: number): void {
    const t = this.of(car);
    if (!t?.driver?.alive || t.unit) return;
    if (t.bus) this.say(t, 'car');
    else if (force > 0.5) this.alarm(car.x, car.z, 1);
    else {
      this.say(t, 'car');
      // Un toque con daños: se baja a mirarlo.
      if (force > 0.08 && t.stage === 'drive' && t.panic <= 0) t.upset = true;
    }
    t.horn = Math.min(t.horn, 0.6);
  }

  private say(t: TrafficCar, kind: 'car' | 'panic' | 'traffic' | 'fedup'): void {
    const lines = LINES[kind];
    t.driver!.say = { text: lines[Math.floor(this.rnd() * lines.length)]!, left: 2.2, loud: kind !== 'traffic' };
  }

  update(dt: number, hour: number, people: readonly NpcAgent[], player: RoadUser): void {
    if (dt <= 0) return;
    this.census -= dt;
    if (this.census <= 0) {
      this.census = 0.7;
      this.keepUp(hour);
    }
    const body: PlayerBody = { id: -1, x: player.x, ...(player.y === undefined ? {} : { y: player.y }), z: player.z, active: player.onFoot };
    const targets: (NpcAgent | PlayerBody)[] = [...people, body];
    this.untie(dt);
    this.felled();
    this.blaring = this.cars.filter((t) => t.out && !t.car.wrecked && (t.car.occupied ? t.unit > 0 && t.car.beacons : t.siren && t.driver?.alive && !t.halt));
    for (const t of this.cars) if (t.out && !t.bus) from(t.car.y, () => this.run(t, dt, people, player, targets));
  }

  private run(t: TrafficCar, dt: number, people: readonly NpcAgent[], player: RoadUser, targets: readonly (NpcAgent | PlayerBody)[]): void {
    if (t.car.occupied) {
      // Se lo ha llevado el jugador: deja de contar en su plaza.
      Object.assign(t, { stage: 'drive', bay: -1, left: 0 });
      t.car.hazard = false;
      if (t.mate) Object.assign(t.mate, { x: t.car.x, z: t.car.z, y: t.car.y });
      return;
    }
    if (!t.driver) {
      t.left += dt;
      if (Math.abs(t.car.speed) < 0.05 || t.car.wrecked) t.car.rest(dt);
      else this.roll(t, dt, { throttle: 0, steer: 0, brake: true }, targets);
      return;
    }
    if (!t.driver.alive) {
      // Muerto al volante: el coche se para donde está y los demás lo rodean.
      t.hold = 2;
      t.left += dt;
      if (Math.abs(t.car.speed) < 0.05) t.car.rest(dt);
      else this.roll(t, dt, { throttle: 0, steer: 0, brake: true }, targets);
      for (const a of [t.driver, t.mate]) if (a) Object.assign(a, { x: t.car.x, z: t.car.z, y: t.car.y, say: undefined });
      return;
    }
    if (!t.unit) this.threatened(t, player, dt);
    if (!t.driver) return;
    const { driver, car } = t;
    t.hold = Math.max(0, t.hold - dt);
    t.ram = Math.max(0, t.ram - dt);
    if (t.stage === 'leave' || t.stage === 'park') this.manoeuvre(t, dt, people, player);
    else if (t.stage === 'parked') car.rest(dt);
    else {
      this.progress(t, dt, people, player);
      this.listen(t, dt);
      const input = this.steer(t, dt, people, player);
      this.roll(t, dt, t.hold > 0 || (t.upset && t.panic <= 0) ? { throttle: 0, steer: 0, brake: true } : input, targets);
      if (t.owned) this.wind(t, dt);
    }
    Object.assign(driver, { x: car.x, z: car.z, y: car.y });
    if (t.mate) Object.assign(t.mate, { x: car.x, z: car.z, y: car.y });
    if (driver.say && (driver.say.left -= dt) <= 0) driver.say = undefined;
    const upset = t.upset && t.panic <= 0;
    if ((t.stage === 'parked' || upset) && Math.abs(car.speed) < 0.05 && this.hooks.alight) {
      if (this.stepOut(t)) this.hooks.alight(driver, car, upset);
    }
  }

  /** Cuenta lo que lleva en el mismo sitio. */
  private progress(t: TrafficCar, dt: number, people: readonly NpcAgent[], player: RoadUser): void {
    const { x, z } = t.car;
    if (t.halt || t.red || Math.hypot(x - t.mark.x, z - t.mark.z) > 3) Object.assign(t, { mark: { x, z }, jam: 0, tries: 0 });
    else t.jam += dt;
    // Ya ha salido del enganche: vuelve a ocupar lo suyo en cuanto cabe.
    if (t.snag && (x - t.snag.x) * Math.sin(t.car.heading) + (z - t.snag.z) * Math.cos(t.car.heading) > PAST_M && !this.caught(t, 0)) Object.assign(t, { pinch: 0, snag: null });
    t.round = Math.max(0, t.round - dt);
    if (!player.onFoot || Math.hypot(player.x - x, player.z - z) > 12) t.rounds = 0;
    const close = (p: Vec2): boolean => {
      const dx = p.x - x;
      const dz = p.z - z;
      const ahead = dx * Math.sin(t.car.heading) + dz * Math.cos(t.car.heading);
      return ahead > 0 && ahead < 5.5 && Math.abs(dx * Math.cos(t.car.heading) - dz * Math.sin(t.car.heading)) < 1.8;
    };
    const him = player.onFoot && close(player);
    // Cada cual tiene su aguante; con la policía delante, todos esperan.
    // Detrás de un coche que no va a moverse: se echa atrás para tener ángulo y lo rodea.
    const by = t.waits ? this.of(t.waits.car) : null;
    const dead = by !== null && by !== undefined && (!by.driver || !by.driver.alive || by.hold > 0 || by.car.wrecked);
    if (dead && !t.bus && t.jam > STALLED_S && t.round <= 0 && t.back <= 0 && this.roomBehind(t) >= BACK_LEAST) Object.assign(t, { back: 1.8, look: 0, round: 6 });
    const planted = t.jam > PATIENCE_S - 5 * t.nerve && (him || people.some((a) => a.active && a.floor === 0 && close(a)));
    if (!planted) return;
    if (t.round <= 0) {
      // Pegado a él no hay ángulo para rodearlo: primero se echa atrás.
      t.back = 2;
      t.look = 0;
      if (him && !t.unit) {
        t.rounds += 1;
        this.say(t, 'fedup');
        this.hooks.honk(t.car);
        t.horn = 3;
        // El de peor genio coge carrerilla; los demás, si no consiguen rodearlo.
        if (t.nerve > RAM_NERVE || t.rounds > 2 || !this.passable(t, people, player)) t.ram = 6.5;
      }
    }
    t.round = 6;
  }

  /** Lleva la cuenta del paseo y, al llegar a la altura de su plaza, empieza a entrar. */
  private wind(t: TrafficCar, dt: number): void {
    t.trip -= dt;
    if (t.panic > 0) t.bay = -1;
    if (t.bay < 0) {
      if (t.trip <= 0 && t.panic <= 0 && Math.abs(t.wanted) < 0.1) this.seekBay(t);
      return;
    }
    const bay = this.bays[t.bay]!;
    const left = bay.along + SWING - t.route.along;
    if (t.route.link !== bay.link || left < -0.7 || !this.vacant(t.bay, t)) {
      t.bay = -1;
      return;
    }
    t.car.hazard = left < 9;
    if (left > 0.3 || Math.abs(t.car.speed) > 0.12) return;
    const pose = swingPose(bay, SWING);
    const turn = t.car.heading - pose.heading;
    t.off = { x: t.car.x - pose.x, z: t.car.z - pose.z, heading: Math.atan2(Math.sin(turn), Math.cos(turn)) };
    t.stage = 'park';
    t.swing = SWING;
  }

  /**
   * Coches que se esperan unos a otros en corro: ninguno saldría solo. Pasa quien
   * solo cedía el paso; si no, el que tiene más sitio detrás retrocede y espera.
   */
  private untie(dt: number): void {
    const still = (t: TrafficCar): boolean => t.out && t.driver !== null && (t.bus || t.stage === 'drive') && !t.halt && t.back <= 0 && Math.abs(t.car.speed) < 0.3;
    const seen = new Set<TrafficCar>();
    for (const t of this.cars) {
      t.first = Math.max(0, t.first - dt);
      t.ceding = Math.max(0, t.ceding - dt);
      if (t.cede && (t.ceding <= 0 || !t.cede.out || !t.cede.driver || Math.hypot(t.cede.car.x - t.car.x, t.cede.car.z - t.car.z) > 11)) t.cede = null;
      if (seen.has(t)) continue;
      const trail: TrafficCar[] = [];
      let at: TrafficCar | null = t;
      while (at && still(at) && !seen.has(at) && !trail.includes(at)) {
        trail.push(at);
        at = at.waits;
      }
      const ring = at && trail.includes(at) ? trail.slice(trail.indexOf(at)) : [];
      for (const o of trail) {
        seen.add(o);
        o.knot = ring.includes(o) ? o.knot + dt : 0;
      }
      if (trail.length === 0) t.knot = 0;
      if (ring.length === 0 || Math.max(...ring.map((o) => o.knot)) < KNOT_S) continue;
      for (const o of ring) o.knot = 0;
      const shy = ring.find((o) => o.polite);
      if (shy) shy.first = 5;
      else this.backOut(ring);
    }
  }

  /** Uno del corro se echa atrás; si nadie puede, el último de la cola que tenga detrás. */
  private backOut(ring: readonly TrafficCar[]): void {
    const tried = new Set<TrafficCar>();
    let level: { t: TrafficCar; to: TrafficCar }[] = ring.map((t) => ({ t, to: t.waits! }));
    while (level.length > 0) {
      const able = level.filter(({ t }) => !t.bus).map((o) => ({ ...o, room: this.roomBehind(o.t) }))
        // La patrulla y quien lleva la sirena, los últimos en apartarse.
        .sort((a, b) => (b.room - (b.t.unit ? 3 : 0)) - (a.room - (a.t.unit ? 3 : 0))).filter((o) => o.room >= BACK_LEAST);
      const pick = able[0];
      if (pick) {
        Object.assign(pick.t, { back: 0.9 + Math.min(BACK_MOST, pick.room) * 0.45, cede: pick.to, ceding: CEDE_S, look: 0 });
        return;
      }
      for (const { t } of level) tried.add(t);
      level = this.cars.filter((o) => o.out && o.driver && o.stage === 'drive' && !o.bus && !tried.has(o) && o.waits && level.some(({ t }) => t === o.waits)).map((t) => ({ t, to: t.waits! }));
    }
  }

  /** El coche contra el que está encajado, si lo hay. */
  private rubbing(t: TrafficCar): TrafficCar | null {
    let best: TrafficCar | null = null;
    let near = 0.45;
    for (const o of this.cars) {
      if (o === t || !o.out || !o.driver || o.stage !== 'drive' || o.back > 0) continue;
      const gap = -t.car.overlap(o.car);
      if (gap < near) { near = gap; best = o; }
    }
    return best;
  }

  /** ¿Toca algo fijo, o lo tocaría `ahead` metros más allá? */
  private caught({ car }: TrafficCar, ahead: number): boolean {
    const [sin, cos] = [Math.sin(car.heading), Math.cos(car.heading)];
    return car.bulk.spine.some((s) => this.world.collide(car.x + sin * (s + ahead), car.z + cos * (s + ahead), car.bulk.half + 0.04, 0));
  }

  /** Es una ambulancia que atiende o está llegando: detrás hay que dejar sitio para la camilla. */
  private attending(t: TrafficCar | undefined): boolean {
    return t !== undefined && t.medic && t.out && !t.car.occupied && !t.car.wrecked && (t.halt || t.siren) && Math.abs(t.car.speed) < 3;
  }

  /** ¿Va a pasar un coche en marcha por ese punto de aquí a un momento? */
  passing(x: number, z: number, radius: number, within = 1.2): boolean {
    return this.fleet().some((c) => {
      const v = c.speed;
      if (Math.abs(v) < 0.3 || Math.hypot(c.x - x, c.z - z) > c.reach + radius + Math.abs(v) * within) return false;
      const [vx, vz] = [Math.sin(c.heading) * v, Math.cos(c.heading) * v];
      for (let s = 0; s <= within; s += 0.3) if (c.depth(x - vx * s, z - vz * s, radius) > 0) return true;
      return false;
    });
  }

  /** Echa atrás a quien se haya quedado pegado a los portones, o al último de la cola si aquel no tiene hueco. */
  clearBehind(t: TrafficCar): void {
    const zone = BED_ROOM.map((d) => t.car.behind(d));
    for (const o of this.cars) if (o !== t && this.movable(o) && zone.some((p) => o.car.depth(p.x, p.z, BED_HALF) > 0)) this.recede(o, 8);
  }

  private movable(t: TrafficCar): boolean {
    return t.out && t.driver?.alive === true && !t.bus && !t.car.occupied && t.stage === 'drive';
  }

  private recede(t: TrafficCar, left: number): void {
    if (t.back > 0) return;
    const room = this.roomBehind(t);
    if (room >= BACK_LEAST) {
      Object.assign(t, { back: 0.9 + Math.min(BACK_MOST, room) * 0.45, look: 0 });
      return;
    }
    const far = t.car.bulk.nose + 0.9;
    const tail = { x: t.car.x - Math.sin(t.car.heading) * far, z: t.car.z - Math.cos(t.car.heading) * far };
    const next = this.cars.find((o) => o !== t && this.movable(o) && o.car.depth(tail.x, tail.z, HALF) > 0);
    if (next && left > 0) this.recede(next, left - 1);
  }

  /** Metros libres por detrás. */
  private roomBehind(t: TrafficCar): number {
    const { car } = t;
    const world = this.around(car);
    const tail = Math.min(...car.bulk.spine);
    for (let d = 0.4; d <= BACK_MOST; d += 0.4) {
      if (world.collide(car.x + Math.sin(car.heading) * (tail - d), car.z + Math.cos(car.heading) * (tail - d), car.bulk.half, 0)) return d - 0.4;
    }
    return BACK_MOST;
  }

  /** Coche que tocaría en lo que tarda en parar, si los dos siguen como van. El de detrás es quien frena. */
  brushes(t: TrafficCar): TrafficCar | null {
    const { car } = t;
    const v = Math.max(0.7, car.speed);
    const [sin, cos] = [Math.sin(car.heading), Math.cos(car.heading)];
    const far = car.reach + 2 + v * 1.2;
    const until = 0.3 + v / (2 * COMFORT_BRAKE);
    // El mismo radio de giro que lleva ahora.
    const bend = (Math.tan(car.steerAngle) * v) / car.bulk.base;
    for (const o of this.cars) {
      const c = o.car;
      if (o === t || !o.out || apart(c.y) || (c.x - car.x) * sin + (c.z - car.z) * cos < 0 || Math.hypot(c.x - car.x, c.z - car.z) > far + c.reach) continue;
      const now = car.overlap(c);
      const turn = (Math.tan(c.steerAngle) * c.speed) / c.bulk.base;
      for (let s = 0.2; s <= until + 0.2; s += 0.2) {
        const mine = { x: car.x + Math.sin(car.heading + (bend * s) / 2) * v * s, z: car.z + Math.cos(car.heading + (bend * s) / 2) * v * s, heading: car.heading + bend * s };
        const his = { x: c.x + Math.sin(c.heading + (turn * s) / 2) * c.speed * s, z: c.z + Math.cos(c.heading + (turn * s) / 2) * c.speed * s, heading: c.heading + turn * s };
        const touch = Math.max(...car.bulk.spine.flatMap((a) => c.bulk.spine.map((b) => car.bulk.half + c.bulk.half
          - Math.hypot(mine.x + Math.sin(mine.heading) * a - his.x - Math.sin(his.heading) * b, mine.z + Math.cos(mine.heading) * a - his.z - Math.cos(his.heading) * b))));
        if (touch > Math.max(-0.08, now + 0.01)) return o;
      }
    }
    return null;
  }

  private roll(t: TrafficCar, dt: number, input: VehicleInput, targets: readonly (NpcAgent | PlayerBody)[]): void {
    this.unstick(t, dt);
    // Quien persigue, huye o embiste no se anda con cuidado.
    if (t.driver && input.throttle > 0 && !t.prey && t.ram <= 0 && t.panic <= 0) {
      const near = this.brushes(t);
      if (near) {
        t.waits ??= near;
        input = { throttle: 0, steer: input.steer, brake: true };
      }
    }
    const hits = t.car.update(dt, input, this.around(t.car, t.pinch), targets);
    if (hits.length > 0) this.hooks.struck(hits, t.car);
    if (t.car.crash > 1.5) this.hooks.crashed(t.car);
  }

  /** El mundo tal como lo nota un coche: también topa con los demás. */
  around(self: Vehicle, pinch = 0): CollisionWorld {
    const { world } = this;
    const fixed = (x: number, z: number, r: number, floor: number): boolean => pinch < LOOSE && world.collide(x, z, r - pinch, floor);
    const others = this.fleet().filter((c) => c !== self && Math.hypot(c.x - self.x, c.z - self.z) < 6.4 + c.reach);
    const crew = this.of(self)?.medic ? [] : this.rescue.filter((p) => Math.hypot(p.x - self.x, p.z - self.z) < 1 + self.reach);
    if (others.length === 0 && crew.length === 0 && pinch === 0) return world;
    // Si ya se están rozando puede moverse, con tal de no meterse más: si no, ninguno de los dos saldría.
    const slack = others.map((c) => Math.max(0, self.overlap(c)));
    const grazed = crew.map((p) => Math.max(0, self.depth(p.x, p.z, p.r)));
    return {
      collide: (x, z, r, floor) => fixed(x, z, r, floor) || others.some((c, i) => c.depth(x, z, r) > slack[i]!) || crew.some((p, i) => r + p.r - Math.hypot(p.x - x, p.z - z) > grazed[i]!),
      groundAt: (x, z) => world.groundAt(x, z),
      contains: (x, z) => world.contains(x, z),
      stairHeightAt: (x, z, y) => world.stairHeightAt(x, z, y),
      maxFloorAt: (x, z) => world.maxFloorAt(x, z),
      stepsAt: (x, z) => world.stepsAt?.(x, z) ?? false,
    };
  }

  /** Encañonado, quemándose o sin poder huir, deja el coche. */
  private threatened(t: TrafficCar, player: RoadUser, dt: number): void {
    const { car } = t;
    t.panic = Math.max(0, t.panic - dt);
    const dx = car.x - player.x;
    const dz = car.z - player.z;
    const dist = Math.hypot(dx, dz);
    const aimed = player.onFoot && player.aiming && dist < 9 && (dx * player.dirX + dz * player.dirZ) / (dist * (Math.hypot(player.dirX, player.dirZ) || 1)) > 0.95;
    t.held = aimed ? t.held + dt : 0;
    if (aimed && t.held > 0.5 && t.panic <= 0) this.alarm(car.x, car.z, 1);
    const slow = Math.abs(car.speed) < 1;
    const flats = car.flat.filter(Boolean).length;
    if (slow && (car.fuse >= 0 || (t.panic > 0 && (t.held > 1 || t.wait > 1.5 || t.stuck > 1.5 || flats > 1)))) this.evict(car);
  }

  /** Aparta poco a poco a quien ha quedado pegado al costado de un autobús. */
  private unstick(t: TrafficCar, dt: number): void {
    const { car } = t;
    for (const { car: bus, out, bus: big } of this.cars) {
      if (!big || !out || Math.hypot(bus.x - car.x, bus.z - car.z) > 9 || car.overlap(bus) < 0.005) continue;
      const [sin, cos] = [Math.sin(bus.heading), Math.cos(bus.heading)];
      const way = (car.x - bus.x) * cos - (car.z - bus.z) * sin >= 0 ? 1 : -1;
      const [mx, mz] = [cos * way * 0.35 * dt, -sin * way * 0.35 * dt];
      const world = this.around(car);
      if (car.bulk.spine.some((s) => world.collide(car.x + mx + Math.sin(car.heading) * s, car.z + mz + Math.cos(car.heading) * s, car.bulk.half, 0))) continue;
      car.x += mx;
      car.z += mz;
    }
  }

  /** Lo que está quieto y hay que rodear: coches sin conductor o parados, y caídos. */
  private still(t: TrafficCar, people: readonly NpcAgent[], player: RoadUser): { x: number; z: number; r: number }[] {
    const out: { x: number; z: number; r: number }[] = [];
    const self = t.car;
    const hurry = t.siren;
    // Ha pitado y esperado: al que sigue ahí plantado también lo rodea.
    const fedUp = t.round > 0;
    if (fedUp && t.ram <= 0 && player.onFoot && Math.hypot(player.x - self.x, player.z - self.z) < 14) out.push({ x: player.x, z: player.z, r: 0.5 });
    for (const c of this.fleet()) {
      if (c === self || apart(c.y) || Math.hypot(c.x - self.x, c.z - self.z) > 20 || Math.abs(c.speed) > (hurry ? 2.6 : 0.3)) continue;
      const other = this.of(c);
      // A un autobús en su parada se le adelanta; a quien espera el semáforo, no.
      if (!hurry && ((other?.driver && !(other.bus && other.hold > 1)) || (t.red && c.occupied))) continue;
      for (const s of c.bulk.spine) out.push({ x: c.x + Math.sin(c.heading) * s, z: c.z + Math.cos(c.heading) * s, r: c.bulk.half });
      if (this.attending(other)) for (const d of BED_ROOM) out.push({ ...c.behind(d), r: BED_HALF });
    }
    for (const a of people) if (a.active && a.floor === 0 && (fedUp || !a.alive || a.down > 0) && Math.hypot(a.x - self.x, a.z - self.z) < 14) out.push({ x: a.x, z: a.z, r: 0.5 });
    return out;
  }

  /** ¿Cabe por algún lado de lo que tiene delante? */
  private passable(t: TrafficCar, people: readonly NpcAgent[], player: RoadUser): boolean {
    const bodies = [...this.still(t, people, player), { x: player.x, z: player.z, r: 0.5 }];
    return SIDES.some((side) => {
      for (let s = 0; s <= 11; s += 0.8) {
        const p = t.route.at(s, side);
        if (bodies.some((b) => Math.hypot(b.x - p.x, b.z - p.z) < b.r + HALF + 0.22) || (side !== 0 && this.world.collide(p.x, p.z, HALF + 0.05, 0))) return false;
      }
      return true;
    });
  }

  /** El hueco más cercano a su carril por el que cabe. */
  private choose(t: TrafficCar, people: readonly NpcAgent[], player: RoadUser): number {
    const bodies = this.still(t, people, player);
    // Si ya se ha enganchado ahí, exige más hueco.
    const room = HALF + 0.22 + Math.min(0.5, t.tries * 0.12);
    // Al oír la sirena se arrima a la derecha todo lo que le dejan los aparcados.
    const lane = t.way === 'none' ? 0 : -1.7;
    if (bodies.length === 0 && lane === 0) return 0;
    const oncoming = this.oncoming(t);
    let best = oncoming && t.wanted > 0.5 ? 0 : t.wanted;
    let bestCost = Infinity;
    for (const side of SIDES) {
      const cost = Math.abs(side - lane) + Math.abs(side - t.wanted) * 0.4;
      // Para invadir el otro carril espera a que no venga nadie.
      if (cost >= bestCost || (oncoming && side > 0.5)) continue;
      let clear = true;
      for (let s = 0; s <= 11 && clear; s += 0.8) {
        const p = t.route.at(s, side);
        clear = !bodies.some((b) => Math.hypot(b.x - p.x, b.z - p.z) < b.r + room) && (side === 0 || !this.world.collide(p.x, p.z, HALF + 0.05, 0));
        // Y que no haya una señal o una farola en medio del cambio, tampoco al volver al carril.
        const drift = t.side + clamp(side - t.side, -s * DRIFT, s * DRIFT);
        if (clear && s > 0 && Math.abs(drift - side) > 0.05) {
          const q = t.route.at(s, drift);
          clear = !this.world.collide(q.x, q.z, HALF + 0.05, 0);
        }
      }
      if (!clear) continue;
      best = side;
      bestCost = cost;
    }
    return best;
  }

  /** ¿Viene alguien de frente por el otro carril? */
  private oncoming(t: TrafficCar): boolean {
    if (!this.net.links[t.route.link]!.side || t.siren) return false;
    const [sin, cos] = [Math.sin(t.car.heading), Math.cos(t.car.heading)];
    return this.fleet().some((c) => {
      if (c === t.car || apart(c.y) || Math.abs(c.speed) < 0.8 || Math.sin(c.heading) * sin + Math.cos(c.heading) * cos > -0.7) return false;
      const [dx, dz] = [c.x - t.car.x, c.z - t.car.z];
      const ahead = dx * sin + dz * cos;
      const left = dx * cos - dz * sin;
      return ahead > -2 && ahead < 28 && left > -1 && left < 5;
    });
  }

  /** Quienes van con la sirena puesta, también el jugador al volante de una patrulla o de la ambulancia. */
  private blaring: readonly TrafficCar[] = [];

  /** Metros que le faltan a una sirena para llegar a su altura, venga por detrás o de frente; infinito si no pasa por aquí. */
  private nears(o: TrafficCar, t: TrafficCar): number {
    const { car, route } = t;
    if (o === t || Math.abs(o.car.y - car.y) > 3) return Infinity;
    const [sin, cos] = [Math.sin(o.car.heading), Math.cos(o.car.heading)];
    const [dx, dz] = [car.x - o.car.x, car.z - o.car.z];
    const ahead = dx * sin + dz * cos;
    // Una vez que lo ha rebasado, puede seguir.
    if (Math.hypot(dx, dz) < 16 && ahead < -car.bulk.nose - 1) return Infinity;
    if (!o.car.occupied && !o.prey) {
      for (const { link, start } of o.route.legs(HEAR_M)) {
        if (link === route.link) return Math.max(0, start + route.along);
        if (link === reverseOf(this.net, route.link)) return Math.max(0, start + route.length() - route.along);
      }
      return Infinity;
    }
    const along = Math.sin(car.heading) * sin + Math.cos(car.heading) * cos;
    return ahead < HEAR_M && Math.abs(along) > 0.6 && Math.abs(dx * cos - dz * sin) < 7 ? Math.max(0, ahead) : Infinity;
  }

  /** ¿Queda sitio para que otro coche pase por su izquierda si se arrima lo que puede? */
  private leeway({ car, wanted, side }: TrafficCar): boolean {
    const [sin, cos] = [Math.sin(car.heading), Math.cos(car.heading)];
    const off = wanted - side + HALF + 0.15 + car.bulk.half;
    const reach = car.bulk.nose + 1;
    const parked = this.fleet().filter((c) => c !== car && !c.occupied && !this.of(c)?.driver && !apart(c.y) && Math.hypot(c.x - car.x, c.z - car.z) < reach + 6);
    for (let s = -reach; s <= reach; s += 1) {
      const [x, z] = [car.x + sin * s + cos * off, car.z + cos * s - sin * off];
      if (this.world.collide(x, z, HALF, 0) || parked.some((c) => c.depth(x, z, HALF) > 0)) return false;
    }
    return true;
  }

  /**
   * Al oír una sirena que viene por su calle se arrima a la derecha y para hasta que pasa. En medio de un
   * cruce no se para nadie, y donde no caben los dos se sigue hasta un sitio en que quepan.
   */
  listen(t: TrafficCar, dt: number): Way {
    t.deaf = Math.max(0, t.deaf - dt);
    const near = t.siren || t.halt || t.panic > 0 || t.deaf > 0 || this.blaring.length === 0 ? Infinity : Math.min(...this.blaring.map((o) => this.nears(o, t)));
    const before = t.way;
    if (near > HEAR_M) {
      t.way = 'none';
      t.aside = 0;
    } else if (near > ASIDE_M) t.way = 'edge';
    else {
      const left = t.route.length() - t.route.along;
      const crossing = (t.route.along < 5 || left < YIELD_LINE - 1.5) && Math.abs(t.car.speed) > 0.3;
      if (before !== 'stop') t.way = crossing || !this.leeway(t) ? 'go' : 'stop';
      t.aside += dt;
      if (t.aside > ASIDE_S) Object.assign(t, { way: 'none', aside: 0, deaf: 8 });
    }
    // Que gire ya, sin esperar a la próxima ojeada.
    if (before === 'none' && t.way !== 'none') t.look = 0;
    return t.way;
  }

  /** ¿Va a pasar una sirena por ese cruce, viniendo de otra calle? */
  private crossed(t: TrafficCar, link: number): TrafficCar | undefined {
    const node = this.net.links[link]!.to;
    const at = this.net.nodes[node]!;
    return this.blaring.find((o) => {
      if (o === t || o.wait > 5 || Math.hypot(o.car.x - at.x, o.car.z - at.z) > HEAR_M) return false;
      if (o.car.occupied || o.prey) {
        const [dx, dz] = [at.x - o.car.x, at.z - o.car.z];
        const [sin, cos] = [Math.sin(o.car.heading), Math.cos(o.car.heading)];
        return Math.hypot(dx, dz) < 38 && dx * sin + dz * cos > 0 && Math.abs(dx * cos - dz * sin) < 6 && sin * Math.sin(t.car.heading) + cos * Math.cos(t.car.heading) < 0.6;
      }
      const legs = o.route.legs(45);
      return !legs.some((l) => l.link === link) && legs.some((l) => {
        const [a, b] = laneEnds(this.net, l.link);
        return this.net.links[l.link]!.to === node && l.start + Math.hypot(b.x - a.x, b.z - a.z) < 45;
      });
    });
  }

  /** Metros del parachoques a la línea de un semáforo que no deja pasar. */
  redAhead(t: TrafficCar): number {
    const { signals } = this;
    // Con una sirena detrás se rebasa la línea lo justo para dejarle hueco.
    if (!signals || t.siren || t.panic > 0 || t.ram > 0 || t.way === 'go' || (t.way === 'stop' && t.aside < 2.4)) return Infinity;
    const v = Math.abs(t.car.speed);
    const nose = noseOf(t.car);
    for (const { link, start } of t.route.legs(30)) {
      for (const stop of signals.on(link)) {
        const left = start + stop.along - nose;
        // Ya la ha rebasado, o en ámbar no le da tiempo a frenar.
        if (left < -0.7) continue;
        const light = signals.light(stop);
        if (light === 'red' || (light === 'amber' && left > (v * v) / (2 * COMFORT_BRAKE) - 0.5)) return Math.max(0, left);
      }
    }
    return Infinity;
  }

  /** Está en la cola de un semáforo: el de delante espera el verde. */
  private queued(t: TrafficCar): boolean {
    const { car } = t;
    const [sin, cos] = [Math.sin(car.heading), Math.cos(car.heading)];
    return this.cars.some((o) => {
      if (o === t || !o.out || !o.red || !o.driver) return false;
      const [dx, dz] = [o.car.x - car.x, o.car.z - car.z];
      const ahead = dx * sin + dz * cos;
      return ahead > 0 && ahead < car.bulk.nose + o.car.bulk.nose + 3.5 && Math.abs(dx * cos - dz * sin) < 2.2;
    });
  }

  /** Su calle tiene semáforo antes del cruce: si está en verde, pasa sin mirar. */
  private ruled(t: TrafficCar): boolean {
    return this.signals !== null && this.signals.on(t.route.link).some((s) => t.route.length() - s.along < 26);
  }

  /** Metros libres por delante del parachoques y si lo que estorba se puede mover. */
  gap(t: TrafficCar, reach: number, people: readonly NpcAgent[], player: RoadUser): { free: number; alive: boolean; by: Vehicle | null } {
    const { car, route } = t;
    const { half } = car.bulk;
    const nose = noseOf(car);
    let free = reach;
    let alive = false;
    let by: Vehicle | null = null;
    // El recorrido es el mismo para todo lo que haya cerca: cada punto se calcula una vez.
    const lane: { x: number; z: number }[] = [];
    const test = (x: number, z: number, r: number, moves: boolean, who: Vehicle | null = null): void => {
      if (Math.hypot(x - car.x, z - car.z) > reach + car.bulk.nose + 2) return;
      let i = 0;
      for (let s = 0.6; s < reach + nose; s += 0.5, i += 1) {
        const p = lane[i] ??= route.at(s, t.side);
        if ((p.x - x) ** 2 + (p.z - z) ** 2 > (half + r) ** 2) continue;
        // Lo que ya está a la altura de las puertas no se atropella.
        const ahead = (x - car.x) * Math.sin(car.heading) + (z - car.z) * Math.cos(car.heading);
        if (ahead < car.bulk.nose - 0.85) return;
        const room = Math.max(0, s - nose);
        if (room < free) {
          free = room;
          alive = moves;
          by = who;
        }
        return;
      }
    };
    for (const a of people) {
      if (!a.active || a.floor !== 0 || apart(a.y)) continue;
      const down = !a.alive || a.down > 0;
      test(a.x, a.z, down ? 0.45 : 0.4, !down);
      // Quien va a cruzar cuenta donde estará en un momento.
      if (a.goal && !down) {
        const len = Math.hypot(a.goal.x - a.x, a.goal.z - a.z) || 1;
        const k = Math.min(len, a.goal.speed * 0.7) / len;
        test(a.x + (a.goal.x - a.x) * k, a.z + (a.goal.z - a.z) * k, 0.3, true);
      }
    }
    if (!t.medic) for (const p of this.rescue) {
      test(p.x, p.z, p.keep, true);
      // También por donde va la carrocería, que al maniobrar no es por el carril.
      if (Math.hypot(p.x - car.x, p.z - car.z) > car.reach + 3) continue;
      const [sin, cos] = [Math.sin(car.heading), Math.cos(car.heading)];
      for (let d = 0; d <= 2 && d < free; d += 0.4) {
        if (car.depth(p.x - sin * d, p.z - cos * d, p.r) <= 0) continue;
        free = d;
        alive = true;
        by = null;
      }
    }
    if (player.onFoot && t.ram <= 0 && !(player.y !== undefined && apart(player.y))) test(player.x, player.z, 0.45, true);
    for (const c of this.fleet()) {
      if (c === car || apart(c.y)) continue;
      for (const s of c.bulk.spine) test(c.x + Math.sin(c.heading) * s, c.z + Math.cos(c.heading) * s, c.bulk.half - 0.1, c.occupied, c);
      const known = c.hazard || c.kind === 'ambulancia' ? this.of(c) : undefined;
      if (this.attending(known)) for (const d of BED_ROOM) {
        const p = c.behind(d);
        test(p.x, p.z, BED_HALF, false, c);
      }
      // A quien va a entrar marcha atrás se le deja sitio.
      const other = c.hazard ? known : undefined;
      if (other?.driver && ((other.stage === 'drive' && other.bay >= 0) || (other.stage === 'park' && other.swing > 2))) {
        const h = this.bays[other.bay]!.heading;
        for (const s of [-2.8, -4.4, -6, -7.4]) test(c.x + Math.sin(h) * s, c.z + Math.cos(h) * s, HALF - 0.1, false, c);
      }
    }
    return { free, alive, by };
  }

  /** Metros hasta la boca de una calle en la que solo cabe uno, si ya viene otro por ella. */
  private squeeze(t: TrafficCar): Turn {
    if (t.siren || t.panic > 0 || narrow(this.net, t.route.link)) return OPEN;
    const left = t.route.length() - t.route.along;
    if (left > 16) return OPEN;
    const facing = new Set<number>();
    for (const { link } of t.route.legs(160).slice(1)) {
      if (!narrow(this.net, link)) break;
      facing.add(reverseOf(this.net, link));
    }
    if (facing.size === 0) return OPEN;
    const mine = this.cars.indexOf(t);
    const busy = this.cars.find((o, i) => {
      if (o === t || !o.out || !o.driver || o.stage !== 'drive') return false;
      if (facing.has(o.route.link)) return true;
      // Los dos a punto de entrar, cada uno por una punta: pasa el primero de la lista.
      return i < mine && o.route.next !== undefined && facing.has(o.route.next) && o.route.length() - o.route.along < 10;
    });
    return busy ? { room: Math.max(0, left - YIELD_LINE), by: busy } : OPEN;
  }

  /**
   * Cruces a los que está llegando: por qué tramo y a cuántos metros. Un tramo más corto que lo que se
   * tarda en parar no da tiempo a mirar: el cruce de después cuenta ya desde el anterior.
   */
  private approaches({ route }: TrafficCar): Approach[] {
    const left = route.length() - route.along;
    const first = { link: route.link, next: route.next, left };
    if (route.next === undefined || left > 14) return [first];
    const { from, to } = this.net.links[route.next]!;
    const [a, b] = [this.net.nodes[from]!, this.net.nodes[to]!];
    const more = Math.hypot(b.x - a.x, b.z - a.z);
    return more < SHORT_LINK ? [first, { link: route.next, next: undefined, left: left + more }] : [first];
  }

  /** Metros hasta donde esperar en un cruce al que otro llega antes por otra calle. */
  private giveWay(t: TrafficCar): Turn {
    if (t.panic > 0 || t.siren || t.first > 0) return OPEN;
    let turn = OPEN;
    for (const at of this.approaches(t)) {
      const found = this.giveWayAt(t, at);
      if (found.room < turn.room) turn = found;
    }
    return turn;
  }

  private giveWayAt(t: TrafficCar, { link, next, left }: Approach): Turn {
    if (left > 14 || left < YIELD_LINE - 0.8) return OPEN;
    const node = this.net.links[link]!.to;
    const loud = this.crossed(t, link);
    if (loud) return { room: Math.max(0, left - YIELD_LINE), by: loud };
    const mine = this.cars.indexOf(t);
    const ruled = this.ruled(t);
    const other = this.cars.find((o, i) => {
      if (o === t || !o.out || !o.driver || o.stage !== 'drive') return false;
      if (Math.abs(o.car.x - t.car.x) > 40 || Math.abs(o.car.z - t.car.z) > 40) return false;
      const came = this.approaches(o).find((p) => this.net.links[p.link]!.to === node);
      if (!came || came.link === link) return false;
      // De frente y los dos siguen su calle: cada uno va por su carril.
      if (reverseOf(this.net, came.link) === next && reverseOf(this.net, link) === came.next && !narrow(this.net, link) && !narrow(this.net, came.link)) return false;
      const far = came.left;
      // Con semáforo solo cuenta quien lo tiene abierto, y va antes que quien sale de una calle sin él.
      if (o.red) return false;
      if (ruled !== this.ruled(o)) return !ruled && far < 14;
      // Quien está parado lejos de la línea no tiene la vez.
      if (far > 12 || (far > YIELD_LINE && Math.abs(o.car.speed) < 0.2 && o.wait > 1.5)) return false;
      return far < left - 0.05 || (Math.abs(far - left) <= 0.05 && i < mine);
    });
    return other ? { room: Math.max(0, left - YIELD_LINE), by: other } : OPEN;
  }

  /** Velocidad a la que conviene ir ahora: lo que haya delante, curvas, semáforos y cruces. */
  pace(t: TrafficCar, people: readonly NpcAgent[], player: RoadUser, limits: { cruise: number; corner: number; margin: number }): { target: number; alive: boolean } {
    const { car, route } = t;
    const v = Math.abs(car.speed);
    const reach = 1.6 + (v * v) / (2 * COMFORT_BRAKE) + v * 0.6;
    const { free, alive, by } = this.gap(t, reach, people, player);
    const brake = (room: number): number => Math.sqrt(2 * COMFORT_BRAKE * Math.max(0, room));
    const red = this.redAhead(t);
    t.red = red < 12 || (free < 3 && v < 1 && this.queued(t));
    const [turn, mouth] = [this.giveWay(t), this.squeeze(t)];
    // Lo que lo detiene de verdad: un coche delante, la boca de una calle estrecha o la vez en un cruce.
    const ahead = by && free - limits.margin < 0.3 ? this.of(by) : undefined;
    t.waits = t.red ? null : ahead ?? (mouth.room < 0.5 ? mouth.by : turn.room < 0.5 ? turn.by : null);
    t.polite = !ahead && mouth.room >= 0.5 && t.waits !== null;
    const bend = route.untilBend() - (noseOf(car) + 1.45);
    return {
      alive,
      target: Math.min(limits.cruise * (1 - 0.15 * road.wet), free >= reach ? Infinity : brake(free - limits.margin), Math.sqrt(limits.corner ** 2 + 2 * COMFORT_BRAKE * Math.max(0, bend)), brake(turn.room - 0.3), brake(mouth.room - 0.3), brake(red - 0.35)),
    };
  }

  /** Persecución de cerca: va a por él sin ceñirse al carril, y deja la distancia justa o lo toca por la aleta. */
  private hunt(t: TrafficCar, prey: Prey, dt: number, people: readonly NpcAgent[]): VehicleInput {
    const { car } = t;
    const v = Math.abs(car.speed);
    const pace = Math.hypot(prey.vx, prey.vz);
    const far = Math.hypot(prey.x - car.x, prey.z - car.z);
    const lead = Math.min(0.9, far / 16);
    let [ax, az] = [prey.x + prey.vx * lead, prey.z + prey.vz * lead];
    if (prey.ram && pace > 3 && far < 9) {
      // A la aleta trasera, por el lado en el que ya está.
      const side = (car.x - prey.x) * prey.vz - (car.z - prey.z) * prey.vx > 0 ? 1 : -1;
      ax += (-prey.vx * 1.3 + prey.vz * side * 0.7) / pace;
      az += (-prey.vz * 1.3 - prey.vx * side * 0.7) / pace;
    }
    const { base } = car.bulk;
    const [sin, cos] = [Math.sin(car.heading), Math.cos(car.heading)];
    // Otro coche en medio: se le pasa por el lado que deja más sitio.
    for (const c of this.fleet()) {
      const [dx, dz] = [c.x - car.x, c.z - car.z];
      const ahead = dx * sin + dz * cos;
      const aside = dx * cos - dz * sin;
      if (c === car || ahead < 2 || ahead > 6 + v * 0.9 || Math.abs(aside) > 2.1 || Math.hypot(c.x - prey.x, c.z - prey.z) < 3) continue;
      const shift = (aside > 0 ? -1 : 1) * (2.5 - Math.abs(aside));
      ax += cos * shift;
      az -= sin * shift;
    }
    const [rx, rz] = [car.x - (sin * base) / 2, car.z - (cos * base) / 2];
    const off = Math.atan2(ax - rx, az - rz) - car.heading;
    const wheel = Math.atan((2 * base * Math.sin(Math.atan2(Math.sin(off), Math.cos(off)))) / Math.max(2, Math.hypot(ax - rx, az - rz)));
    const steer = clamp(-wheel / steerLimit(car.speed, car.grip, base), -1, 1);
    let target = prey.haste ?? Math.min(HUNT_MS, pace + (prey.ram ? 2.5 : (far - 7) * 0.7));
    // Con gente delante, levanta el pie.
    if (people.some((a) => {
      const [dx, dz] = [a.x - car.x, a.z - car.z];
      const ahead = dx * sin + dz * cos;
      return a.active && a.alive && a.floor === 0 && ahead > 1 && ahead < 3 + v * 0.9 && Math.abs(dx * cos - dz * sin) < 1.5;
    })) target = Math.min(target, 1.5);
    // Lo que da el agarre en la curva que tiene que hacer.
    if (Math.abs(steer) > 0.6) target = Math.min(target, Math.max(4, Math.sqrt((HUNT_GRIP * car.grip * base) / Math.tan(Math.abs(wheel)))));
    t.stuck = target > 0.8 && v < 0.2 ? t.stuck + dt : 0;
    if (t.stuck > 1.2) {
      t.stuck = 0;
      t.back = 1.3;
    }
    const brake = target < 0.2 || v > target + 1;
    return pedal(car, target, steer, brake);
  }

  /** Vuelve al carril tras haberse salido de él. */
  regain(t: TrafficCar): void {
    t.prey = null;
    this.rejoin(t);
  }

  private steer(t: TrafficCar, dt: number, people: readonly NpcAgent[], player: RoadUser): VehicleInput {
    if (t.prey && t.back <= 0) return this.hunt(t, t.prey, dt, people);
    const { car, route } = t;
    const v = Math.abs(car.speed);
    route.advance(car, 2.2 + v * 0.25);
    t.look -= dt;
    if (t.look <= 0) {
      t.look = 0.4;
      t.wanted = this.choose(t, people, player);
    }
    t.side += clamp(t.wanted - t.side, -1.5 * dt, 1.5 * dt);

    const scared = t.panic > 0;
    const cruise = t.ram > 0 ? RAM_SPEED : scared ? PANIC_SPEED : t.siren ? SIREN_SPEED : t.way === 'stop' ? (t.aside < 2.4 ? 1.6 : 0) : (t.way === 'edge' ? 0.55 : 1) * route.speed * (t.unit ? 0.75 : 0.85 + t.nerve * 0.3);
    const corner = scared || t.siren ? 4.2 : 3;
    const limits = this.pace(t, people, player, { cruise, corner, margin: scared ? 0.5 : 1.1 });
    const { alive } = limits;
    let { target } = limits;
    if (t.bay >= 0) target = Math.min(target, Math.sqrt(4 * Math.max(0, this.bays[t.bay]!.along + SWING - route.along - 0.1)));
    // Al desviarse va con cuidado.
    if (Math.abs(t.wanted - t.side) > 0.3) target = Math.min(target, t.siren ? 6 : 2.6);
    if (t.berth) target = Math.min(target, Math.sqrt(2 * BERTH_BRAKE * route.until(t.berth)));
    if (t.halt) target = 0;
    // Se ha apartado: espera a que pase el otro.
    if (t.cede && t.back <= 0) {
      target = 0;
      t.waits = t.cede;
      t.polite = false;
    }
    if (Math.abs(car.steerAngle) > 0.35) target = Math.min(target, corner);

    t.horn -= dt;
    if (target < 0.3) {
      t.wait += dt;
      if (alive && !t.unit && !t.red && t.wait > 2.2 - t.nerve && t.horn <= 0) {
        t.horn = 4 + this.rnd() * 4;
        this.hooks.honk(car);
        if (this.rnd() < 0.6) this.say(t, 'traffic');
      }
    } else t.wait = 0;

    // Enganchado: da marcha atrás un momento y vuelve a intentarlo.
    t.stuck = target > 0.8 && v < 0.15 && t.back <= 0 ? t.stuck + dt : 0;
    if (t.stuck > 1.8) {
      t.stuck = 0;
      const foe = this.rubbing(t);
      if (foe) {
        // No es la calle, es otro coche: uno de los dos recula y deja salir al otro.
        t.waits = foe;
        const held = foe.waits;
        foe.waits = t;
        this.backOut([t, foe]);
        foe.waits = held;
        t.tries += 1;
        if (t.back > 0 || foe.back > 0) return { throttle: 0, steer: 0, brake: true };
      }
      // Cada vez más atrás: con un palmo no se sale de un hueco estrecho.
      t.back = Math.min(3.6, 1.1 + t.tries * 0.8);
      t.tries += 1;
      t.look = 0;
      // Contra una farola o una señal, repetir lo mismo no sirve: la roza cada vez más y, al final, pasa.
      if (this.caught(t, 0.35)) {
        if (!t.snag || Math.hypot(car.x - t.snag.x, car.z - t.snag.z) > PAST_M * 2) t.snag = { x: car.x, z: car.z, times: 0 };
        t.snag.times += 1;
        t.pinch = PINCH[t.snag.times] ?? LOOSE;
      }
    }
    // De espaldas al carril y sin radio para cogerlo, daría vueltas sin fin: maniobra marcha atrás.
    if (t.lane !== route.link) Object.assign(t, { lane: route.link, spun: 0, faced: car.heading });
    t.spun += car.heading - t.faced;
    t.faced = car.heading;
    if (Math.abs(t.spun) > ORBIT && t.back <= 0) Object.assign(t, { spun: 0, back: 2.4, look: 0 });
    const { base } = car.bulk;
    const rear = base / 2;
    const rx = car.x - Math.sin(car.heading) * rear;
    const rz = car.z - Math.cos(car.heading) * rear;
    const aim = route.at(1.4 + v * 0.35, t.side);
    const dist = Math.max(1.5, Math.hypot(aim.x - rx, aim.z - rz));
    const off = Math.atan2(aim.x - rx, aim.z - rz) - car.heading;
    const wheel = Math.atan((2 * base * Math.sin(Math.atan2(Math.sin(off), Math.cos(off)))) / dist);
    const steer = clamp(-wheel / steerLimit(car.speed, car.grip, base), -1, 1);
    if (t.back > 0) {
      t.back -= dt;
      const bx = car.x - Math.sin(car.heading) * 3;
      const bz = car.z - Math.cos(car.heading) * 3;
      const clear = !this.rescue.some((p) => Math.hypot(p.x - bx, p.z - bz) < 1 + p.keep) && !people.some((a) => a.active && a.alive && Math.hypot(a.x - bx, a.z - bz) < 1.6) && !(player.onFoot && Math.hypot(player.x - bx, player.z - bz) < 1.6);
      return { throttle: clear ? -0.45 : 0, steer: -steer, brake: !clear, top: 4 };
    }
    const brake = target < 0.15 || v > target + 0.5;
    return pedal(car, target, steer, brake);
  }
}
