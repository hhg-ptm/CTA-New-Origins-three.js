import type { Vec2 } from './geom';

/** Tramos de calle de sentido único entre cruces; una de doble sentido son dos. */
export interface RoadNet {
  nodes: readonly Vec2[];
  links: readonly { from: number; to: number; /** Velocidad en m/s. */ speed?: number; /** Solo pasa el autobús. */ bus?: boolean; /** Metros del eje de la calle al carril, a la derecha: en doble sentido cada cual va por el suyo. */ side?: number }[];
}

/** Lo que se calcula una vez de cada red. */
interface Lanes {
  ends: readonly (readonly [Vec2, Vec2])[];
  length: Float64Array;
  /** Tramos que salen de cada nudo y que llegan a él. */
  out: readonly (readonly number[])[];
  into: readonly (readonly number[])[];
  /** El mismo tramo en sentido contrario, o −1. */
  back: Int32Array;
  /** Tramos que no llevan a ninguna parte: al final solo queda dar la vuelta. */
  blind: Uint8Array;
}
const known = new WeakMap<RoadNet, Lanes>();

function lanesOf(net: RoadNet): Lanes {
  let lanes = known.get(net);
  if (!lanes) {
    const ends = net.links.map(({ from, to, side = 0 }): readonly [Vec2, Vec2] => {
      const [a, b] = [net.nodes[from]!, net.nodes[to]!];
      if (!side) return [a, b];
      const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const [ox, oz] = [(-(b.z - a.z) / length) * side, ((b.x - a.x) / length) * side];
      return [{ x: a.x + ox, z: a.z + oz }, { x: b.x + ox, z: b.z + oz }];
    });
    const out: number[][] = net.nodes.map(() => []);
    const into: number[][] = net.nodes.map(() => []);
    net.links.forEach((l, i) => {
      out[l.from]!.push(i);
      into[l.to]!.push(i);
    });
    const back = Int32Array.from(net.links, (l) => out[l.to]!.find((i) => net.links[i]!.to === l.from) ?? -1);
    // De los callejones hacia fuera: el que solo sale a otro sin salida, tampoco la tiene.
    const blind = new Uint8Array(net.links.length);
    for (let more = true; more;) {
      more = false;
      net.links.forEach((l, i) => {
        if (blind[i] || out[l.to]!.some((k) => k !== back[i] && !blind[k])) return;
        blind[i] = 1;
        more = true;
      });
    }
    lanes = { ends, out, into, back, blind, length: Float64Array.from(ends, ([a, b]) => Math.hypot(b.x - a.x, b.z - a.z)) };
    known.set(net, lanes);
  }
  return lanes;
}

/** Principio y final de un tramo por el carril que le toca. */
export const laneEnds = (net: RoadNet, link: number): readonly [Vec2, Vec2] => lanesOf(net).ends[link]!;

/** Lado de los cuadros en que se reparten los tramos para buscarlos por sitio. */
const CELL_M = 48;
const cellsOf = new WeakMap<RoadNet, Map<string, number[]>>();

/** Tramos cuyo recuadro pasa cerca de un punto, en orden; quien llama mide la distancia de verdad. Son miles: no se pueden mirar todos cada vez. */
export function linksNear(net: RoadNet, p: Vec2, room: number): number[] {
  let cells = cellsOf.get(net);
  if (!cells) {
    cells = new Map();
    for (const [i, [a, b]] of lanesOf(net).ends.entries()) {
      for (let u = Math.floor(Math.min(a.x, b.x) / CELL_M); u <= Math.floor(Math.max(a.x, b.x) / CELL_M); u += 1) {
        for (let v = Math.floor(Math.min(a.z, b.z) / CELL_M); v <= Math.floor(Math.max(a.z, b.z) / CELL_M); v += 1) {
          const list = cells.get(`${u},${v}`);
          if (list) list.push(i);
          else cells.set(`${u},${v}`, [i]);
        }
      }
    }
    cellsOf.set(net, cells);
  }
  const found = new Set<number>();
  for (let u = Math.floor((p.x - room) / CELL_M); u <= Math.floor((p.x + room) / CELL_M); u += 1) {
    for (let v = Math.floor((p.z - room) / CELL_M); v <= Math.floor((p.z + room) / CELL_M); v += 1) for (const i of cells.get(`${u},${v}`) ?? []) found.add(i);
  }
  return [...found].sort((m, n) => m - n);
}

/** Tramo de la misma calle en sentido contrario, o −1. */
export const reverseOf = (net: RoadNet, link: number): number => lanesOf(net).back[link]!;

/** ¿Es una calle pequeña que se acaba, sin más salida que volver por donde se vino? Las avenidas que salen del mapa no cuentan. */
export const blindAlley = (net: RoadNet, link: number): boolean => lanesOf(net).blind[link] === 1 && (net.links[link]!.speed ?? 5) <= 5;

/** Separación al eje con la que ya se cruzan dos coches. */
const PASSING_M = 1;

/** Calle de doble sentido en la que solo cabe uno. */
export const narrow = (net: RoadNet, link: number): boolean => (net.links[link]!.side ?? 0) < PASSING_M && reverseOf(net, link) >= 0;

/** Punto de la calzada más cercano a un sitio. */
export interface OnRoad extends Vec2 {
  link: number;
  along: number;
  /** Metros desde el sitio. */
  off: number;
}

/** Hasta dónde se busca primero la calle más cercana; si no hay ninguna, se mira la red entera. */
const CLOSE_M = [40, 200];

export function nearestOnRoad(net: RoadNet, at: Vec2, buses = true): OnRoad {
  // Casi siempre hay una calle al lado: recorrer las de toda la ciudad era un tirón cada vez que una patrulla cambiaba de rumbo.
  for (const room of CLOSE_M) {
    const best = nearestOf(net, at, buses, linksNear(net, at, room));
    if (best.off <= room) return best;
  }
  return nearestOf(net, at, buses, net.links.keys());
}

function nearestOf(net: RoadNet, at: Vec2, buses: boolean, links: Iterable<number>): OnRoad {
  let best: OnRoad = { x: at.x, z: at.z, link: 0, along: 0, off: Infinity };
  for (const link of links) {
    if (net.links[link]!.bus && !buses) continue;
    const [a, b] = laneEnds(net, link);
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const along = Math.min(length, Math.max(0, ((at.x - a.x) * (b.x - a.x) + (at.z - a.z) * (b.z - a.z)) / length));
    const x = a.x + ((b.x - a.x) * along) / length;
    const z = a.z + ((b.z - a.z) * along) / length;
    const off = Math.hypot(at.x - x, at.z - z);
    if (off < best.off) best = { x, z, link, along, off };
  }
  return best;
}

/** Metros antes y después de un cruce en los que se traza la curva. */
const ROUNDING = 5.5;

/** Metros de recorrido que se conocen como poco: en una glorieta tres tramos no llegan a nada. */
const AHEAD_M = 26;

/** Pasado de largo por menos que esto, aún se ha llegado. */
const PAST_M = 2.5;

/** Donde se cruzan dos carriles, para trazar la curva; si van casi en línea, a medio camino. */
function corner([a, b]: readonly [Vec2, Vec2], [c, d]: readonly [Vec2, Vec2], reach: number): Vec2 {
  const middle = { x: (b.x + c.x) / 2, z: (b.z + c.z) / 2 };
  if (Math.hypot(b.x - c.x, b.z - c.z) < 0.01) return b;
  const [l0, l1] = [Math.hypot(b.x - a.x, b.z - a.z), Math.hypot(d.x - c.x, d.z - c.z)];
  const [ux, uz, vx, vz] = [(b.x - a.x) / l0, (b.z - a.z) / l0, (d.x - c.x) / l1, (d.z - c.z) / l1];
  const cross = ux * vz - uz * vx;
  if (Math.abs(cross) < 0.15) return middle;
  const t = ((c.x - b.x) * vz - (c.z - b.z) * vx) / cross;
  const s = ((c.x - b.x) * uz - (c.z - b.z) * ux) / cross;
  // Solo si cae entre el final de uno y el principio del otro, o cerca.
  return t > -reach && t < 8 && s < reach && s > -8 ? { x: b.x + ux * t, z: b.z + uz * t } : middle;
}

/** ¿Se vuelve casi por donde se venía? */
function hairpin({ nodes }: RoadNet, a: RoadNet['links'][number], b: RoadNet['links'][number]): boolean {
  const [p, q, r] = [nodes[a.from]!, nodes[a.to]!, nodes[b.to]!];
  const [ux, uz, vx, vz] = [q.x - p.x, q.z - p.z, r.x - q.x, r.z - q.z];
  return ux * vx + uz * vz < -0.72 * Math.hypot(ux, uz) * Math.hypot(vx, vz);
}

/**
 * Tramos que siguen a `from` para llegar a `to`, por donde cabe un autobús: sin horquillas y mejor por avenidas que por
 * callejas. `null` si no se llega.
 */
export function pathFor(net: RoadNet, from: number, to: number): number[] | null {
  const { out, length } = lanesOf(net);
  const cost = new Map<number, number>([[from, 0]]);
  const before = new Map<number, number>();
  const heap: [number, number][] = [[0, from]];
  const swap = (i: number, j: number): void => { [heap[i], heap[j]] = [heap[j]!, heap[i]!]; };
  while (heap.length > 0) {
    swap(0, heap.length - 1);
    const [paid, link] = heap.pop()!;
    for (let i = 0; ;) {
      const least = [2 * i + 1, 2 * i + 2].reduce((m, c) => (c < heap.length && heap[c]![0] < heap[m]![0] ? c : m), i);
      if (least === i) break;
      swap(i, least);
      i = least;
    }
    if (link === to) {
      const path: number[] = [];
      for (let at = to; at !== from; at = before.get(at)!) path.unshift(at);
      return path;
    }
    if (paid > cost.get(link)!) continue;
    const here = net.links[link]!;
    for (const next of out[here.to]!) {
      const l = net.links[next]!;
      if (hairpin(net, here, l)) continue;
      const sum = paid + length[next]! * ((l.speed ?? 5) <= 5 ? 2.5 : 1);
      if (sum >= (cost.get(next) ?? Infinity)) continue;
      cost.set(next, sum);
      before.set(next, link);
      heap.push([sum, next]);
      for (let i = heap.length - 1; i > 0;) {
        const up = (i - 1) >> 1;
        if (heap[up]![0] <= heap[i]![0]) break;
        swap(i, up);
        i = up;
      }
    }
  }
  return null;
}

const costs = new WeakMap<RoadNet, Map<number, Float64Array>>();
/** Destinos cuyo reparto se guarda: varios coches que van al mismo sitio lo preguntan en cada cruce. */
const COSTS_KEPT = 12;

/** Metros de calzada hasta un tramo desde el principio de los demás, respetando los sentidos. */
export function costsTo(net: RoadNet, target: OnRoad): Float64Array {
  let kept = costs.get(net);
  if (!kept) costs.set(net, kept = new Map());
  const known = kept.get(target.link);
  if (known) return known;
  const { into, length } = lanesOf(net);
  const cost = new Float64Array(net.links.length).fill(Infinity);
  cost[target.link] = 0;
  const queue = [target.link];
  // Del destino hacia atrás.
  for (const link of queue) {
    for (const before of into[net.links[link]!.from]!) {
      const next = cost[link]! + length[before]!;
      if (next >= cost[before]! - 1e-6) continue;
      cost[before] = next;
      queue.push(before);
    }
  }
  if (kept.size >= COSTS_KEPT) kept.delete(kept.keys().next().value!);
  kept.set(target.link, cost);
  return cost;
}

/** Recorrido de un coche: el tramo en el que está y los que vienen después. */
export class Route {
  /** Tramos por delante; el primero es el actual. */
  private links: number[];
  /** Metros recorridos del tramo actual. */
  along = 0;
  /** Puede meterse por las calles reservadas al autobús: es una ambulancia. */
  buses = false;

  /** El tramo que acaba de dejar: la curva de salida aún depende de él. */
  private last: number | undefined;

  /** Adónde va; sin destino, en cada cruce decide al azar. */
  private target: OnRoad | null = null;

  private readonly lanes: Lanes;
  private readonly long: Float64Array;
  private plan: number[] | null;

  /** `plan` son los tramos que siguen, por orden: el recorrido de una línea. Sin él, decide en cada cruce. */
  constructor(private readonly net: RoadNet, link: number, private readonly pick: () => number, plan?: readonly number[]) {
    this.lanes = lanesOf(net);
    this.long = this.lanes.length;
    this.links = [link];
    this.plan = plan ? [...plan] : null;
    this.extend();
  }

  get link(): number {
    return this.links[0]!;
  }

  get speed(): number {
    return this.net.links[this.link]!.speed ?? 5;
  }

  private ends(link: number): readonly [Vec2, Vec2] {
    return this.lanes.ends[link]!;
  }

  /** El tramo que viene después, si ya se sabe. */
  get next(): number | undefined {
    return this.links[1];
  }

  length(link = this.link): number {
    return this.long[link]!;
  }

  get known(): number {
    let sum = 0;
    for (let i = 1; i < this.links.length; i += 1) sum += this.long[this.links[i]!]!;
    return sum;
  }

  /** Siempre se conocen dos cruces por delante. No vuelve atrás si hay otra salida. */
  private extend(): void {
    if (this.plan) {
      while (this.plan.length > 0 && (this.links.length < 3 || this.known < AHEAD_M)) this.links.push(this.plan.shift()!);
      return;
    }
    while (this.links.length < 3 || (this.links.length < 8 && this.known < AHEAD_M)) {
      const last = this.net.links[this.links[this.links.length - 1]!]!;
      const exits = this.lanes.out[last.to]!.filter((i) => this.buses || !this.net.links[i]!.bus);
      const onward = exits.filter((i) => this.net.links[i]!.to !== last.from);
      // Ni toma una horquilla, que no cabe en la calzada.
      const gentle = onward.filter((i) => !hairpin(this.net, last, this.net.links[i]!));
      // Sin nada que hacer allí, nadie se mete en un callejón.
      const through = (gentle.length > 0 ? gentle : onward).filter((i) => !blindAlley(this.net, i));
      const from = through.length > 0 ? through : onward.length > 0 ? onward : exits;
      if (from.length === 0) return;
      this.links.push(this.target ? this.shortest(exits, this.target) : from[Math.floor(this.pick() * from.length)]!);
    }
  }

  /** Salida que antes llega al destino. */
  private shortest(exits: readonly number[], target: OnRoad): number {
    const cost = costsTo(this.net, target);
    return exits.reduce((a, b) => (cost[b]! < cost[a]! ? b : a));
  }

  /** Va hacia un sitio, o sin rumbo con `null`. Los cruces que ya tiene encima no cambian. */
  head(to: OnRoad | null): void {
    if (!to && !this.target) return;
    this.target = to;
    if (!to) return;
    this.links.length = Math.min(this.links.length, this.length() - this.along < 9 ? 2 : 1);
    this.extend();
  }

  /** Deja lo que hacía y va a acabar al final de un tramo; el cruce que ya tiene encima no cambia. Devuelve los metros que le quedan, o `null` si no hay por dónde. */
  divert(to: number): number | null {
    const keep = this.links.slice(0, this.length() - this.along < 9 ? 2 : 1);
    const path = pathFor(this.net, keep[keep.length - 1]!, to);
    if (!path) return null;
    this.links.length = keep.length;
    this.plan = path;
    const left = [...keep, ...path].reduce((n, l) => n + this.length(l), -this.along);
    this.extend();
    return left;
  }

  /** Tramos que tiene por delante y metros hasta donde empieza cada uno (negativos en el actual). */
  legs(reach: number): { link: number; start: number }[] {
    const out: { link: number; start: number }[] = [];
    let start = -this.along;
    for (const link of this.links) {
      if (start > reach) break;
      out.push({ link, start });
      start += this.length(link);
    }
    return out;
  }

  /** Metros que quedan hasta ese punto si está en lo que ya se conoce del recorrido; si no, `Infinity`. */
  until({ link, along }: OnRoad): number {
    let start = -this.along;
    for (const l of this.links) {
      if (l === link && start + along > -PAST_M) return Math.max(0, start + along);
      start += this.length(l);
    }
    return Infinity;
  }

  /** Avanza unos metros exactos por el recorrido; `false` si se ha acabado. */
  travel(metres: number): boolean {
    this.along += metres;
    while (this.along > this.length()) {
      if (this.links.length < 2) {
        this.along = this.length();
        return false;
      }
      this.along -= this.length();
      this.last = this.links.shift();
      this.extend();
    }
    return true;
  }

  /** Avanza hasta la altura a la que está el coche; `ahead` da algo de margen en los cruces (−∞ no cambia de tramo). */
  advance(at: Vec2, ahead: number): void {
    for (;;) {
      const [a, b] = this.ends(this.link);
      const length = this.length();
      const on = ((at.x - a.x) * (b.x - a.x) + (at.z - a.z) * (b.z - a.z)) / length;
      this.along = Math.min(length, Math.max(0, on));
      if (on + ahead < length || this.links.length < 2) return;
      // Pasa al siguiente cuando está más cerca de él que del actual.
      const [c, d] = this.ends(this.links[1]!);
      const next = this.length(this.links[1]!);
      const beside = Math.min(next, Math.max(0, ((at.x - c.x) * (d.x - c.x) + (at.z - c.z) * (d.z - c.z)) / next));
      const off = Math.hypot(at.x - c.x - ((d.x - c.x) * beside) / next, at.z - c.z - ((d.z - c.z) * beside) / next);
      const off0 = Math.hypot(at.x - a.x - ((b.x - a.x) * this.along) / length, at.z - a.z - ((b.z - a.z) * this.along) / length);
      if (on < length && off > off0) return;
      this.last = this.links.shift();
      this.extend();
      return;
    }
  }

  /**
   * Punto a `s` metros por delante, desplazado `side` metros a la izquierda.
   * Las esquinas van redondeadas, como las traza quien conduce.
   */
  at(s: number, side = 0): Vec2 & { dx: number; dz: number } {
    let left = this.along + s;
    let i = 0;
    while (i < this.links.length - 1 && left > this.length(this.links[i]!)) {
      left -= this.length(this.links[i]!);
      i += 1;
    }
    const link = this.links[i]!;
    const length = this.length(link);
    left = Math.min(left, length);
    const before = i > 0 ? this.links[i - 1] : this.last;
    const after = this.links[i + 1];
    // El nudo del que acaba de salir o al que está a punto de llegar.
    const [from, to, past] = left < length / 2 ? [before, link, left] : [link, after, left - length];
    if (from && to) {
      const reach = Math.min(ROUNDING, this.length(from) / 2, this.length(to) / 2);
      if (Math.abs(past) < reach) {
        const [a, end] = this.ends(from);
        const [start, b] = this.ends(to);
        const node = corner(this.ends(from), this.ends(to), reach);
        const k0 = reach / this.length(from);
        const k1 = reach / this.length(to);
        const p0 = { x: end.x + (a.x - end.x) * k0, z: end.z + (a.z - end.z) * k0 };
        const p1 = { x: start.x + (b.x - start.x) * k1, z: start.z + (b.z - start.z) * k1 };
        const t = (past + reach) / (2 * reach);
        const u = 1 - t;
        const tx = (node.x - p0.x) * u + (p1.x - node.x) * t;
        const tz = (node.z - p0.z) * u + (p1.z - node.z) * t;
        const len = Math.hypot(tx, tz);
        if (len > 1e-3) {
          const dx = tx / len;
          const dz = tz / len;
          return { x: u * u * p0.x + 2 * u * t * node.x + t * t * p1.x + dz * side, z: u * u * p0.z + 2 * u * t * node.z + t * t * p1.z - dx * side, dx, dz };
        }
      }
    }
    const [a, b] = this.ends(link);
    const dx = (b.x - a.x) / length;
    const dz = (b.z - a.z) / length;
    return { x: a.x + dx * left + dz * side, z: a.z + dz * left - dx * side, dx, dz };
  }

  /** Metros hasta la próxima curva cerrada. */
  untilBend(): number {
    let far = this.length() - this.along;
    for (let i = 1; i < this.links.length; i += 1) {
      const [a, b] = this.ends(this.links[i - 1]!);
      const [c, d] = this.ends(this.links[i]!);
      const cos = ((b.x - a.x) * (d.x - c.x) + (b.z - a.z) * (d.z - c.z)) / (this.length(this.links[i - 1]!) * this.length(this.links[i]!));
      if (cos < 0.9) return far;
      far += this.length(this.links[i]!);
    }
    return Infinity;
  }
}
