import { rectPolygon, segmentsCross, pointInPolygon, type Vec2 } from '../core/geom';
import { pieceOf, type Piece } from './catalog';
import { blockedSpans, CEILING_M, roomAt, WALL_M, wallRect, wallsOf, type PlanDef, type Wall } from './plan';

/** Un mueble puesto: sitio en el plano cada 5 cm, giro cada 15° y color. */
export interface Placed {
  piece: string;
  x: number;
  z: number;
  turn: number;
  tint: number;
}
export const STEP_M = 0.05;
export const TURN_DEG = 15;
export const MOST = 60;
/** Lo que se deja libre a cada lado de una puerta. */
const DOORWAY_M = 0.7;
/** Radio de quien anda por casa. */
const BODY_M = 0.24;
/** Lado de la cuadrícula con la que se mira por dónde se pasa. */
export const CELL_M = 0.15;

export type Why = 'fuera' | 'muro' | 'puerta' | 'mueble' | 'pared' | 'ventana' | 'paso' | 'muchos';
export const WHY: Readonly<Record<Why, string>> = {
  fuera: 'Se sale de la casa.', muro: 'Atraviesa una pared.', puerta: 'Tapa una puerta.', mueble: 'Choca con otra cosa.', pared: 'Tiene que ir pegado a una pared.', ventana: 'Ahí hay una ventana o una puerta.',
  paso: 'Dejaría sin paso a una habitación, a la cama o al armario.', muchos: `No caben más de ${MOST} cosas.`,
};

export const snap = (v: number, step = STEP_M): number => Math.round(Math.round(v / step) * step * 1000) / 1000;
export const turned = (deg: number): number => ((Math.round(deg / TURN_DEG) * TURN_DEG) % 360 + 360) % 360;
const rad = (deg: number): number => (deg * Math.PI) / 180;

export const outlineOf = ({ x, z, turn }: Pick<Placed, 'x' | 'z' | 'turn'>, { w, d }: Pick<Piece, 'w' | 'd'>, grow = 0): Vec2[] => rectPolygon(x, z, w + grow, d + grow, rad(turn));

/** ¿Se pisan dos rectángulos? Tocarse no cuenta. */
function overlap(a: readonly Vec2[], b: readonly Vec2[]): boolean {
  const [ca, cb] = [centre(a), centre(b)];
  if (pointInPolygon(ca.x, ca.z, b) || pointInPolygon(cb.x, cb.z, a)) return true;
  for (let i = 0; i < a.length; i += 1) for (let j = 0; j < b.length; j += 1) if (segmentsCross(a[i]!, a[(i + 1) % a.length]!, b[j]!, b[(j + 1) % b.length]!)) return true;
  return a.some((p) => pointInPolygon(p.x, p.z, b)) || b.some((p) => pointInPolygon(p.x, p.z, a));
}
const centre = (poly: readonly Vec2[]): Vec2 => ({ x: poly.reduce((s, p) => s + p.x, 0) / poly.length, z: poly.reduce((s, p) => s + p.z, 0) / poly.length });
/** Dos milímetros de menos: dos muebles juntos no se pisan. */
const AIR = -0.004;

/** Cara de un muro en la que se puede colgar algo. */
export interface Face {
  wall: Wall;
  index: number;
  /** Hacia dónde mira lo que se cuelga, en grados. */
  turn: number;
  /** Coordenada de la cara en el eje que no recorre. */
  plane: number;
}

/** La casa vacía: muros, puertas y lo que viene puesto. Se calcula una vez por vivienda. */
export class Shell {
  readonly walls: readonly Wall[];
  readonly faces: readonly Face[];
  /** Tramos macizos de muro. */
  readonly stops: readonly (readonly Vec2[])[];
  /** Delante de las puertas no se pone nada. */
  readonly clear: readonly (readonly Vec2[])[];

  constructor(readonly plan: PlanDef, readonly fixed: readonly Placed[]) {
    this.walls = wallsOf(plan);
    this.stops = this.walls.flatMap((w) => blockedSpans(w).map(([a, b]) => wallRect(w, a, b)));
    this.clear = this.walls.flatMap((w) => w.holes.filter((h) => h.kind !== 'window').map((h) => wallRect(w, h.from, h.to, DOORWAY_M * 2)));
    this.faces = this.walls.flatMap((wall, index) => (wall.rail ? [] : ([0, 1] as const).flatMap((s): Face[] => (wall.sides[s] === null ? [] : [{
      wall, index, turn: wall.axis === 'x' ? (s === 0 ? 180 : 0) : (s === 0 ? 270 : 90), plane: wall.at + (s === 0 ? -1 : 1) * (WALL_M / 2),
    }]))));
  }

  /** La cara de muro más cercana a un punto, a menos de `reach`. */
  faceNear(x: number, z: number, reach = 0.9, usable: (wall: Wall) => boolean = () => true): Face | null {
    let best: { face: Face; far: number } | null = null;
    for (const face of this.faces) {
      const { wall, plane, turn } = face;
      const [along, off] = wall.axis === 'x' ? [x, z - plane] : [z, x - plane];
      if (along < wall.from || along > wall.to || !usable(wall)) continue;
      // Solo desde el lado al que mira.
      const out = off * (turn === 0 || turn === 90 ? 1 : -1);
      if (out < -WALL_M / 2 || out > reach || (best && out >= best.far)) continue;
      best = { face, far: out };
    }
    return best?.face ?? null;
  }

  /** Deja un mueble de pared pegado a la que tenga más cerca; los demás, en la rejilla. */
  settle(item: Placed, reach?: number, usable?: (wall: Wall) => boolean): Placed {
    const piece = pieceOf(item.piece)!;
    if (piece.rest !== 'wall') return { ...item, x: snap(item.x), z: snap(item.z), turn: turned(item.turn) };
    const face = this.faceNear(item.x, item.z, reach, usable);
    if (!face) return { ...item, x: snap(item.x), z: snap(item.z), turn: turned(item.turn) };
    const off = face.plane + (face.turn === 0 || face.turn === 90 ? 1 : -1) * (piece.d / 2 + 0.005);
    return face.wall.axis === 'x' ? { ...item, x: snap(item.x), z: off, turn: face.turn } : { ...item, x: off, z: snap(item.z), turn: face.turn };
  }

  /** De qué muro cuelga. */
  faceOf(item: Placed): Face | null {
    const near = this.faceNear(item.x, item.z, 0.3);
    return near && near.turn === item.turn ? near : null;
  }

  /** Qué impide ponerlo ahí, sin mirar si corta el paso. `others`, lo demás que hay en la casa. */
  refusal(item: Placed, others: readonly Placed[]): Why | null {
    const piece = pieceOf(item.piece)!;
    const poly = outlineOf(item, piece, AIR);
    if (poly.some((p) => p.x < 0 || p.z < 0 || p.x > this.plan.w || p.z > this.plan.d)) return piece.rest === 'wall' ? 'pared' : 'fuera';
    const all = [...this.fixed, ...others];
    if (piece.rest === 'wall') return this.hangs(item, piece, poly, all);
    if (this.stops.some((s) => overlap(poly, s))) return 'muro';
    if (piece.rest === 'ceiling') {
      // En la terraza no hay techo del que colgar nada.
      if (roomAt(this.plan, item.x, item.z)?.kind === 'terraza') return 'pared';
      return all.some((o) => { const p = pieceOf(o.piece)!; return (p.rest === 'ceiling' || (p.rest !== 'rug' && p.h > CEILING_M - piece.h)) && overlap(poly, outlineOf(o, p, AIR)); }) ? 'mueble' : null;
    }
    if (piece.rest === 'rug') return all.some((o) => pieceOf(o.piece)!.rest === 'rug' && overlap(poly, outlineOf(o, pieceOf(o.piece)!, AIR))) ? 'mueble' : null;
    if (this.clear.some((c) => overlap(poly, c))) return 'puerta';
    const base = piece.rest === 'top' ? this.baseOf(item, others) : null;
    for (const o of all) {
      const p = pieceOf(o.piece)!;
      if (p.rest === 'rug' || p.rest === 'ceiling' || o === base) continue;
      // Algo colgado estorba si el mueble llega hasta él.
      if (p.rest === 'wall' && (p.hang ?? 0) >= (base ? pieceOf(base.piece)!.top! : 0) + piece.h) continue;
      // Encima de un mueble solo se choca con lo que también está encima.
      if (base && p.rest !== 'wall' && this.baseOf(o, others) !== base) continue;
      // Lo que ya está sobre este mueble, o sobre otro, va con él.
      if (!base && p.rest === 'top' && this.baseOf(o, [...others, item])) continue;
      if (overlap(poly, outlineOf(o, p, AIR))) return 'mueble';
    }
    return null;
  }

  private hangs(item: Placed, piece: Piece, poly: readonly Vec2[], all: readonly Placed[]): Why | null {
    const face = this.faceOf(item);
    if (!face) return 'pared';
    const at = face.wall.axis === 'x' ? item.x : item.z;
    const [from, to] = [at - piece.w / 2, at + piece.w / 2];
    if (from < face.wall.from + WALL_M / 2 || to > face.wall.to - WALL_M / 2) return 'pared';
    const [low, high] = [piece.hang ?? 0, (piece.hang ?? 0) + piece.h];
    if (face.wall.holes.some((h) => h.from - 0.08 < to && h.to + 0.08 > from && h.sill < high && h.top > low)) return 'ventana';
    for (const o of all) {
      const p = pieceOf(o.piece)!;
      if (p.rest === 'rug' || p.rest === 'ceiling') continue;
      const [bottom, top] = p.rest === 'wall' ? [p.hang ?? 0, (p.hang ?? 0) + p.h] : [0, p.h + (p.rest === 'top' ? pieceOf(this.baseOf(o, all)?.piece ?? '')?.top ?? 0 : 0)];
      if (bottom < high && top > low && overlap(poly, outlineOf(o, p, AIR))) return 'mueble';
    }
    return null;
  }

  /** Mueble sobre el que se apoya algo pequeño, o nada si está en el suelo. */
  baseOf(item: Placed, others: readonly Placed[]): Placed | null {
    const piece = pieceOf(item.piece)!;
    if (piece.rest !== 'top') return null;
    const corners = outlineOf(item, piece, AIR);
    return [...this.fixed, ...others].find((o) => {
      const p = pieceOf(o.piece)!;
      return p.top !== undefined && corners.every((c) => pointInPolygon(c.x, c.z, outlineOf(o, p, 0.01)));
    }) ?? null;
  }

  /** Cota de un objeto sobre el suelo. */
  liftOf(item: Placed, others: readonly Placed[]): number {
    const piece = pieceOf(item.piece)!;
    if (piece.rest === 'wall') return piece.hang ?? 0;
    if (piece.rest === 'ceiling') return CEILING_M - piece.h;
    const base = this.baseOf(item, others);
    return base ? pieceOf(base.piece)!.top! : 0;
  }

  /** Los que cortan el paso: todo lo que se apoya en el suelo y levanta un palmo. */
  solids(items: readonly Placed[]): { poly: Vec2[]; top: number }[] {
    const all = [...this.fixed, ...items];
    return all.flatMap((o) => {
      const p = pieceOf(o.piece)!;
      if (p.rest === 'rug' || p.rest === 'wall' || p.rest === 'ceiling' || (p.rest === 'top' && this.baseOf(o, items))) return [];
      return [{ poly: outlineOf(o, p), top: p.h }];
    });
  }

  /** Cuadrícula de la casa: 1 donde no cabe alguien de pie. */
  grid(items: readonly Placed[]): { taken: Uint8Array; nx: number; nz: number } {
    const { plan } = this;
    const [nx, nz] = [Math.ceil(plan.w / CELL_M), Math.ceil(plan.d / CELL_M)];
    const taken = new Uint8Array(nx * nz);
    const block = (poly: readonly Vec2[]): void => {
      const [xs, zs] = [poly.map((p) => p.x), poly.map((p) => p.z)];
      const [i0, i1] = [Math.max(0, Math.floor((Math.min(...xs) - BODY_M) / CELL_M)), Math.min(nx - 1, Math.ceil((Math.max(...xs) + BODY_M) / CELL_M))];
      const [j0, j1] = [Math.max(0, Math.floor((Math.min(...zs) - BODY_M) / CELL_M)), Math.min(nz - 1, Math.ceil((Math.max(...zs) + BODY_M) / CELL_M))];
      for (let j = j0; j <= j1; j += 1) for (let i = i0; i <= i1; i += 1) if (!taken[j * nx + i] && near(poly, (i + 0.5) * CELL_M, (j + 0.5) * CELL_M, BODY_M)) taken[j * nx + i] = 1;
    };
    for (const s of this.stops) block(s);
    for (const { poly } of this.solids(items)) block(poly);
    return { taken, nx, nz };
  }

  /** ¿Se llega andando desde la entrada a cada habitación, a las camas y a los armarios? */
  walkable(items: readonly Placed[]): boolean {
    const { plan } = this;
    const { taken, nx, nz } = this.grid(items);
    const start = this.start();
    const first = this.free(start, taken, nx, nz);
    if (first < 0) return false;
    const queue = [first];
    taken[first] = 2;
    for (let k = 0; k < queue.length; k += 1) {
      const c = queue[k]!;
      const i = c % nx;
      for (const n of [i > 0 ? c - 1 : -1, i < nx - 1 ? c + 1 : -1, c - nx, c + nx]) if (n >= 0 && n < taken.length && taken[n] === 0) {
        taken[n] = 2;
        queue.push(n);
      }
    }
    const reached = (test: (x: number, z: number) => boolean): boolean => queue.some((c) => test(((c % nx) + 0.5) * CELL_M, (Math.floor(c / nx) + 0.5) * CELL_M));
    if (!plan.rooms.every((r) => reached((x, z) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1))) return false;
    return items.every((o) => {
      const p = pieceOf(o.piece)!;
      if (p.use !== 'bed' && p.use !== 'wardrobe' && p.use !== 'desk') return true;
      const around = outlineOf(o, p, 1.1);
      return reached((x, z) => pointInPolygon(x, z, around) && roomAt(plan, x, z) === roomAt(plan, o.x, o.z));
    });
  }

  private start(): Vec2 {
    const { entry, rooms, d, w } = this.plan;
    const r = rooms.find((o) => o.id === entry.room)!;
    const inside = 0.45;
    if (entry.side === 'left') return { x: r.x0 + inside, z: entry.at };
    if (entry.side === 'right') return { x: Math.min(w, r.x1) - inside, z: entry.at };
    return { x: entry.at, z: entry.side === 'back' ? r.z0 + inside : Math.min(d, r.z1) - inside };
  }

  private free({ x, z }: Vec2, taken: Uint8Array, nx: number, nz: number): number {
    const [ci, cj] = [Math.floor(x / CELL_M), Math.floor(z / CELL_M)];
    for (let j = Math.max(0, cj - 2); j <= Math.min(nz - 1, cj + 2); j += 1) for (let i = Math.max(0, ci - 2); i <= Math.min(nx - 1, ci + 2); i += 1) if (!taken[j * nx + i]) return j * nx + i;
    return -1;
  }

  /** Por qué no vale una casa entera, o nada si vale. */
  faults(items: readonly Placed[]): Why | null {
    if (items.length > MOST) return 'muchos';
    for (const item of items) {
      const why = this.refusal(item, items.filter((o) => o !== item));
      if (why) return why;
    }
    return this.walkable(items) ? null : 'paso';
  }
}

/** ¿Queda el polígono a menos de `r` del punto? */
function near(poly: readonly Vec2[], x: number, z: number, r: number): boolean {
  if (pointInPolygon(x, z, poly)) return true;
  for (let i = 0; i < poly.length; i += 1) {
    const [a, b] = [poly[i]!, poly[(i + 1) % poly.length]!];
    const [ex, ez] = [b.x - a.x, b.z - a.z];
    const t = Math.max(0, Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez || 1)));
    if ((x - a.x - ex * t) ** 2 + (z - a.z - ez * t) ** 2 < r * r) return true;
  }
  return false;
}
