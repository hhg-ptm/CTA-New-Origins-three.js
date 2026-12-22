import { Route, type RoadNet } from '../core/roads';
import { mulberry32 } from '../core/rng';
import type { CollisionWorld } from '../player/player';
import { LINES } from './lines';
import type { NpcAgent } from './npc';
import { personOf } from './persona';
import { steerLimit, Vehicle, type Struck, type VehicleInput } from './vehicle';

/** El jugador visto por los conductores. */
export interface RoadUser {
  x: number;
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
  /** Golpes a peatones y al jugador (`who.id` −1). */
  struck(hits: readonly Struck<NpcAgent | PlayerBody>[], car: Vehicle): void;
  crashed(car: Vehicle): void;
  /** ¿Puede aparecer o desaparecer un coche aquí sin que se vea? */
  hidden(x: number, z: number): boolean;
  /** Deja un coche como de fábrica. */
  renew(car: Vehicle, at: { x: number; z: number; heading: number }): void;
}

export interface PlayerBody {
  id: -1;
  x: number;
  z: number;
  active: boolean;
}

export interface TrafficCar {
  readonly car: Vehicle;
  /** Está en la calle; si no, espera turno fuera de la vista. */
  out: boolean;
  driver: NpcAgent | null;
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
  /** Segundos abandonado. */
  left: number;
  nerve: number;
}

/** Distancia del centro al parachoques y media anchura con la que circula. */
const NOSE = 2.05;
const HALF = 0.95;
const COMFORT_BRAKE = 3.5;
const WHEELBASE = 2.5;
const PANIC_SPEED = 9;
const ABANDON_S = 35;
const SIDES = [0, 1, -1, 1.7, -1.7, 2.4, -2.4, 3, -3] as const;
/** Conductores: identificadores y personas aparte de los vecinos a pie. */
const FIRST_ID = 5000;

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** Coches que hay a la vez según la hora: de noche apenas uno. */
export function trafficAt(hour: number, most: number): number {
  if (hour < 6 || hour >= 23) return Math.min(1, most);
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

  /** `fleet` da todos los coches de la calle, también el del jugador. */
  constructor(
    count: number,
    private readonly net: RoadNet,
    private readonly world: CollisionWorld,
    private readonly fleet: () => readonly Vehicle[],
    private readonly hooks: TrafficHooks,
    seed = 9,
  ) {
    this.rnd = mulberry32(seed);
    this.cars = Array.from({ length: net.links.length > 0 ? count : 0 }, () => ({
      car: new Vehicle({ x: 0, z: 0, heading: 0 }), out: false, driver: null, route: new Route(net, 0, this.rnd), side: 0, wanted: 0, look: 0,
      panic: 0, held: 0, wait: 0, stuck: 0, back: 0, horn: 0, left: 0, nerve: this.rnd(),
    }));
    for (const { car } of this.cars) car.root.visible = false;
  }

  get drivers(): NpcAgent[] {
    return this.cars.flatMap((t) => (t.driver ? [t.driver] : []));
  }

  of(car: Vehicle): TrafficCar | undefined {
    return this.cars.find((t) => t.car === car);
  }

  /** Quien conduce un coche, si no es el jugador. */
  driverOf(car: Vehicle): NpcAgent | null {
    return this.of(car)?.driver ?? null;
  }

  private newDriver(car: Vehicle): NpcAgent {
    // Nadie conduce en chándal de correr.
    do this.people += 1; while (personOf(FIRST_ID + this.people).jogger);
    const id = FIRST_ID + this.people;
    return {
      id, who: id, active: true, alive: true, health: 100, role: 'civilian', x: car.x, z: car.z, y: car.y, floor: 0, speed: 1.4, behavior: 'patrol',
      waypoints: [{ x: car.x, z: car.z }], waypointIndex: 0, down: 0, panic: 0, dead: 0, seat: car,
    };
  }

  /** Pone un coche en circulación en un punto libre y fuera de la vista. */
  private launch(t: TrafficCar, anywhere: boolean): boolean {
    for (let i = 0; i < 6; i += 1) {
      const link = Math.floor(this.rnd() * this.net.links.length);
      const route = new Route(this.net, link, this.rnd);
      route.along = route.length() * (0.12 + this.rnd() * 0.7);
      const at = route.at(0);
      if (!anywhere && !this.hooks.hidden(at.x, at.z)) continue;
      // `fleet` puede no incluir aún a los que han salido en este mismo instante.
      const near = (c: Vehicle): boolean => c !== t.car && Math.hypot(c.x - at.x, c.z - at.z) < 8;
      const busy = this.fleet().some(near) || this.cars.some((o) => o.out && near(o.car));
      if (busy || [-1.1, 0, 1.1].some((s) => this.world.collide(at.x + at.dx * s, at.z + at.dz * s, HALF, 0))) continue;
      this.hooks.renew(t.car, { x: at.x, z: at.z, heading: Math.atan2(at.dx, at.dz) });
      t.car.root.visible = true;
      Object.assign(t, { out: true, route, side: 0, wanted: 0, look: 0, panic: 0, held: 0, wait: 0, stuck: 0, back: 0, left: 0, nerve: this.rnd(), driver: this.newDriver(t.car) });
      return true;
    }
    return false;
  }

  private retire(t: TrafficCar): void {
    t.out = false;
    t.driver = null;
    t.car.root.visible = false;
  }

  /** Mantiene en la calle los coches que tocan a esta hora. */
  private keepUp(hour: number): void {
    const most = trafficAt(hour, this.cars.length);
    let running = this.cars.filter((t) => t.driver).length;
    for (const t of this.cars) {
      const seen = t.out && !this.hooks.hidden(t.car.x, t.car.z);
      if (t.out && !t.driver && !t.car.occupied && t.left > ABANDON_S && !seen) this.retire(t);
      else if (t.driver && running > most && !seen) {
        this.retire(t);
        running -= 1;
      }
      if (!t.out && running < most && this.launch(t, this.fresh)) running += 1;
    }
    this.fresh = false;
  }

  /** Saca al conductor a la calle, por su puerta si está libre. Devuelve quién era. */
  evict(car: Vehicle): NpcAgent | null {
    const t = this.of(car);
    const driver = t?.driver;
    if (!t || !driver) return null;
    const door = car.doorway(this.world);
    if (!door) return null;
    t.driver = null;
    t.left = 0;
    Object.assign(driver, { x: door.x, z: door.z, y: this.world.groundAt(door.x, door.z), seat: undefined, resident: true, say: undefined, look: undefined });
    driver.waypoints = [door];
    this.hooks.bail(driver, car);
    return driver;
  }

  /** Un disparo, una explosión o un golpe asusta a quien conduce cerca. */
  alarm(x: number, z: number, reach = 22): void {
    for (const t of this.cars) {
      if (!t.driver || Math.hypot(t.car.x - x, t.car.z - z) > reach) continue;
      if (t.panic <= 0) this.say(t, 'panic');
      t.panic = 9 + t.nerve * 5;
    }
  }

  /** Topetazo sin tiros: protesta. */
  bumped(car: Vehicle, force: number): void {
    const t = this.of(car);
    if (!t?.driver) return;
    if (force > 0.5) this.alarm(car.x, car.z, 1);
    else this.say(t, 'car');
    t.horn = Math.min(t.horn, 0.6);
  }

  private say(t: TrafficCar, kind: 'car' | 'panic' | 'traffic'): void {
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
    const body: PlayerBody = { id: -1, x: player.x, z: player.z, active: player.onFoot };
    const targets: (NpcAgent | PlayerBody)[] = [...people, body];
    for (const t of this.cars) {
      if (!t.out || t.car.occupied) continue;
      if (!t.driver) {
        t.left += dt;
        if (Math.abs(t.car.speed) < 0.05 || t.car.wrecked) t.car.rest(dt);
        else this.roll(t, dt, { throttle: 0, steer: 0, boost: false, brake: true }, targets);
        continue;
      }
      this.threatened(t, player, dt);
      if (!t.driver) continue;
      this.roll(t, dt, this.steer(t, dt, people, player), targets);
      const { driver, car } = t;
      Object.assign(driver, { x: car.x, z: car.z, y: car.y });
      if (driver.say && (driver.say.left -= dt) <= 0) driver.say = undefined;
    }
  }

  private roll(t: TrafficCar, dt: number, input: VehicleInput, targets: readonly (NpcAgent | PlayerBody)[]): void {
    const hits = t.car.update(dt, input, this.around(t.car), targets);
    if (hits.length > 0) this.hooks.struck(hits, t.car);
    if (t.car.crash > 1.5) this.hooks.crashed(t.car);
  }

  /** El mundo tal como lo nota un coche: también topa con los demás. */
  around(self: Vehicle): CollisionWorld {
    const { world } = this;
    const others = this.fleet().filter((c) => c !== self && Math.hypot(c.x - self.x, c.z - self.z) < 9);
    if (others.length === 0) return world;
    return {
      collide: (x, z, r, floor) => world.collide(x, z, r, floor) || others.some((c) => c.collides(x, z, r)),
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

  /** Lo que está quieto y hay que rodear: coches sin conductor o parados, y caídos. */
  private still(self: Vehicle, people: readonly NpcAgent[]): { x: number; z: number; r: number }[] {
    const out: { x: number; z: number; r: number }[] = [];
    for (const c of this.fleet()) {
      if (c === self || Math.hypot(c.x - self.x, c.z - self.z) > 16 || Math.abs(c.speed) > 0.3 || this.driverOf(c)) continue;
      for (const s of [-1.1, 0, 1.1]) out.push({ x: c.x + Math.sin(c.heading) * s, z: c.z + Math.cos(c.heading) * s, r: HALF });
    }
    for (const a of people) if (a.active && (!a.alive || a.down > 0) && Math.hypot(a.x - self.x, a.z - self.z) < 14) out.push({ x: a.x, z: a.z, r: 0.5 });
    return out;
  }

  /** El hueco más cercano a su carril por el que cabe. */
  private choose(t: TrafficCar, people: readonly NpcAgent[]): number {
    const bodies = this.still(t.car, people);
    if (bodies.length === 0) return 0;
    let best = t.wanted;
    let bestCost = Infinity;
    for (const side of SIDES) {
      const cost = Math.abs(side) + Math.abs(side - t.wanted) * 0.4;
      if (cost >= bestCost) continue;
      let clear = true;
      for (let s = 0; s <= 11 && clear; s += 0.8) {
        const p = t.route.at(s, side);
        clear = !bodies.some((b) => Math.hypot(b.x - p.x, b.z - p.z) < b.r + HALF + 0.22) && (side === 0 || !this.world.collide(p.x, p.z, HALF + 0.05, 0));
      }
      if (!clear) continue;
      best = side;
      bestCost = cost;
    }
    return best;
  }

  /** Metros libres por delante del parachoques y si lo que estorba se puede mover. */
  private gap(t: TrafficCar, reach: number, people: readonly NpcAgent[], player: RoadUser): { free: number; alive: boolean } {
    const { car, route } = t;
    let free = reach;
    let alive = false;
    const test = (x: number, z: number, r: number, moves: boolean): void => {
      if (Math.hypot(x - car.x, z - car.z) > reach + NOSE + 2) return;
      for (let s = 0.6; s < reach + NOSE; s += 0.5) {
        const p = route.at(s, t.side);
        if (Math.hypot(p.x - x, p.z - z) > HALF + r) continue;
        // Lo que ya está a la altura de las puertas no se atropella.
        const ahead = (x - car.x) * Math.sin(car.heading) + (z - car.z) * Math.cos(car.heading);
        if (ahead < 1.2) return;
        const room = Math.max(0, s - NOSE);
        if (room < free) {
          free = room;
          alive = moves;
        }
        return;
      }
    };
    for (const a of people) {
      if (!a.active || a.floor !== 0) continue;
      const down = !a.alive || a.down > 0;
      test(a.x, a.z, down ? 0.45 : 0.4, !down);
      // Quien va a cruzar cuenta donde estará en un momento.
      if (a.goal && !down) {
        const len = Math.hypot(a.goal.x - a.x, a.goal.z - a.z) || 1;
        const k = Math.min(len, a.goal.speed * 0.7) / len;
        test(a.x + (a.goal.x - a.x) * k, a.z + (a.goal.z - a.z) * k, 0.3, true);
      }
    }
    if (player.onFoot) test(player.x, player.z, 0.45, true);
    for (const c of this.fleet()) {
      if (c === car) continue;
      for (const s of [-1.1, 0, 1.1]) test(c.x + Math.sin(c.heading) * s, c.z + Math.cos(c.heading) * s, HALF - 0.1, c.occupied);
    }
    return { free, alive };
  }

  private steer(t: TrafficCar, dt: number, people: readonly NpcAgent[], player: RoadUser): VehicleInput {
    const { car, route } = t;
    const v = Math.abs(car.speed);
    route.advance(car, 2.2 + v * 0.25);
    t.look -= dt;
    if (t.look <= 0) {
      t.look = 0.4;
      t.wanted = this.choose(t, people);
    }
    t.side += clamp(t.wanted - t.side, -1.5 * dt, 1.5 * dt);

    const scared = t.panic > 0;
    const cruise = scared ? PANIC_SPEED : route.speed * (0.85 + t.nerve * 0.3);
    const reach = 1.6 + (v * v) / (2 * COMFORT_BRAKE) + v * 0.6;
    const { free, alive } = this.gap(t, reach, people, player);
    const margin = scared ? 0.5 : 1.1;
    let target = Math.min(cruise, free >= reach ? Infinity : Math.sqrt(2 * COMFORT_BRAKE * Math.max(0, free - margin)));
    const bend = route.untilBend() - 3.5;
    const corner = scared ? 4.2 : 3;
    target = Math.min(target, Math.sqrt(corner * corner + 2 * COMFORT_BRAKE * Math.max(0, bend)));
    // Al desviarse va con cuidado.
    if (Math.abs(t.wanted - t.side) > 0.3) target = Math.min(target, 2.6);
    if (Math.abs(car.steerAngle) > 0.35) target = Math.min(target, corner);

    t.horn -= dt;
    if (target < 0.3) {
      t.wait += dt;
      if (alive && t.wait > 2.2 - t.nerve && t.horn <= 0) {
        t.horn = 4 + this.rnd() * 4;
        this.hooks.honk(car);
        if (this.rnd() < 0.6) this.say(t, 'traffic');
      }
    } else t.wait = 0;

    // Enganchado: da marcha atrás un momento y vuelve a intentarlo.
    t.stuck = target > 0.8 && v < 0.15 && t.back <= 0 ? t.stuck + dt : 0;
    if (t.stuck > 1.8) {
      t.stuck = 0;
      t.back = 1.1;
      t.look = 0;
    }
    const rear = WHEELBASE / 2;
    const rx = car.x - Math.sin(car.heading) * rear;
    const rz = car.z - Math.cos(car.heading) * rear;
    const aim = route.at(2.4 + v * 0.45, t.side);
    const dist = Math.max(1.5, Math.hypot(aim.x - rx, aim.z - rz));
    const off = Math.atan2(aim.x - rx, aim.z - rz) - car.heading;
    const wheel = Math.atan((2 * WHEELBASE * Math.sin(Math.atan2(Math.sin(off), Math.cos(off)))) / dist);
    const steer = clamp(-wheel / steerLimit(car.speed), -1, 1);
    if (t.back > 0) {
      t.back -= dt;
      const bx = car.x - Math.sin(car.heading) * 3;
      const bz = car.z - Math.cos(car.heading) * 3;
      const clear = !people.some((a) => a.active && a.alive && Math.hypot(a.x - bx, a.z - bz) < 1.6) && !(player.onFoot && Math.hypot(player.x - bx, player.z - bz) < 1.6);
      return { throttle: clear ? -0.45 : 0, steer: -steer, boost: false, brake: !clear };
    }
    const brake = target < 0.15 || v > target + 0.5;
    const top = target > 6.5 ? 11 : 7;
    return { throttle: brake ? 0 : clamp(target / (top * (1 - 0.32 * Math.abs(steer))), 0, 1), steer, boost: top > 7, brake };
  }
}
