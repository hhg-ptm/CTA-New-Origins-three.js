import type { Rect } from '../world/reach';
import { INK } from './mapColours';

/** A qué capa del plano pertenece cada pieza. */
export const LAYER = { floor: 0, main: 1, block: 2, old: 3, wall: 4, river: 5, trail: 6, rail: 7, lane: 8 } as const;
/** Líneas de los alrededores, de abajo arriba: tinta, metros de ancho y píxeles que tienen como poco. */
const LINES = [['river', INK.water, 4, 0.9], ['trail', INK.trail, 3, 0.7], ['rail', INK.rail, 4, 1], ['lane', INK.road, 6, 1]] as const;

/** El plano entero en listas planas, para pasárselo a otro hilo de una vez. */
export interface Shapes {
  /** Puntos `x, z` de todas las piezas, y dónde empieza cada una (con el final en la última). */
  points: Float32Array;
  starts: Uint32Array;
  layer: Uint8Array;
  /** Tinta de cada suelo, como índice de `inks`. */
  ink: Uint8Array;
  inks: string[];
  reach: Rect[];
}

/** Lado útil de una tesela y lo que se monta sobre la siguiente, para que no se vea la junta. */
export const SIDE_PX = 512;
const LAP_PX = 2;
export const TILE_PX = SIDE_PX + LAP_PX * 2;

/** Trozo de ciudad que cubre una tesela, con lo que se monta, y su escala. */
export function tileRect(key: string): { rect: Rect; scale: number } {
  const [level, i, j] = key.split(',').map(Number) as [number, number, number];
  const scale = 2 ** level;
  const [side, lap] = [SIDE_PX / scale, LAP_PX / scale];
  return { rect: { x0: i * side - lap, z0: j * side - lap, x1: (i + 1) * side + lap, z1: (j + 1) * side + lap }, scale };
}

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

const CELL = 128;
/** Piezas por trazo: rellenar uno con miles cuesta mucho más que hacerlo por tandas. */
const BATCH = 48;

/** Dibuja cualquier recuadro del plano mirando solo las piezas que caen en él. */
export class MapPainter {
  private readonly cells = new Map<number, number[]>();
  private readonly seen: Uint32Array;
  private round = 0;

  constructor(private readonly shapes: Shapes) {
    const { points, starts } = shapes;
    const count = starts.length - 1;
    this.seen = new Uint32Array(count);
    for (let i = 0; i < count; i += 1) {
      let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
      for (let k = starts[i]!; k < starts[i + 1]!; k += 1) {
        const [x, z] = [points[k * 2]!, points[k * 2 + 1]!];
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        z0 = Math.min(z0, z);
        z1 = Math.max(z1, z);
      }
      // El margen cubre el grueso de las líneas y la sombra.
      for (let cz = Math.floor((z0 - 4) / CELL); cz <= Math.floor((z1 + 4) / CELL); cz += 1) {
        for (let cx = Math.floor((x0 - 4) / CELL); cx <= Math.floor((x1 + 4) / CELL); cx += 1) {
          const key = cx * 8192 + cz;
          const cell = this.cells.get(key);
          if (cell) cell.push(i);
          else this.cells.set(key, [i]);
        }
      }
    }
  }

  /** Piezas del recuadro por capas, en el orden en que se declararon: gana el último pavimento. */
  within(r: Rect): number[][] {
    this.round += 1;
    const layers: number[][] = Object.values(LAYER).map(() => []);
    for (let cz = Math.floor(r.z0 / CELL); cz <= Math.floor(r.z1 / CELL); cz += 1) {
      for (let cx = Math.floor(r.x0 / CELL); cx <= Math.floor(r.x1 / CELL); cx += 1) {
        for (const i of this.cells.get(cx * 8192 + cz) ?? []) {
          if (this.seen[i] === this.round) continue;
          this.seen[i] = this.round;
          layers[this.shapes.layer[i]!]!.push(i);
        }
      }
    }
    for (const list of layers) list.sort((a, b) => a - b);
    return layers;
  }

  /** El recuadro `r` desde la esquina del lienzo, a `scale` píxeles por metro. */
  paint(ctx: Ctx, r: Rect, scale: number): void {
    const { shapes } = this;
    const layers = this.within(r);
    const [floor, main, blocks, old, walls] = layers as [number[], number[], number[], number[], number[]];
    ctx.setTransform(scale, 0, 0, scale, -r.x0 * scale, -r.z0 * scale);
    ctx.save();
    ctx.beginPath();
    for (const a of shapes.reach) ctx.rect(a.x0, a.z0, a.x1 - a.x0, a.z1 - a.z0);
    ctx.clip();
    for (let i = 0; i < floor.length;) {
      const ink = shapes.ink[floor[i]!]!;
      let end = i + 1;
      while (end < floor.length && end - i < BATCH && shapes.ink[floor[end]!] === ink) end += 1;
      ctx.fillStyle = shapes.inks[ink]!;
      this.trace(ctx, floor, i, end, true);
      ctx.fill();
      i = end;
    }
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (const [name, ink, wide, least] of LINES) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(wide, least / scale);
      this.each(ctx, layers[LAYER[name]]!, false, () => ctx.stroke());
    }
    ctx.strokeStyle = INK.main;
    ctx.lineWidth = Math.max(5, (scale < 0.2 ? 1.6 : 3) / scale);
    this.each(ctx, main, false, () => ctx.stroke());
    // Una sombra corta despega los edificios del suelo; de lejos no se aprecia.
    if (scale >= 0.5) {
      ctx.save();
      ctx.translate(1.3, 1.6);
      ctx.fillStyle = INK.shadow;
      for (const list of [blocks, old]) this.each(ctx, list, true, () => ctx.fill());
      ctx.restore();
    }
    ctx.strokeStyle = INK.edge;
    for (const [list, ink] of [[blocks, INK.block], [old, INK.old]] as const) {
      ctx.lineWidth = Math.max(0.35, 0.6 / scale);
      ctx.fillStyle = ink;
      this.each(ctx, list, true, () => ctx.fill());
      this.each(ctx, list, true, () => ctx.stroke());
    }
    if (scale >= 0.5) {
      ctx.strokeStyle = INK.wall;
      ctx.lineWidth = Math.max(0.6, 0.8 / scale);
      this.each(ctx, walls, false, () => ctx.stroke());
    }
    ctx.restore();
  }

  private each(ctx: Ctx, list: readonly number[], shut: boolean, ink: () => void): void {
    for (let i = 0; i < list.length; i += BATCH) {
      this.trace(ctx, list, i, Math.min(list.length, i + BATCH), shut);
      ink();
    }
  }

  private trace(ctx: Ctx, list: readonly number[], from: number, to: number, shut: boolean): void {
    const { points, starts } = this.shapes;
    ctx.beginPath();
    for (let i = from; i < to; i += 1) {
      const [a, b] = [starts[list[i]!]!, starts[list[i]! + 1]!];
      for (let k = a; k < b; k += 1) ctx[k === a ? 'moveTo' : 'lineTo'](points[k * 2]!, points[k * 2 + 1]!);
      if (shut) ctx.closePath();
    }
  }
}
