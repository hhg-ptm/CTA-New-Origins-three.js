import type { Vec2 } from './geom';

/** Tramos de calle de sentido único entre cruces; una de doble sentido son dos. */
export interface RoadNet {
  nodes: readonly Vec2[];
  links: readonly { from: number; to: number; /** Velocidad en m/s. */ speed?: number }[];
}

/** Recorrido de un coche: el tramo en el que está y los que vienen después. */
export class Route {
  /** Tramos por delante; el primero es el actual. */
  private links: number[];
  /** Metros recorridos del tramo actual. */
  along = 0;

  constructor(private readonly net: RoadNet, link: number, private readonly pick: () => number) {
    this.links = [link];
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
    const [a, b] = this.ends(link);
    return Math.hypot(b.x - a.x, b.z - a.z);
  }

  /** Siempre se conocen dos cruces por delante. No vuelve atrás si hay otra salida. */
  private extend(): void {
    while (this.links.length < 3) {
      const last = this.net.links[this.links[this.links.length - 1]!]!;
      const exits = this.net.links.flatMap((l, i) => (l.from === last.to ? [i] : []));
      const onward = exits.filter((i) => this.net.links[i]!.to !== last.from);
      const from = onward.length > 0 ? onward : exits;
      if (from.length === 0) return;
      this.links.push(from[Math.floor(this.pick() * from.length)]!);
    }
  }

  /** Avanza hasta la altura a la que está el coche; `ahead` da algo de margen en los cruces. */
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
      this.links.shift();
      this.extend();
      return;
    }
  }

  /** Punto a `s` metros por delante, desplazado `side` metros a la izquierda. */
  at(s: number, side = 0): Vec2 & { dx: number; dz: number } {
    let left = this.along + s;
    for (let i = 0; ; i += 1) {
      const link = this.links[i]!;
      const length = this.length(link);
      if (left <= length || i === this.links.length - 1) {
        const [a, b] = this.ends(link);
        const dx = (b.x - a.x) / length;
        const dz = (b.z - a.z) / length;
        const t = Math.min(left, length);
        return { x: a.x + dx * t + dz * side, z: a.z + dz * t - dx * side, dx, dz };
      }
      left -= length;
    }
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
