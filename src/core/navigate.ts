import type { Vec2 } from './geom';
import type { RoadNet } from './roads';

/** Rutas del mapa: por la calzada respetando el sentido de cada calle, o a pie por cualquier camino. */
export type Travel = 'car' | 'foot';
export type RouteKind = 'fast' | 'short' | 'other' | 'walk';

export interface RoutePlan {
  kind: RouteKind;
  travel: Travel;
  /** Todo el recorrido, de la salida al destino. */
  points: readonly Vec2[];
  /** Puntos entre los que se va por la calzada; fuera de ellos se anda. */
  drive: { from: number; to: number } | null;
  metres: number;
  seconds: number;
}

/** Red dirigida, preparada para buscar en ella. */
export interface Graph {
  nodes: readonly Vec2[];
  from: Int32Array;
  to: Int32Array;
  length: Float64Array;
  /** Velocidad en m/s. */
  speed: Float64Array;
  /** Tramos que salen de cada cruce. */
  exits: readonly (readonly number[])[];
}

const WALK_SPEED = 2;
/** Segundos que cuesta girar de golpe y dar media vuelta. */
const TURN_S = 3;
const BACK_S = 45;

function graphOf(nodes: readonly Vec2[], links: readonly { from: number; to: number; speed: number }[]): Graph {
  const exits: number[][] = nodes.map(() => []);
  links.forEach((l, i) => exits[l.from]!.push(i));
  return {
    nodes, exits,
    from: Int32Array.from(links, (l) => l.from), to: Int32Array.from(links, (l) => l.to),
    length: Float64Array.from(links, (l) => Math.hypot(nodes[l.to]!.x - nodes[l.from]!.x, nodes[l.to]!.z - nodes[l.from]!.z)),
    speed: Float64Array.from(links, (l) => l.speed),
  };
}

/** Calles por las que puede ir un coche: fuera quedan las del autobús. */
export const roadGraph = (net: RoadNet): Graph => graphOf(net.nodes, net.links.filter((l) => !l.bus).map((l) => ({ from: l.from, to: l.to, speed: l.speed ?? 5 })));

/** Caminos a pie, en los dos sentidos. `nodes` y `links` van en listas planas. */
export function footGraph(nodes: readonly number[], links: readonly number[]): Graph {
  const spots = Array.from({ length: nodes.length / 2 }, (_, i) => ({ x: nodes[i * 2]!, z: nodes[i * 2 + 1]! }));
  const both: { from: number; to: number; speed: number }[] = [];
  for (let i = 0; i < links.length; i += 2) both.push({ from: links[i]!, to: links[i + 1]!, speed: WALK_SPEED }, { from: links[i + 1]!, to: links[i]!, speed: WALK_SPEED });
  return graphOf(spots, both);
}

interface Hook extends Vec2 {
  link: number;
  along: number;
  off: number;
}

/** Tramos por los que se puede entrar a la red cerca de un sitio, del más cercano al más lejano. */
function hooks(graph: Graph, at: Vec2, slack: number): Hook[] {
  const all: Hook[] = [];
  let best = Infinity;
  for (let link = 0; link < graph.from.length; link += 1) {
    const a = graph.nodes[graph.from[link]!]!;
    const b = graph.nodes[graph.to[link]!]!;
    const length = graph.length[link]!;
    if (length < 1e-6) continue;
    const along = Math.min(length, Math.max(0, ((at.x - a.x) * (b.x - a.x) + (at.z - a.z) * (b.z - a.z)) / length));
    const x = a.x + ((b.x - a.x) * along) / length;
    const z = a.z + ((b.z - a.z) * along) / length;
    const off = Math.hypot(at.x - x, at.z - z);
    if (off > best + slack) continue;
    best = Math.min(best, off);
    all.push({ x, z, link, along, off });
  }
  return all.filter((k) => k.off <= best + slack).sort((p, q) => p.off - q.off);
}

/** Cola de prioridad mínima. */
class Heap {
  private readonly keys: number[] = [];
  private readonly items: number[] = [];

  push(key: number, item: number): void {
    const { keys, items } = this;
    let i = keys.length;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (keys[up]! <= key) break;
      keys[i] = keys[up]!;
      items[i] = items[up]!;
      i = up;
    }
    keys[i] = key;
    items[i] = item;
  }

  pop(): { key: number; item: number } | null {
    const { keys, items } = this;
    if (keys.length === 0) return null;
    const top = { key: keys[0]!, item: items[0]! };
    const key = keys.pop()!;
    const item = items.pop()!;
    const n = keys.length;
    if (n === 0) return top;
    let i = 0;
    for (;;) {
      let down = i * 2 + 1;
      if (down >= n) break;
      if (down + 1 < n && keys[down + 1]! < keys[down]!) down += 1;
      if (keys[down]! >= key) break;
      keys[i] = keys[down]!;
      items[i] = items[down]!;
      i = down;
    }
    keys[i] = key;
    items[i] = item;
    return top;
  }
}

interface Search {
  /** Rumbo del coche en movimiento: no se le pide que dé la vuelta. */
  facing?: Vec2 | undefined;
  /** Cuenta solo los metros. */
  shortest?: boolean;
  /** Encarece tramos, para buscar alternativas. */
  dear?: ReadonlySet<number>;
}

interface Found {
  links: number[];
  points: Vec2[];
  metres: number;
  seconds: number;
}

/** Mejor camino entre dos sitios por la red. Entra y sale por donde más convenga cerca de cada uno. */
function search(graph: Graph, from: Vec2, to: Vec2, { facing, shortest = false, dear }: Search): Found | null {
  const count = graph.from.length;
  const weigh = (link: number, metres: number): number => (shortest ? metres / 7 : metres / graph.speed[link]!) * (dear?.has(link) ? 2.4 : 1);
  const starts = hooks(graph, from, 14);
  const ends = new Map<number, Hook>();
  for (const k of hooks(graph, to, 45)) if (!ends.has(k.link)) ends.set(k.link, k);
  const cost = new Float64Array(count).fill(Infinity);
  const prev = new Int32Array(count).fill(-1);
  const heap = new Heap();
  const entry = new Map<number, Hook>();
  let bestCost = Infinity;
  let bestEnd = -1;
  /** Tramo desde el que se entra al último, que puede recorrerse a medias. */
  let tail = -1;
  let direct: Hook | null = null;
  /** `cost` es lo que cuesta estar al final del tramo. */
  for (const s of starts) {
    const dx = graph.nodes[graph.to[s.link]!]!.x - graph.nodes[graph.from[s.link]!]!.x;
    const dz = graph.nodes[graph.to[s.link]!]!.z - graph.nodes[graph.from[s.link]!]!.z;
    const against = facing && dx * facing.x + dz * facing.z < 0 ? BACK_S : 0;
    const base = s.off * 1.2 + against;
    const end = ends.get(s.link);
    if (end && end.along >= s.along) {
      const total = base + weigh(s.link, end.along - s.along) + end.off;
      if (total < bestCost) [bestCost, bestEnd, direct] = [total, s.link, s];
    }
    const c = base + weigh(s.link, graph.length[s.link]! - s.along);
    if (c >= cost[s.link]!) continue;
    cost[s.link] = c;
    entry.set(s.link, s);
    heap.push(c, s.link);
  }
  for (let top = heap.pop(); top && top.key < bestCost; top = heap.pop()) {
    const { key, item: link } = top;
    if (key > cost[link]!) continue;
    const [a, b] = [graph.nodes[graph.from[link]!]!, graph.nodes[graph.to[link]!]!];
    for (const next of graph.exits[graph.to[link]!]!) {
      const c = graph.nodes[graph.to[next]!]!;
      let turn = 0;
      if (graph.speed[link]! > WALK_SPEED) {
        if (graph.to[next] === graph.from[link]) turn = BACK_S;
        else {
          const cos = ((b.x - a.x) * (c.x - b.x) + (b.z - a.z) * (c.z - b.z)) / (graph.length[link]! * graph.length[next]! || 1);
          if (cos < 0.6) turn = TURN_S;
        }
      }
      const end = ends.get(next);
      if (end) {
        const total = key + turn + weigh(next, end.along) + end.off;
        if (total < bestCost) {
          [bestCost, bestEnd, direct] = [total, next, null];
          tail = link;
        }
      }
      const total = key + turn + weigh(next, graph.length[next]!);
      if (total >= cost[next]!) continue;
      cost[next] = total;
      prev[next] = link;
      entry.delete(next);
      heap.push(total, next);
    }
  }
  if (bestEnd < 0) return null;
  const links = [bestEnd];
  if (!direct) for (let l = tail; l >= 0; l = prev[l]!) links.unshift(l);
  const first = direct ?? entry.get(links[0]!)!;
  const last = ends.get(bestEnd)!;
  const points: Vec2[] = [{ x: first.x, z: first.z }];
  let metres = 0;
  let seconds = 0;
  links.forEach((l, i) => {
    const a = i === 0 ? first.along : 0;
    const b = i === links.length - 1 ? last.along : graph.length[l]!;
    metres += b - a;
    seconds += (b - a) / graph.speed[l]!;
    points.push(i === links.length - 1 ? { x: last.x, z: last.z } : graph.nodes[graph.to[l]!]!);
  });
  return { links, points: points.filter((p, i) => i === 0 || Math.hypot(p.x - points[i - 1]!.x, p.z - points[i - 1]!.z) > 0.05), metres, seconds };
}

const apart = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);

/** Tramo a pie, con los pasos que hay de la red a cada punta. */
function stroll(foot: Graph | null, from: Vec2, to: Vec2): { points: Vec2[]; metres: number } {
  const straight = { points: [from, to], metres: apart(from, to) };
  if (!foot || straight.metres < 12) return straight;
  const way = search(foot, from, to, {});
  if (!way) return straight;
  const points = [from, ...way.points, to];
  const metres = way.metres + apart(from, way.points[0]!) + apart(way.points[way.points.length - 1]!, to);
  // Con el destino a la vista no hace falta rodear por el camino.
  return metres > straight.metres * 2.2 && straight.metres < 40 ? straight : { points, metres };
}

export class Wayfinder {
  constructor(private readonly roads: Graph, private readonly foot: Graph | null) {}

  /** Punto de los caminos a pie más cercano a un sitio. */
  nearestWalk(to: Vec2): Vec2 {
    const near = this.foot && hooks(this.foot, to, 0)[0];
    return near ? { x: near.x, z: near.z } : to;
  }

  walk(from: Vec2, to: Vec2): RoutePlan {
    const { points, metres } = stroll(this.foot, from, to);
    return { kind: 'walk', travel: 'foot', points, drive: null, metres, seconds: metres / WALK_SPEED };
  }

  /** El camino más rápido por la calzada, sin más vueltas. */
  road(from: Vec2, to: Vec2): { points: Vec2[]; seconds: number } | null {
    return search(this.roads, from, to, {});
  }

  /** Hasta tres recorridos por la calzada: el más rápido, el más corto y otro distinto. */
  drives(from: Vec2, to: Vec2, facing?: Vec2): RoutePlan[] {
    const fast = search(this.roads, from, to, { facing });
    if (!fast) return [];
    const plans: { kind: RouteKind; way: Found }[] = [{ kind: 'fast', way: fast }];
    /** Parte del recorrido que no comparte con ninguno de los que ya hay. */
    const fresh = (way: Found): number => {
      const own = way.links.reduce((sum, l) => sum + this.roads.length[l]!, 0) || 1;
      return Math.min(...plans.map((p) => way.links.reduce((sum, l) => sum + (p.way.links.includes(l) ? 0 : this.roads.length[l]!), 0) / own));
    };
    const short = search(this.roads, from, to, { facing, shortest: true });
    if (short && short.metres < fast.metres - 15 && fresh(short) > 0.12) plans.push({ kind: 'short', way: short });
    const other = search(this.roads, from, to, { facing, dear: new Set(plans.flatMap((p) => p.way.links)) });
    if (other && fresh(other) > 0.3 && other.seconds < fast.seconds * 1.9 + 20) plans.push({ kind: 'other', way: other });
    return plans.map(({ kind, way }) => this.join(kind, way, from, to));
  }

  private join(kind: RouteKind, way: Found, from: Vec2, to: Vec2): RoutePlan {
    const last = way.points[way.points.length - 1]!;
    // Del coche al destino, si la calle no llega, se va andando.
    const ending = apart(last, to) > 14 ? stroll(this.foot, last, to) : { points: [last], metres: 0 };
    const start = apart(from, way.points[0]!) > 14 ? stroll(this.foot, from, way.points[0]!) : { points: [from], metres: apart(from, way.points[0]!) };
    const head = apart(start.points[start.points.length - 1]!, way.points[0]!) < 0.05 ? start.points.slice(0, -1) : start.points;
    const points = [...head, ...way.points, ...ending.points.slice(1)];
    return {
      kind, travel: 'car', points, drive: { from: head.length, to: head.length + way.points.length - 1 },
      metres: start.metres + way.metres + ending.metres, seconds: way.seconds + (start.metres + ending.metres) / WALK_SPEED,
    };
  }
}

/** Metros hasta los que se da por seguido el recorrido. */
const STRAY_M = { car: 24, foot: 16 } as const;
const ARRIVE_M = 7;

/** Guía por una ruta elegida: quita lo recorrido y la rehace si uno se sale. */
export class Guide {
  plan: RoutePlan | null = null;
  target: Vec2 | null = null;
  /** Punto por el que va: entre `points[leg]` y el siguiente. */
  private leg = 0;
  private at: Vec2 = { x: 0, z: 0 };
  private left = 0;
  private wait = 0;
  private wasDriving = false;

  constructor(private readonly wayfinder: Wayfinder) {}

  follow(plan: RoutePlan, target: Vec2, driving: boolean): void {
    this.plan = plan;
    this.target = target;
    this.wasDriving = driving;
    this.leg = 0;
    this.at = plan.points[0]!;
    this.left = plan.metres;
    this.wait = 1;
  }

  clear(): void {
    this.plan = null;
    this.target = null;
  }

  /** Metros que quedan. */
  get metres(): number {
    return this.left;
  }

  /** Lo que queda por recorrer, desde donde está uno; `drive` marca qué parte va por la calzada. */
  get ahead(): { points: Vec2[]; drive: { from: number; to: number } | null } {
    const { plan } = this;
    if (!plan) return { points: [], drive: null };
    const shift = this.leg;
    const drive = plan.drive && plan.drive.to > shift ? { from: Math.max(0, plan.drive.from - shift), to: plan.drive.to - shift } : null;
    return { points: [this.at, ...plan.points.slice(this.leg + 1)], drive };
  }

  /** Avanza por la ruta. Devuelve `true` al llegar. */
  update(dt: number, me: Vec2, driving: boolean, facing?: Vec2): boolean {
    const { plan, target } = this;
    if (!plan || !target) return false;
    // Se llega andando; en coche basta con quedar en la calle de al lado.
    const nearEnd = apart(me, target);
    if (nearEnd < ARRIVE_M || (driving && nearEnd < 16 && !(plan.drive && plan.drive.to < plan.points.length - 1))) {
      this.clear();
      return true;
    }
    this.wait -= dt;
    let best = { off: Infinity, leg: this.leg, at: this.at };
    let reach = 0;
    for (let i = this.leg; i < plan.points.length - 1 && reach < 90; i += 1) {
      const [a, b] = [plan.points[i]!, plan.points[i + 1]!];
      const length = apart(a, b);
      const t = length < 1e-6 ? 0 : Math.min(1, Math.max(0, ((me.x - a.x) * (b.x - a.x) + (me.z - a.z) * (b.z - a.z)) / (length * length)));
      const at = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
      const off = apart(me, at);
      if (off < best.off - 0.01) best = { off, leg: i, at };
      reach += length;
    }
    const switched = driving !== this.wasDriving;
    if ((switched || best.off > STRAY_M[driving ? 'car' : 'foot']) && this.wait <= 0) {
      // Al subirse o bajarse del coche cambia la forma de ir.
      const again = driving ? this.wayfinder.drives(me, target, facing)[0] : switched || plan.travel === 'foot' ? this.wayfinder.walk(me, target) : this.wayfinder.drives(me, target)[0];
      if (again) this.follow(again, target, driving);
      this.wait = 1.5;
      return false;
    }
    this.leg = best.leg;
    this.at = best.at;
    let left = apart(best.at, plan.points[best.leg + 1] ?? best.at);
    for (let i = best.leg + 1; i < plan.points.length - 1; i += 1) left += apart(plan.points[i]!, plan.points[i + 1]!);
    this.left = left;
    return false;
  }
}

export const distanceLabel = (metres: number): string => (metres < 995 ? `${Math.max(10, Math.round(metres / 10) * 10)} m` : `${(metres / 1000).toFixed(1).replace('.', ',')} km`);
export const timeLabel = (seconds: number): string => (seconds < 55 ? `${Math.max(5, Math.round(seconds / 5) * 5)} s` : `${Math.round(seconds / 60) || 1} min`);
