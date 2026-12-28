import type { StreamDef } from './zone';

/** Lo que baja el agua desde la cota de los datos, que es la del borde de un cauce de 45 cm. */
const SUNK_M = 0.23;
/** A cada lado del eje: hasta ahí llega el agua si la orilla no la corta antes. */
export const HALF_M = 2.7;
/** Lo que sigue por cada punta, hasta morir contra el talud. */
const TAIL_M = 5;
const STEP_M = 1.5;
const CELL = 16;

/** Un punto del eje: cota del agua, hacia dónde corre, lo recorrido y lo deprisa que cae, de 0 a 1. */
export interface StreamNode {
  x: number;
  z: number;
  level: number;
  dx: number;
  dz: number;
  along: number;
  rapid: number;
}

/** El eje de un arroyo a pasos cortos, con las curvas suavizadas y las puntas alargadas. */
export function course({ line }: StreamDef): StreamNode[] {
  const raw = Array.from({ length: line.length / 3 }, (_, i) => ({ x: line[i * 3]!, z: line[i * 3 + 1]!, level: line[i * 3 + 2]! - SUNK_M }));
  const stretch = (e: (typeof raw)[number], q: (typeof raw)[number]): (typeof raw)[number] => {
    const len = Math.hypot(e.x - q.x, e.z - q.z) || 1;
    return { x: e.x + ((e.x - q.x) / len) * TAIL_M, z: e.z + ((e.z - q.z) / len) * TAIL_M, level: e.level };
  };
  const pts = [stretch(raw[0]!, raw[1]!), ...raw, stretch(raw.at(-1)!, raw.at(-2)!)];
  const fine = pts.slice(1).flatMap((b, i) => {
    const a = pts[i]!;
    const n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.z - a.z) / STEP_M));
    return Array.from({ length: n }, (_, k) => ({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n, level: a.level + ((b.level - a.level) * k) / n }));
  });
  fine.push(pts.at(-1)!);
  let along = 0;
  return fine.map((p, i) => {
    const [a, b] = [fine[Math.max(0, i - 2)]!, fine[Math.min(fine.length - 1, i + 2)]!];
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    if (i > 0) along += Math.hypot(p.x - fine[i - 1]!.x, p.z - fine[i - 1]!.z);
    return { ...p, dx: (b.x - a.x) / len, dz: (b.z - a.z) / len, along, rapid: Math.min(1, Math.max(0, ((a.level - b.level) / len - 0.008) / 0.06)) };
  });
}

/** Todos los arroyos de la ciudad: su trazado y dónde hay agua. */
export class Streams {
  readonly lines: readonly StreamNode[][];
  private readonly cells = new Map<string, [StreamNode, StreamNode][]>();

  constructor(defs: readonly StreamDef[]) {
    this.lines = defs.map(course);
    for (const line of this.lines) for (let i = 1; i < line.length; i += 1) {
      const pair: [StreamNode, StreamNode] = [line[i - 1]!, line[i]!];
      const [a, b] = pair;
      for (let u = Math.floor((Math.min(a.x, b.x) - HALF_M) / CELL); u <= Math.floor((Math.max(a.x, b.x) + HALF_M) / CELL); u += 1) {
        for (let v = Math.floor((Math.min(a.z, b.z) - HALF_M) / CELL); v <= Math.floor((Math.max(a.z, b.z) + HALF_M) / CELL); v += 1) {
          const key = `${u},${v}`;
          const list = this.cells.get(key);
          if (list) list.push(pair);
          else this.cells.set(key, [pair]);
        }
      }
    }
  }

  /** Cota del agua en un punto, o `null` si cae fuera del cauce. */
  levelAt(x: number, z: number): number | null {
    let best = HALF_M;
    let level: number | null = null;
    for (const [a, b] of this.cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []) {
      const [ex, ez] = [b.x - a.x, b.z - a.z];
      const t = Math.min(1, Math.max(0, ((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez || 1)));
      const off = Math.hypot(x - a.x - ex * t, z - a.z - ez * t);
      if (off >= best) continue;
      best = off;
      level = a.level + (b.level - a.level) * t;
    }
    return level;
  }
}

const known = new WeakMap<object, Streams>();
/** Los de una zona, hechos una sola vez. */
export function streamsOf(zone: { readonly streams?: readonly StreamDef[] }): Streams {
  let found = known.get(zone);
  if (!found) {
    found = new Streams(zone.streams ?? []);
    known.set(zone, found);
  }
  return found;
}
