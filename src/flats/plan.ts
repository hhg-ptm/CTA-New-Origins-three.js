import type { Vec2 } from '../core/geom';

/**
 * Plano de una vivienda como datos. Los ejes: `x` a lo largo de la fachada y `z` del fondo (0) a la calle (`d`).
 * Las habitaciones se tocan sin dejar huecos; de ahí salen solos los muros, los obstáculos y el paso.
 */
export type RoomKind = 'salon' | 'cocina' | 'dormitorio' | 'bano' | 'vestidor' | 'terraza' | 'despacho' | 'gimnasio' | 'paso';
export interface Room {
  id: string;
  name: string;
  kind: RoomKind;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

export type Side = 'back' | 'front' | 'left' | 'right';
export type DoorKind = 'door' | 'arch' | 'glass';
/** Paso entre dos habitaciones: centro sobre el muro que comparten. */
export interface DoorDef {
  between: readonly [string, string];
  at: number;
  w: number;
  kind: DoorKind;
}
export interface WindowDef {
  room: string;
  side: Side;
  at: number;
  w: number;
  /** `tall`: de suelo a techo. */
  tall?: boolean;
}
export interface PlanDef {
  w: number;
  d: number;
  rooms: readonly Room[];
  /** Parejas de habitaciones sin muro entre ellas. */
  open: readonly (readonly [string, string])[];
  doors: readonly DoorDef[];
  windows: readonly WindowDef[];
  /** Puerta de la escalera o del ascensor. */
  entry: { room: string; side: Side; at: number; lift?: boolean };
}

/** Hueco en un muro: de `from` a `to` a lo largo, y de `sill` a `top` en alto. */
export interface Hole {
  from: number;
  to: number;
  sill: number;
  top: number;
  kind: DoorKind | 'window' | 'entry';
}
/** Muro recto. `axis` dice por qué eje corre; `at`, a qué distancia está en el otro. */
export interface Wall {
  axis: 'x' | 'z';
  at: number;
  from: number;
  to: number;
  holes: Hole[];
  /** Habitación a cada lado: la de la coordenada menor y la de la mayor. `null`, fuera. */
  sides: readonly [string | null, string | null];
  /** Baranda de terraza en vez de muro. */
  rail: boolean;
}

export const WALL_M = 0.14;
/** Hueco entre suelo y techo de una vivienda. */
export const CEILING_M = 2.7;
export const DOOR_TOP = 2.08;
export const RAIL_TOP = 1.06;
const EPS = 1e-6;

export const roomAt = (plan: PlanDef, x: number, z: number): Room | null => plan.rooms.find((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) ?? null;
export const areaOf = (plan: PlanDef, roofed = false): number => plan.rooms.reduce((sum, r) => sum + (roofed && r.kind === 'terraza' ? 0 : (r.x1 - r.x0) * (r.z1 - r.z0)), 0);

const openings = (kind: DoorKind): Pick<Hole, 'sill' | 'top'> => ({ sill: 0, top: kind === 'door' ? DOOR_TOP : 2.3 });

/** Los muros del plano, con sus puertas y ventanas. */
export function wallsOf(plan: PlanDef): Wall[] {
  const walls: Wall[] = [];
  const isOpen = (a: string, b: string): boolean => plan.open.some(([p, q]) => (p === a && q === b) || (p === b && q === a));
  const add = (axis: 'x' | 'z', at: number, from: number, to: number, low: Room | null, high: Room | null): void => {
    if (to - from < EPS || (low && high && isOpen(low.id, high.id))) return;
    const holes: Hole[] = [];
    if (low && high) {
      for (const d of plan.doors) if (d.between.includes(low.id) && d.between.includes(high.id) && d.at > from && d.at < to) holes.push({ from: d.at - d.w / 2, to: d.at + d.w / 2, ...openings(d.kind), kind: d.kind });
    } else {
      const room = (low ?? high)!;
      const side: Side = axis === 'x' ? (high ? 'back' : 'front') : (high ? 'left' : 'right');
      for (const w of plan.windows) if (w.room === room.id && w.side === side && w.at > from && w.at < to) holes.push({ from: w.at - w.w / 2, to: w.at + w.w / 2, sill: w.tall ? 0.08 : 0.92, top: w.tall ? 2.45 : 2.25, kind: 'window' });
      if (plan.entry.room === room.id && plan.entry.side === side) holes.push({ from: plan.entry.at - 0.48, to: plan.entry.at + 0.48, sill: 0, top: DOOR_TOP, kind: 'entry' });
    }
    const terrace = (r: Room | null): boolean => r?.kind === 'terraza';
    walls.push({ axis, at, from, to, holes: holes.sort((a, b) => a.from - b.from), sides: [low?.id ?? null, high?.id ?? null], rail: (terrace(low) && !high) || (terrace(high) && !low) || (terrace(low) && terrace(high)) });
  };
  for (const a of plan.rooms) {
    // Cada muro interior lo pone la habitación que queda al lado de la coordenada menor.
    for (const b of plan.rooms) {
      if (Math.abs(a.x1 - b.x0) < EPS) add('z', a.x1, Math.max(a.z0, b.z0), Math.min(a.z1, b.z1), a, b);
      if (Math.abs(a.z1 - b.z0) < EPS) add('x', a.z1, Math.max(a.x0, b.x0), Math.min(a.x1, b.x1), a, b);
    }
    if (a.x0 < EPS) add('z', 0, a.z0, a.z1, null, a);
    if (a.x1 > plan.w - EPS) add('z', plan.w, a.z0, a.z1, a, null);
    if (a.z0 < EPS) add('x', 0, a.x0, a.x1, null, a);
    if (a.z1 > plan.d - EPS) add('x', plan.d, a.x0, a.x1, a, null);
  }
  return walls;
}

/** A qué lado del muro se abre una puerta: hacia la habitación, para no estorbar en el paso. */
export function swingOf(plan: PlanDef, { sides }: Pick<Wall, 'sides'>): 1 | -1 {
  const open = (id: string | null): boolean => { const kind = plan.rooms.find((r) => r.id === id)?.kind; return kind === undefined || kind === 'paso' || kind === 'salon'; };
  return open(sides[1]) && !open(sides[0]) ? -1 : 1;
}

/** Rectángulo de un tramo de muro. */
export function wallRect({ axis, at }: Wall, from: number, to: number, thick = WALL_M): Vec2[] {
  const h = thick / 2;
  const [x0, x1, z0, z1] = axis === 'x' ? [from, to, at - h, at + h] : [at - h, at + h, from, to];
  return [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }];
}

/** Tramos del muro por los que no se pasa. Las ventanas cierran el paso igual que el muro. */
export function blockedSpans({ from, to, holes }: Wall): [number, number][] {
  const spans: [number, number][] = [];
  let at = from - WALL_M / 2;
  for (const h of holes) {
    if (h.kind === 'window' || h.kind === 'entry') continue;
    spans.push([at, h.from]);
    at = h.to;
  }
  spans.push([at, to + WALL_M / 2]);
  return spans.filter(([a, b]) => b - a > EPS);
}

/** El mismo plano visto en un espejo, para un bloque con las vistas al otro lado. */
export function mirrored(plan: PlanDef): PlanDef {
  const x = (v: number): number => plan.w - v;
  const side = (s: Side): Side => (s === 'left' ? 'right' : s === 'right' ? 'left' : s);
  const along = (s: Side, at: number): number => (s === 'back' || s === 'front' ? x(at) : at);
  const byId = new Map(plan.rooms.map((r) => [r.id, r]));
  const flat = ([a, b]: readonly [string, string]): boolean => { const [p, q] = [byId.get(a)!, byId.get(b)!]; return Math.abs(p.z1 - q.z0) < EPS || Math.abs(q.z1 - p.z0) < EPS; };
  return {
    ...plan,
    rooms: plan.rooms.map((r) => ({ ...r, x0: x(r.x1), x1: x(r.x0) })),
    doors: plan.doors.map((d) => ({ ...d, at: flat(d.between) ? x(d.at) : d.at })),
    windows: plan.windows.map((w) => ({ ...w, side: side(w.side), at: along(w.side, w.at) })),
    entry: { ...plan.entry, side: side(plan.entry.side), at: along(plan.entry.side, plan.entry.at) },
  };
}

/** Punto de pie junto a la entrada y hacia dónde se mira al llegar. */
export function threshold({ entry, rooms }: PlanDef, inside = 0.75): Vec2 & { dx: number; dz: number } {
  const r = rooms.find((o) => o.id === entry.room)!;
  if (entry.side === 'left') return { x: r.x0 + inside, z: entry.at, dx: 1, dz: 0 };
  if (entry.side === 'right') return { x: r.x1 - inside, z: entry.at, dx: -1, dz: 0 };
  if (entry.side === 'back') return { x: entry.at, z: r.z0 + inside, dx: 0, dz: 1 };
  return { x: entry.at, z: r.z1 - inside, dx: 0, dz: -1 };
}
