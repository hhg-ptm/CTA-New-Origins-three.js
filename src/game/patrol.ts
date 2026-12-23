import type { Vec2 } from '../core/geom';
import { nearestOnRoad, type RoadNet } from '../core/roads';
import type { NpcAgent } from './npc';
import type { Suspect } from './police';
import type { Traffic, TrafficCar } from './traffic';
import type { Vehicle } from './vehicle';

/** Coches patrulla en la calle según el nivel de búsqueda: en calma, uno de ronda. */
export const UNITS_BY_LEVEL = [1, 1, 1, 1, 2, 3] as const;
/** A esta distancia del sospechoso paran y se bajan. */
const REACH = 9;
/** Lo que espera el coche al compañero que viene de camino. */
const WAIT_S = 14;
const LEFT_S = 25;

export interface PatrolHooks {
  /** Un agente pone el pie en la calle. */
  landed(officer: NpcAgent, car: Vehicle): void;
  /** Ha vuelto a subirse: deja de andar por ahí. */
  gone(officer: NpcAgent, car: Vehicle): void;
  hidden(x: number, z: number): boolean;
  /** Queda demasiado lejos del jugador para que merezca la pena que exista. */
  away?(x: number, z: number): boolean;
}

interface Unit {
  t: TrafficCar;
  crew: NpcAgent[];
  waited: number;
  /** Para no recalcular el camino en cada fotograma. */
  look: number;
}

/**
 * Coches patrulla. En calma uno hace la ronda despacio; con aviso acuden con las
 * luces puestas, paran cerca y bajan los dos agentes, que quedan a cargo de
 * `PoliceForce`. Si el sospechoso huye en coche, vuelven al suyo y lo siguen.
 */
export class Patrols {
  readonly units: readonly Unit[];

  constructor(private readonly traffic: Traffic, private readonly net: RoadNet, private readonly hooks: PatrolHooks) {
    this.units = traffic.cars.filter((t) => t.unit > 0).map((t) => ({ t, crew: [], waited: 0, look: 0 }));
  }

  private unitOf(a: NpcAgent): Unit | undefined {
    return this.units.find((u) => u.crew.includes(a));
  }

  /** Agentes que van dentro de los coches. */
  get aboard(): NpcAgent[] {
    return this.units.flatMap(({ t }) => [t.driver, t.mate].filter((a) => a !== null));
  }

  /** ¿Va alguien dentro de este coche patrulla? */
  manned(car: Vehicle): boolean {
    return this.units.some(({ t }) => t.car === car && t.driver !== null);
  }

  /** Puerta por la que un agente vuelve a su coche, si sigue siendo suyo y anda. */
  ride(a: NpcAgent): Vec2 | null {
    const unit = this.unitOf(a);
    if (!unit || a.seat) return null;
    const { car, out } = unit.t;
    if (!out || car.occupied || car.wrecked || car.fuse >= 0 || car.flat.filter(Boolean).length > 1) return null;
    return this.traffic.door(car, unit.t.driver !== null);
  }

  embark(a: NpcAgent): void {
    const unit = this.unitOf(a);
    if (!unit || a.seat) return;
    this.traffic.embark(unit.t, a);
    unit.waited = 0;
    this.hooks.gone(a, unit.t.car);
  }

  /** Bajan los que haya dentro. */
  deploy(car: Vehicle): void {
    const unit = this.units.find((u) => u.t.car === car);
    if (!unit) return;
    for (const a of [this.traffic.mateOut(unit.t), this.traffic.stepOut(unit.t)]) if (a) this.hooks.landed(a, car);
    unit.t.siren = false;
  }

  update(dt: number, level: number, suspect: Suspect, lastSeen: Vec2 | null): void {
    const alert = level >= 2 && suspect.alive;
    const goal = alert ? lastSeen ?? suspect : null;
    let wanted: number = UNITS_BY_LEVEL[Math.min(level, UNITS_BY_LEVEL.length - 1)]!;
    for (const unit of this.units) {
      const { t } = unit;
      if (!t.out) {
        if (wanted > 0 && (unit.look -= dt) <= 0) {
          unit.look = alert ? 0.5 : 3;
          if (this.traffic.launch(t, false)) unit.crew = [t.driver!, t.mate!];
        }
        if (t.out) wanted -= 1;
        continue;
      }
      wanted -= 1;
      this.run(unit, dt, goal, suspect, wanted >= 0);
    }
  }

  private run(unit: Unit, dt: number, goal: Vec2 | null, suspect: Suspect, needed: boolean): void {
    const { t } = unit;
    const { car } = t;
    if (car.occupied) return;
    const outside = unit.crew.filter((a) => a.alive && a.active && !a.seat);
    if (!t.driver) {
      t.siren = false;
      car.beacons = goal !== null && !car.wrecked && outside.length > 0;
      // Sin nadie que vuelva a por él, lo recoge la grúa cuando no se ve.
      if (outside.length === 0 && t.left > LEFT_S && this.hooks.hidden(car.x, car.z)) this.traffic.retire(t);
      return;
    }
    if (car.fuse >= 0) {
      this.deploy(car);
      return;
    }
    if (outside.length > 0 && (unit.waited += dt) < WAIT_S && outside.some((a) => this.ride(a))) {
      t.halt = true;
      return;
    }
    t.siren = goal !== null;
    car.beacons = t.siren;
    if (!goal) {
      t.halt = false;
      t.route.head(null);
      if ((!needed || this.hooks.away?.(car.x, car.z) || (outside.length === 0 && this.traffic.jammed(t))) && this.hooks.hidden(car.x, car.z)) this.traffic.retire(t);
      return;
    }
    const far = Math.hypot(goal.x - car.x, goal.z - car.z);
    const spot = nearestOnRoad(this.net, goal);
    unit.look -= dt;
    if (unit.look <= 0) {
      unit.look = 0.6;
      t.route.head(spot);
    }
    // En marcha se le sigue; a pie o parado, se detiene junto a él.
    const fleeing = suspect.inCar && suspect.speed > 1.5;
    const there = far < REACH || Math.hypot(spot.x - car.x, spot.z - car.z) < 3.5;
    const jammed = t.wait > 5 && far < 30;
    t.halt = !fleeing && (there || jammed);
    if (t.halt && Math.abs(car.speed) < 0.3) this.deploy(car);
  }
}
