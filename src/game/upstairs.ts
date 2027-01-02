import type { Vec2 } from '../core/geom';
import { Walker, type PathGrid } from '../core/path';
import type { NpcAgent } from './npc';

/** Tramo de escalera: pie, en la planta `level`, y cabeza, en la siguiente, con sus cotas. */
export interface Flight {
  foot: Vec2 & { y: number };
  head: Vec2 & { y: number };
}

/** Edificio de varias plantas por el que se puede subir. */
export interface Storeys {
  id: number;
  flights: readonly Flight[];
  /** La puerta de la calle: un punto a cada lado del muro, uno frente al otro. */
  door?: { out: Vec2; in: Vec2 };
  /** Caja que lo contiene, en el mundo. */
  bounds: { x0: number; z0: number; x1: number; z1: number };
  /** De un ático, el portal por el que se sube: quien entra ahí está dentro. */
  lobby?: { x0: number; z0: number; x1: number; z1: number };
  collide(x: number, z: number, radius: number, floor: number): boolean;
}

interface Climb {
  who: NpcAgent;
  house: Storeys;
  level: number;
  up: boolean;
  t: number;
  /** Lo que le faltaba para estar justo al pie cuando empezó. */
  off: Vec2;
}

const gap = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);
/** Lo despacio que se va por los peldaños respecto al llano. */
const ON_STAIRS = 0.62;
/** Metros llanos entre el pie o la cabeza y el primer peldaño. */
export const LANDING_M = 0.35;

const CELL = 0.2;
const ROOM = 0.25;

/** Plano de una planta en cuadrícula fina: por las puertas de dentro se pasa justo. */
class Rooms {
  private readonly cols: number;
  private readonly open: Uint8Array;

  constructor(private readonly house: Storeys, private readonly floor: number) {
    const { x0, z0, x1, z1 } = house.bounds;
    this.cols = Math.ceil((x1 - x0) / CELL);
    this.open = Uint8Array.from({ length: this.cols * Math.ceil((z1 - z0) / CELL) }, (_, i) => Number(!house.collide(this.at(i).x, this.at(i).z, ROOM, floor)));
  }

  private at(i: number): Vec2 {
    return { x: this.house.bounds.x0 + ((i % this.cols) + 0.5) * CELL, z: this.house.bounds.z0 + (Math.floor(i / this.cols) + 0.5) * CELL };
  }

  private near(p: Vec2): number {
    let best = -1;
    let least = 1.2;
    for (let i = 0; i < this.open.length; i += 1) {
      if (!this.open[i]) continue;
      const off = gap(this.at(i), p);
      if (off < least) [best, least] = [i, off];
    }
    return best;
  }

  private clear(a: Vec2, b: Vec2): boolean {
    const n = Math.ceil(gap(a, b) / 0.1);
    for (let i = 1; i < n; i += 1) if (this.house.collide(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, ROOM - 0.02, this.floor)) return false;
    return true;
  }

  /** Camino de un punto a otro, con las esquinas justas; vacío si no se llega. */
  find(from: Vec2, to: Vec2): Vec2[] {
    const [start, goal] = [this.near(from), this.near(to)];
    if (start < 0 || goal < 0) return [];
    const { cols, open } = this;
    const next = new Int32Array(open.length).fill(-1);
    next[goal] = goal;
    const queue = [goal];
    for (let q = 0; q < queue.length && next[start] === -1; q += 1) {
      const cell = queue[q]!;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
        const x = (cell % cols) + dx;
        const to = cell + dx + dz * cols;
        if (x < 0 || x >= cols || !open[to] || next[to] !== -1 || (dx && dz && !(open[cell + dx] && open[cell + dz * cols]))) continue;
        next[to] = cell;
        queue.push(to);
      }
    }
    if (next[start] === -1) return [];
    const cells: Vec2[] = [];
    for (let i = start; i !== goal; i = next[i]!) cells.push(this.at(i));
    cells.push(this.at(goal));
    const path: Vec2[] = [];
    let at: Vec2 = from;
    for (let i = 0; i < cells.length;) {
      let far = cells.length - 1;
      while (far > i && !this.clear(at, cells[far]!)) far -= 1;
      path.push(at = cells[far]!);
      i = far + 1;
    }
    return path;
  }
}

/** Lleva a la gente de una planta a otra: por la escalera y, arriba, rodeando tabiques y muebles. */
export class Upstairs {
  private readonly climbs = new Map<number, Climb>();
  private readonly plans = new Map<string, Rooms>();
  private readonly trails = new Map<number, { path: Vec2[]; to: Vec2; wait: number }>();
  private readonly walkers = new Map<number, Walker>();

  /** `at` dice en qué edificio cae un punto, si tiene escalera. */
  constructor(private readonly ground: PathGrid, private readonly at: (p: Vec2) => Storeys | null) {}

  houseAt(p: Vec2): Storeys | null {
    return this.at(p);
  }

  /** Olvida a alguien que se va o que ha caído. */
  drop(a: NpcAgent): void {
    if (this.climbs.delete(a.id)) a.pin = undefined;
    this.walkers.delete(a.id);
    this.trails.delete(a.id);
  }

  climbing(a: NpcAgent): boolean {
    return this.climbs.has(a.id);
  }

  /** Lo lleva hacia la planta `floor` del edificio. Devuelve `true` mientras no ha llegado. */
  toFloor(a: NpcAgent, floor: number, speed: number, dt: number): boolean {
    const climb = this.climbs.get(a.id);
    // Sin sitio fijado, lo han repuesto en otra parte.
    if (climb && !a.pin) this.climbs.delete(a.id);
    else if (climb) {
      this.step(a, climb, speed, dt);
      return true;
    }
    if (a.floor === floor) return false;
    const house = this.at(a);
    if (!house) {
      // Fuera del edificio no hay más planta que la calle.
      a.floor = 0;
      return false;
    }
    const up = floor > a.floor;
    const level = up ? a.floor : a.floor - 1;
    const flight = house.flights[level];
    if (!flight) return false;
    const start = up ? flight.foot : flight.head;
    if (gap(a, start) < 0.6) {
      // De uno en uno: el siguiente espera a que haya unos peldaños libres.
      for (const other of this.climbs.values()) {
        // Un herido o alguien que ya no está no cierra el paso.
        if (!other.who.active || !other.who.alive || other.who.down > 0 || !other.who.pin || other.house !== house || other.level !== level || (other.up === up && other.t > 0.3)) continue;
        a.goal = undefined;
        return true;
      }
      this.climbs.set(a.id, { who: a, house, level, up, t: 0, off: { x: a.x - start.x, z: a.z - start.z } });
      a.pin = { x: a.x, z: a.z, y: start.y };
      a.goal = undefined;
      this.walkers.delete(a.id);
      this.trails.delete(a.id);
      return true;
    }
    this.walk(a, start, speed, dt);
    return true;
  }

  /** Anda por la planta en la que está. */
  walk(a: NpcAgent, to: Vec2, speed: number, dt: number): void {
    const house = a.floor > 0 ? this.at(a) : null;
    if (this.through(a, to, speed, dt)) return;
    if (gap(a, to) < 0.7) a.goal = { x: to.x, z: to.z, speed };
    else if (house) this.cross(a, house, to, speed, dt);
    else this.stroll(a, to, speed, dt);
  }

  /**
   * Entrar en una casa, salir de ella o andar por su planta baja. La cuadrícula
   * de la calle es muy basta para una puerta estrecha en un muro girado: se va
   * hasta un lado y se cruza recto. Devuelve `false` si no hay casa de por medio.
   */
  through(a: NpcAgent, to: Vec2, speed: number, dt: number): boolean {
    if (a.floor > 0) return false;
    const [here, there] = [this.at(a), this.at(to)];
    const house = here ?? there;
    if (!house?.door) return false;
    if (here === there) {
      if (gap(a, to) < 0.7) a.goal = { x: to.x, z: to.z, speed };
      else this.cross(a, house, to, speed, dt);
      return true;
    }
    const { door } = house;
    const [near, far] = here ? [door.in, door.out] : [door.out, door.in];
    const wide = gap(near, far) || 1;
    const [ux, uz] = [(far.x - near.x) / wide, (far.z - near.z) / wide];
    const [dx, dz] = [a.x - near.x, a.z - near.z];
    const along = dx * ux + dz * uz;
    if (Math.abs(dx * uz - dz * ux) < 0.2 && along > -0.3 && along < wide) a.goal = { x: far.x, z: far.z, speed };
    else if (gap(a, near) < 0.7) a.goal = { x: near.x, z: near.z, speed };
    else if (here) this.cross(a, here, near, speed, dt);
    else this.stroll(a, near, speed, dt);
    return true;
  }

  private cross(a: NpcAgent, house: Storeys, to: Vec2, speed: number, dt: number): void {
    let trail = this.trails.get(a.id);
    if (!trail) this.trails.set(a.id, trail = { path: [], to: { x: NaN, z: NaN }, wait: 0 });
    trail.wait -= dt;
    if (trail.wait <= 0 || !(gap(trail.to, to) < 1)) Object.assign(trail, { path: this.rooms(house, a.floor).find(a, to), to: { x: to.x, z: to.z }, wait: 0.6 });
    const { path } = trail;
    while (path.length > 1 && gap(path[0]!, a) < 0.16) path.shift();
    a.goal = path[0] ? { x: path[0].x, z: path[0].z, speed } : undefined;
  }

  private stroll(a: NpcAgent, to: Vec2, speed: number, dt: number): void {
    let walker = this.walkers.get(a.id);
    if (!walker) {
      this.walkers.set(a.id, walker = new Walker());
      walker.far = true;
    }
    const next = walker.next(this.ground, a, to, dt, 0.35);
    a.goal = next ? { x: next.x, z: next.z, speed } : undefined;
  }

  private rooms(house: Storeys, floor: number): Rooms {
    const key = `${house.id}/${floor}`;
    let rooms = this.plans.get(key);
    if (!rooms) {
      // Unas pocas casas a la vez: las de antes se vuelven a mirar si hacen falta.
      if (this.plans.size > 7) this.plans.clear();
      this.plans.set(key, rooms = new Rooms(house, floor));
    }
    return rooms;
  }

  private step(a: NpcAgent, climb: Climb, speed: number, dt: number): void {
    const { house, level, up } = climb;
    const flight = house.flights[level]!;
    const [start, end] = up ? [flight.foot, flight.head] : [flight.head, flight.foot];
    const run = gap(start, end) || 1;
    a.goal = undefined;
    a.gesture = undefined;
    if (a.down <= 0) climb.t = Math.min(1, climb.t + (speed * ON_STAIRS * dt) / run);
    const { t } = climb;
    a.floor = (t > 0.5) === up ? level + 1 : level;
    a.face = Math.atan2(end.x - start.x, end.z - start.z);
    const left = Math.max(0, 1 - t * 4);
    const risen = Math.max(0, Math.min(1, (t * run - LANDING_M) / Math.max(0.1, run - LANDING_M * 2)));
    a.pin = { x: start.x + (end.x - start.x) * t + climb.off.x * left, z: start.z + (end.z - start.z) * t + climb.off.z * left, y: start.y + (end.y - start.y) * risen };
    if (t < 1) return;
    a.floor = up ? level + 1 : level;
    a.x = end.x;
    a.z = end.z;
    a.pin = undefined;
    a.face = undefined;
    this.climbs.delete(a.id);
  }
}
