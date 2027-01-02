import type { Vec2 } from '../core/geom';
import { laneEnds, nearestOnRoad, type OnRoad, type RoadNet } from '../core/roads';
import type { NpcAgent } from './npc';
import type { Suspect } from './police';
import { HUNT_MS, type Traffic, type TrafficCar } from './traffic';
import type { Vehicle } from './vehicle';

/** Coches patrulla en la calle según el nivel de búsqueda: en calma, uno de ronda. */
export const UNITS_BY_LEVEL = [1, 1, 2, 3, 4, 5] as const;
/** A esta distancia del sospechoso paran y se bajan. */
const REACH = 9;
/** Lo que espera el coche al compañero que viene de camino. */
const WAIT_S = 14;
/** Por algo leve llega sin sirena los últimos metros. */
const QUIET_M = 40;
/** Segundos sin avanzar, lejos y sin que se vea, para que acuda otro en su lugar. */
const MIRED_S = 5;
const LEFT_S = 25;
/** A cuántos metros por delante del que huye se corta la calle. */
const BLOCK_M = 85;
/** Metros entre puntos del rastro. */
const TRAIL_M = 3;

/** Tira de pinchos: centro, sentido de la calle y media anchura. */
export interface Strip extends Vec2 {
  heading: number;
  half: number;
}

export interface PatrolHooks {
  /** Un agente pone el pie en la calle. */
  landed(officer: NpcAgent, car: Vehicle): void;
  /** Ha vuelto a subirse: deja de andar por ahí. */
  gone(officer: NpcAgent, car: Vehicle): void;
  hidden(x: number, z: number): boolean;
  /** Queda demasiado lejos del jugador para que merezca la pena que exista. */
  away?(x: number, z: number): boolean;
  /** ¿Cabe un coche en línea recta de un punto a otro? */
  open?(from: Vec2, to: Vec2): boolean;
  /** Punto de la calzada desde el que se llega andando a un sitio, si se sabe. */
  landing?(goal: Vec2): Vec2 | null;
  /** ¿Se llega en coche hasta cerca? Donde no hay calzada van los de a pie. */
  roads?(goal: Vec2): boolean;
  /** Han cortado una calle. */
  blocked?(car: Vehicle): void;
}

interface Unit {
  t: TrafficCar;
  crew: NpcAgent[];
  waited: number;
  /** Para no recalcular el camino en cada fotograma. */
  look: number;
  spot: OnRoad | null;
  /** En un recado, metros a los que estaba del sitio hace un instante. */
  far: number;
  /** Pinchos del corte de calle que ha montado, si está en uno. */
  block: Strip | null;
  /** Dónde estaba y cuánto lleva sin salir de ahí: en un atasco va y viene sin avanzar. */
  mark: Vec2;
  idle: number;
}

/**
 * Coches patrulla. En calma uno hace la ronda despacio; con aviso acuden con las
 * luces puestas, paran cerca y bajan los dos agentes, que quedan a cargo de
 * `PoliceForce`. Si el sospechoso huye en coche, vuelven al suyo y lo siguen.
 */
export class Patrols {
  /** Recado en calma: acercarse a un sitio y, si es para registrarlo, bajar. Lo que haga el jugador va antes. */
  errand: { at: Vec2; units: number; stop: boolean } | null = null;
  readonly units: readonly Unit[];
  private at: Vec2 | null = null;
  private vel = { x: 0, z: 0 };
  /** Por dónde ha pasado al huir, un punto cada pocos metros: por ahí cabe un coche seguro. */
  private trail: Vec2[] = [];
  /** Segundos que lleva huyendo en coche, y los que faltan para poder cortarle la calle. */
  private chase = 0;
  private nextBlock = 0;

  constructor(private readonly traffic: Traffic, private readonly net: RoadNet, private readonly hooks: PatrolHooks) {
    this.units = traffic.cars.filter((t) => t.unit > 0 && !t.medic).map((t) => ({ t, crew: [], waited: 0, look: 0, spot: null, block: null, mark: { x: 0, z: 0 }, idle: 0, far: Infinity }));
  }

  /** ¿Hay algún coche que pueda traer agentes, o que ya los haya traído? */
  get answering(): boolean {
    return this.units.some(({ t, crew }) => t.out && !t.car.occupied && (t.driver?.alive || t.mate?.alive || crew.some((a) => a.active && a.alive)));
  }

  private unitOf(a: NpcAgent): Unit | undefined {
    return this.units.find((u) => u.crew.includes(a));
  }

  /** ¿Hay un coche parado junto a ese punto? */
  waiting(at: Vec2): boolean {
    return this.units.some(({ t }) => t.out && t.halt && Math.hypot(t.car.x - at.x, t.car.z - at.z) < 110);
  }

  /** Agentes vivos que van dentro de los coches. */
  get aboard(): NpcAgent[] {
    return this.units.flatMap(({ t }) => [t.driver, t.mate].filter((a): a is NpcAgent => a?.alive === true));
  }

  /** ¿Va alguien dentro de este coche patrulla? */
  manned(car: Vehicle): boolean {
    return this.units.some(({ t }) => t.car === car && (t.driver?.alive || t.mate?.alive));
  }

  /** Puerta por la que un agente vuelve a su coche, si sigue siendo suyo y anda. */
  ride(a: NpcAgent): Vec2 | null {
    const unit = this.unitOf(a);
    if (!unit || a.seat) return null;
    const { car, out } = unit.t;
    // Con el conductor muerto al volante ya no lo lleva nadie.
    if (!out || unit.t.driver?.alive === false || car.occupied || car.wrecked || car.fuse >= 0 || car.flat.filter(Boolean).length > 1) return null;
    return this.traffic.door(car, unit.t.driver !== null);
  }

  embark(a: NpcAgent): void {
    const unit = this.unitOf(a);
    if (!unit || a.seat) return;
    this.traffic.embark(unit.t, a);
    unit.waited = 0;
    this.hooks.gone(a, unit.t.car);
  }

  /** Bajan los que sigan vivos; un muerto se queda en su asiento. */
  deploy(car: Vehicle): void {
    const unit = this.units.find((u) => u.t.car === car);
    if (!unit) return;
    for (const a of this.traffic.unload(unit.t)) this.hooks.landed(a, car);
    unit.t.siren = false;
  }

  update(dt: number, level: number, suspect: Suspect, lastSeen: Vec2 | null, unseen = 0, arrived = true): void {
    const alert = level >= 1 && suspect.alive;
    const goal = alert ? lastSeen ?? suspect : null;
    this.follow(suspect, dt);
    const fleeing = alert && level >= 2 && suspect.inCar && suspect.speed > 1.5;
    this.chase = fleeing ? this.chase + dt : 0;
    if (!alert || !suspect.inCar) this.trail = [];
    else if (unseen < 2) {
      const last = this.trail[this.trail.length - 1];
      if (!last || Math.hypot(suspect.x - last.x, suspect.z - last.z) > TRAIL_M) this.trail.push({ x: suspect.x, z: suspect.z });
      if (this.trail.length > 60) this.trail.shift();
    }
    const byRoad = !goal || (this.hooks.roads?.(goal) ?? true);
    let wanted: number = UNITS_BY_LEVEL[Math.min(level, UNITS_BY_LEVEL.length - 1)]!;
    const call = goal ? null : this.errand;
    if (call) wanted = Math.max(wanted, call.units);
    let serving = call?.units ?? 0;
    this.nextBlock -= dt;
    // Los que faltan son los que se piden menos los que ya hay, sean cuales sean.
    let missing = wanted - this.units.filter((u) => u.t.out).length;
    for (const unit of this.units) {
      const { t } = unit;
      if (!t.out) {
        unit.block = null;
        unit.far = Infinity;
        if (missing > 0 && byRoad && (unit.look -= dt) <= 0) {
          unit.look = alert || call ? 0.5 : 3;
          // Con la persecución en marcha, el que falta le corta la calle más adelante.
          const cut = level >= 3 && this.chase > 6 && this.nextBlock <= 0 && this.cutRoad(unit, suspect);
          if (cut || this.traffic.launch(t, false, fleeing ? { x: suspect.x + this.vel.x * 6, z: suspect.z + this.vel.z * 6, r: 75 } : goal ?? call ? { ...(this.hooks.landing?.(goal ?? call!.at) ?? goal ?? call!.at), r: 130 } : undefined)) unit.crew = [t.driver!, t.mate!];
        }
        if (t.out) missing -= 1;
        continue;
      }
      wanted -= 1;
      if (call && (serving -= 1) >= 0) {
        this.serve(unit, dt, call, suspect);
        continue;
      }
      this.run(unit, dt, goal, suspect, wanted >= 0, { level, fleeing, unseen, arrived });
    }
    // En una huida larga, el que se ha quedado atrás deja el sitio a uno que corte la calle.
    if (level >= 3 && this.chase > 8 && this.nextBlock <= 0 && !this.units.some((u) => u.block)) {
      const last = this.units.filter(({ t }) => t.out && t.driver?.alive && !t.car.occupied && Math.hypot(t.car.x - suspect.x, t.car.z - suspect.z) > 60 && this.hooks.hidden(t.car.x, t.car.z))[0];
      if (last) {
        this.traffic.retire(last.t);
        last.look = 0;
      }
    }
  }

  /** Va a un recado sin que nadie huya: despacio hasta la puerta, y allí para. */
  private serve(unit: Unit, dt: number, call: NonNullable<Patrols['errand']>, suspect: Suspect): void {
    const { t } = unit;
    const { car } = t;
    const outside = unit.crew.some((a) => a.alive && a.active && !a.seat);
    if (car.occupied || !t.driver?.alive || car.fuse >= 0 || outside) {
      this.run(unit, dt, null, suspect, true, { level: 0, fleeing: false, unseen: 0, arrived: true });
      if (call.stop && outside && !car.occupied && !car.wrecked) car.beacons = true;
      return;
    }
    unit.block = null;
    if (t.prey) this.traffic.regain(t);
    t.prey = null;
    // El que está lejos deja el sitio a otro que salga de más cerca.
    if (Math.hypot(call.at.x - car.x, call.at.z - car.z) > 160 && this.hooks.hidden(car.x, car.z)) {
      this.traffic.retire(t);
      unit.look = 0;
      return;
    }
    t.siren = call.stop && Math.hypot(call.at.x - car.x, call.at.z - car.z) > QUIET_M;
    car.beacons = call.stop;
    unit.look -= dt;
    if (unit.look <= 0) {
      unit.look = 2;
      unit.spot = nearestOnRoad(this.net, this.hooks.landing?.(call.at) ?? call.at, false);
      t.route.head(unit.spot);
    }
    const spot = unit.spot ?? call.at;
    const far = Math.hypot(spot.x - car.x, spot.z - car.z);
    // Uno de los dos se queda detrás del otro. Y si va por la otra calzada, para al pasar por delante en vez de seguir de largo.
    const behind = t.wait > 3 && far < 30;
    const passing = far < 24 && far > unit.far;
    unit.far = far;
    t.halt = far < 7 || (t.halt && far < 30) || behind || passing;
    if (call.stop && t.halt && Math.abs(car.speed) < 0.3) this.deploy(car);
  }

  /** Velocidad del sospechoso, para adelantarse a él. */
  private follow(suspect: Suspect, dt: number): void {
    if (this.at && dt > 0) {
      const [vx, vz] = [(suspect.x - this.at.x) / dt, (suspect.z - this.at.z) / dt];
      const t = 1 - Math.exp(-6 * dt);
      if (Math.hypot(vx, vz) < 110) {
        this.vel.x += (vx - this.vel.x) * t;
        this.vel.z += (vz - this.vel.z) * t;
      }
    }
    this.at = { x: suspect.x, z: suspect.z };
  }

  /** Cruza el coche en la calle por la que huye, fuera de su vista, con una tira de pinchos en el otro carril. */
  private cutRoad(unit: Unit, suspect: Suspect): boolean {
    this.nextBlock = 3;
    const pace = Math.hypot(this.vel.x, this.vel.z);
    if (pace < 3) return false;
    const from = this.lane(suspect, this.vel);
    if (from.off > 7) return false;
    for (const { link, start } of this.onward(from.link, from.along, 130)) {
      const [a, b] = laneEnds(this.net, link);
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      const along = Math.max(5, BLOCK_M - start);
      if (start + along > 130 || along > length - 4 || this.net.links[link]!.bus) continue;
      const at = this.traffic.barricade(unit.t, link, along);
      if (!at) continue;
      const cos = Math.cos(at.heading);
      const sin = Math.sin(at.heading);
      // Los pinchos, unos metros antes del coche; si hay carril contrario, también lo cubren.
      const way = this.net.links[link]!;
      const both = this.net.links.some((l) => l.from === way.to && l.to === way.from);
      const aside = both ? 1.5 : 0;
      unit.block = { x: at.x - sin * 7 + cos * aside, z: at.z - cos * 7 - sin * aside, heading: at.heading, half: both ? 3.4 : 2.3 };
      this.nextBlock = 25;
      this.hooks.blocked?.(unit.t.car);
      return true;
    }
    return false;
  }

  /** Tramos que tiene por delante quien sigue recto en cada cruce, y a cuántos metros empiezan. */
  private onward(link: number, along: number, reach: number): { link: number; start: number }[] {
    const out: { link: number; start: number }[] = [];
    const way = (i: number): Vec2 => {
      const [a, b] = laneEnds(this.net, i);
      const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      return { x: (b.x - a.x) / length, z: (b.z - a.z) / length };
    };
    let start = -along;
    for (let at = link; start < reach && out.length < 12;) {
      out.push({ link: at, start });
      const [a, b] = laneEnds(this.net, at);
      start += Math.hypot(b.x - a.x, b.z - a.z);
      const now = way(at);
      const straight = (i: number): number => now.x * way(i).x + now.z * way(i).z;
      let next = -1;
      this.net.links.forEach((l, i) => {
        if (l.from === this.net.links[at]!.to && !l.bus && straight(i) > 0.5 && (next < 0 || straight(i) > straight(next))) next = i;
      });
      if (next < 0) break;
      at = next;
    }
    return out;
  }

  /** Punto del rastro al que ir desde donde está el coche, si lo tiene a mano. */
  private crumb(car: Vehicle): Vec2 | null {
    let best = -1;
    let least = 14;
    this.trail.forEach((p, i) => {
      const off = Math.hypot(p.x - car.x, p.z - car.z);
      // A igual distancia, el más reciente.
      if (off > least + 1) return;
      least = Math.min(least, off);
      best = i;
    });
    // Al final del rastro ya no hay nada que seguir.
    if (best < 0 || best > this.trail.length - 3) return null;
    const next = this.trail[Math.min(this.trail.length - 1, best + 3)]!;
    return this.hooks.open?.(car, next) ?? false ? next : null;
  }

  /** Carril más cercano que va hacia donde va él. */
  private lane(at: Vec2, way: Vec2): { link: number; along: number; off: number } {
    const pace = Math.hypot(way.x, way.z) || 1;
    let best = { link: 0, along: 0, off: Infinity };
    let least = Infinity;
    this.net.links.forEach((_, link) => {
      const [a, b] = laneEnds(this.net, link);
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      const length = Math.hypot(dx, dz);
      const along = Math.min(length, Math.max(0, ((at.x - a.x) * dx + (at.z - a.z) * dz) / length));
      const off = Math.hypot(at.x - a.x - (dx * along) / length, at.z - a.z - (dz * along) / length);
      const cost = off + (1 - (dx * way.x + dz * way.z) / (length * pace)) * 5;
      if (cost < least) {
        least = cost;
        best = { link, along, off };
      }
    });
    return best;
  }

  /** Tiras de pinchos puestas en la calzada. */
  get strips(): Strip[] {
    return this.units.flatMap((u) => (u.block && u.t.out ? [u.block] : []));
  }

  private run(unit: Unit, dt: number, goal: Vec2 | null, suspect: Suspect, needed: boolean, now: { level: number; fleeing: boolean; unseen: number; arrived: boolean }): void {
    const { t } = unit;
    const { car } = t;
    if (Math.hypot(car.x - unit.mark.x, car.z - unit.mark.z) > 4) Object.assign(unit, { mark: { x: car.x, z: car.z }, idle: 0 });
    else unit.idle += dt;
    if (car.occupied) {
      unit.block = null;
      return;
    }
    // En calma, el corte de calle se levanta.
    if (!goal) unit.block = null;
    const outside = unit.crew.filter((a) => a.alive && a.active && !a.seat);
    if (!t.driver?.alive) {
      t.siren = false;
      t.prey = null;
      // Con el conductor muerto, el compañero sale en cuanto el coche se para; las luces se quedan como estaban.
      if (t.mate?.alive && (car.fuse >= 0 || Math.abs(car.speed) < 0.3)) this.deploy(car);
      if (!t.driver) car.beacons = (goal !== null || unit.block !== null) && !car.wrecked && outside.length > 0;
      // Sin nadie que vuelva a por él, lo recoge la grúa cuando no se ve.
      if (outside.length === 0 && !t.mate?.alive && t.left > LEFT_S && this.hooks.hidden(car.x, car.z)) this.traffic.retire(t);
      return;
    }
    if (car.fuse >= 0) {
      this.deploy(car);
      return;
    }
    if (unit.block) {
      t.halt = true;
      car.beacons = true;
      if (Math.abs(car.speed) < 0.3) this.deploy(car);
      return;
    }
    if (outside.length > 0 && (unit.waited += dt) < WAIT_S && outside.some((a) => this.ride(a))) {
      t.halt = true;
      return;
    }
    // Para una multa bastan los destellos al llegar; la sirena, para abrirse paso y para lo serio.
    t.siren = goal !== null && (now.level >= 2 || Math.hypot(goal.x - car.x, goal.z - car.z) > QUIET_M);
    car.beacons = goal !== null;
    if (!goal) {
      if (t.prey) this.traffic.regain(t);
      t.halt = false;
      t.route.head(null);
      if ((!needed || this.hooks.away?.(car.x, car.z) || (outside.length === 0 && this.traffic.jammed(t))) && this.hooks.hidden(car.x, car.z)) this.traffic.retire(t);
      return;
    }
    const far = Math.hypot(goal.x - car.x, goal.z - car.z);
    // Pegado al que huye y sin nada en medio, deja el carril y va a por él.
    const direct = now.fleeing && now.unseen < 1 && far < (t.prey ? 26 : 19) + suspect.speed * 0.6 && (this.hooks.open?.(car, suspect) ?? false);
    const crumb = !direct && now.fleeing && far < 170 ? this.crumb(car) : null;
    if (crumb) t.prey = { ...crumb, vx: 0, vz: 0, ram: false, haste: Math.min(HUNT_MS, Math.hypot(this.vel.x, this.vel.z) + 2 + far * 0.08) };
    else if (direct) t.prey = { x: suspect.x, z: suspect.z, vx: this.vel.x, vz: this.vel.z, ram: now.level >= 4 || this.chase > 14 };
    else if (t.prey) {
      this.traffic.regain(t);
      unit.look = 0;
    }
    // Perdido, cada coche peina una calle distinta de los alrededores.
    const roam = now.unseen > 6 && now.arrived;
    const stop = roam || now.fleeing ? null : this.hooks.landing?.(goal) ?? null;
    // Se ha quedado demasiado lejos para servir de algo: da el aviso y sale otro más cerca.
    if (!t.prey && (stop ? Math.hypot(stop.x - car.x, stop.z - car.z) : far) > (now.fleeing || unit.idle > MIRED_S ? (now.fleeing ? 95 : 40) : 130) && outside.length === 0 && this.hooks.hidden(car.x, car.z)) {
      this.traffic.retire(t);
      unit.look = 0;
      return;
    }
    unit.look -= dt;
    if (unit.look <= 0) {
      unit.look = roam ? 7 : 0.6;
      const angle = t.unit * 2.1 + now.unseen * 0.3;
      const wide = Math.min(70, 15 + now.unseen);
      unit.spot = nearestOnRoad(this.net, roam ? { x: goal.x + Math.sin(angle) * wide, z: goal.z + Math.cos(angle) * wide }
        : now.fleeing ? { x: goal.x + this.vel.x * Math.min(2.5, far / 12), z: goal.z + this.vel.z * Math.min(2.5, far / 12) } : stop ?? goal, false);
      t.route.head(unit.spot);
    }
    const spot = unit.spot ?? goal;
    // En marcha se le sigue; a pie o parado, se detiene junto a él. Una vez pisado el freno no lo suelta por pasarse unos metros.
    const there = (far < REACH && !stop) || Math.hypot(spot.x - car.x, spot.z - car.z) < (stop ? (t.halt ? 14 : 7) : 3.5);
    // Atascado detrás de otro, siguen a pie.
    // Con otra patrulla ya en el sitio, se para detrás de ella.
    const behind = stop !== null && unit.idle > 1.5 && Math.hypot(spot.x - car.x, spot.z - car.z) < 26;
    const jammed = behind || (t.wait > 5 && far < 30) || (unit.idle > 5 && far < 45);
    const crewed = outside.length === 0 || far < 30;
    t.halt = !now.fleeing && !(roam && far > 12) && crewed && (there || jammed);
    if (t.halt && Math.abs(car.speed) < 0.3) this.deploy(car);
  }
}
