import type { Vec2 } from './geom';

/** Tramos de calle de sentido único entre cruces; una de doble sentido son dos. */
export interface RoadNet {
  nodes: readonly Vec2[];
  links: readonly { from: number; to: number; /** Velocidad en m/s. */ speed?: number; /** Solo pasa el autobús. */ bus?: boolean }[];
}

/** Punto de la calzada más cercano a un sitio. */
export interface OnRoad extends Vec2 {
  link: number;
  along: number;
  /** Metros desde el sitio. */
  off: number;
}

export function nearestOnRoad(net: RoadNet, at: Vec2): OnRoad {
  let best: OnRoad = { x: at.x, z: at.z, link: 0, along: 0, off: Infinity };
  net.links.forEach(({ from, to }, link) => {
    const a = net.nodes[from]!;
    const b = net.nodes[to]!;
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const along = Math.min(length, Math.max(0, ((at.x - a.x) * (b.x - a.x) + (at.z - a.z) * (b.z - a.z)) / length));
    const x = a.x + ((b.x - a.x) * along) / length;
    const z = a.z + ((b.z - a.z) * along) / length;
    const off = Math.hypot(at.x - x, at.z - z);
    if (off < best.off) best = { x, z, link, along, off };
  });
  return best;
}

/** Metros antes y después de un cruce en los que se traza la curva. */
const ROUNDING = 5.5;

/** Recorrido de un coche: el tramo en el que está y los que vienen después. */
/** Largo de cada tramo, medido una vez. */
const lengths = new WeakMap<RoadNet, Float64Array>();

function lengthsOf(net: RoadNet): Float64Array {
  let list = lengths.get(net);
  if (!list) {
    list = Float64Array.from(net.links, (l) => Math.hypot(net.nodes[l.to]!.x - net.nodes[l.from]!.x, net.nodes[l.to]!.z - net.nodes[l.from]!.z));
    lengths.set(net, list);
  }
  return list;
}

/** Metros de recorrido que se conocen como poco: en una glorieta tres tramos no llegan a nada. */
const AHEAD_M = 26;

export class Route {
  /** Tramos por delante; el primero es el actual. */
  private links: number[];
  /** Metros recorridos del tramo actual. */
  along = 0;

  /** El tramo que acaba de dejar: la curva de salida aún depende de él. */
  private last: number | undefined;

  /** Adónde va; sin destino, en cada cruce decide al azar. */
  private target: OnRoad | null = null;

  private readonly long: Float64Array;
  private readonly plan: number[] | null;

  /** `plan` son los tramos que siguen, por orden: el recorrido de una línea. Sin él, decide en cada cruce. */
  constructor(private readonly net: RoadNet, link: number, private readonly pick: () => number, plan?: readonly number[]) {
    this.long = lengthsOf(net);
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
    const { from, to } = this.net.links[link]!;
    return [this.net.nodes[from]!, this.net.nodes[to]!];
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
      const exits = this.net.links.flatMap((l, i) => (l.from === last.to && !l.bus ? [i] : []));
      const onward = exits.filter((i) => this.net.links[i]!.to !== last.from);
      const from = onward.length > 0 ? onward : exits;
      if (from.length === 0) return;
      this.links.push(this.target ? this.shortest(exits, this.target) : from[Math.floor(this.pick() * from.length)]!);
    }
  }

  /** Salida que antes llega al destino. */
  private shortest(exits: readonly number[], target: OnRoad): number {
    // Coste de llegar desde el principio de cada tramo, relajando hasta que no mejore.
    const cost = this.net.links.map((_, i) => (i === target.link ? target.along : Infinity));
    for (let changed = true; changed;) {
      changed = false;
      this.net.links.forEach((l, i) => {
        const next = Math.min(...this.net.links.flatMap((o, k) => (o.from === l.to ? [cost[k]!] : [])), Infinity) + this.length(i);
        if (next < cost[i]! - 1e-6) {
          cost[i] = next;
          changed = true;
        }
      });
    }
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
        const [a, node] = this.ends(from);
        const b = this.ends(to)[1];
        const k0 = reach / this.length(from);
        const k1 = reach / this.length(to);
        const p0 = { x: node.x + (a.x - node.x) * k0, z: node.z + (a.z - node.z) * k0 };
        const p1 = { x: node.x + (b.x - node.x) * k1, z: node.z + (b.z - node.z) * k1 };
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
