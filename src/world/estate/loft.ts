import { circleHitsPolygon, pointInPolygon, rotate, type Vec2 } from '../../core/geom';
import type { Placed, Shell } from '../../estate/decor';
import type { Listing } from '../../estate/listings';
import { CEILING_M, DOOR_TOP, RAIL_TOP, roomAt, swingOf, wallRect, type Room } from '../../estate/plan';
import { edgeFrame, GROUND_M, STOREY_M } from '../flats';
import type { BlockDef, SurfaceKind } from '../zone';

/** Alto del suelo de una planta de un bloque. */
export const storeyY = (def: BlockDef, floor: number): number => (floor === 0 ? def.flats!.base : def.flats!.base + GROUND_M + (floor - 1) * STOREY_M);

/** Lo que se separa la cámara del techo. */
const LENS_GAP_M = 0.14;
/** Hasta dónde puede asomarse la cámara por encima de una baranda. */
const LEAN_M = 5;

/**
 * La vivienda en la que se está, puesta en la ciudad: a qué altura se pisa y con qué se choca.
 * Solo existe mientras se está dentro; a la calle de debajo no le afecta.
 */
export class Loft {
  /** Esquina del plano (0, 0) en el mundo y giro de sus ejes. */
  readonly x: number;
  readonly z: number;
  readonly angle: number;
  readonly y: number;
  private solids: { poly: Vec2[]; top: number }[] = [];
  /** Hojas de puerta abiertas: se pasa a su lado, pero a la cámara le taparían la vista. */
  private readonly leaves: readonly (readonly Vec2[])[];

  constructor(readonly listing: Listing, readonly block: BlockDef, readonly shell: Shell) {
    const { origin, along, out } = edgeFrame(block.poly, listing.edge);
    const back = listing.inset + listing.plan.d;
    this.x = origin.x + along.x * listing.along - out.x * back;
    this.z = origin.z + along.z * listing.along - out.z * back;
    this.angle = Math.atan2(out.x, out.z);
    this.y = storeyY(block, listing.floor);
    this.leaves = shell.walls.flatMap((w) => w.holes.filter((h) => h.kind === 'door').map((h) => wallRect({ ...w, at: w.at + (swingOf(shell.plan, w) * (h.to - h.from)) / 2 }, h.from, h.from + 0.06, h.to - h.from)));
  }

  /** Con qué muebles se choca ahora. */
  furnish(items: readonly Placed[]): void {
    this.solids = this.shell.solids(items);
  }

  toPlan(x: number, z: number): Vec2 {
    return rotate(x - this.x, z - this.z, -this.angle);
  }

  toWorld(x: number, z: number): Vec2 {
    const p = rotate(x, z, this.angle);
    return { x: p.x + this.x, z: p.z + this.z };
  }

  /** ¿Cae ese punto del mapa sobre la planta? */
  holds(x: number, z: number): boolean {
    const p = this.toPlan(x, z);
    const { w, d } = this.shell.plan;
    return p.x >= 0 && p.z >= 0 && p.x <= w && p.z <= d;
  }

  roomAt(x: number, z: number): Room | null {
    const p = this.toPlan(x, z);
    return roomAt(this.shell.plan, p.x, p.z);
  }

  /** Bajo techo, y no en la terraza. */
  roofed(x: number, z: number): boolean {
    const room = this.roomAt(x, z);
    return room !== null && room.kind !== 'terraza';
  }

  surfaceAt(x: number, z: number): SurfaceKind {
    void x; void z;
    return 'slabs';
  }

  /** Muros y muebles; `y`, cota en el mundo por debajo de la cual se pasa por encima. */
  touches(x: number, z: number, radius: number, y = this.y): boolean {
    const p = this.toPlan(x, z);
    const over = y - this.y;
    if (this.shell.stops.some((s) => circleHitsPolygon(p.x, p.z, radius, s)) && (over < RAIL_TOP || !this.overRail(p))) return true;
    return this.solids.some((s) => s.top > over && circleHitsPolygon(p.x, p.z, radius, s.poly));
  }

  /** El muro más cercano es una baranda. */
  private overRail(p: Vec2): boolean {
    const { plan, walls } = this.shell;
    return roomAt(plan, p.x, p.z)?.kind === 'terraza' && !walls.some((w) => !w.rail && Math.abs((w.axis === 'x' ? p.z : p.x) - w.at) < 0.3 && (w.axis === 'x' ? p.x : p.z) > w.from - 0.3 && (w.axis === 'x' ? p.x : p.z) < w.to + 0.3);
  }

  /** ¿Hay hueco para la cámara en ese punto? Por un cristal se ve, pero no se pasa. */
  blocksLens(x: number, z: number, radius: number, y: number): boolean {
    const p = this.toPlan(x, z);
    const over = y - this.y;
    const { plan, walls } = this.shell;
    if (p.x < 0 || p.z < 0 || p.x > plan.w || p.z > plan.d) return !this.airy(p) || over < RAIL_TOP;
    for (const w of walls) {
      if (w.rail && over > RAIL_TOP) continue;
      const [s, off] = w.axis === 'x' ? [p.x, p.z - w.at] : [p.z, p.x - w.at];
      if (Math.abs(off) > 0.07 + radius || s < w.from - radius || s > w.to + radius) continue;
      if (!w.holes.some((h) => h.kind !== 'window' && h.kind !== 'entry' && s - radius > h.from && s + radius < h.to && over < h.top - radius)) return true;
    }
    if (over < DOOR_TOP + radius && this.leaves.some((l) => circleHitsPolygon(p.x, p.z, radius, l))) return true;
    return this.solids.some((s) => s.top > over - 0.05 && circleHitsPolygon(p.x, p.z, radius, s.poly));
  }

  /** Al aire libre, delante de una terraza. */
  private airy(p: Vec2): boolean {
    const { plan } = this.shell;
    const q = { x: Math.min(plan.w, Math.max(0, p.x)), z: Math.min(plan.d, Math.max(0, p.z)) };
    return Math.hypot(p.x - q.x, p.z - q.z) < LEAN_M && roomAt(plan, q.x, q.z)?.kind === 'terraza';
  }

  /** Techo y sitio de la cámara de quien está ahí. */
  shelter(x: number, z: number): { ceiling: number; holds: (x: number, z: number) => boolean } {
    const roofed = this.roofed(x, z);
    return {
      ceiling: roofed ? this.y + CEILING_M - LENS_GAP_M : Infinity,
      holds: (cx, cz) => {
        if (this.holds(cx, cz)) return true;
        return this.airy(this.toPlan(cx, cz));
      },
    };
  }

  /** Esquinas y centro de la planta: lo que tiene que quedar a la vista desde arriba. */
  corners(): Vec2[] {
    const { w, d } = this.shell.plan;
    return [[0.1, 0.1], [w - 0.1, 0.1], [0.1, d - 0.1], [w - 0.1, d - 0.1], [w / 2, d / 2]].map(([x, z]) => this.toWorld(x!, z!));
  }

  inBlock(x: number, z: number): boolean {
    return pointInPolygon(x, z, this.block.poly);
  }
}
