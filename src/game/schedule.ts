import type { Vec2 } from '../core/geom';
import { laneEnds, type RoadNet } from '../core/roads';
import type { BusLineDef, BusNetwork } from '../world/zone';
import { headwayOf, runsAt } from './timetable';

/** Marcha media entre paradas, en m/s, y lo que se detiene en cada una. */
const CRUISE = 5.5;
const HALT_S = 11;
/** Para que al empezar la partida la red ya lleve horas en marcha. */
const EARLIER_S = 100_000;

/** Un recorrido de una línea con sus horas de paso. */
export interface Service {
  line: BusLineDef;
  path: number;
  total: number;
  /** Segundos de punta a punta y entre una salida y la siguiente. */
  lasts: number;
  every: number;
  /** Primera salida, para que dos recorridos de la misma línea no vayan a la par. */
  from: number;
  /** Principio de cada tramo, en metros desde la salida. */
  base: number[];
  stops: { stop: number; s: number; at: number }[];
}

/** Un autobús en ruta: el recorrido que hace y cuántas salidas van. */
export interface Trip {
  service: number;
  number: number;
}

const keyOf = ({ service, number }: Trip): string => `${service}:${number}`;

/**
 * Horario de toda la red. Los autobuses circulan siempre, se vean o no: cada uno sale de su cabecera cuando le toca y
 * por el reloj se sabe por dónde va. Solo se dibujan los que pasan cerca; al alejarse siguen su camino en el papel.
 */
export class Schedule {
  readonly services: Service[] = [];
  /** Lo que lleva de retraso cada uno, y los que ya no van a volver. */
  private readonly late = new Map<string, number>();
  private readonly lost = new Set<string>();
  /** Recorridos que pasan por cada parada. */
  private readonly calls = new Map<number, { service: number; at: number }[]>();
  private now = EARLIER_S;

  constructor(private readonly net: RoadNet, network: BusNetwork) {
    for (const line of network.lines) {
      line.paths.forEach(({ links, stops }, path) => {
        if (stops.length === 0) return;
        const base: number[] = [];
        let total = 0;
        const pending = [...stops];
        const halts: Service['stops'] = [];
        for (const link of links) {
          base.push(total);
          while (pending.length > 0 && network.stops[pending[0]!]!.link === link) {
            const stop = pending.shift()!;
            const s = total + network.stops[stop]!.along;
            halts.push({ stop, s, at: s / CRUISE + halts.length * HALT_S });
          }
          const [a, b] = laneEnds(net, link);
          total += Math.hypot(b.x - a.x, b.z - a.z);
        }
        const every = headwayOf(line.ref);
        const service = this.services.length;
        this.services.push({ line, path, total, base, stops: halts, lasts: total / CRUISE + halts.length * HALT_S, every, from: ((service * 0.37) % 1) * every });
        for (const { stop, at } of halts) {
          const list = this.calls.get(stop);
          if (list) list.push({ service, at });
          else this.calls.set(stop, [{ service, at }]);
        }
      });
    }
  }

  advance(dt: number): void {
    this.now += dt;
  }

  /** Metros que lleva hechos a los `t` segundos de salir. */
  private reached({ stops, total }: Service, t: number): number {
    let waited = 0;
    for (const { s, at } of stops) {
      if (t < at) break;
      if (t < at + HALT_S) return s;
      waited += HALT_S;
    }
    return Math.min(total, (t - waited) * CRUISE);
  }

  /** Segundos desde la salida a los que pasa por ese punto. */
  private due({ stops }: Service, s: number): number {
    return s / CRUISE + stops.filter((h) => h.s < s).length * HALT_S;
  }

  private elapsed(trip: Trip): number {
    const { every, from } = this.services[trip.service]!;
    return this.now - from - trip.number * every - (this.late.get(keyOf(trip)) ?? 0);
  }

  /** Salidas de un recorrido que pueden estar aún en la calle, contando con los retrasos. */
  private *trips(service: number): Generator<Trip> {
    const { every, from, lasts } = this.services[service]!;
    const last = Math.floor((this.now - from) / every);
    for (let number = last; number >= 0 && this.now - from - number * every < lasts + 600; number -= 1) {
      const trip = { service, number };
      if (!this.lost.has(keyOf(trip))) yield trip;
    }
  }

  /** Los que van ahora mismo por la calle, con los metros que llevan hechos. */
  running(hour: number): { trip: Trip; s: number }[] {
    return this.services.flatMap((service, i) => (runsAt(service.line.ref, service.path, hour) ? [...this.trips(i)].flatMap((trip) => {
      const t = this.elapsed(trip);
      return t > 0 && t < service.lasts ? [{ trip, s: this.reached(service, t) }] : [];
    }) : []));
  }

  /** Por dónde va. */
  where({ service }: Trip, s: number): Vec2 & { heading: number } {
    const { base, line, path, total } = this.services[service]!;
    let [low, high] = [0, base.length - 1];
    while (low < high) {
      const mid = (low + high + 1) >> 1;
      if (base[mid]! <= s) low = mid;
      else high = mid - 1;
    }
    const [a, b] = laneEnds(this.net, line.paths[path]!.links[low]!);
    const k = Math.max(0, Math.min(1, (s - base[low]!) / (((base[low + 1] ?? total) - base[low]!) || 1)));
    return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, heading: Math.atan2(b.x - a.x, b.z - a.z) };
  }

  /** Lo retiene: todo lo que venía detrás de él en su recorrido no cambia. */
  hold(trip: Trip, seconds: number): void {
    this.late.set(keyOf(trip), (this.late.get(keyOf(trip)) ?? 0) + seconds);
  }

  /** Deja de verse a esa altura del recorrido y desde ahí sigue con el retraso, o el adelanto, que llevara. */
  resume(trip: Trip, s: number): void {
    this.hold(trip, this.elapsed(trip) - this.due(this.services[trip.service]!, s));
  }

  /** Acabó su recorrido, o se lo han llevado. */
  drop(trip: Trip): void {
    this.lost.add(keyOf(trip));
    this.late.delete(keyOf(trip));
  }

  /** Lo que falta para que pase cada línea por una parada, sin contar los que ya se ven. */
  arrivals(stop: number, hour: number, seen: readonly Trip[]): { ref: string; seconds: number }[] {
    const shown = new Set(seen.map(keyOf));
    return (this.calls.get(stop) ?? []).flatMap(({ service, at }) => {
      const { line, path, every } = this.services[service]!;
      if (!runsAt(line.ref, path, hour)) return [];
      let seconds = Infinity;
      for (const trip of this.trips(service)) {
        const left = at - this.elapsed(trip);
        if (left >= 0 && !shown.has(keyOf(trip))) seconds = Math.min(seconds, left);
      }
      // Los que aún no han salido de cabecera.
      if (seconds === Infinity) seconds = at + every - ((this.now - this.services[service]!.from) % every);
      return [{ ref: line.ref, seconds }];
    });
  }

  /** Olvida lo de los viajes que ya acabaron. */
  tidy(): void {
    const old = (key: string): boolean => {
      const [service, number] = key.split(':').map(Number) as [number, number];
      const { every, from, lasts } = this.services[service]!;
      return this.now - from - number * every > lasts + 600;
    };
    for (const key of this.late.keys()) if (old(key)) this.late.delete(key);
    for (const key of this.lost) if (old(key)) this.lost.delete(key);
  }
}
