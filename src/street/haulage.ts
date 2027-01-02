import type { Vec2 } from '../core/geom';
import { DELIVERY_S } from '../empire/business';
import { goodById, placeName } from '../empire/catalog';
import type { Empire } from '../empire/empire';
import { firstName } from '../empire/people';
import type { Employee } from '../empire/staff';

/** Algo del negocio que se mueve por la ciudad, o quien lo vende en la calle. */
export interface HaulMark extends Vec2 {
  /** La furgoneta de un conductor, el pedido de material o un distribuidor. */
  kind: 'van' | 'supply' | 'dealer';
  name: string;
  note: string;
}

export interface Road {
  points: readonly Vec2[];
  /** Lo que se tarda en recorrerlo sin prisa. */
  seconds: number;
}

export interface HaulGame {
  empire: Empire;
  door(site: string): Vec2 | null;
  /** Por dónde se va en coche de un sitio a otro. */
  road(from: Vec2, to: Vec2): Road | null;
  /** De dónde sale el material que se pide. */
  depot(to: Vec2): Vec2 | null;
  /** Dónde para un distribuidor. */
  beat(e: Employee): Vec2 | null;
}

/** Un trayecto, con los metros que lleva andados en cada punto. */
interface Way {
  points: readonly Vec2[];
  along: number[];
  seconds: number;
}

interface Run {
  mark: HaulMark;
  way: Way;
  /** Cuánto lleva hecho, de 0 a 1. */
  done(): number;
}

const LOOK_S = 0.5;
/** Por corto que sea, da tiempo a verlo; por largo, no se tira media jornada en la calle. */
const TRIP_LEAST_S = 60;
const TRIP_MOST_S = 240;

/**
 * Lo que va de camino, para los mapas. No cambia ninguna cuenta: el conductor sale con tiempo para llegar justo al acabar
 * la jornada, que es cuando `Trade` pasa la mercancía de un local a otro. Por eso tampoco hay nada que guardar.
 */
export class Haulage {
  readonly marks: HaulMark[] = [];
  private runs: Run[] = [];
  private readonly ways = new Map<string, Way>();
  private readonly known = new Map<string, HaulMark>();
  private lookIn = 0;
  /** Trayectos por calcular en esta vuelta: uno cada vez, para no dar un tirón. */
  private budget = 1;

  constructor(private readonly game: HaulGame) {}

  update(dt: number): void {
    this.lookIn -= dt;
    if (this.lookIn <= 0) this.look();
    for (const run of this.runs) place(run.way, run.done(), run.mark);
  }

  look(): void {
    this.lookIn = LOOK_S;
    this.budget = 1;
    this.runs = [];
    this.marks.length = 0;
    const { empire } = this.game;
    for (const e of empire.trade.staff) {
      if (e.role === 'conductor') this.van(e);
      else if (e.role === 'distribuidor') this.dealer(e);
    }
    for (const b of empire.businesses) {
      if (b.ordered <= 0 || b.due <= 0) continue;
      const to = this.game.door(b.site.id);
      const from = to && this.game.depot(to);
      const way = from && this.way(`material>${b.site.id}`, from, to);
      if (!way) continue;
      const mark = this.mark(`material-${b.site.id}`, 'supply');
      mark.name = 'Material en camino';
      mark.note = `${b.ordered} de ${(b.type.feed?.name ?? 'material').toLowerCase()} para ${placeName(b.site)}`;
      this.start({ mark, way, done: () => 1 - (b.due - empire.sinceTick) / DELIVERY_S });
    }
  }

  private van(e: Employee): void {
    const { empire } = this.game;
    const cargo = empire.trade.cargo(e);
    // Con el local precintado no se trabaja, y de vacío no se sale.
    if (!cargo || cargo.load.length === 0 || cargo.from.sealed > 0) return;
    if (empire.untilShift > TRIP_MOST_S) return;
    const [from, to] = [this.game.door(cargo.from.site.id), this.game.door(cargo.to.site.id)];
    const way = from && to && this.way(`${cargo.from.site.id}>${cargo.to.site.id}`, from, to);
    if (!way) return;
    const lasts = Math.min(TRIP_MOST_S, Math.max(TRIP_LEAST_S, way.seconds));
    if (empire.untilShift > lasts) return;
    const mark = this.mark(`van-${e.who}`, 'van');
    mark.name = `Reparto de ${firstName(e.who)}`;
    mark.note = `Lleva ${cargo.load.map(({ good, qty }) => `${qty} de ${goodById(good)!.name.toLowerCase()}`).join(' y ')} a ${placeName(cargo.to.site)}`;
    this.start({ mark, way, done: () => 1 - empire.untilShift / lasts });
  }

  private dealer(e: Employee): void {
    const at = this.game.beat(e);
    if (!at) return;
    const mark = this.mark(`calle-${e.who}`, 'dealer');
    mark.x = at.x;
    mark.z = at.z;
    mark.name = firstName(e.who);
    mark.note = `Distribuidor en ${e.to} · ${e.load > 0 ? `lleva ${e.load}` : 'no le queda nada'}`;
    this.marks.push(mark);
  }

  private start(run: Run): void {
    place(run.way, run.done(), run.mark);
    this.runs.push(run);
    this.marks.push(run.mark);
  }

  /** Siempre el mismo objeto para lo mismo: el mapa recuerda sobre cuál está el ratón. */
  private mark(key: string, kind: HaulMark['kind']): HaulMark {
    let mark = this.known.get(key);
    if (!mark) this.known.set(key, mark = { kind, x: 0, z: 0, name: '', note: '' });
    return mark;
  }

  private way(key: string, from: Vec2, to: Vec2): Way | null {
    const known = this.ways.get(key);
    if (known) return known;
    if (this.budget <= 0) return null;
    this.budget -= 1;
    const road = this.game.road(from, to) ?? { points: [from, to], seconds: TRIP_LEAST_S };
    const points = [from, ...road.points, to];
    const along = [0];
    for (let i = 1; i < points.length; i += 1) along.push(along[i - 1]! + Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.z - points[i - 1]!.z));
    const way = { points, along, seconds: road.seconds };
    this.ways.set(key, way);
    return way;
  }
}

/** Pone algo en su punto del trayecto. */
function place({ points, along }: Way, done: number, at: Vec2): void {
  const far = Math.min(1, Math.max(0, done)) * along[along.length - 1]!;
  let i = 1;
  while (i < along.length - 1 && along[i]! < far) i += 1;
  const [a, b] = [points[i - 1]!, points[i]!];
  const k = Math.min(1, (far - along[i - 1]!) / (along[i]! - along[i - 1]! || 1));
  at.x = a.x + (b.x - a.x) * k;
  at.z = a.z + (b.z - a.z) * k;
}
